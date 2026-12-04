import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AdminSessionInfo,
  CommunicationJobRecord,
  CustomerAddress,
  CustomerPaymentMethod,
  CustomerPortalData,
  OrderRecord,
  StaffAccountView,
  StaffPermissions,
  StoreSettings,
} from '../src/types/store.ts';
import { resolveServerDataDir } from './dataDir.ts';

const DATA_DIR = resolveServerDataDir();
const SECRET_FILE = path.join(DATA_DIR, '.auth-secret');
const STAFF_FILE = path.join(DATA_DIR, 'staff-rbac.json');
const CUSTOMERS_FILE = path.join(DATA_DIR, 'customers-state.json');
const COMMS_FILE = path.join(DATA_DIR, 'communications-state.json');

export const ROOT_EMAIL = 'topisaid0@gmail.com';

export const ROOT_PERMISSIONS: StaffPermissions = {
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

export const DEFAULT_STAFF_PERMISSIONS: StaffPermissions = {
  viewOrders: true,
  editOrders: false,
  hideRevenue: true,
  hideCatalog: false,
  editCatalog: false,
  manageXpAkontche: false,
  viewCustomers: true,
  manageBranding: false,
  manageSettings: false,
  managePayments: false,
  manageCommunications: false,
};

interface StoredStaffAccount {
  id: string;
  identifier: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  active: boolean;
  mustChangePassword: boolean;
  permissions: StaffPermissions;
  createdAt: string;
  lastLoginAt?: string;
}

interface StoredCustomerProfile {
  email: string;
  fullName: string;
  twoFactorEnabled: boolean;
  garageModels: string[];
  addresses: CustomerAddress[];
  paymentMethods: CustomerPaymentMethod[];
  promoCodes: Array<{
    code: string;
    discountPercent: number;
    scope: string;
    expiresAt: string;
  }>;
}

let cachedSecret: string | null = null;
let staffAccounts: StoredStaffAccount[] = [];
let customerProfiles: Record<string, StoredCustomerProfile> = {};
let communicationJobs: CommunicationJobRecord[] = [];
const revokedTokens = new Set<string>();

async function ensureDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function getAuthSecret(): Promise<string> {
  if (cachedSecret) return cachedSecret;

  const explicitEnvSecret = (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    ''
  ).trim();
  if (explicitEnvSecret.length >= 16) {
    cachedSecret = explicitEnvSecret;
    return cachedSecret;
  }

  // Derive consistently across serverless cold starts if a private server secret is configured in env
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
    cachedSecret = crypto
      .createHmac('sha256', envSeed.trim())
      .update('liberty-sport-admin-rbac-session-v1')
      .digest('hex');
    return cachedSecret;
  }

  await ensureDir();
  try {
    const existing = (await fs.readFile(SECRET_FILE, 'utf8')).trim();
    if (existing.length >= 32) {
      cachedSecret = existing;
      return existing;
    }
  } catch {
    // Generate persistent auth secret on first run
  }
  const generated = crypto.randomBytes(32).toString('hex');
  await fs.writeFile(SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
  cachedSecret = generated;
  return generated;
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasswordHash(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function sanitizePermissions(input?: Partial<StaffPermissions>): StaffPermissions {
  return {
    viewOrders: input?.viewOrders ?? DEFAULT_STAFF_PERMISSIONS.viewOrders,
    editOrders: input?.editOrders ?? DEFAULT_STAFF_PERMISSIONS.editOrders,
    hideRevenue: input?.hideRevenue ?? DEFAULT_STAFF_PERMISSIONS.hideRevenue,
    hideCatalog: input?.hideCatalog ?? DEFAULT_STAFF_PERMISSIONS.hideCatalog,
    editCatalog: input?.editCatalog ?? DEFAULT_STAFF_PERMISSIONS.editCatalog,
    manageXpAkontche: input?.manageXpAkontche ?? DEFAULT_STAFF_PERMISSIONS.manageXpAkontche,
    viewCustomers: input?.viewCustomers ?? DEFAULT_STAFF_PERMISSIONS.viewCustomers,
    manageBranding: input?.manageBranding ?? DEFAULT_STAFF_PERMISSIONS.manageBranding,
    manageSettings: input?.manageSettings ?? DEFAULT_STAFF_PERMISSIONS.manageSettings,
    managePayments: input?.managePayments ?? DEFAULT_STAFF_PERMISSIONS.managePayments,
    manageCommunications: input?.manageCommunications ?? DEFAULT_STAFF_PERMISSIONS.manageCommunications,
  };
}

async function persistStaff(): Promise<void> {
  await ensureDir();
  await fs.writeFile(STAFF_FILE, JSON.stringify({ staff: staffAccounts }, null, 2), 'utf8');
}

async function persistCustomers(): Promise<void> {
  await ensureDir();
  await fs.writeFile(CUSTOMERS_FILE, JSON.stringify({ customers: customerProfiles }, null, 2), 'utf8');
}

async function persistComms(): Promise<void> {
  await ensureDir();
  await fs.writeFile(COMMS_FILE, JSON.stringify({ jobs: communicationJobs }, null, 2), 'utf8');
}

export async function initRbacAndWorkflows(): Promise<void> {
  await getAuthSecret();
  try {
    const raw = await fs.readFile(STAFF_FILE, 'utf8');
    const parsed = JSON.parse(raw) as { staff?: StoredStaffAccount[] };
    if (Array.isArray(parsed.staff)) staffAccounts = parsed.staff;
  } catch {
    staffAccounts = [];
  }
  try {
    const raw = await fs.readFile(CUSTOMERS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as { customers?: Record<string, StoredCustomerProfile> };
    if (parsed.customers && typeof parsed.customers === 'object') {
      customerProfiles = parsed.customers;
    }
  } catch {
    customerProfiles = {};
  }
  try {
    const raw = await fs.readFile(COMMS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as { jobs?: CommunicationJobRecord[] };
    if (Array.isArray(parsed.jobs)) communicationJobs = parsed.jobs;
  } catch {
    communicationJobs = [];
  }
}

export interface TokenPayload {
  role: 'root' | 'staff';
  staffId?: string;
  identifier: string;
  iat: number;
  exp: number;
}

export async function issueAdminToken(payload: Omit<TokenPayload, 'iat' | 'exp'>): Promise<string> {
  const secret = await getAuthSecret();
  const fullPayload: TokenPayload = {
    ...payload,
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days persistent signed token
  };
  const bodyB64 = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(bodyB64).digest('base64url');
  return `${bodyB64}.${sig}`;
}

export function revokeAdminToken(token: string): void {
  if (token) revokedTokens.add(token);
}

export async function resolveAdminSessionFromToken(token: string): Promise<AdminSessionInfo | null> {
  if (!token || revokedTokens.has(token)) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const bodyB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!bodyB64 || !sig) return null;

  const secret = await getAuthSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(bodyB64).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;

    if (payload.role === 'root') {
      return {
        role: 'root',
        identifier: payload.identifier || ROOT_EMAIL,
        displayName: 'Admin Principal (Direction)',
        mustChangePassword: false,
        permissions: ROOT_PERMISSIONS,
      };
    }

    const staff = staffAccounts.find((s) => s.id === payload.staffId);
    if (!staff || !staff.active) return null;
    return {
      role: 'staff',
      identifier: staff.identifier,
      displayName: staff.displayName,
      mustChangePassword: staff.mustChangePassword,
      permissions: sanitizePermissions(staff.permissions),
    };
  } catch {
    return null;
  }
}

export function isRootEmailIdentifier(identifier: string): boolean {
  return identifier.trim().toLowerCase() === ROOT_EMAIL;
}

export async function authenticateStaffMember(
  identifier: string,
  password: string
): Promise<{ account: StaffAccountView; token: string } | null> {
  const cleanId = identifier.trim().toLowerCase();
  if (!cleanId || isRootEmailIdentifier(cleanId)) return null;
  const staff = staffAccounts.find(
    (s) => s.identifier.toLowerCase() === cleanId && s.active
  );
  if (!staff) return null;
  if (!verifyPasswordHash(password, staff.salt, staff.passwordHash)) {
    return null;
  }
  staff.lastLoginAt = new Date().toISOString();
  await persistStaff();
  const token = await issueAdminToken({
    role: 'staff',
    staffId: staff.id,
    identifier: staff.identifier,
  });
  return {
    token,
    account: toStaffView(staff),
  };
}

function toStaffView(s: StoredStaffAccount): StaffAccountView {
  return {
    id: s.id,
    identifier: s.identifier,
    displayName: s.displayName,
    active: s.active,
    mustChangePassword: s.mustChangePassword,
    permissions: sanitizePermissions(s.permissions),
    createdAt: s.createdAt,
    lastLoginAt: s.lastLoginAt,
  };
}

export function listStaffAccounts(): StaffAccountView[] {
  return staffAccounts.map(toStaffView);
}

export async function createStaffAccount(input: {
  identifier: string;
  displayName: string;
  tempPassword: string;
  permissions?: Partial<StaffPermissions>;
}): Promise<StaffAccountView> {
  const cleanId = String(input.identifier || '').trim().toLowerCase();
  if (!cleanId || cleanId.length < 3) {
    throw new Error('Identifiant staff requis (minimum 3 caractères).');
  }
  if (isRootEmailIdentifier(cleanId)) {
    throw new Error('Compte racine protégé : cet identifiant ne peut pas être utilisé.');
  }
  if (staffAccounts.some((s) => s.identifier.toLowerCase() === cleanId)) {
    throw new Error('Un compte staff utilise déjà cet identifiant.');
  }
  const pwd = String(input.tempPassword || '').trim();
  if (pwd.length < 6) {
    throw new Error('Le mot de passe temporaire doit contenir au moins 6 caractères.');
  }
  const { salt, hash } = hashPassword(pwd);
  const created: StoredStaffAccount = {
    id: `staff-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    identifier: cleanId,
    displayName: String(input.displayName || cleanId).trim().slice(0, 60),
    salt,
    passwordHash: hash,
    active: true,
    mustChangePassword: true,
    permissions: sanitizePermissions(input.permissions),
    createdAt: new Date().toISOString(),
  };
  staffAccounts.unshift(created);
  await persistStaff();
  return toStaffView(created);
}

export async function updateStaffAccount(
  id: string,
  patch: {
    displayName?: string;
    active?: boolean;
    permissions?: Partial<StaffPermissions>;
    resetTempPassword?: string;
  }
): Promise<StaffAccountView> {
  const target = staffAccounts.find((s) => s.id === id);
  if (!target) {
    throw new Error('Compte staff introuvable.');
  }
  if (isRootEmailIdentifier(target.identifier)) {
    throw new Error('Compte Admin Principal verrouillé.');
  }
  if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
    target.displayName = patch.displayName.trim().slice(0, 60);
  }
  if (typeof patch.active === 'boolean') {
    target.active = patch.active;
  }
  if (patch.permissions) {
    target.permissions = sanitizePermissions({
      ...target.permissions,
      ...patch.permissions,
    });
  }
  if (typeof patch.resetTempPassword === 'string' && patch.resetTempPassword.trim().length >= 6) {
    const { salt, hash } = hashPassword(patch.resetTempPassword.trim());
    target.salt = salt;
    target.passwordHash = hash;
    target.mustChangePassword = true;
  }
  await persistStaff();
  return toStaffView(target);
}

export async function deleteStaffAccount(id: string): Promise<void> {
  const idx = staffAccounts.findIndex((s) => s.id === id);
  if (idx === -1) throw new Error('Compte staff introuvable.');
  if (isRootEmailIdentifier(staffAccounts[idx].identifier)) {
    throw new Error('Le compte Admin Principal est protégé.');
  }
  staffAccounts.splice(idx, 1);
  await persistStaff();
}

export async function changeStaffOwnPassword(
  identifier: string,
  currentPassword: string,
  newPassword: string
): Promise<StaffAccountView> {
  if (isRootEmailIdentifier(identifier)) {
    throw new Error('Le mot de passe maître est protégé et ne peut pas être modifié ici.');
  }
  const target = staffAccounts.find(
    (s) => s.identifier.toLowerCase() === identifier.trim().toLowerCase()
  );
  if (!target) throw new Error('Compte staff introuvable.');
  if (!verifyPasswordHash(currentPassword, target.salt, target.passwordHash)) {
    throw new Error('Mot de passe actuel incorrect.');
  }
  if (newPassword.trim().length < 8) {
    throw new Error('Le nouveau mot de passe doit contenir au moins 8 caractères.');
  }
  const { salt, hash } = hashPassword(newPassword.trim());
  target.salt = salt;
  target.passwordHash = hash;
  target.mustChangePassword = false;
  await persistStaff();
  return toStaffView(target);
}

// ================= CUSTOMER PORTAL STATE =================

function ensureCustomerProfile(email: string, fullName = ''): StoredCustomerProfile {
  const key = email.trim().toLowerCase();
  if (!customerProfiles[key]) {
    customerProfiles[key] = {
      email: key,
      fullName: fullName || key.split('@')[0],
      twoFactorEnabled: false,
      garageModels: [],
      addresses: [],
      paymentMethods: [
        {
          id: 'pm-demo-visa',
          brand: 'Visa',
          last4: '4242',
          expiry: '08/29',
          holderName: fullName || 'Client Liberty Sport',
          isDefault: true,
        },
      ],
      promoCodes: [],
    };
  } else if (fullName && (!customerProfiles[key].fullName || customerProfiles[key].fullName.includes('@'))) {
    customerProfiles[key].fullName = fullName;
  }
  return customerProfiles[key];
}

export async function getCustomerPortalOverview(
  email: string,
  fullName?: string
): Promise<CustomerPortalData> {
  const profile = ensureCustomerProfile(email, fullName);
  await persistCustomers();
  return profile;
}

export async function updateCustomerGarage(
  email: string,
  garageModels: string[]
): Promise<CustomerPortalData> {
  const profile = ensureCustomerProfile(email);
  profile.garageModels = Array.from(
    new Set(garageModels.map((m) => String(m).trim()).filter(Boolean))
  ).slice(0, 20);
  await persistCustomers();
  return profile;
}

export async function updateCustomerAddresses(
  email: string,
  addresses: CustomerAddress[]
): Promise<CustomerPortalData> {
  const profile = ensureCustomerProfile(email);
  profile.addresses = addresses.slice(0, 10);
  await persistCustomers();
  return profile;
}

export async function updateCustomerPaymentMethods(
  email: string,
  paymentMethods: CustomerPaymentMethod[]
): Promise<CustomerPortalData> {
  const profile = ensureCustomerProfile(email);
  profile.paymentMethods = paymentMethods.slice(0, 6);
  await persistCustomers();
  return profile;
}

export async function updateCustomerSecurity(
  email: string,
  twoFactorEnabled: boolean
): Promise<CustomerPortalData> {
  const profile = ensureCustomerProfile(email);
  profile.twoFactorEnabled = Boolean(twoFactorEnabled);
  await persistCustomers();
  return profile;
}

// ================= AUTOMATED COMMUNICATIONS WORKFLOW (T1 - T4) =================

function buildGdprEmailShell(
  settings: StoreSettings,
  title: string,
  bodyHtml: string
): string {
  const primary = settings.branding.primaryColor || '#003314';
  const accent = settings.branding.accentColor || '#C2410C';
  return `
  <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#ffffff;">
    <div style="background:${primary};color:#ffffff;padding:20px 24px;">
      <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.85;">${settings.legal.companyName}</div>
      <h1 style="margin:6px 0 0;font-size:20px;">${title}</h1>
    </div>
    <div style="padding:24px;color:#1e293b;font-size:14px;line-height:1.6;">
      ${bodyHtml}
      <div style="margin-top:20px;padding:12px 16px;background:#f8fafc;border-left:3px solid ${accent};font-size:12px;color:#475569;">
        Service Client & SAV Sélestat : ${settings.legal.phone} · ${settings.legal.email}
      </div>
    </div>
    <div style="background:#f1f5f9;padding:14px 24px;font-size:11px;color:#64748b;text-align:center;">
      ${settings.legal.companyName} · ${settings.legal.hqAddress} · Conforme RGPD (UE 2016/679).
    </div>
  </div>`;
}

export async function scheduleOrderCommunicationsT1(
  order: OrderRecord,
  settings: StoreSettings
): Promise<CommunicationJobRecord[]> {
  const now = new Date();
  const plus7 = new Date(now.getTime() + 7 * 86400 * 1000).toISOString();
  const plus21 = new Date(now.getTime() + 21 * 86400 * 1000).toISOString();
  const promoCode = `EVOL15-${order.orderNumber.slice(-4)}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;

  // Attach promo code to customer profile
  if (order.customer.email) {
    const profile = ensureCustomerProfile(order.customer.email, order.customer.fullName);
    if (!profile.promoCodes.some((p) => p.code === promoCode)) {
      profile.promoCodes.unshift({
        code: promoCode,
        discountPercent: 15,
        scope: 'Accessoires & Pièces Compatibles',
        expiresAt: new Date(now.getTime() + 90 * 86400 * 1000).toISOString(),
      });
      await persistCustomers();
    }
  }

  const itemsListHtml = order.items
    .map((i) => `<li><strong>${i.name}</strong> (×${i.quantity}) — ${i.unitPriceTtcEur.toFixed(2)} € TTC</li>`)
    .join('');

  const t1: CommunicationJobRecord = {
    id: `comm-t1-${order.orderNumber}`,
    type: 'T1_ORDER_CONFIRMATION',
    orderNumber: order.orderNumber,
    customerEmail: order.customer.email,
    customerName: order.customer.fullName,
    subject: `[T1] Confirmation de commande ${order.orderNumber} — ${settings.legal.companyName}`,
    status: 'sent',
    scheduledFor: now.toISOString(),
    sentAt: now.toISOString(),
    htmlBody: buildGdprEmailShell(
      settings,
      `Merci ${order.customer.fullName}, votre commande est confirmée`,
      `<p>Nous confirmons la bonne réception de votre commande <strong>${order.orderNumber}</strong> (${order.paymentStatus}).</p>
       <ul>${itemsListHtml}</ul>
       <p>Total TTC : <strong>${order.grandTotalEur.toFixed(2)} €</strong>${order.registrationFeeEur ? ` (dont ${order.registrationFeeEur.toFixed(2)} € de mise à la route et immatriculation L6e)` : ''}.</p>
       <p>Votre facture PDF personnalisée est dès à présent téléchargeable dans votre espace client <strong>Votre Compte → Factures & Documents</strong>.</p>`
    ),
  };

  const t3: CommunicationJobRecord = {
    id: `comm-t3-${order.orderNumber}`,
    type: 'T3_SAFETY_J7',
    orderNumber: order.orderNumber,
    customerEmail: order.customer.email,
    customerName: order.customer.fullName,
    subject: `[T3 · J+7] Conseils sécurité, batterie Lithium & vérifications — ${order.orderNumber}`,
    status: 'scheduled',
    scheduledFor: plus7,
    htmlBody: buildGdprEmailShell(
      settings,
      'Votre check-list sécurité J+7',
      `<p>Bonjour ${order.customer.fullName}, vous profitez maintenant de votre mobilité depuis une semaine.</p>
       <ul>
         <li><strong>Port du casque certifié CE EN 1078</strong> recommandé sur tous vos trajets urbains.</li>
         <li><strong>Préservation batterie Lithium/LFP :</strong> privilégiez les charges entre 20 % et 80 % et évitez le stockage prolongé sous 0 °C.</li>
         <li><strong>Engins évolutifs :</strong> vérifiez le verrouillage à clic sans outil des axes et le serrage du guidon.</li>
       </ul>`
    ),
  };

  const t4: CommunicationJobRecord = {
    id: `comm-t4-${order.orderNumber}`,
    type: 'T4_REVIEW_PROMO_J21',
    orderNumber: order.orderNumber,
    customerEmail: order.customer.email,
    customerName: order.customer.fullName,
    subject: `[T4 · J+21] Votre avis compte + Code -15 % Accessoires (${promoCode})`,
    status: 'scheduled',
    scheduledFor: plus21,
    promoCode,
    htmlBody: buildGdprEmailShell(
      settings,
      'Partagez votre expérience & profitez de -15 %',
      `<p>Bonjour ${order.customer.fullName}, après 21 jours d’utilisation, votre retour aide d’autres utilisateurs à choisir le bon véhicule.</p>
       <p>En remerciement, voici votre code privilège personnel sur tout le rayon Accessoires :</p>
       <div style="margin:16px 0;padding:14px;background:#f0fdf4;border:1px dashed #16a34a;text-align:center;font-size:18px;font-weight:bold;color:#003314;">${promoCode} (-15 %)</div>`
    ),
  };

  communicationJobs = [
    t1,
    t3,
    t4,
    ...communicationJobs.filter(
      (j) =>
        j.orderNumber !== order.orderNumber ||
        j.type === 'T2_DISPATCH_TRACKING'
    ),
  ];
  await persistComms();
  return [t1, t3, t4];
}

export async function triggerOrderDispatchT2(
  order: OrderRecord,
  settings: StoreSettings,
  customTrackingUrl?: string
): Promise<CommunicationJobRecord> {
  const now = new Date().toISOString();
  const trackingNum = order.trackingNumber || `FR-LS-${order.orderNumber.slice(-6)}`;
  const trackingUrl =
    customTrackingUrl ||
    order.trackingUrl ||
    `https://suivi.libertysport-mobility.fr/track/${trackingNum}`;
  order.trackingNumber = trackingNum;
  order.trackingUrl = trackingUrl;

  const t2: CommunicationJobRecord = {
    id: `comm-t2-${order.orderNumber}`,
    type: 'T2_DISPATCH_TRACKING',
    orderNumber: order.orderNumber,
    customerEmail: order.customer.email,
    customerName: order.customer.fullName,
    subject: `[T2] Expédition confirmée (${trackingNum}) & consignes colis volumineux`,
    status: 'sent',
    scheduledFor: now,
    sentAt: now,
    trackingUrl,
    htmlBody: buildGdprEmailShell(
      settings,
      'Votre commande vient de quitter notre atelier',
      `<p>Bonne nouvelle ${order.customer.fullName}, votre commande <strong>${order.orderNumber}</strong> est en route.</p>
       <p><strong>Numéro de suivi :</strong> ${trackingNum}<br/>
       <strong>Lien temps réel :</strong> <a href="${trackingUrl}">${trackingUrl}</a></p>
       <div style="margin:14px 0;padding:12px;background:#fff7ed;border:1px solid #fdba74;border-radius:8px;color:#9a3412;">
         <strong>Consigne obligatoire colis volumineux / véhicule :</strong><br/>
         Avant de signer le bon de livraison devant le chauffeur, inspectez l’emballage/palette et émettez des réserves précises et datées en cas d’impact apparent.
       </div>`
    ),
  };

  communicationJobs = [
    t2,
    ...communicationJobs.filter((j) => j.id !== t2.id),
  ];
  await persistComms();
  return t2;
}

export async function triggerSpecificCommunicationJob(
  jobId: string
): Promise<CommunicationJobRecord | null> {
  const target = communicationJobs.find((j) => j.id === jobId);
  if (!target) return null;
  target.status = 'sent';
  target.sentAt = new Date().toISOString();
  await persistComms();
  return target;
}

export async function processDueCommunicationJobs(): Promise<number> {
  const nowMs = Date.now();
  let count = 0;
  for (const job of communicationJobs) {
    if (job.status === 'scheduled' && Date.parse(job.scheduledFor) <= nowMs) {
      job.status = 'sent';
      job.sentAt = new Date().toISOString();
      count += 1;
    }
  }
  if (count > 0) await persistComms();
  return count;
}

export function listCommunicationJobs(): CommunicationJobRecord[] {
  return communicationJobs;
}
