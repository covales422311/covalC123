import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  EmailTemplateConfig,
  EmailTemplateKey,
  OrderRecord,
  Product,
  SeasonalCampaign,
  StoreSettings,
} from '../src/types/store.ts';
import { buildDefaultAutoCampaign } from '../src/utils/seasonalCampaigns.ts';
import { resolveServerDataDir } from './dataDir.ts';
import {
  getSupabasePublicClient,
  getSupabaseServiceClient,
  type SupabaseSyncResult,
} from './supabaseSync.ts';

const DATA_DIR = resolveServerDataDir();
const CAMPAIGNS_EMAILS_FILE = path.join(DATA_DIR, 'campaigns-emails-state.json');

export interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  status: 'pending' | 'confirmed';
  token: string;
  source: 'footer' | 'checkout' | 'admin';
  subscribedAt: string;
  confirmedAt?: string;
}

interface CampaignsAndEmailsDiskState {
  campaigns: SeasonalCampaign[];
  templates: EmailTemplateConfig[];
  subscribers: NewsletterSubscriberRecord[];
}

export const DEFAULT_WITHDRAWAL_LEGAL_TEXT = `INFORMATIONS LÉGALES & DROIT DE RÉTRACTATION

Droit de rétractation :
Vous avez le droit de vous rétracter du présent contrat sans donner de motif dans un délai de trente (30) jours. Le délai de rétractation expire trente jours après le jour où vous-même, ou un tiers autre que le transporteur et désigné par vous, prend physiquement possession du dernier bien. Pour exercer le droit de rétractation, vous devez nous notifier votre décision de rétractation au moyen d’une déclaration dénuée d’ambiguïté (par exemple, lettre envoyée par la poste ou courrier électronique à {{supportEmail}}).

Conséquences de la rétractation :
En cas de rétractation de votre part du présent contrat, nous vous rembourserons tous les paiements reçus de vous, y compris les frais de livraison (à l’exception des frais supplémentaires découlant du fait que vous avez choisi, le cas échéant, un mode de livraison autre que le mode moins coûteux de livraison standard proposé par nous) sans retard excessif et, en tout état de cause, au plus tard quatorze jours à compter du jour où nous sommes informés de votre décision de rétractation.

Formulaire de rétractation type :
À l’attention de {{companyName}}, {{hqAddress}} — E-mail : {{supportEmail}}. Je/nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la vente du bien ci-dessous : Commandé le {{orderDate}} / Reçu le (...), Commande n° {{orderNumber}}, Nom du consommateur : {{customerName}}, Adresse : {{shippingAddress}}.

Exceptions au droit de rétractation :
Le droit de rétractation ne s’applique pas aux biens confectionnés selon les spécifications du consommateur ou nettement personnalisés, ni aux biens descellés pour des raisons d’hygiène ou de sécurité.`;

export function buildDefaultEmailTemplates(
  settings?: StoreSettings
): EmailTemplateConfig[] {
  const company = settings?.legal?.companyName || 'LIBERTY SPORT';
  const supportEmail = settings?.legal?.email || 'contact@libertysport-veloce.com';
  const hqAddress =
    settings?.legal?.hqAddress ||
    'ZA Parc Économique du Giessen, 67730 Châtenois / Sélestat, France';
  const siret = settings?.legal?.siret || 'SIRET 529 884 120 00028';
  const legalFooter = `${company} · ${hqAddress} · ${siret} · Contact : ${supportEmail}`;

  return [
    {
      templateKey: 'order_ack',
      label: 'Accusé de réception de commande',
      subject: '{{companyName}} · Accusé de réception - Commande {{orderNumber}}',
      bodyHtml: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;color:#0f172a;background:#ffffff;">
  <div style="background:#ffffff;padding:24px 28px 16px;border-bottom:3px solid #003314;text-align:center;">
    {{logoHtml}}
    <div style="margin-top:12px;font-size:13px;font-weight:800;letter-spacing:0.14em;color:#003314;text-transform:uppercase;">ACCUSÉ DE RÉCEPTION</div>
  </div>
  <div style="padding:26px 28px;font-size:14px;line-height:1.6;">
    <p style="margin-top:0;">Bonjour <strong>{{firstName}}</strong>,</p>
    <p>Merci beaucoup pour votre commande chez <strong>{{companyName}}</strong> ! Nous avons bien enregistré votre dossier et préparons l’expédition depuis nos entrepôts ou ceux de notre partenaire fabricant.</p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px 18px;margin:18px 0;font-size:13px;">
      <div><strong>Numéro de commande :</strong> {{orderNumber}}</div>
      <div><strong>Date :</strong> {{orderDate}}</div>
      <div><strong>Statut paiement :</strong> {{paymentStatus}} ({{paymentMethod}})</div>
      <div><strong>Délai de livraison estimé :</strong> {{deliveryEstimate}}</div>
      <div style="margin-top:6px;"><strong>Adresse de livraison :</strong> {{shippingAddress}}</div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin:18px 0;font-size:13px;">
      <thead>
        <tr style="background:#f1f5f9;text-align:left;">
          <th style="padding:10px;border-bottom:1px solid #cbd5e1;">Produit</th>
          <th style="padding:10px;border-bottom:1px solid #cbd5e1;text-align:right;">Total TTC</th>
        </tr>
      </thead>
      <tbody>
        {{itemsRowsHtml}}
      </tbody>
    </table>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 18px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Valeur des marchandises (TVA incluse) :</span> <strong>{{itemsTotalTtc}}</strong></div>
      {{bulkyRowHtml}}
      {{discountRowHtml}}
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Frais d’expédition :</span> <strong>{{shippingFee}}</strong></div>
      <div style="display:flex;justify-content:space-between;font-size:15px;color:#003314;margin-top:8px;padding-top:8px;border-top:1px solid #86efac;"><span><strong>Montant total TVA incluse :</strong></span> <strong>{{grandTotalTtc}}</strong></div>
    </div>
    <div style="text-align:center;margin:26px 0;">
      <a href="{{orderTrackingUrl}}" style="display:inline-block;background:#003314;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;letter-spacing:0.06em;padding:14px 28px;border-radius:8px;text-transform:uppercase;">SUIVRE VOTRE COMMANDE</a>
    </div>
    <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;"/>
    <div style="font-size:11px;line-height:1.55;color:#475569;background:#f8fafc;padding:14px 16px;border-radius:8px;border:1px solid #e2e8f0;">
      {{legalNoticeHtml}}
    </div>
  </div>
</div>`,
      legalFooterHtml: legalFooter,
      legalNoticeText: DEFAULT_WITHDRAWAL_LEGAL_TEXT,
    },
    {
      templateKey: 'bank_transfer',
      label: 'Instructions Virement Bancaire',
      subject: 'Coordonnées bancaires - Votre numéro de commande {{orderNumber}}',
      bodyHtml: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;color:#0f172a;background:#ffffff;">
  <div style="background:#ffffff;padding:24px 28px 16px;border-bottom:3px solid #003314;text-align:center;">
    {{logoHtml}}
    <div style="margin-top:12px;font-size:13px;font-weight:800;letter-spacing:0.14em;color:#003314;text-transform:uppercase;">COORDONNÉES BANCAIRES · COMMANDE {{orderNumber}}</div>
  </div>
  <div style="padding:26px 28px;font-size:14px;line-height:1.6;">
    <p style="margin-top:0;">Bonjour <strong>{{firstName}}</strong>,</p>
    <p>Nous avons bien réservé vos articles pour la commande <strong>{{orderNumber}}</strong> d’un montant total de <strong>{{grandTotalTtc}}</strong>.</p>
    <p>Afin de déclencher l’expédition, veuillez effectuer un virement SEPA sans frais vers le compte ci-dessous en indiquant impérativement votre numéro de commande <strong>{{orderNumber}}</strong> en libellé / motif de virement :</p>
    <div style="background:#f8fafc;border:2px solid #003314;border-radius:10px;padding:18px 20px;margin:18px 0;font-size:13px;">
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:5px 0;color:#475569;width:170px;"><strong>Titulaire du compte :</strong></td><td style="padding:5px 0;font-weight:700;">{{bankHolder}}</td></tr>
        <tr><td style="padding:5px 0;color:#475569;"><strong>IBAN :</strong></td><td style="padding:5px 0;font-family:monospace;font-weight:700;font-size:14px;">{{bankIban}}</td></tr>
        <tr><td style="padding:5px 0;color:#475569;"><strong>BIC / SWIFT :</strong></td><td style="padding:5px 0;font-family:monospace;font-weight:700;">{{bankBic}}</td></tr>
        <tr><td style="padding:5px 0;color:#475569;"><strong>Numéro de compte :</strong></td><td style="padding:5px 0;font-family:monospace;">{{bankAccountNumber}}</td></tr>
        <tr><td style="padding:5px 0;color:#475569;"><strong>Code bancaire :</strong></td><td style="padding:5px 0;font-family:monospace;">{{bankCode}}</td></tr>
        <tr><td style="padding:5px 0;color:#475569;"><strong>Banque :</strong></td><td style="padding:5px 0;">{{bankName}}</td></tr>
        <tr><td style="padding:5px 0;color:#475569;"><strong>Montant à régler :</strong></td><td style="padding:5px 0;font-weight:800;color:#003314;">{{amountDueNow}}</td></tr>
      </table>
    </div>
    <p style="font-size:13px;color:#475569;">Votre commande reste réservée pendant 5 jours ouvrés. Dès réception des fonds sur notre compte (24–48h ouvrées), vous recevrez un avis d’expédition avec votre lien de suivi transporteur.</p>
    <div style="margin-top:20px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
      {{legalFooterHtml}}
    </div>
  </div>
</div>`,
      legalFooterHtml: legalFooter,
      bankHolder: `${company} SAS`,
      bankIban: 'FR76 3000 4000 1200 0123 4567 890',
      bankBic: 'BNPAFRPPXXX',
      bankAccountNumber: '00012345678',
      bankCode: '30004',
      bankName: 'BNP Paribas Alsace Entreprises',
    },
    {
      templateKey: 'newsletter_optin',
      label: 'Confirmation Newsletter (Double Opt-in)',
      subject: 'On y est presque ! Confirmez votre abonnement svp !',
      bodyHtml: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;color:#0f172a;background:#ffffff;">
  <div style="background:#ffffff;padding:24px 28px 16px;border-bottom:3px solid #003314;text-align:center;">
    {{logoHtml}}
  </div>
  <div style="padding:28px;font-size:14px;line-height:1.65;text-align:center;">
    <h2 style="margin:0 0 12px;font-size:20px;color:#003314;">On y est presque !</h2>
    <p style="color:#334155;">Cliquez sur le bouton ci-dessous pour confirmer votre inscription à la newsletter <strong>{{companyName}}</strong> et recevoir nos offres saisonnières, codes promo et nouveautés mobilité électrique.</p>
    <div style="margin:26px 0;">
      <a href="{{confirmUrl}}" style="display:inline-block;background:#003314;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:14px 30px;border-radius:8px;">Confirmer mon abonnement</a>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:24px 0;text-align:left;background:#f8fafc;padding:14px;border-radius:10px;border:1px solid #e2e8f0;font-size:12px;">
      <div><strong>Politique de retour sous 30 jours</strong><br/><span style="color:#64748b;">Achetez en toute sérénité avec retour simplifié.</span></div>
      <div><strong>Aide et conseils</strong><br/><span style="color:#64748b;">Notre atelier à votre écoute : {{supportEmail}}</span></div>
    </div>
    <p style="font-size:11px;color:#64748b;">Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail.</p>
  </div>
  <div style="background:#f8fafc;padding:14px 24px;text-align:center;font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;">
    {{legalFooterHtml}} · <a href="{{storeUrl}}" style="color:#003314;">Mentions légales & Confidentialité</a>
  </div>
</div>`,
      legalFooterHtml: legalFooter,
    },
  ];
}

let state: CampaignsAndEmailsDiskState = {
  campaigns: [],
  templates: buildDefaultEmailTemplates(),
  subscribers: [],
};

async function persistDiskState(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${CAMPAIGNS_EMAILS_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(state, null, 2), 'utf8');
  await fs.rename(tmp, CAMPAIGNS_EMAILS_FILE);
}

function mapSupabaseCampaignRow(row: Record<string, unknown>): SeasonalCampaign {
  return {
    id: String(row.id),
    title: String(row.title || ''),
    subtitle: String(row.subtitle || ''),
    seasonType: String(row.season_type || 'noel'),
    badgeText: String(row.badge_text || 'OFFRE SPÉCIALE'),
    promoCode: String(row.promo_code || ''),
    discountPercent: Number(row.discount_percent || 0),
    bannerImageUrl: String(row.banner_image_url || ''),
    bannerGradientFrom: String(row.banner_gradient_from || '#064e3b'),
    bannerGradientTo: String(row.banner_gradient_to || '#047857'),
    startDate: row.start_date ? String(row.start_date) : '',
    endDate: row.end_date ? String(row.end_date) : '',
    isActive: Boolean(row.is_active),
    promotedProductIds: Array.isArray(row.promoted_product_ids)
      ? row.promoted_product_ids.map(String)
      : [],
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapSupabaseTemplateRow(row: Record<string, unknown>): EmailTemplateConfig {
  return {
    templateKey: row.template_key as EmailTemplateKey,
    label:
      row.template_key === 'bank_transfer'
        ? 'Instructions Virement Bancaire'
        : row.template_key === 'newsletter_optin'
        ? 'Confirmation Newsletter (Double Opt-in)'
        : 'Accusé de réception de commande',
    subject: String(row.subject || ''),
    bodyHtml: String(row.body_html || ''),
    legalFooterHtml: String(row.legal_footer_html || ''),
    bankHolder: row.bank_holder ? String(row.bank_holder) : undefined,
    bankIban: row.bank_iban ? String(row.bank_iban) : undefined,
    bankBic: row.bank_bic ? String(row.bank_bic) : undefined,
    bankAccountNumber: row.bank_account_number
      ? String(row.bank_account_number)
      : undefined,
    bankCode: row.bank_code ? String(row.bank_code) : undefined,
    bankName: row.bank_name ? String(row.bank_name) : undefined,
    legalNoticeText: row.legal_notice_text
      ? String(row.legal_notice_text)
      : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

async function syncCampaignToSupabase(
  c: SeasonalCampaign
): Promise<SupabaseSyncResult> {
  const db = getSupabaseServiceClient() || getSupabasePublicClient();
  if (!db) return { ok: false, skipped: true };
  try {
    const { error } = await db.from('campagnes_saisonnieres').upsert({
      id: c.id,
      title: c.title,
      subtitle: c.subtitle,
      season_type: c.seasonType,
      badge_text: c.badgeText,
      promo_code: c.promoCode,
      discount_percent: c.discountPercent,
      banner_image_url: c.bannerImageUrl || null,
      banner_gradient_from: c.bannerGradientFrom,
      banner_gradient_to: c.bannerGradientTo,
      start_date: c.startDate || null,
      end_date: c.endDate || null,
      is_active: c.isActive,
      promoted_product_ids: c.promotedProductIds || [],
      updated_at: new Date().toISOString(),
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur Supabase campagne.',
    };
  }
}

async function deleteCampaignInSupabase(id: string): Promise<SupabaseSyncResult> {
  const db = getSupabaseServiceClient() || getSupabasePublicClient();
  if (!db) return { ok: false, skipped: true };
  try {
    const { error } = await db.from('campagnes_saisonnieres').delete().eq('id', id);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur suppression campagne Supabase.',
    };
  }
}

async function syncTemplateToSupabase(
  tpl: EmailTemplateConfig
): Promise<SupabaseSyncResult> {
  const db = getSupabaseServiceClient() || getSupabasePublicClient();
  if (!db) return { ok: false, skipped: true };
  try {
    const { error } = await db.from('email_templates').upsert(
      {
        template_key: tpl.templateKey,
        subject: tpl.subject,
        body_html: tpl.bodyHtml,
        legal_footer_html: tpl.legalFooterHtml,
        bank_holder: tpl.bankHolder || null,
        bank_iban: tpl.bankIban || null,
        bank_bic: tpl.bankBic || null,
        bank_account_number: tpl.bankAccountNumber || null,
        bank_code: tpl.bankCode || null,
        bank_name: tpl.bankName || null,
        legal_notice_text: tpl.legalNoticeText || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'template_key' }
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur Supabase modèle e-mail.',
    };
  }
}

async function syncSubscriberToSupabase(
  sub: NewsletterSubscriberRecord
): Promise<void> {
  const db = getSupabaseServiceClient();
  if (!db) return;
  try {
    await db.from('newsletter_subscribers').upsert(
      {
        id: sub.id,
        email: sub.email,
        status: sub.status,
        token: sub.token,
        source: sub.source,
        subscribed_at: sub.subscribedAt,
        confirmed_at: sub.confirmedAt || null,
      },
      { onConflict: 'email' }
    );
  } catch {
    // Non-blocking
  }
}

export async function initCampaignsAndEmails(
  settings: StoreSettings
): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const defaultTemplates = buildDefaultEmailTemplates(settings);

  try {
    const raw = await fs.readFile(CAMPAIGNS_EMAILS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CampaignsAndEmailsDiskState>;
    if (Array.isArray(parsed.campaigns)) state.campaigns = parsed.campaigns;
    if (Array.isArray(parsed.templates) && parsed.templates.length > 0) {
      // Ensure all 3 template keys exist and upgrade legacy bank_transfer header if needed
      state.templates = defaultTemplates.map((def) => {
        const found = parsed.templates!.find(
          (t) => t.templateKey === def.templateKey
        );
        if (!found) return def;
        const merged = { ...def, ...found };
        if (merged.templateKey === 'bank_transfer') {
          merged.bodyHtml = ensureBankTransferLogoHeader(merged.bodyHtml);
        }
        return merged;
      });
    } else {
      state.templates = defaultTemplates;
    }
    if (Array.isArray(parsed.subscribers)) {
      state.subscribers = parsed.subscribers;
    }
  } catch {
    state = {
      campaigns: [buildDefaultAutoCampaign()],
      templates: defaultTemplates,
      subscribers: [],
    };
    await persistDiskState();
  }

  // Pull Supabase campagnes_saisonnieres & email_templates if populated
  const db = getSupabaseServiceClient() || getSupabasePublicClient();
  if (db) {
    try {
      const { data: campData } = await db
        .from('campagnes_saisonnieres')
        .select('*')
        .order('created_at', { ascending: false });
      if (Array.isArray(campData) && campData.length > 0) {
        state.campaigns = campData.map((r) =>
          mapSupabaseCampaignRow(r as Record<string, unknown>)
        );
      } else if (state.campaigns.length > 0) {
        void syncCampaignToSupabase(state.campaigns[0]);
      }

      const { data: tplData } = await db.from('email_templates').select('*');
      if (Array.isArray(tplData) && tplData.length > 0) {
        const remoteMap = new Map<EmailTemplateKey, EmailTemplateConfig>();
        for (const r of tplData) {
          const mapped = mapSupabaseTemplateRow(r as Record<string, unknown>);
          if (mapped.templateKey === 'bank_transfer') {
            mapped.bodyHtml = ensureBankTransferLogoHeader(mapped.bodyHtml);
          }
          remoteMap.set(mapped.templateKey, mapped);
        }
        state.templates = defaultTemplates.map(
          (def) => remoteMap.get(def.templateKey) || def
        );
      }

      await persistDiskState();
    } catch {
      // Tables may not be created in Supabase yet; disk state remains authoritative
    }
  }
}

export function ensureBankTransferLogoHeader(bodyHtml: string): string {
  if (!bodyHtml || bodyHtml.includes('{{logoHtml}}') || /<img\b/i.test(bodyHtml)) {
    return bodyHtml;
  }
  const newHeader = `<div style="background:#ffffff;padding:24px 28px 16px;border-bottom:3px solid #003314;text-align:center;">\n    {{logoHtml}}\n    <div style="margin-top:12px;font-size:13px;font-weight:800;letter-spacing:0.14em;color:#003314;text-transform:uppercase;">COORDONNÉES BANCAIRES · COMMANDE {{orderNumber}}</div>\n  </div>`;
  const legacyHeaderRegex = /<div\b[^>]*background\s*:\s*#003314[^>]*>[\s\S]*?<\/div>\s*<\/div>/i;
  if (legacyHeaderRegex.test(bodyHtml)) {
    return bodyHtml.replace(legacyHeaderRegex, newHeader);
  }
  return `${newHeader}\n${bodyHtml}`;
}

export function listCampaigns(): SeasonalCampaign[] {
  return state.campaigns;
}

export async function upsertCampaign(
  input: Partial<SeasonalCampaign>
): Promise<{
  campaign: SeasonalCampaign;
  supabaseSynced: boolean;
  supabaseError?: string;
}> {
  const nowIso = new Date().toISOString();
  const id =
    input.id && input.id.trim()
      ? input.id.trim()
      : `camp-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;

  const existingIdx = state.campaigns.findIndex((c) => c.id === id);
  const base =
    existingIdx >= 0
      ? state.campaigns[existingIdx]
      : buildDefaultAutoCampaign();

  const saved: SeasonalCampaign = {
    id,
    title: String(input.title ?? base.title).trim(),
    subtitle: String(input.subtitle ?? base.subtitle).trim(),
    seasonType: String(input.seasonType ?? base.seasonType).trim(),
    badgeText: String(input.badgeText ?? base.badgeText).trim(),
    promoCode: String(input.promoCode ?? base.promoCode)
      .trim()
      .toUpperCase(),
    discountPercent: Math.max(
      0,
      Math.min(80, Math.round(Number(input.discountPercent ?? base.discountPercent)))
    ),
    bannerImageUrl: String(input.bannerImageUrl ?? base.bannerImageUrl ?? '').trim(),
    bannerGradientFrom: String(
      input.bannerGradientFrom ?? base.bannerGradientFrom ?? '#064e3b'
    ),
    bannerGradientTo: String(
      input.bannerGradientTo ?? base.bannerGradientTo ?? '#047857'
    ),
    startDate: String(input.startDate ?? base.startDate ?? ''),
    endDate: String(input.endDate ?? base.endDate ?? ''),
    isActive:
      typeof input.isActive === 'boolean' ? input.isActive : base.isActive,
    promotedProductIds: Array.isArray(input.promotedProductIds)
      ? input.promotedProductIds.map(String)
      : base.promotedProductIds || [],
    createdAt: base.createdAt || nowIso,
    updatedAt: nowIso,
  };

  if (existingIdx >= 0) {
    state.campaigns[existingIdx] = saved;
  } else {
    state.campaigns.unshift(saved);
  }

  await persistDiskState();
  const syncRes = await syncCampaignToSupabase(saved);
  return {
    campaign: saved,
    supabaseSynced: syncRes.ok,
    supabaseError: syncRes.error,
  };
}

export async function deleteCampaign(id: string): Promise<{
  campaigns: SeasonalCampaign[];
  supabaseSynced: boolean;
  supabaseError?: string;
}> {
  state.campaigns = state.campaigns.filter((c) => c.id !== id);
  await persistDiskState();
  const syncRes = await deleteCampaignInSupabase(id);
  return {
    campaigns: state.campaigns,
    supabaseSynced: syncRes.ok,
    supabaseError: syncRes.error,
  };
}

export function listEmailTemplates(
  settings?: StoreSettings
): EmailTemplateConfig[] {
  if (state.templates.length === 0) {
    state.templates = buildDefaultEmailTemplates(settings);
  }
  return state.templates;
}

export function getEmailTemplate(
  key: EmailTemplateKey,
  settings?: StoreSettings
): EmailTemplateConfig {
  const all = listEmailTemplates(settings);
  const found =
    all.find((t) => t.templateKey === key) ||
    buildDefaultEmailTemplates(settings).find((t) => t.templateKey === key)!;
  if (key === 'bank_transfer') {
    return {
      ...found,
      bodyHtml: ensureBankTransferLogoHeader(found.bodyHtml),
    };
  }
  return found;
}

export async function updateEmailTemplate(
  key: EmailTemplateKey,
  patch: Partial<EmailTemplateConfig>,
  settings?: StoreSettings
): Promise<{
  template: EmailTemplateConfig;
  supabaseSynced: boolean;
  supabaseError?: string;
}> {
  const current = getEmailTemplate(key, settings);
  const updated: EmailTemplateConfig = {
    ...current,
    subject:
      typeof patch.subject === 'string' && patch.subject.trim()
        ? patch.subject.trim()
        : current.subject,
    bodyHtml:
      typeof patch.bodyHtml === 'string' && patch.bodyHtml.trim()
        ? patch.bodyHtml
        : current.bodyHtml,
    legalFooterHtml:
      typeof patch.legalFooterHtml === 'string'
        ? patch.legalFooterHtml
        : current.legalFooterHtml,
    bankHolder:
      patch.bankHolder !== undefined ? patch.bankHolder : current.bankHolder,
    bankIban: patch.bankIban !== undefined ? patch.bankIban : current.bankIban,
    bankBic: patch.bankBic !== undefined ? patch.bankBic : current.bankBic,
    bankAccountNumber:
      patch.bankAccountNumber !== undefined
        ? patch.bankAccountNumber
        : current.bankAccountNumber,
    bankCode: patch.bankCode !== undefined ? patch.bankCode : current.bankCode,
    bankName: patch.bankName !== undefined ? patch.bankName : current.bankName,
    legalNoticeText:
      patch.legalNoticeText !== undefined
        ? patch.legalNoticeText
        : current.legalNoticeText,
    updatedAt: new Date().toISOString(),
  };

  const idx = state.templates.findIndex((t) => t.templateKey === key);
  if (idx >= 0) {
    state.templates[idx] = updated;
  } else {
    state.templates.push(updated);
  }

  await persistDiskState();
  const syncRes = await syncTemplateToSupabase(updated);
  return {
    template: updated,
    supabaseSynced: syncRes.ok,
    supabaseError: syncRes.error,
  };
}

export async function createOrRefreshNewsletterSubscriber(
  email: string,
  source: 'footer' | 'checkout' | 'admin'
): Promise<NewsletterSubscriberRecord> {
  const cleanEmail = email.trim().toLowerCase();
  const existing = state.subscribers.find(
    (s) => s.email.toLowerCase() === cleanEmail
  );
  const token = existing?.token || crypto.randomBytes(24).toString('hex');

  if (existing) {
    existing.token = token;
    existing.source = source;
    if (!existing.subscribedAt) {
      existing.subscribedAt = new Date().toISOString();
    }
    await persistDiskState();
    void syncSubscriberToSupabase(existing);
    return existing;
  }

  const created: NewsletterSubscriberRecord = {
    id: `nl-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    email: cleanEmail,
    status: 'pending',
    token,
    source,
    subscribedAt: new Date().toISOString(),
  };

  state.subscribers.unshift(created);
  await persistDiskState();
  void syncSubscriberToSupabase(created);
  return created;
}

export async function confirmNewsletterSubscriberByToken(
  token: string
): Promise<NewsletterSubscriberRecord | null> {
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  let sub = state.subscribers.find((s) => s.token === cleanToken) || null;
  if (!sub) {
    const db = getSupabaseServiceClient();
    if (db) {
      const { data } = await db
        .from('newsletter_subscribers')
        .select('*')
        .eq('token', cleanToken)
        .maybeSingle();
      if (data) {
        sub = {
          id: String(data.id),
          email: String(data.email),
          status: (data.status as 'pending' | 'confirmed') || 'pending',
          token: String(data.token),
          source: (data.source as 'footer' | 'checkout' | 'admin') || 'footer',
          subscribedAt: String(data.subscribed_at || new Date().toISOString()),
          confirmedAt: data.confirmed_at ? String(data.confirmed_at) : undefined,
        };
        state.subscribers.unshift(sub);
      }
    }
  }

  if (!sub) return null;
  sub.status = 'confirmed';
  sub.confirmedAt = new Date().toISOString();
  await persistDiskState();
  void syncSubscriberToSupabase(sub);
  return sub;
}

export function listNewsletterSubscribers(): NewsletterSubscriberRecord[] {
  return state.subscribers;
}

function escapeVal(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function interpolateTemplateString(
  templateText: string,
  escapedVars: Record<string, string>,
  rawHtmlVars: Record<string, string> = {}
): string {
  let out = templateText;
  for (const [k, v] of Object.entries(rawHtmlVars)) {
    out = out.split(`{{${k}}}`).join(v);
  }
  for (const [k, v] of Object.entries(escapedVars)) {
    out = out.split(`{{${k}}}`).join(escapeVal(v));
  }
  return out;
}

export function formatOrderEmailVariables(params: {
  order: OrderRecord;
  settings: StoreSettings;
  liveProducts: Product[];
  template: EmailTemplateConfig;
  appBaseUrl: string;
  bankDetailsOverride?: {
    beneficiaryName?: string;
    bankName?: string;
    iban?: string;
    bic?: string;
  };
}) {
  const { order, settings, liveProducts, template, appBaseUrl, bankDetailsOverride } = params;
  const firstName =
    order.customer.firstName?.trim() ||
    order.customer.fullName.trim().split(/\s+/)[0] ||
    'Client';

  const shipAddr = order.shippingAddress
    ? `${order.shippingAddress.streetNumber || ''} ${order.shippingAddress.streetName || order.shippingAddress.address}, ${order.shippingAddress.postalCode} ${order.shippingAddress.city} (${order.shippingAddress.countryLabel})`.trim()
    : `${order.customer.address}, ${order.customer.postalCode} ${order.customer.city} (${order.customer.countryLabel})`;

  const itemsTotalTtcNum = order.items.reduce(
    (s, i) => s + Number(i.unitPriceTtcEur || 0) * Number(i.quantity || 1),
    0
  );

  const itemsRowsHtml = order.items
    .map((item) => {
      const matched = liveProducts.find((p) => p.sku === item.sku);
      const rawThumb = item.image || matched?.image || '';
      const thumbUrl = rawThumb.startsWith('/')
        ? `${appBaseUrl}${rawThumb}`
        : rawThumb;
      const imgTag = thumbUrl
        ? `<img src="${escapeVal(thumbUrl)}" alt="" width="56" height="56" style="width:56px;height:56px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;margin-right:10px;vertical-align:middle;"/>`
        : '';
      const lineTotal = (
        Number(item.unitPriceTtcEur || 0) * Number(item.quantity || 1)
      ).toFixed(2);
      return `<tr>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;">
          <div style="display:flex;align-items:center;">
            ${imgTag}
            <div>
              <strong style="color:#0f172a;">${escapeVal(item.quantity)}× ${escapeVal(item.name)}</strong><br/>
              <span style="font-size:12px;color:#64748b;">${escapeVal(item.variantLabel)} · Réf. ${escapeVal(item.sku)}</span>
            </div>
          </div>
        </td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;white-space:nowrap;font-weight:700;">
          ${lineTotal} €
        </td>
      </tr>`;
    })
    .join('');

  const bulkyNum = Number(order.bulkySurchargeEur || 0);
  const bulkyRowHtml =
    bulkyNum > 0
      ? `<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Supplément marchandises encombrantes :</span> <strong>${bulkyNum.toFixed(2)} €</strong></div>`
      : '';

  const discountNum = Number(order.discountEur || 0);
  const discountRowHtml =
    discountNum > 0
      ? `<div style="display:flex;justify-content:space-between;margin-bottom:4px;color:#b91c1c;"><span>Remise code promo (${escapeVal(order.promoCodeApplied || 'PROMO')}) :</span> <strong>-${discountNum.toFixed(2)} €</strong></div>`
      : '';

  const rawLogoUrl =
    settings.branding?.logoUrl ||
    (settings.branding as { logo_url?: string } | undefined)?.logo_url ||
    '';
  const logoSrc = rawLogoUrl.startsWith('/')
    ? `${appBaseUrl}${rawLogoUrl}`
    : rawLogoUrl;
  const logoHtml = logoSrc
    ? `<img src="${escapeVal(logoSrc)}" alt="${escapeVal(settings.legal.companyName)}" style="max-height:48px;width:auto;display:inline-block;"/>`
    : `<strong style="font-size:20px;color:#003314;">${escapeVal(settings.legal.companyName)}</strong>`;

  const bankHolderResolved =
    order.bankTransferDetails?.beneficiaryName?.trim() ||
    bankDetailsOverride?.beneficiaryName?.trim() ||
    template.bankHolder ||
    `${settings.legal.companyName} SAS`;
  const bankIbanResolved =
    order.bankTransferDetails?.iban?.trim() ||
    bankDetailsOverride?.iban?.trim() ||
    template.bankIban ||
    'FR76 3000 4000 1200 0123 4567 890';
  const bankBicResolved =
    order.bankTransferDetails?.bic?.trim() ||
    bankDetailsOverride?.bic?.trim() ||
    template.bankBic ||
    'BNPAFRPPXXX';
  const bankNameResolved =
    order.bankTransferDetails?.bankName?.trim() ||
    bankDetailsOverride?.bankName?.trim() ||
    template.bankName ||
    'BNP Paribas';

  const amountToTransfer =
    Number(order.paidNowEur) > 0
      ? Number(order.paidNowEur)
      : Number(order.grandTotalEur || 0);

  const escapedVars: Record<string, string> = {
    companyName: settings.legal.companyName,
    supportEmail: settings.legal.email,
    hqAddress: settings.legal.hqAddress,
    orderNumber: order.orderNumber,
    orderDate: new Date(order.createdAt || Date.now()).toLocaleDateString('fr-FR'),
    firstName,
    customerName: order.customer.fullName,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.provider,
    deliveryEstimate:
      order.estimatedDeliveryText ||
      (order.deliveryMode === 'pickup'
        ? 'Retrait atelier sous 24–48h ouvrées'
        : 'Expédition assurée sous 3 à 5 jours ouvrés'),
    shippingAddress: shipAddr,
    itemsTotalTtc: `${itemsTotalTtcNum.toFixed(2)} €`,
    shippingFee:
      Number(order.deliveryFeeEur || 0) === 0
        ? 'Offerte (0,00 €)'
        : `${Number(order.deliveryFeeEur).toFixed(2)} €`,
    grandTotalTtc: `${Number(order.grandTotalEur || 0).toFixed(2)} €`,
    amountDueNow: `${amountToTransfer.toFixed(2)} €`,
    orderTrackingUrl: `${appBaseUrl}/?order=${encodeURIComponent(order.orderNumber)}`,
    storeUrl: appBaseUrl,
    bankHolder: bankHolderResolved,
    bankIban: bankIbanResolved,
    bankBic: bankBicResolved,
    bankAccountNumber: template.bankAccountNumber || '00012345678',
    bankCode: template.bankCode || '30004',
    bankName: bankNameResolved,
  };

  const renderedLegalNotice = interpolateTemplateString(
    escapeVal(template.legalNoticeText || DEFAULT_WITHDRAWAL_LEGAL_TEXT),
    escapedVars
  ).replace(/\r?\n/g, '<br/>');

  const rawHtmlVars: Record<string, string> = {
    logoHtml,
    itemsRowsHtml,
    bulkyRowHtml,
    discountRowHtml,
    legalNoticeHtml: renderedLegalNotice,
    legalFooterHtml:
      template.legalFooterHtml ||
      `${escapeVal(settings.legal.companyName)} · ${escapeVal(settings.legal.hqAddress)}`,
  };

  return { escapedVars, rawHtmlVars };
}
