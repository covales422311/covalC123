import type {
  EmailDispatchLog,
  ExpeditionMode,
  OrderRecord,
  Product,
  StoreSettings,
} from '../src/types/store.ts';
import {
  formatOrderEmailVariables,
  getEmailTemplate,
  interpolateTemplateString,
} from './campaignsAndEmails.ts';

const DEFAULT_FROM_ADDRESS = 'Liberty Sport Veloce <commandes@libertysport-veloce.com>';
const dispatchedMakeWebhooks = new Set<string>();
const dispatchedOrderAckEmails = new Set<string>();
const dispatchedBankEmails = new Set<string>();

export interface ContactEmailInput {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}

export interface SendEmailResponsePayload {
  ok: boolean;
  provider: 'resend';
  sentLive: boolean;
  mode: 'live' | 'sandbox-preview';
  messageId?: string;
  warning?: string;
  log?: EmailDispatchLog;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

function isConfiguredEnvValue(
  value: string | undefined,
  placeholderFragments: string[] = []
): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (placeholderFragments.some((frag) => trimmed.includes(frag))) {
    return false;
  }
  return true;
}

function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (host === '169.254.169.254' || host.endsWith('.internal')) {
      return false;
    }
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (host === 'localhost' || host === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function resolveResendFromAddress(): string {
  const envFrom = (process.env.RESEND_FROM_EMAIL || '').trim();
  if (envFrom && envFrom.includes('@') && !envFrom.includes('your_')) {
    return envFrom;
  }
  return DEFAULT_FROM_ADDRESS;
}

const LEGACY_HARDCODED_EMAIL = 'mondovelo.selestat@orange.fr';
const DEFAULT_CONTACT_EMAIL = 'contact@libertysport-veloce.com';

export function resolveZohoReplyToEmail(settings: StoreSettings): string {
  const storeContactEmail = isValidEmail(settings.legal?.email)
    ? settings.legal.email.trim()
    : '';
  const customReplyTo = isValidEmail(settings.emailjs?.zohoReplyToEmail)
    ? settings.emailjs!.zohoReplyToEmail!.trim()
    : '';

  if (
    customReplyTo &&
    customReplyTo.toLowerCase() !== LEGACY_HARDCODED_EMAIL
  ) {
    return customReplyTo;
  }
  if (
    storeContactEmail &&
    storeContactEmail.toLowerCase() !== LEGACY_HARDCODED_EMAIL
  ) {
    return storeContactEmail;
  }
  if (isValidEmail(process.env.ZOHO_EMAIL)) {
    const envEmail = process.env.ZOHO_EMAIL.trim();
    if (envEmail.toLowerCase() !== LEGACY_HARDCODED_EMAIL) {
      return envEmail;
    }
  }
  if (storeContactEmail) return storeContactEmail;
  if (customReplyTo) return customReplyTo;
  return DEFAULT_CONTACT_EMAIL;
}

export function getNotificationsServerStatus(settings: StoreSettings) {
  const resendConfigured = isConfiguredEnvValue(process.env.RESEND_API_KEY, [
    'MY_',
    're_your_',
    'your_resend',
  ]);
  const rawWebhook = (process.env.MAKE_WEBHOOK_URL || '').trim();
  const makeWebhookConfigured =
    Boolean(rawWebhook) && isSafeWebhookUrl(rawWebhook);

  return {
    provider: 'resend' as const,
    resendConfigured,
    makeWebhookConfigured,
    fromEmail: resolveResendFromAddress(),
    zohoEmail: resolveZohoReplyToEmail(settings),
  };
}

export function buildContactHtmlEmail(
  input: ContactEmailInput,
  settings: StoreSettings
): string {
  const safeName = escapeHtml(input.name.trim());
  const safeEmail = escapeHtml(input.email.trim());
  const safePhone = escapeHtml((input.phone || 'Non renseigné').trim());
  const safeSubject = escapeHtml(
    (input.subject || 'Nouveau message depuis le site').trim()
  );
  const safeMessage = escapeHtml(input.message.trim()).replace(/\r?\n/g, '<br/>');

  return `<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;color:#1e293b;background:#ffffff;">
  <div style="background:#0f172a;color:#ffffff;padding:20px 24px;">
    <div style="font-size:17px;font-weight:700;">${escapeHtml(settings.legal.companyName)}</div>
    <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">Nouveau message client · Formulaire de contact</div>
  </div>
  <div style="padding:22px 24px;font-size:14px;line-height:1.6;">
    <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:13px;background:#f8fafc;border-radius:8px;">
      <tr>
        <td style="padding:8px 12px;font-weight:700;width:140px;color:#475569;">Nom complet</td>
        <td style="padding:8px 12px;">${safeName}</td>
      </tr>
      <tr>
        <td style="padding:8px 12px;font-weight:700;color:#475569;">E-mail client</td>
        <td style="padding:8px 12px;"><a href="mailto:${safeEmail}" style="color:#059669;text-decoration:none;font-weight:600;">${safeEmail}</a></td>
      </tr>
      <tr>
        <td style="padding:8px 12px;font-weight:700;color:#475569;">Téléphone</td>
        <td style="padding:8px 12px;">${safePhone}</td>
      </tr>
      <tr>
        <td style="padding:8px 12px;font-weight:700;color:#475569;">Objet</td>
        <td style="padding:8px 12px;">${safeSubject}</td>
      </tr>
    </table>
    <div style="border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;background:#ffffff;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;margin-bottom:6px;">Message</div>
      <div>${safeMessage}</div>
    </div>
  </div>
</div>`;
}

export function buildOrderConfirmationHtmlEmail(
  order: OrderRecord,
  settings: StoreSettings
): string {
  const rows = order.items
    .map(
      (i) =>
        `<tr>
          <td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;">
            <strong>${escapeHtml(i.quantity)}× ${escapeHtml(i.name)}</strong><br/>
            <small style="color:#64748b;">${escapeHtml(i.variantLabel)} · Réf. ${escapeHtml(i.sku)}</small>
          </td>
          <td style="padding:9px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;white-space:nowrap;">
            ${(Number(i.unitPriceTtcEur || 0) * Number(i.quantity || 1)).toFixed(2)} €
          </td>
        </tr>`
    )
    .join('');

  return `<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;color:#1e293b;background:#ffffff;">
  <div style="background:#0f172a;color:#ffffff;padding:20px 24px;">
    <strong style="font-size:18px;">${escapeHtml(settings.legal.companyName)}</strong>
    <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">Récapitulatif de commande · ${escapeHtml(order.orderNumber)}</div>
  </div>
  <div style="padding:22px 24px;font-size:14px;line-height:1.55;">
    <p>Bonjour <strong>${escapeHtml(order.customer.fullName)}</strong>,</p>
    <p>Nous vous confirmons la validation de votre commande <strong>${escapeHtml(order.orderNumber)}</strong> (${escapeHtml(order.paymentStatus)} · ${escapeHtml(order.provider)}).</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">${rows}</table>
    <div style="background:#f8fafc;padding:14px 16px;border-radius:8px;font-size:13px;border:1px solid #e2e8f0;">
      <div><strong>Livraison :</strong> ${escapeHtml(order.customer.address)}, ${escapeHtml(order.customer.postalCode)} ${escapeHtml(order.customer.city)} (${escapeHtml(order.customer.countryLabel)})</div>
      <div style="margin-top:6px;"><strong>Total TTC :</strong> ${Number(order.grandTotalEur || 0).toFixed(2)} € (TVA ${Math.round(Number(order.vatRate || 0.2) * 100)} %)</div>
      <div><strong>Réglé ce jour :</strong> ${Number(order.paidNowEur || 0).toFixed(2)} €</div>
      ${
        Number(order.balanceOnDeliveryEur || 0) > 0
          ? `<div style="color:#b45309;"><strong>Solde à la livraison :</strong> ${Number(order.balanceOnDeliveryEur).toFixed(2)} €</div>`
          : ''
      }
    </div>
    <p style="font-size:12px;color:#64748b;margin-top:18px;">
      Une question sur votre commande ? Répondez directement à cet e-mail ou contactez-nous au ${escapeHtml(settings.legal.phone)}.<br/>
      ${escapeHtml(settings.legal.hqAddress)}
    </p>
  </div>
</div>`;
}

async function sendViaResendApi(params: {
  to: string;
  replyTo: string;
  subject: string;
  html: string;
}): Promise<{ sentLive: boolean; messageId?: string; warning?: string }> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!isConfiguredEnvValue(apiKey, ['MY_', 're_your_', 'your_resend'])) {
    return {
      sentLive: false,
      warning: 'RESEND_API_KEY non configurée côté serveur (aperçu généré).',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resolveResendFromAddress(),
        to: [params.to],
        reply_to: params.replyTo,
        subject: params.subject,
        html: params.html,
      }),
      signal: controller.signal,
    });

    const json = (await response.json().catch(() => null)) as {
      id?: string;
      message?: string;
      name?: string;
    } | null;

    if (!response.ok) {
      return {
        sentLive: false,
        warning: json?.message || `Erreur Resend (${response.status})`,
      };
    }

    return {
      sentLive: true,
      messageId: json?.id,
    };
  } catch (err) {
    return {
      sentLive: false,
      warning:
        err instanceof Error ? err.message : 'Erreur réseau lors de l’envoi Resend.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function dispatchContactEmail(
  rawInput: unknown,
  settings: StoreSettings
): Promise<SendEmailResponsePayload> {
  const body = (rawInput || {}) as Partial<ContactEmailInput>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const subject =
    typeof body.subject === 'string' && body.subject.trim()
      ? body.subject.trim().slice(0, 180)
      : 'Demande de contact depuis la boutique';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (!name || name.length > 120) {
    throw new Error('Veuillez saisir votre nom complet.');
  }
  if (!isValidEmail(email)) {
    throw new Error('Veuillez saisir une adresse e-mail valide.');
  }
  if (!message || message.length < 3 || message.length > 5000) {
    throw new Error('Veuillez saisir un message (3 à 5000 caractères).');
  }
  if (phone.length > 40) {
    throw new Error('Numéro de téléphone trop long.');
  }

  const zohoEmail = resolveZohoReplyToEmail(settings);
  const fullSubject = `[Contact Boutique] ${subject} — ${name}`;
  const html = buildContactHtmlEmail(
    { name, email, phone, subject, message },
    settings
  );

  const result = await sendViaResendApi({
    to: zohoEmail,
    replyTo: zohoEmail,
    subject: fullSubject,
    html,
  });

  const log: EmailDispatchLog = {
    id: `mail-contact-${Date.now()}`,
    orderNumber: 'CONTACT',
    recipientType: 'contact',
    recipientEmail: zohoEmail,
    recipientName: name,
    subject: fullSubject,
    htmlPreview: html,
    mode: result.sentLive ? 'live' : 'sandbox-preview',
    sentAt: new Date().toISOString(),
  };

  return {
    ok: true,
    provider: 'resend',
    sentLive: result.sentLive,
    mode: log.mode,
    messageId: result.messageId,
    log,
  };
}

export async function dispatchOrderConfirmationEmail(
  order: OrderRecord,
  settings: StoreSettings,
  liveProducts: Product[] = [],
  appBaseUrl = 'https://libertysport-veloce.com',
  bankDetailsOverride?: {
    beneficiaryName?: string;
    bankName?: string;
    iban?: string;
    bic?: string;
  }
): Promise<SendEmailResponsePayload> {
  if (!order || !order.orderNumber || !isValidEmail(order.customer?.email)) {
    throw new Error('Commande ou adresse e-mail client invalide.');
  }

  const zohoEmail = resolveZohoReplyToEmail(settings);
  const template = getEmailTemplate('order_ack', settings);
  const { escapedVars, rawHtmlVars } = formatOrderEmailVariables({
    order,
    settings,
    liveProducts,
    template,
    appBaseUrl,
    bankDetailsOverride,
  });

  const subject = interpolateTemplateString(template.subject, escapedVars);
  const html = interpolateTemplateString(
    template.bodyHtml,
    escapedVars,
    rawHtmlVars
  );

  if (dispatchedOrderAckEmails.has(order.orderNumber)) {
    const dedupLog: EmailDispatchLog = {
      id: `mail-cust-${Date.now()}`,
      orderNumber: order.orderNumber,
      recipientType: 'customer',
      recipientEmail: order.customer.email.trim(),
      recipientName: order.customer.fullName || order.customer.email.trim(),
      subject,
      htmlPreview: html,
      mode: 'live',
      sentAt: new Date().toISOString(),
    };
    return {
      ok: true,
      provider: 'resend',
      sentLive: true,
      mode: 'live',
      log: dedupLog,
    };
  }
  dispatchedOrderAckEmails.add(order.orderNumber);
  if (dispatchedOrderAckEmails.size > 500) {
    const oldest = dispatchedOrderAckEmails.values().next().value;
    if (oldest) dispatchedOrderAckEmails.delete(oldest);
  }

  const result = await sendViaResendApi({
    to: order.customer.email.trim(),
    replyTo: zohoEmail,
    subject,
    html,
  });

  const log: EmailDispatchLog = {
    id: `mail-cust-${Date.now()}`,
    orderNumber: order.orderNumber,
    recipientType: 'customer',
    recipientEmail: order.customer.email.trim(),
    recipientName: order.customer.fullName || order.customer.email.trim(),
    subject,
    htmlPreview: html,
    mode: result.sentLive ? 'live' : 'sandbox-preview',
    sentAt: new Date().toISOString(),
  };

  return {
    ok: true,
    provider: 'resend',
    sentLive: result.sentLive,
    mode: log.mode,
    messageId: result.messageId,
    log,
  };
}

export async function dispatchBankTransferEmail(
  order: OrderRecord,
  settings: StoreSettings,
  liveProducts: Product[] = [],
  appBaseUrl = 'https://libertysport-veloce.com',
  bankDetailsOverride?: {
    beneficiaryName?: string;
    bankName?: string;
    iban?: string;
    bic?: string;
  }
): Promise<SendEmailResponsePayload> {
  if (!order || !order.orderNumber || !isValidEmail(order.customer?.email)) {
    throw new Error('Commande ou adresse e-mail client invalide.');
  }

  const zohoEmail = resolveZohoReplyToEmail(settings);
  const template = getEmailTemplate('bank_transfer', settings);
  const { escapedVars, rawHtmlVars } = formatOrderEmailVariables({
    order,
    settings,
    liveProducts,
    template,
    appBaseUrl,
    bankDetailsOverride,
  });

  const subject = interpolateTemplateString(template.subject, escapedVars);
  const html = interpolateTemplateString(
    template.bodyHtml,
    escapedVars,
    rawHtmlVars
  );

  if (dispatchedBankEmails.has(order.orderNumber)) {
    const dedupLog: EmailDispatchLog = {
      id: `mail-bank-${Date.now()}`,
      orderNumber: order.orderNumber,
      recipientType: 'customer',
      recipientEmail: order.customer.email.trim(),
      recipientName: order.customer.fullName || order.customer.email.trim(),
      subject,
      htmlPreview: html,
      mode: 'live',
      sentAt: new Date().toISOString(),
    };
    return {
      ok: true,
      provider: 'resend',
      sentLive: true,
      mode: 'live',
      log: dedupLog,
    };
  }
  dispatchedBankEmails.add(order.orderNumber);
  if (dispatchedBankEmails.size > 500) {
    const oldest = dispatchedBankEmails.values().next().value;
    if (oldest) dispatchedBankEmails.delete(oldest);
  }

  const result = await sendViaResendApi({
    to: order.customer.email.trim(),
    replyTo: zohoEmail,
    subject,
    html,
  });

  const log: EmailDispatchLog = {
    id: `mail-bank-${Date.now()}`,
    orderNumber: order.orderNumber,
    recipientType: 'customer',
    recipientEmail: order.customer.email.trim(),
    recipientName: order.customer.fullName || order.customer.email.trim(),
    subject,
    htmlPreview: html,
    mode: result.sentLive ? 'live' : 'sandbox-preview',
    sentAt: new Date().toISOString(),
  };

  return {
    ok: true,
    provider: 'resend',
    sentLive: result.sentLive,
    mode: log.mode,
    messageId: result.messageId,
    log,
  };
}

export async function dispatchNewsletterOptInEmail(
  email: string,
  confirmUrl: string,
  settings: StoreSettings,
  appBaseUrl = 'https://libertysport-veloce.com'
): Promise<SendEmailResponsePayload> {
  if (!isValidEmail(email)) {
    throw new Error('Adresse e-mail invalide pour l’inscription newsletter.');
  }

  const zohoEmail = resolveZohoReplyToEmail(settings);
  const template = getEmailTemplate('newsletter_optin', settings);

  const rawLogoUrl =
    settings.branding?.logoUrl ||
    (settings.branding as { logo_url?: string } | undefined)?.logo_url ||
    '';
  const logoSrc = rawLogoUrl.startsWith('/')
    ? `${appBaseUrl}${rawLogoUrl}`
    : rawLogoUrl;
  const logoHtml = logoSrc
    ? `<img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(settings.legal.companyName)}" style="max-height:48px;width:auto;display:inline-block;"/>`
    : `<strong style="font-size:20px;color:#003314;">${escapeHtml(settings.legal.companyName)}</strong>`;

  const escapedVars: Record<string, string> = {
    companyName: settings.legal.companyName,
    supportEmail: settings.legal.email,
    confirmUrl,
    storeUrl: appBaseUrl,
  };
  const rawHtmlVars: Record<string, string> = {
    logoHtml,
    legalFooterHtml:
      template.legalFooterHtml ||
      `${escapeHtml(settings.legal.companyName)} · ${escapeHtml(settings.legal.hqAddress)}`,
  };

  const subject = interpolateTemplateString(template.subject, escapedVars);
  const html = interpolateTemplateString(
    template.bodyHtml,
    escapedVars,
    rawHtmlVars
  );

  const result = await sendViaResendApi({
    to: email.trim(),
    replyTo: zohoEmail,
    subject,
    html,
  });

  const log: EmailDispatchLog = {
    id: `mail-nl-${Date.now()}`,
    orderNumber: 'NEWSLETTER',
    recipientType: 'customer',
    recipientEmail: email.trim(),
    recipientName: email.trim(),
    subject,
    htmlPreview: html,
    mode: result.sentLive ? 'live' : 'sandbox-preview',
    sentAt: new Date().toISOString(),
  };

  return {
    ok: true,
    provider: 'resend',
    sentLive: result.sentLive,
    mode: log.mode,
    messageId: result.messageId,
    log,
  };
}

export function buildMakeOrderWebhookPayload(
  order: OrderRecord,
  liveProducts: Product[]
) {
  const enrichedItems = order.items.map((item) => {
    const matched = liveProducts.find(
      (p) => p.sku === item.sku || p.name.fr === item.name
    );
    const modeExpedition: ExpeditionMode =
      item.modeExpedition === 'dropshipping' ||
      matched?.modeExpedition === 'dropshipping' ||
      matched?.isDropship
        ? 'dropshipping'
        : 'stock_propre';
    const emailFabricant =
      modeExpedition === 'dropshipping'
        ? (item.emailFabricant || matched?.emailFabricant || '').trim()
        : '';

    return {
      sku: item.sku,
      nom_produit: item.name,
      quantite: Number(item.quantity || 1),
      mode_expedition: modeExpedition,
      email_fabricant: emailFabricant,
      prix_unitaire_ttc_eur: Number(item.unitPriceTtcEur || 0),
    };
  });

  const totalQty = enrichedItems.reduce((sum, i) => sum + i.quantite, 0);
  const productSummary =
    enrichedItems.length === 1
      ? enrichedItems[0].nom_produit
      : enrichedItems.map((i) => `${i.quantite}x ${i.nom_produit}`).join(', ');
  const anyDropship = enrichedItems.some(
    (i) => i.mode_expedition === 'dropshipping'
  );
  const manufacturerEmails = Array.from(
    new Set(enrichedItems.map((i) => i.email_fabricant).filter(Boolean))
  ).join(', ');

  const fullAddress = [
    order.customer.address,
    `${order.customer.postalCode} ${order.customer.city}`.trim(),
    order.customer.countryLabel,
  ]
    .filter(Boolean)
    .join(', ');

  return {
    numero_commande: order.orderNumber,
    nom_produit: productSummary,
    quantite: totalQty,
    mode_expedition: (anyDropship ? 'dropshipping' : 'stock_propre') as ExpeditionMode,
    email_fabricant: manufacturerEmails,
    nom_complet: order.customer.fullName,
    telephone: order.customer.phone,
    adresse_complete: fullAddress,
    email_client: order.customer.email,
    total_ttc_eur: order.grandTotalEur,
    statut_paiement: order.paymentStatus,
    mode_livraison: order.deliveryMode,
    created_at: order.createdAt,
    items: enrichedItems,
  };
}

export async function triggerMakeOrderWebhook(
  order: OrderRecord,
  liveProducts: Product[]
): Promise<{ triggered: boolean; status?: number; reason?: string }> {
  const webhookUrl = (process.env.MAKE_WEBHOOK_URL || '').trim();
  if (!webhookUrl) {
    return { triggered: false, reason: 'MAKE_WEBHOOK_URL non configurée' };
  }
  if (!isSafeWebhookUrl(webhookUrl)) {
    return { triggered: false, reason: 'URL Make.com invalide (HTTPS requis)' };
  }
  if (dispatchedMakeWebhooks.has(order.orderNumber)) {
    return { triggered: false, reason: 'Webhook déjà envoyé pour cette commande' };
  }

  dispatchedMakeWebhooks.add(order.orderNumber);
  if (dispatchedMakeWebhooks.size > 500) {
    const oldest = dispatchedMakeWebhooks.values().next().value;
    if (oldest) dispatchedMakeWebhooks.delete(oldest);
  }

  const payload = buildMakeOrderWebhookPayload(order, liveProducts);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return { triggered: response.ok, status: response.status };
  } catch (err) {
    return {
      triggered: false,
      reason: err instanceof Error ? err.message : 'Erreur réseau Make.com',
    };
  } finally {
    clearTimeout(timeout);
  }
}
