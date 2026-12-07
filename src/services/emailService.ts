import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import type {
  EmailDispatchLog,
  OrderRecord,
  Product,
  StoreSettings,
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
  if (newLogs.length === 0) return;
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

export interface ContactEmailRequest {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}

export interface ContactEmailResult {
  ok: boolean;
  sentLive: boolean;
  mode: 'live' | 'sandbox-preview';
  warning?: string;
  error?: string;
}

export async function sendContactEmail(
  payload: ContactEmailRequest
): Promise<ContactEmailResult> {
  const res = await fetch('/api/send-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'contact',
      name: payload.name,
      email: payload.email,
      phone: payload.phone || '',
      subject: payload.subject || '',
      message: payload.message,
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    sentLive?: boolean;
    mode?: 'live' | 'sandbox-preview';
    warning?: string;
    error?: string;
    log?: EmailDispatchLog;
  } | null;

  if (!res.ok || !data?.ok) {
    throw new Error(
      data?.error || "Impossible d'envoyer votre message pour le moment."
    );
  }

  if (data.log) {
    appendEmailLogs([data.log]);
  }

  return {
    ok: true,
    sentLive: Boolean(data.sentLive),
    mode: data.mode || (data.sentLive ? 'live' : 'sandbox-preview'),
    warning: data.warning,
  };
}

export async function dispatchOrderEmails(
  order: OrderRecord,
  _products: Product[],
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): Promise<EmailDispatchLog[]> {
  const emailCfg = settings.emailjs || DEFAULT_STORE_SETTINGS.emailjs;
  if (emailCfg.enabled === false) {
    return [];
  }

  const logs: EmailDispatchLog[] = [];

  try {
    const res = await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'order_confirmation',
        order,
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      log?: EmailDispatchLog;
      logs?: EmailDispatchLog[];
    } | null;

    if (res.ok && data?.ok) {
      if (Array.isArray(data.logs) && data.logs.length > 0) {
        logs.push(...data.logs);
      } else if (data.log) {
        logs.push(data.log);
      }
      if (logs.length > 0) {
        appendEmailLogs(logs);
      }
    }
  } catch {
    // Non-blocking on checkout flow
  }

  return logs;
}

export async function subscribeToNewsletter(
  email: string,
  source: 'footer' | 'checkout' = 'footer'
): Promise<{ ok: boolean; status: string; message: string; sentLive?: boolean }> {
  const res = await fetch('/api/newsletter/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, source }),
  });
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    status?: string;
    message?: string;
    sentLive?: boolean;
    error?: string;
  } | null;

  if (!res.ok || !data?.ok) {
    throw new Error(
      data?.error || "Impossible d'enregistrer votre inscription newsletter."
    );
  }

  return {
    ok: true,
    status: data.status || 'pending',
    message:
      data.message ||
      'Un e-mail de confirmation vient de vous être envoyé.',
    sentLive: data.sentLive,
  };
}
