import type { Express, NextFunction, Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import type { Product, StoreSettings } from '../src/types/store.ts';
import type { ErpPaymentChannel } from './erpTypes.ts';
import {
  buildGoogleMerchantFeedXml,
  computeBomAvailabilityForProduct,
  createCheckoutReservation,
  expireStaleReservations,
  getBatteryPassportById,
  getErpOverview,
  listBatteryPassports,
  listGarageDossiers,
  processIdempotentErpEvent,
  releaseCheckoutReservation,
} from './erp.ts';
import {
  EU_MARKET_TAX_CONFIG,
  normalizeEuMarketCode,
  resolveEuVat,
} from './taxAndCompliance.ts';
import { addExternalPaymentNotification } from './payments/paymentStore.ts';

interface MountErpRoutesContext {
  app: Express;
  requireAdmin: (req: Request, res: Response, next: NextFunction) => void;
  getLiveProducts: () => Product[];
  getLiveSettings: () => StoreSettings;
  port: number;
}

function resolveBaseUrl(req: Request, port: number): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host =
    req.headers['x-forwarded-host'] || req.headers.host || `localhost:${port}`;
  return `${proto}://${host}`;
}

export function mountErpAndComplianceRoutes(ctx: MountErpRoutesContext): void {
  const { app, requireAdmin, getLiveProducts, getLiveSettings, port } = ctx;

  // 1. Live BOM & FR-SEL / DE-MUN Warehouse Availability
  app.get('/api/erp/availability', async (req: Request, res: Response) => {
    await expireStaleReservations();
    const market = normalizeEuMarketCode(
      typeof req.query.market === 'string' ? req.query.market : 'FR'
    );
    const liveProducts = getLiveProducts();
    const availability = liveProducts.map((p) =>
      computeBomAvailabilityForProduct(p, liveProducts, market)
    );
    res.json({ market, availability });
  });

  // 2. Live EU VAT / OSS Threshold Calculator
  app.get('/api/tax/calculate', (req: Request, res: Response) => {
    const market = normalizeEuMarketCode(
      typeof req.query.market === 'string' ? req.query.market : 'FR'
    );
    const rule = EU_MARKET_TAX_CONFIG[market];
    const requestedWh =
      req.query.warehouse === 'DE-MUN' || req.query.warehouse === 'FR-SEL'
        ? req.query.warehouse
        : rule.localWarehouse;
    const overview = getErpOverview(getLiveProducts(), getLiveSettings());
    const tax = resolveEuVat(
      market,
      requestedWh,
      overview.cumulativeEuCrossBorderHt,
      getLiveSettings().legal.vatNumber
    );
    res.json({
      tax,
      shippingBaseHtEur: rule.shippingBaseHtEur,
      vehicleCarrierHtEur: rule.vehicleCarrierHtEur,
      leadTimeDays:
        requestedWh === 'DE-MUN' ? rule.leadTimeDeDays : rule.leadTimeFrDays,
    });
  });

  // 3. Timed Checkout Stock Reservations (15 min Card/PayPal/Mobile Money, 48h business hours SEPA)
  app.post('/api/erp/reservations', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      market?: string;
      paymentChannel?: ErpPaymentChannel;
      idempotencyKey?: string;
      items?: Array<{ sku: string; variantLabel?: string; quantity: number }>;
    };
    const result = await createCheckoutReservation({
      market: body.market,
      paymentChannel: body.paymentChannel,
      idempotencyKey: body.idempotencyKey,
      items: body.items || [],
      liveProducts: getLiveProducts(),
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(result.duplicate ? 200 : 201).json({
      reservation: result.reservation,
      duplicate: Boolean(result.duplicate),
    });
  });

  app.delete(
    '/api/erp/reservations/:id',
    async (req: Request, res: Response) => {
      const released = await releaseCheckoutReservation(String(req.params.id));
      res.json({ released });
    }
  );

  // 4. EU 2023/1542 Art. 77 Digital Battery Passport Registry
  app.get('/api/battery-passports', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    res.json({ passports: listBatteryPassports(q) });
  });

  app.get('/api/battery-passports/:id', (req: Request, res: Response) => {
    const passport = getBatteryPassportById(String(req.params.id));
    if (!passport) {
      res.status(404).json({ error: 'Passeport batterie introuvable.' });
      return;
    }
    res.json({ passport });
  });

  // 5. Personal Garage Vehicle Dossiers (VIN, COC, Battery Passport QR)
  app.get('/api/garage', (req: Request, res: Response) => {
    const email =
      typeof req.query.email === 'string' ? req.query.email : undefined;
    res.json({ vehicles: listGarageDossiers(email) });
  });

  // 6. Admin ERP Overview & Idempotent Webhook / Event Endpoint
  app.get(
    '/api/admin/erp/overview',
    requireAdmin,
    async (_req: Request, res: Response) => {
      await expireStaleReservations();
      res.json(getErpOverview(getLiveProducts(), getLiveSettings()));
    }
  );

  app.post(
    '/api/erp/events/idempotent',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const body = (req.body || {}) as {
          idempotencyKey?: string;
          eventType?:
            | 'payment_confirmed'
            | 'reservation_created'
            | 'shipment_dispatched'
            | 'order_cancelled'
            | 'order_returned';
          provider?: string;
          orderNumber?: string;
          reservationId?: string;
          customerEmail?: string;
          items?: Array<{ sku: string; quantity: number }>;
          market?: string;
        };

        if (!body.idempotencyKey || !body.eventType) {
          res
            .status(400)
            .json({ error: 'idempotencyKey et eventType sont requis.' });
          return;
        }

        const result = await processIdempotentErpEvent({
          idempotencyKey: body.idempotencyKey,
          eventType: body.eventType,
          provider: body.provider || 'admin',
          orderNumber: body.orderNumber,
          reservationId: body.reservationId,
          customerEmail: body.customerEmail,
          items: body.items,
          market: body.market,
          liveProducts: getLiveProducts(),
          liveSettings: getLiveSettings(),
          onThresholdAlert: async (alert) => {
            await addExternalPaymentNotification({
              level: alert.severity === 'critical' ? 'error' : 'warning',
              title: `Seuil Stock ERP · ${alert.sku}`,
              message: alert.message,
            });
          },
        });
        res.json(result);
      } catch (err) {
        res.status(400).json({
          error:
            err instanceof Error
              ? err.message
              : 'Échec de traitement de l’événement idempotent.',
        });
      }
    }
  );

  // 7. Google Merchant Center RSS/XML Feed (live stock only, no oversell)
  app.get('/api/feeds/google-merchant.xml', (req: Request, res: Response) => {
    const xml = buildGoogleMerchantFeedXml({
      products: getLiveProducts(),
      settings: getLiveSettings(),
      baseUrl: resolveBaseUrl(req, port),
    });
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(xml);
  });

  // 8. Guardrailed Server-side AI Recommendations (real stock/compatibility/homologation, deterministic fallback)
  app.post(
    '/api/admin/ai/compatible-recommendations',
    requireAdmin,
    async (req: Request, res: Response) => {
      const { sku } = (req.body || {}) as { sku?: string };
      const liveProducts = getLiveProducts();
      const target = liveProducts.find((p) => p.sku === sku);
      if (!target) {
        res.status(404).json({ error: 'Produit introuvable.' });
        return;
      }

      const candidates = liveProducts
        .filter((p) => p.sku !== target.sku && p.category === 'accessories')
        .map((acc) => {
          const avail = computeBomAvailabilityForProduct(
            acc,
            liveProducts,
            'FR'
          );
          const tagMatch = (acc.compatibiliteTags || []).some(
            (t) =>
              target.name.fr.toLowerCase().includes(t.toLowerCase()) ||
              target.category.toLowerCase().includes(t.toLowerCase()) ||
              t.toLowerCase() === 'universel'
          );
          return {
            sku: acc.sku,
            name: acc.name.fr,
            priceEur: acc.priceEur,
            realStock: avail.bomConstrainedAvailable,
            homologation: acc.homologation.fr,
            tagMatch,
          };
        })
        .filter((c) => c.realStock > 0)
        .sort((a, b) => Number(b.tagMatch) - Number(a.tagMatch))
        .slice(0, 6);

      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      const modelName = (
        process.env.GEMINI_DEFAULT_MODEL || 'gemini-2.5-flash'
      ).trim();

      if (!apiKey || apiKey.startsWith('MY_GEMINI_')) {
        res.json({
          source: 'deterministic-fallback',
          requiresHumanValidation: true,
          targetSku: target.sku,
          recommendations: candidates.map((c) => ({
            ...c,
            rationale: c.tagMatch
              ? `Compatibilité vérifiée par tag technique · Stock réel : ${c.realStock} u.`
              : `Accessoire universel en stock réel (${c.realStock} u.).`,
          })),
        });
        return;
      }

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const response = await ai.models.generateContent({
          model: modelName,
          contents: `Pour le véhicule ${target.name.fr} (${target.sku}, homologation : ${target.homologation.fr}, tension/puissance : ${target.highlights.power.fr}), sélectionne et justifie brièvement les accessoires compatibles STRICTEMENT parmi cette liste JSON réelle (ne jamais inventer de prix, de stock ni de certificat COC) : ${JSON.stringify(
            candidates
          )}.`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sku: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                },
                required: ['sku', 'rationale'],
              },
            },
          },
        });
        const raw = JSON.parse((response.text || '[]').trim()) as Array<{
          sku: string;
          rationale: string;
        }>;
        const verified = raw
          .map((item) => {
            const match = candidates.find((c) => c.sku === item.sku);
            if (!match) return null;
            return { ...match, rationale: item.rationale };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        res.json({
          source: 'gemini-grounded',
          model: modelName,
          requiresHumanValidation: true,
          targetSku: target.sku,
          recommendations:
            verified.length > 0
              ? verified
              : candidates.map((c) => ({
                  ...c,
                  rationale: `Compatible · stock réel ${c.realStock} u.`,
                })),
        });
      } catch (err) {
        console.warn(
          '[AI Compat] Indisponibilité Gemini — repli déterministe:',
          err instanceof Error ? err.message : String(err)
        );
        res.json({
          source: 'deterministic-fallback',
          requiresHumanValidation: true,
          targetSku: target.sku,
          recommendations: candidates.map((c) => ({
            ...c,
            rationale: `Repli déterministe vérifié · stock réel ${c.realStock} u.`,
          })),
        });
      }
    }
  );
}
