import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import type {
  EmailDispatchLog,
  OrderLineItem,
  OrderRecord,
  Product,
  StoreSettings,
  SupplierPartner,
} from '../types/store';

const EMAIL_LOGS_LS_KEY = 'coval_email_logs_v1';

export function getSavedEmailLogs(): EmailDispatchLog[] {
  try {
    const raw = window.localStorage.getItem(EMAIL_LOGS_LS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as EmailDispatchLog[];
  } catch {
    return [];
  }
}

function appendEmailLogs(newLogs: EmailDispatchLog[]): void {
  try {
    const existing = getSavedEmailLogs();
    window.localStorage.setItem(
      EMAIL_LOGS_LS_KEY,
      JSON.stringify([...newLogs, ...existing].slice(0, 60))
    );
  } catch {
    // Ignore storage errors
  }
}

export function resolveProductSupplierId(
  product: Product | undefined,
  categoryHint?: string
): string {
  if (product?.supplierId) return product.supplierId;
  const cat = product?.category || categoryHint;
  if (cat === 'quadricycles') return 'sup-rhone-l6e';
  if (cat === 'accessories') return 'sup-powercell-eu';
  return 'sup-lyon-vae';
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildCustomerHtmlEmail(
  order: OrderRecord,
  settings: StoreSettings
): string {
  const rows = order.items
    .map(
      (i) =>
        `<tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(
            i.quantity
          )}× ${escapeHtml(i.name)}<br/><small style="color:#64748b;">${escapeHtml(
          i.variantLabel
        )} · ${escapeHtml(i.sku)}</small></td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${(
            i.unitPriceTtcEur * i.quantity
          ).toFixed(2)} €</td>
        </tr>`
    )
    .join('');

  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;color:#1e293b;">
  <div style="background:#1e293b;color:#ffffff;padding:20px 24px;">
    <strong style="font-size:18px;">${escapeHtml(settings.legal.companyName)}</strong>
    <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">Confirmation de commande · ${escapeHtml(
      order.orderNumber
    )}</div>
  </div>
  <div style="padding:20px 24px;font-size:14px;line-height:1.5;">
    <p>Bonjour <strong>${escapeHtml(order.customer.fullName)}</strong>,</p>
    <p>Nous confirmons l'enregistrement de votre commande <strong>${escapeHtml(
      order.orderNumber
    )}</strong> (${escapeHtml(order.paymentStatus)} via ${escapeHtml(
    order.provider
  )}).</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px;">${rows}</table>
    <div style="background:#f8fafc;padding:12px 14px;border-radius:8px;font-size:13px;">
      <div><strong>Total TTC :</strong> ${order.grandTotalEur.toFixed(
        2
      )} € (TVA ${Math.round(order.vatRate * 100)} %)</div>
      <div><strong>Réglé ce jour :</strong> ${order.paidNowEur.toFixed(
        2
      )} €</div>
      ${
        order.balanceOnDeliveryEur > 0
          ? `<div style="color:#b45309;"><strong>Solde à la livraison :</strong> ${order.balanceOnDeliveryEur.toFixed(
              2
            )} €</div>`
          : ''
      }
    </div>
    <p style="font-size:12px;color:#64748b;margin-top:16px;">${escapeHtml(
      settings.legal.hqAddress
    )} · ${escapeHtml(settings.legal.phone)}</p>
  </div>
</div>`;
}

function buildSupplierHtmlEmail(
  order: OrderRecord,
  supplier: SupplierPartner,
  lines: OrderLineItem[]
): string {
  const rows = lines
    .map(
      (i) =>
        `<li><strong>${escapeHtml(i.quantity)}× ${escapeHtml(
          i.name
        )}</strong> (${escapeHtml(i.sku)}) — ${escapeHtml(i.variantLabel)} ${
          i.isReservation
            ? '[RÉSERVATION / PRÉCOMMANDE 15 J.]'
            : '[EXPÉDITION RAPIDE]'
        }</li>`
    )
    .join('');

  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;color:#1e293b;">
  <div style="background:#059669;color:#ffffff;padding:16px 22px;">
    <strong>Bon de préparation fournisseur · ${escapeHtml(
      order.orderNumber
    )}</strong>
  </div>
  <div style="padding:20px 22px;font-size:13px;line-height:1.6;">
    <p>Partenaire destinataire : <strong>${escapeHtml(
      supplier.name
    )}</strong> (${escapeHtml(supplier.city)})</p>
    <p>Client final : ${escapeHtml(
      order.customer.fullName
    )} — ${escapeHtml(order.customer.postalCode)} ${escapeHtml(
    order.customer.city
  )} (${escapeHtml(order.customer.countryLabel)})</p>
    <p>Mode logistique : <strong>${escapeHtml(
      order.deliveryMode
    )}</strong> · Délai cible : ${escapeHtml(supplier.leadTimeDays)} j.</p>
    <ul style="padding-left:18px;margin:12px 0;">${rows}</ul>
    <p style="font-size:12px;color:#475569;">Merci de confirmer le numéro de suivi dès la mise à disposition sur le quai d'expédition.</p>
  </div>
</div>`;
}

async function sendViaEmailJsRest(
  serviceId: string,
  templateId: string,
  publicKey: string,
  templateParams: Record<string, string | number>
): Promise<boolean> {
  if (!serviceId.trim() || !templateId.trim() || !publicKey.trim()) {
    return false;
  }
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId.trim(),
        template_id: templateId.trim(),
        user_id: publicKey.trim(),
        template_params: templateParams,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function dispatchOrderEmails(
  order: OrderRecord,
  products: Product[],
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): Promise<EmailDispatchLog[]> {
  const emailCfg = settings.emailjs || DEFAULT_STORE_SETTINGS.emailjs;
  const suppliers = settings.suppliers || DEFAULT_STORE_SETTINGS.suppliers;
  const now = new Date().toISOString();
  const logs: EmailDispatchLog[] = [];

  if (!emailCfg.enabled) {
    return logs;
  }

  // 1. Customer Confirmation Email
  const customerHtml = buildCustomerHtmlEmail(order, settings);
  const customerSentLive = await sendViaEmailJsRest(
    emailCfg.serviceId,
    emailCfg.customerTemplateId,
    emailCfg.publicKey,
    {
      to_email: order.customer.email,
      to_name: order.customer.fullName,
      order_number: order.orderNumber,
      grand_total_eur: order.grandTotalEur.toFixed(2),
      paid_now_eur: order.paidNowEur.toFixed(2),
      balance_due_eur: order.balanceOnDeliveryEur.toFixed(2),
      payment_status: order.paymentStatus,
      company_name: settings.legal.companyName,
      message_html: customerHtml,
    }
  );

  logs.push({
    id: `mail-cust-${Date.now()}`,
    orderNumber: order.orderNumber,
    recipientType: 'customer',
    recipientEmail: order.customer.email,
    recipientName: order.customer.fullName,
    subject: `${settings.legal.companyName} · Confirmation commande ${order.orderNumber}`,
    htmlPreview: customerHtml,
    mode: customerSentLive ? 'live' : 'sandbox-preview',
    sentAt: now,
  });

  // 2. Group order items by assigned supplier & notify each active supplier
  const groupedBySupplier = new Map<string, OrderLineItem[]>();
  for (const line of order.items) {
    const product = products.find((p) => p.sku === line.sku);
    const supId =
      line.supplierId || resolveProductSupplierId(product, 'ebikes');
    const existing = groupedBySupplier.get(supId) || [];
    existing.push(line);
    groupedBySupplier.set(supId, existing);
  }

  for (const [supId, lines] of groupedBySupplier.entries()) {
    const supplier =
      suppliers.find((s) => s.id === supId && s.active) ||
      suppliers.find((s) => s.active) ||
      DEFAULT_STORE_SETTINGS.suppliers[0];

    const supplierHtml = buildSupplierHtmlEmail(order, supplier, lines);
    const supplierSentLive = await sendViaEmailJsRest(
      emailCfg.serviceId,
      emailCfg.supplierTemplateId,
      emailCfg.publicKey,
      {
        to_email: supplier.email,
        to_name: supplier.name,
        order_number: order.orderNumber,
        customer_city: `${order.customer.postalCode} ${order.customer.city}`,
        items_summary: lines
          .map((l) => `${l.quantity}x ${l.sku} (${l.variantLabel})`)
          .join(' | '),
        message_html: supplierHtml,
      }
    );

    logs.push({
      id: `mail-sup-${supId}-${Date.now()}`,
      orderNumber: order.orderNumber,
      recipientType: 'supplier',
      recipientEmail: supplier.email,
      recipientName: supplier.name,
      subject: `[Préparation Atelier] Commande ${order.orderNumber} · ${lines.length} ligne(s)`,
      htmlPreview: supplierHtml,
      mode: supplierSentLive ? 'live' : 'sandbox-preview',
      sentAt: now,
    });
  }

  appendEmailLogs(logs);
  return logs;
}
