import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { OrderRecord, Product, StoreSettings } from '../../src/types/store.ts';
import {
  verifyPayGateCallbackToken,
  verifyPayGateRsaSignature,
} from './adapters/paygateAdapter.ts';
import { listGatewayDescriptors } from './adapters/registry.ts';
import {
  acknowledgeRiskFlag,
  confirmBankTransferByAdmin,
  confirmCryptoByAdmin,
  confirmTransactionServerSide,
  createRefund,
  deleteGatewayConfig,
  findGatewayByProvider,
  findTransactionByIdOrOrder,
  getAdminOverview,
  getGatewayDecryptedSecrets,
  getPublicActiveMethods,
  getPublicBankDetails,
  initiatePayment,
  listMaskedGateways,
  markAllNotificationsRead,
  recordWebhookAudit,
  runAutoReconciliation,
  runSandboxSelfTest,
  submitBankTransferProof,
  submitCryptoTxHash,
  testGatewayConnection,
  togglePaymentMethod,
  updateHubSettings,
  updateReconciliationManual,
  upsertGatewayConfig,
  verifyOrderReturnStatus,
} from './paymentStore.ts';
import type { GatewayEnvironment, GatewayProviderId } from './types.ts';
import { pushOrderToSupabase } from '../supabaseSync.ts';

interface MountPaymentRoutesContext {
  app: Express;
  requireAdmin: (req: Request, res: Response, next: NextFunction) => void;
  getLiveOrders: () => OrderRecord[];
  getLiveProducts: () => Product[];
  getLiveSettings: () => StoreSettings;
  persistStoreState: () => Promise<void>;
  onPaymentCreatedItems?: (
    orderNumber: string,
    items: { sku: string; quantity: number }[]
  ) => Promise<void>;
  port: number;
}

function resolveRequestAppBaseUrl(req: Request, port: number): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${port}`;
  return `${proto}://${host}`;
}

function verifyStripeSignatureHeader(
  rawBody: Buffer | undefined,
  sigHeader: string | undefined,
  webhookSecret: string
): boolean {
  if (!rawBody || !sigHeader || !webhookSecret) return false;
  const parts = sigHeader.split(',').map((s) => s.trim());
  const tPart = parts.find((p) => p.startsWith('t='));
  const v1Parts = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!tPart || v1Parts.length === 0) return false;
  const timestamp = tPart.slice(2);
  const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload, 'utf8')
    .digest('hex');

  return v1Parts.some((sig) => {
    try {
      return crypto.timingSafeEqual(
        Buffer.from(sig, 'hex'),
        Buffer.from(expected, 'hex')
      );
    } catch {
      return false;
    }
  });
}

export function mountPaymentHubRoutes(ctx: MountPaymentRoutesContext): void {
  const {
    app,
    requireAdmin,
    getLiveOrders,
    getLiveProducts,
    getLiveSettings,
    persistStoreState,
    onPaymentCreatedItems,
    port,
  } = ctx;

  // 1. Public Active Methods (strictly filtered by active, valid gateway configs, ZERO secrets)
  app.get('/api/payments/public-methods', async (_req: Request, res: Response) => {
    const methods = await getPublicActiveMethods();
    const bankDetails = getPublicBankDetails();
    res.json({ methods, bankDetails });
  });

  // 2. Unified Idempotent Payment Initiation
  app.post('/api/payments/initiate', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as {
        idempotencyKey?: string;
        orderNumber?: string;
        gatewayId?: string;
        methodCode?: string;
        amountEur?: number;
        amountCurrency?: number;
        currency?: 'EUR' | 'USD' | 'GBP' | 'CHF';
        paymentPlan?: 'full' | 'deposit30';
        customerEmail?: string;
        customerName?: string;
        countryCode?: string;
        items?: { sku: string; quantity: number }[];
      };

      if (
        !body.orderNumber ||
        !body.methodCode ||
        !(Number(body.amountEur) > 0) ||
        !body.customerEmail
      ) {
        res.status(400).json({
          error: 'Paramètres de paiement invalides (commande, méthode, montant ou e-mail manquant).',
        });
        return;
      }

      const result = await initiatePayment({
        idempotencyKey: body.idempotencyKey,
        orderNumber: String(body.orderNumber).trim(),
        gatewayId: body.gatewayId,
        methodCode: String(body.methodCode).trim(),
        amountEur: Number(body.amountEur),
        amountCurrency: Number(body.amountCurrency || body.amountEur),
        currency: body.currency || 'EUR',
        paymentPlan: body.paymentPlan === 'deposit30' ? 'deposit30' : 'full',
        customerEmail: String(body.customerEmail).trim(),
        customerName: String(body.customerName || 'Client').trim(),
        countryCode: String(body.countryCode || 'FR').trim(),
        appBaseUrl: resolveRequestAppBaseUrl(req, port),
        items: body.items,
        liveProducts: getLiveProducts(),
        liveSettings: getLiveSettings(),
      });

      if (
        !result.deduplicated &&
        onPaymentCreatedItems &&
        Array.isArray(body.items) &&
        body.items.length > 0 &&
        ['pending', 'initiated', 'confirmed'].includes(result.transaction.status)
      ) {
        await onPaymentCreatedItems(
          result.transaction.orderNumber,
          body.items.map((item) => ({
            sku: String(item.sku || '').trim(),
            quantity: Math.max(1, Number(item.quantity) || 1),
          }))
        );
      }

      res.status(201).json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erreur initiation paiement.';
      res.status(400).json({ error: message });
    }
  });

  // 3. Authoritative Return URL Verification (never trust query param status=paid alone)
  app.get('/api/payments/verify/:orderNumber', async (req: Request, res: Response) => {
    const orderNumber = String(req.params.orderNumber || '').trim();
    if (!orderNumber) {
      res.status(400).json({ error: 'Numéro de commande requis.' });
      return;
    }
    const status = await verifyOrderReturnStatus(
      orderNumber,
      getLiveOrders(),
      persistStoreState
    );
    res.json(status);
  });

  // 4. Customer Bank Transfer Proof Submission (keeps status 'pending' until verified!)
  app.post(
    '/api/payments/bank-transfer/submit-proof',
    async (req: Request, res: Response) => {
      try {
        const body = (req.body || {}) as {
          orderNumber?: string;
          transferRef?: string;
          proofNote?: string;
        };
        if (!body.orderNumber) {
          res.status(400).json({ error: 'Numéro de commande requis.' });
          return;
        }
        const tx = await submitBankTransferProof(
          body.orderNumber.trim(),
          body.transferRef || '',
          body.proofNote || ''
        );
        res.json({ transaction: tx });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erreur soumission justificatif.',
        });
      }
    }
  );

  // 5. Customer Crypto TxID Submission (keeps status 'pending' until verified!)
  app.post('/api/payments/crypto/submit-tx', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as { orderNumber?: string; txHash?: string };
      if (!body.orderNumber || !body.txHash) {
        res.status(400).json({ error: 'Numéro de commande et TxID requis.' });
        return;
      }
      const tx = await submitCryptoTxHash(
        body.orderNumber.trim(),
        body.txHash.trim()
      );
      res.json({ transaction: tx });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Erreur soumission TxID.',
      });
    }
  });

  // 6. PayGate.to Official Callback Webhook (RSA-2048 + optional constant-time secret token)
  const handlePayGateCallback = async (req: Request, res: Response) => {
    const rawQuery = req.originalUrl.includes('?')
      ? req.originalUrl.split('?')[1]
      : '';
    const sigHeader = req.headers['x-paygate-signature']
      ? String(req.headers['x-paygate-signature'])
      : undefined;
    const orderNumber = String(req.query.order || '').trim();
    const ipnToken = String(req.query.ipn_token || '').trim();
    const txidIn = String(req.query.txid_in || '').trim();
    const valueCoinRaw = req.query.value_coin;
    const valueCoin = valueCoinRaw !== undefined ? Number(valueCoinRaw) : NaN;
    const providedToken = String(req.query.token || '').trim();

    const paygateGw = findGatewayByProvider('paygate');
    const paygateSecrets = paygateGw
      ? await getGatewayDecryptedSecrets(paygateGw)
      : {};
    const expectedApiBase = paygateGw?.publicConfig?.apiBaseUrl;

    const signatureValid = await verifyPayGateRsaSignature(
      rawQuery,
      sigHeader,
      undefined,
      expectedApiBase
    );
    const tokenValid = verifyPayGateCallbackToken(
      providedToken,
      paygateSecrets.customCallbackSecret
    );

    if (!signatureValid || !tokenValid) {
      await recordWebhookAudit({
        providerId: 'paygate',
        orderNumber: orderNumber || undefined,
        signatureValid: false,
        httpStatus: 401,
        summary: !signatureValid
          ? 'Rejet callback PayGate.to : signature RSA X-PayGate-Signature invalide ou absente.'
          : 'Rejet callback PayGate.to : jeton secret de callback invalide ou absent.',
        rawParamsMasked: {
          hasToken: providedToken ? 'yes' : 'no',
          hasSig: sigHeader ? 'yes' : 'no',
        },
        rawParams: {},
      });
      res.status(401).json({
        error: !signatureValid
          ? 'Invalid PayGate RSA signature'
          : 'Invalid callback secret token',
      });
      return;
    }

    if (valueCoinRaw !== undefined && (!Number.isFinite(valueCoin) || valueCoin <= 0)) {
      await recordWebhookAudit({
        providerId: 'paygate',
        orderNumber: orderNumber || undefined,
        signatureValid: true,
        httpStatus: 400,
        summary: `Rejet callback PayGate.to : montant value_coin invalide (${String(valueCoinRaw)}).`,
        rawParamsMasked: { hasToken: providedToken ? 'yes' : 'no' },
        rawParams: {},
      });
      res.status(400).json({ error: 'Invalid payment amount' });
      return;
    }

    const tx = findTransactionByIdOrOrder(ipnToken || orderNumber);
    if (!tx) {
      await recordWebhookAudit({
        providerId: 'paygate',
        orderNumber: orderNumber || undefined,
        signatureValid: true,
        httpStatus: 404,
        summary: 'Callback PayGate.to vérifié mais transaction introuvable.',
        rawParamsMasked: { orderNumber },
        rawParams: {},
      });
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }

    const updated = await confirmTransactionServerSide({
      transactionId: tx.id,
      providerId: 'paygate',
      confirmedAmountEur: tx.amountEur,
      source: 'webhook',
      note: `Callback PayGate.to vérifié RSA-2048${
        paygateSecrets.customCallbackSecret ? ' + jeton secret' : ''
      } (txid_in: ${txidIn || 'N/A'}, value_coin: ${
        Number.isFinite(valueCoin) ? valueCoin : 'N/A'
      }).`,
      liveOrders: getLiveOrders(),
      onOrderPersisted: persistStoreState,
    });

    await recordWebhookAudit({
      providerId: 'paygate',
      transactionId: updated?.id,
      orderNumber: tx.orderNumber,
      signatureValid: true,
      httpStatus: 200,
      summary: `Callback PayGate.to confirmé (${tx.orderNumber}).`,
      rawParamsMasked: {
        orderNumber: tx.orderNumber,
        valueCoin: Number.isFinite(valueCoin) ? String(valueCoin) : '0',
      },
      rawParams: {},
    });

    res.status(200).send('ok');
  };

  app.get('/api/payments/webhooks/paygate', handlePayGateCallback);
  app.get('/api/checkout/callback', handlePayGateCallback);

  // 7. Stripe Webhook (HMAC-SHA256 verification when webhookSecret configured)
  app.post('/api/payments/webhooks/stripe', async (req: Request, res: Response) => {
    const gw = findGatewayByProvider('stripe');
    const secrets = gw ? await getGatewayDecryptedSecrets(gw) : {};
    const webhookSecret = (secrets.webhookSecret || process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    const sigHeader = req.headers['stripe-signature']
      ? String(req.headers['stripe-signature'])
      : undefined;
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;

    if (webhookSecret) {
      const okSig = verifyStripeSignatureHeader(rawBody, sigHeader, webhookSecret);
      if (!okSig) {
        await recordWebhookAudit({
          providerId: 'stripe',
          signatureValid: false,
          httpStatus: 401,
          summary: 'Signature Stripe-Signature invalide.',
          rawParamsMasked: {},
          rawParams: {},
        });
        res.status(401).json({ error: 'Invalid Stripe signature' });
        return;
      }
    } else if (!sigHeader) {
      await recordWebhookAudit({
        providerId: 'stripe',
        signatureValid: false,
        httpStatus: 401,
        summary: 'En-tête Stripe-Signature manquant et aucun webhookSecret configuré.',
        rawParamsMasked: {},
        rawParams: {},
      });
      res.status(401).json({ error: 'Stripe webhook secret or signature required' });
      return;
    }

    const event = (req.body || {}) as {
      type?: string;
      data?: {
        object?: {
          id?: string;
          amount_total?: number;
          metadata?: { orderNumber?: string };
        };
      };
    };
    const sessionId = event.data?.object?.id || '';
    const metaOrderNumber = event.data?.object?.metadata?.orderNumber || '';
    const tx =
      (sessionId ? findTransactionByIdOrOrder(sessionId) : undefined) ||
      (metaOrderNumber ? findTransactionByIdOrOrder(metaOrderNumber) : undefined);

    if (event.type === 'checkout.session.completed' && tx) {
      await confirmTransactionServerSide({
        transactionId: tx.id,
        providerId: 'stripe',
        confirmedAmountEur: event.data?.object?.amount_total
          ? event.data.object.amount_total / 100
          : tx.amountEur,
        source: 'webhook',
        note: `Webhook Stripe ${event.type} vérifié.`,
        liveOrders: getLiveOrders(),
        onOrderPersisted: persistStoreState,
      });
    } else if (
      event.type === 'checkout.session.completed' &&
      !tx &&
      metaOrderNumber
    ) {
      const legacyOrder = getLiveOrders().find(
        (o) => o.orderNumber === metaOrderNumber
      );
      if (legacyOrder) {
        legacyOrder.paymentStatus =
          legacyOrder.paymentPlan === 'deposit30'
            ? 'Acompte payé'
            : 'Payé intégralement';
        const paidAmt = event.data?.object?.amount_total
          ? Number((event.data.object.amount_total / 100).toFixed(2))
          : legacyOrder.grandTotalEur;
        legacyOrder.paidNowEur = paidAmt;
        legacyOrder.balanceOnDeliveryEur = Number(
          Math.max(0, legacyOrder.grandTotalEur - paidAmt).toFixed(2)
        );
        await persistStoreState();
        await pushOrderToSupabase(legacyOrder);
      }
    }

    await recordWebhookAudit({
      providerId: 'stripe',
      transactionId: tx?.id,
      orderNumber: tx?.orderNumber || metaOrderNumber || undefined,
      signatureValid: Boolean(webhookSecret),
      httpStatus: 200,
      summary: `Événement Stripe reçu : ${event.type || 'unknown'}`,
      rawParamsMasked: { type: String(event.type || ''), sessionId },
    });
    res.json({ received: true });
  });

  // 8. Mollie Webhook (Official pattern: re-fetch GET /v2/payments/{id} server-side)
  app.post('/api/payments/webhooks/mollie', async (req: Request, res: Response) => {
    const paymentId = String((req.body as { id?: string })?.id || '').trim();
    if (!paymentId) {
      res.status(400).json({ error: 'Missing Mollie payment id' });
      return;
    }
    const gw = findGatewayByProvider('mollie');
    const secrets = gw ? await getGatewayDecryptedSecrets(gw) : {};
    const apiKey = (secrets.apiKey || process.env.MOLLIE_API_KEY || '').trim();
    if (!apiKey) {
      res.status(503).json({ error: 'Mollie API key not configured' });
      return;
    }

    try {
      const mRes = await fetch(
        `https://api.mollie.com/v2/payments/${encodeURIComponent(paymentId)}`,
        { headers: { Authorization: `Bearer ${apiKey}` } }
      );
      const mData = (await mRes.json()) as {
        id?: string;
        status?: string;
        amount?: { value?: string };
        metadata?: { orderNumber?: string };
      };
      const tx = findTransactionByIdOrOrder(
        mData.id || mData.metadata?.orderNumber || paymentId
      );
      if (mRes.ok && mData.status === 'paid' && tx) {
        await confirmTransactionServerSide({
          transactionId: tx.id,
          providerId: 'mollie',
          confirmedAmountEur: Number(mData.amount?.value || tx.amountEur),
          source: 'webhook',
          note: `Webhook Mollie vérifié par API GET /v2/payments/${paymentId}.`,
          liveOrders: getLiveOrders(),
          onOrderPersisted: persistStoreState,
        });
      }
      await recordWebhookAudit({
        providerId: 'mollie',
        transactionId: tx?.id,
        orderNumber: tx?.orderNumber,
        signatureValid: mRes.ok,
        httpStatus: mRes.ok ? 200 : 400,
        summary: `Mollie webhook id=${paymentId}, status=${mData.status || 'unknown'}`,
        rawParamsMasked: { id: paymentId, status: String(mData.status || '') },
      });
      res.status(200).send('ok');
    } catch {
      res.status(502).json({ error: 'Mollie verification error' });
    }
  });

  // 8b. NOWPayments IPN Webhook (HMAC-SHA512 over sorted JSON keys, strict usdcmatic USDC Polygon)
  app.post('/api/payments/webhooks/nowpayments', async (req: Request, res: Response) => {
    const gw = findGatewayByProvider('nowpayments');
    const secrets = gw ? await getGatewayDecryptedSecrets(gw) : {};
    const ipnSecret = (secrets.ipnSecret || '').trim();
    const sigHeader = req.headers['x-nowpayments-sig']
      ? String(req.headers['x-nowpayments-sig']).trim().toLowerCase()
      : '';
    const payload = (req.body || {}) as Record<string, unknown>;

    const sortKeysDeep = (obj: unknown): unknown => {
      if (Array.isArray(obj)) return obj.map(sortKeysDeep);
      if (obj && typeof obj === 'object') {
        const sorted: Record<string, unknown> = {};
        Object.keys(obj as Record<string, unknown>)
          .sort()
          .forEach((k) => {
            sorted[k] = sortKeysDeep((obj as Record<string, unknown>)[k]);
          });
        return sorted;
      }
      return obj;
    };

    let signatureValid = false;
    if (ipnSecret && sigHeader) {
      const expected = crypto
        .createHmac('sha512', ipnSecret)
        .update(JSON.stringify(sortKeysDeep(payload)))
        .digest('hex')
        .toLowerCase();
      try {
        signatureValid = crypto.timingSafeEqual(
          Buffer.from(sigHeader, 'hex'),
          Buffer.from(expected, 'hex')
        );
      } catch {
        signatureValid = false;
      }
    }

    const orderNumber = String(payload.order_id || '').trim();
    const paymentId = String(payload.payment_id || '').trim();
    const payCurrency = String(payload.pay_currency || '').toLowerCase();
    const paymentStatus = String(payload.payment_status || '').toLowerCase();

    if (ipnSecret && !signatureValid) {
      await recordWebhookAudit({
        providerId: 'nowpayments',
        orderNumber: orderNumber || undefined,
        signatureValid: false,
        httpStatus: 401,
        summary: 'Rejet IPN NOWPayments : signature HMAC-SHA512 invalide.',
        rawParamsMasked: { paymentId, paymentStatus },
      });
      res.status(401).json({ error: 'Invalid NOWPayments signature' });
      return;
    }

    if (payCurrency && payCurrency !== 'usdcmatic') {
      await recordWebhookAudit({
        providerId: 'nowpayments',
        orderNumber: orderNumber || undefined,
        signatureValid,
        httpStatus: 422,
        summary: `Devise rejetée sur NOWPayments (${payCurrency}) : seul usdcmatic (USDC Polygon) est accepté.`,
        rawParamsMasked: { paymentId, payCurrency, paymentStatus },
      });
      res.status(422).json({ error: 'Only USDC Polygon (usdcmatic) is accepted' });
      return;
    }

    const tx = findTransactionByIdOrOrder(paymentId || orderNumber);
    if (tx && (paymentStatus === 'finished' || paymentStatus === 'confirmed')) {
      await confirmTransactionServerSide({
        transactionId: tx.id,
        providerId: 'nowpayments',
        confirmedAmountEur: Number(payload.price_amount || tx.amountEur),
        source: 'webhook',
        note: `IPN NOWPayments vérifié (${paymentStatus}, usdcmatic · USDC Polygon).`,
        liveOrders: getLiveOrders(),
        onOrderPersisted: persistStoreState,
      });
    }

    await recordWebhookAudit({
      providerId: 'nowpayments',
      transactionId: tx?.id,
      orderNumber: tx?.orderNumber || orderNumber || undefined,
      signatureValid: ipnSecret ? signatureValid : Boolean(tx),
      httpStatus: 200,
      summary: `IPN NOWPayments reçu (${paymentStatus || 'unknown'} · ${payCurrency || 'usdcmatic'}).`,
      rawParamsMasked: { paymentId, paymentStatus, payCurrency },
    });
    res.json({ received: true });
  });

  // 9. Admin Payment Hub Overview & CRUD Endpoints
  app.get('/api/admin/payments/overview', requireAdmin, async (_req: Request, res: Response) => {
    const overview = await getAdminOverview(getLiveOrders());
    res.json(overview);
  });

  app.get('/api/admin/payments/gateways', requireAdmin, async (_req: Request, res: Response) => {
    const gateways = await listMaskedGateways();
    res.json({ gateways, descriptors: listGatewayDescriptors() });
  });

  app.post('/api/admin/payments/gateways', requireAdmin, async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as {
        providerId: GatewayProviderId;
        displayName?: string;
        environment?: GatewayEnvironment;
        enabled?: boolean;
        publicConfig?: Record<string, string>;
        secretsToSet?: Record<string, string>;
      };
      const result = await upsertGatewayConfig(body);
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Erreur création passerelle.',
      });
    }
  });

  app.patch(
    '/api/admin/payments/gateways/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const body = (req.body || {}) as {
          providerId: GatewayProviderId;
          displayName?: string;
          environment?: GatewayEnvironment;
          enabled?: boolean;
          publicConfig?: Record<string, string>;
          secretsToSet?: Record<string, string>;
          secretKeysToRemove?: string[];
        };
        const result = await upsertGatewayConfig({
          ...body,
          id: req.params.id,
        });
        res.json(result);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erreur mise à jour passerelle.',
        });
      }
    }
  );

  app.delete(
    '/api/admin/payments/gateways/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const out = await deleteGatewayConfig(req.params.id);
      if (!out.deleted) {
        res.status(404).json({ error: 'Passerelle introuvable.' });
        return;
      }
      res.json(out);
    }
  );

  app.post(
    '/api/admin/payments/gateways/:id/test',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const out = await testGatewayConnection(req.params.id);
        res.json(out);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erreur test passerelle.',
        });
      }
    }
  );

  app.patch(
    '/api/admin/payments/methods/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const { enabled } = (req.body || {}) as { enabled?: boolean };
        const method = await togglePaymentMethod(req.params.id, Boolean(enabled));
        res.json({ method });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erreur activation méthode.',
        });
      }
    }
  );

  app.post(
    '/api/admin/payments/transactions/:id/verify',
    requireAdmin,
    async (req: Request, res: Response) => {
      const tx = findTransactionByIdOrOrder(req.params.id);
      if (!tx) {
        res.status(404).json({ error: 'Transaction introuvable.' });
        return;
      }
      const status = await verifyOrderReturnStatus(
        tx.orderNumber,
        getLiveOrders(),
        persistStoreState
      );
      res.json(status);
    }
  );

  app.post(
    '/api/admin/payments/transactions/:id/refund',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const body = (req.body || {}) as { amountEur?: number; reason?: string };
        const out = await createRefund({
          transactionId: req.params.id,
          amountEur: Number(body.amountEur || 0),
          reason: String(body.reason || 'Remboursement administrateur'),
        });
        res.json(out);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erreur remboursement.',
        });
      }
    }
  );

  app.post(
    '/api/admin/payments/bank-transfers/:id/confirm',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const { note } = (req.body || {}) as { note?: string };
        const tx = await confirmBankTransferByAdmin(
          req.params.id,
          note || '',
          getLiveOrders(),
          persistStoreState
        );
        res.json({ transaction: tx });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erreur confirmation virement.',
        });
      }
    }
  );

  app.post(
    '/api/admin/payments/crypto/:id/confirm',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const { txHash, confirmations } = (req.body || {}) as {
          txHash?: string;
          confirmations?: number;
        };
        const tx = await confirmCryptoByAdmin(
          req.params.id,
          txHash || '',
          Number(confirmations || 12),
          getLiveOrders(),
          persistStoreState
        );
        res.json({ transaction: tx });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erreur confirmation crypto.',
        });
      }
    }
  );

  app.post(
    '/api/admin/payments/reconciliation/auto',
    requireAdmin,
    async (_req: Request, res: Response) => {
      const out = await runAutoReconciliation();
      res.json(out);
    }
  );

  app.post(
    '/api/admin/payments/reconciliation/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const body = (req.body || {}) as {
          status: 'matched' | 'unmatched' | 'discrepancy' | 'pending_settlement';
          confirmedAmountEur?: number | null;
          note?: string;
        };
        const rec = await updateReconciliationManual(
          req.params.id,
          body.status,
          body.confirmedAmountEur ?? null,
          body.note || ''
        );
        res.json({ reconciliation: rec });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erreur réconciliation.',
        });
      }
    }
  );

  app.patch(
    '/api/admin/payments/risk-flags/:id/ack',
    requireAdmin,
    async (req: Request, res: Response) => {
      await acknowledgeRiskFlag(req.params.id);
      res.json({ ok: true });
    }
  );

  app.patch(
    '/api/admin/payments/notifications/ack',
    requireAdmin,
    async (_req: Request, res: Response) => {
      await markAllNotificationsRead();
      res.json({ ok: true });
    }
  );

  app.put(
    '/api/admin/payments/settings',
    requireAdmin,
    async (req: Request, res: Response) => {
      const updated = await updateHubSettings(req.body || {});
      res.json({ settings: updated });
    }
  );

  app.post(
    '/api/admin/payments/sandbox-self-test',
    requireAdmin,
    async (_req: Request, res: Response) => {
      const report = await runSandboxSelfTest();
      res.json(report);
    }
  );
}
