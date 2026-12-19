import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';

const ROOT_EMAIL = 'topisaid0@gmail.com';
const DEFAULT_STORE_EMAIL = 'mondovelo.selestat@orange.fr';

const ROOT_PERMISSIONS = {
  viewOrders: true,
  editOrders: true,
  hideRevenue: false,
  hideCatalog: false,
  editCatalog: true,
  manageXpAkontche: true,
  viewCustomers: true,
  manageBranding: true,
  manageSettings: true,
  managePayments: true,
  manageCommunications: true,
};

interface StoredStaffAccount {
  id: string;
  identifier: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  active: boolean;
  mustChangePassword: boolean;
  permissions: Record<string, boolean>;
}

let cachedAuthSecret: string | null = null;

function isConfiguredSecret(
  val: string | undefined,
  placeholderPrefixes: string[]
): boolean {
  if (!val || !val.trim()) return false;
  return !placeholderPrefixes.some((prefix) => val.startsWith(prefix));
}

function resolveDataDir(): string {
  const isVercel =
    process.env.VERCEL === '1' ||
    Boolean(process.env.VERCEL_ENV) ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (isVercel) {
    return path.join(os.tmpdir(), 'liberty-sport-data');
  }
  return path.resolve(process.cwd(), 'data');
}

async function getAuthSecret(): Promise<string> {
  if (cachedAuthSecret) return cachedAuthSecret;

  const explicitEnvSecret = (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    ''
  ).trim();
  if (explicitEnvSecret.length >= 16) {
    cachedAuthSecret = explicitEnvSecret;
    return cachedAuthSecret;
  }

  const envSeed = [
    process.env.PAYMENT_SECRETS_MASTER_KEY,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.ADMIN_PASSWORD,
  ].find(
    (v) =>
      typeof v === 'string' &&
      v.trim().length >= 8 &&
      !v.startsWith('your_') &&
      !v.startsWith('MY_')
  );
  if (envSeed) {
    cachedAuthSecret = crypto
      .createHmac('sha256', envSeed.trim())
      .update('liberty-sport-admin-rbac-session-v1')
      .digest('hex');
    return cachedAuthSecret;
  }

  const dataDir = resolveDataDir();
  const secretFile = path.join(dataDir, '.auth-secret');
  try {
    const existing = (await fs.readFile(secretFile, 'utf8')).trim();
    if (existing.length >= 32) {
      cachedAuthSecret = existing;
      return existing;
    }
  } catch {
    // Secret file not yet created
  }

  const generated = crypto.randomBytes(32).toString('hex');
  try {
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(secretFile, generated, {
      encoding: 'utf8',
      mode: 0o600,
    });
  } catch {
    // Non-blocking fallback in memory
  }
  cachedAuthSecret = generated;
  return generated;
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function isEnvAdminPasswordConfigured(): boolean {
  return isConfiguredSecret(process.env.ADMIN_PASSWORD, ['your_admin_', 'MY_']);
}

function verifyRootAdminPassword(candidate: string): boolean {
  if (!candidate) return false;
  if (!isEnvAdminPasswordConfigured()) {
    return false;
  }
  return timingSafeCompareStrings(candidate, process.env.ADMIN_PASSWORD!.trim());
}

async function issueAdminToken(payload: {
  role: 'root' | 'staff';
  staffId?: string;
  identifier: string;
}): Promise<string> {
  const secret = await getAuthSecret();
  const now = Date.now();
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + 1000 * 60 * 60 * 24 * 7,
  };
  const bodyB64 = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(bodyB64)
    .digest('base64url');
  return `${bodyB64}.${sig}`;
}

function verifyPasswordHash(
  password: string,
  salt: string,
  expectedHash: string
): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

async function fetchConfiguredSupabaseAdminEmails(): Promise<string[]> {
  const url = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (
    !url ||
    !key ||
    url.includes('your-project-id') ||
    key.startsWith('your_') ||
    (!url.startsWith('https://') && !url.startsWith('http://'))
  ) {
    return [];
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(
      `${url}/rest/v1/store_settings?id=eq.default&select=legal`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        signal: controller.signal,
      }
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{
      legal?: { email?: string; adminEmails?: string[] };
    }>;
    const legal = rows?.[0]?.legal;
    if (!legal) return [];
    const out: string[] = [];
    if (typeof legal.email === 'string' && legal.email.trim()) {
      out.push(legal.email.trim().toLowerCase());
    }
    if (Array.isArray(legal.adminEmails)) {
      for (const e of legal.adminEmails) {
        if (typeof e === 'string' && e.trim()) {
          out.push(e.trim().toLowerCase());
        }
      }
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function isStaticRootIdentifier(cleanId: string): boolean {
  if (!cleanId) return true;
  if (cleanId === ROOT_EMAIL || cleanId === DEFAULT_STORE_EMAIL) return true;
  if (
    cleanId === 'admin' ||
    cleanId === 'direction' ||
    cleanId === 'directeur' ||
    cleanId === 'admin principal'
  ) {
    return true;
  }
  const envAdmins = String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return envAdmins.includes(cleanId);
}

async function authenticateLocalStaffFile(
  cleanId: string,
  password: string
): Promise<{
  token: string;
  session: {
    role: 'staff';
    identifier: string;
    displayName: string;
    mustChangePassword: boolean;
    permissions: Record<string, boolean>;
  };
} | null> {
  if (!cleanId || cleanId === ROOT_EMAIL) return null;
  const staffFile = path.join(resolveDataDir(), 'staff-rbac.json');
  try {
    const raw = await fs.readFile(staffFile, 'utf8');
    const parsed = JSON.parse(raw) as { staff?: StoredStaffAccount[] };
    const staffList = Array.isArray(parsed.staff) ? parsed.staff : [];
    const staff = staffList.find(
      (s) => s.identifier.toLowerCase() === cleanId && s.active
    );
    if (!staff) return null;
    if (!verifyPasswordHash(password, staff.salt, staff.passwordHash)) {
      return null;
    }
    const token = await issueAdminToken({
      role: 'staff',
      staffId: staff.id,
      identifier: staff.identifier,
    });
    return {
      token,
      session: {
        role: 'staff',
        identifier: staff.identifier,
        displayName: staff.displayName,
        mustChangePassword: Boolean(staff.mustChangePassword),
        permissions: staff.permissions || {},
      },
    };
  } catch {
    return null;
  }
}

async function readJsonBody(
  req: IncomingMessage & { body?: unknown }
): Promise<{ identifier?: string; password?: string }> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as { identifier?: string; password?: string };
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body) as { identifier?: string; password?: string };
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 64 * 1024;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new Error('Payload too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as { identifier?: string; password?: string };
  } catch {
    return {};
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export default async function handler(
  req: IncomingMessage & { body?: unknown; method?: string },
  res: ServerResponse
): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, OPTIONS');
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Méthode non autorisée. Utilisez POST.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) {
      sendJson(res, 401, { error: 'Mot de passe requis.' });
      return;
    }

    const cleanId = String(body.identifier || '').trim().toLowerCase();

    let isRootId = isStaticRootIdentifier(cleanId);
    if (!isRootId && cleanId.includes('@')) {
      const dynamicAdmins = await fetchConfiguredSupabaseAdminEmails();
      if (dynamicAdmins.includes(cleanId)) {
        isRootId = true;
      }
    }

    if (isRootId) {
      if (verifyRootAdminPassword(password)) {
        const resolvedId = cleanId.includes('@') ? cleanId : ROOT_EMAIL;
        const token = await issueAdminToken({
          role: 'root',
          identifier: resolvedId,
        });
        sendJson(res, 200, {
          token,
          session: {
            role: 'root',
            identifier: resolvedId,
            displayName: 'Admin Principal (Direction)',
            mustChangePassword: false,
            permissions: ROOT_PERMISSIONS,
          },
        });
        return;
      }

      if (!isEnvAdminPasswordConfigured()) {
        sendJson(res, 503, {
          error:
            "ADMIN_PASSWORD n'est pas configuré dans l'environnement serveur.",
        });
        return;
      }

      if (!cleanId || cleanId === ROOT_EMAIL) {
        sendJson(res, 401, { error: 'Mot de passe Admin Principal invalide.' });
        return;
      }
    }

    const staffAuth = await authenticateLocalStaffFile(cleanId, password);
    if (!staffAuth) {
      sendJson(res, 401, {
        error: isRootId
          ? 'Mot de passe Admin Principal invalide.'
          : 'Identifiant ou mot de passe collaborateur invalide.',
      });
      return;
    }

    sendJson(res, 200, staffAuth);
  } catch {
    sendJson(res, 500, {
      error: "Erreur interne lors de l'authentification administrateur.",
    });
  }
}
