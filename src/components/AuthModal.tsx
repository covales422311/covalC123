import { useState, useEffect, useRef, FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  X,
  User as UserIcon,
  Mail,
  Lock,
  LogOut,
  LogIn,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Package,
  Loader2,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AdminSessionInfo,
  Currency,
  Language,
  Product,
  StoreSettings,
} from '../types/store';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import { CustomerAccountPortal } from './CustomerAccountPortal';
import {
  authenticateLocalStaff,
  safeParseJson,
} from '../services/localAdminFallback';
import { trackCompleteRegistration } from '../services/consentService';

export interface InstantCustomer {
  id: string;
  email: string;
  fullName?: string;
}

interface StoredCustomerRecord {
  email: string;
  fullName?: string;
  passDigest: string;
}

const LOCAL_CUSTOMERS_KEY = 'liberty_customer_records_v1';

async function hashPass(email: string, password: string): Promise<string> {
  const raw = `${email.trim().toLowerCase()}::${password}`;
  try {
    if (window.crypto?.subtle) {
      const buf = await window.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(raw)
      );
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below
  }
  let acc = 0;
  for (let i = 0; i < raw.length; i += 1) {
    acc = (acc * 31 + raw.charCodeAt(i)) >>> 0;
  }
  return acc.toString(16);
}

function readLocalRecords(): StoredCustomerRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CUSTOMERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredCustomerRecord[]) : [];
  } catch {
    return [];
  }
}

async function saveLocalRecord(
  email: string,
  password: string,
  fullName?: string
): Promise<void> {
  try {
    const normalized = email.trim().toLowerCase();
    const passDigest = await hashPass(normalized, password);
    const existing = readLocalRecords().filter((r) => r.email !== normalized);
    existing.unshift({
      email: normalized,
      fullName: fullName?.trim() || undefined,
      passDigest,
    });
    window.localStorage.setItem(
      LOCAL_CUSTOMERS_KEY,
      JSON.stringify(existing.slice(0, 50))
    );
  } catch {
    // Ignore storage quota errors
  }
}

async function matchLocalRecord(
  email: string,
  password: string
): Promise<StoredCustomerRecord | null> {
  const normalized = email.trim().toLowerCase();
  const record = readLocalRecords().find((r) => r.email === normalized);
  if (!record) return null;
  const passDigest = await hashPass(normalized, password);
  return record.passDigest === passDigest ? record : null;
}

function isUnconfirmedError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('email not confirmed') ||
    lower.includes('not confirmed') ||
    lower.includes('non confirmé') ||
    lower.includes('confirm')
  );
}

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  instantCustomer: InstantCustomer | null;
  onInstantLogin: (customer: InstantCustomer) => void;
  onInstantLogout: () => void;
  onAdminLogin?: (adminToken: string, session?: AdminSessionInfo) => void;
  onOpenAdminPortal?: () => void;
  language: Language;
  currency: Currency;
  companyName?: string;
  products?: Product[];
  settings?: StoreSettings;
  onGarageUpdated?: (models: string[]) => void;
  onFilterCatalogByGarage?: (model: string) => void;
}

const AUTH_COPY: Record<
  Language,
  {
    titleAccount: string;
    titleLogin: string;
    subtitleLogin: string;
    tabLogin: string;
    tabRegister: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    loginBtn: string;
    registerBtn: string;
    loading: string;
    registerSuccessInstant: string;
    invalidCreds: string;
    weakPassword: string;
    connectedAs: string;
    verifiedEmail: string;
    recentOrders: string;
    loadingOrders: string;
    noOrders: string;
    signOut: string;
    close: string;
  }
> = {
  fr: {
    titleAccount: 'Mon Espace Client',
    titleLogin: 'Espace Client Liberty Sport',
    subtitleLogin:
      'Connectez-vous à votre Espace Client Liberty Sport pour suivre vos commandes et accélérer votre passage en caisse.',
    tabLogin: 'Se connecter',
    tabRegister: 'Créer un compte',
    fullNameLabel: 'Nom complet',
    fullNamePlaceholder: 'Ex. Camille Martin',
    emailLabel: 'Adresse e-mail',
    emailPlaceholder: 'vous@exemple.com',
    passwordLabel: 'Mot de passe',
    passwordPlaceholder: 'Minimum 6 caractères',
    loginBtn: 'Connexion instantanée',
    registerBtn: 'Créer mon compte et me connecter',
    loading: 'Connexion en cours...',
    registerSuccessInstant: 'Compte créé ! Bienvenue dans votre Espace Client.',
    invalidCreds: 'Adresse e-mail ou mot de passe incorrect.',
    weakPassword: 'Le mot de passe doit contenir au moins 6 caractères.',
    connectedAs: 'Espace Client connecté',
    verifiedEmail: 'Compte actif',
    recentOrders: 'Mes commandes récentes',
    loadingOrders: 'Chargement de vos commandes...',
    noOrders: 'Aucune commande associée à cet e-mail pour le moment.',
    signOut: 'Se déconnecter',
    close: 'Fermer',
  },
  de: {
    titleAccount: 'Mein Kundenkonto',
    titleLogin: 'Liberty Sport Kundenbereich',
    subtitleLogin:
      'Melden Sie sich in Ihrem Liberty Sport Kundenbereich an, um Bestellungen zu verfolgen und schneller zu bestellen.',
    tabLogin: 'Anmelden',
    tabRegister: 'Konto erstellen',
    fullNameLabel: 'Vollständiger Name',
    fullNamePlaceholder: 'z. B. Lukas Weber',
    emailLabel: 'E-Mail-Adresse',
    emailPlaceholder: 'sie@beispiel.de',
    passwordLabel: 'Passwort',
    passwordPlaceholder: 'Mindestens 6 Zeichen',
    loginBtn: 'Sofort anmelden',
    registerBtn: 'Konto erstellen & anmelden',
    loading: 'Anmeldung läuft...',
    registerSuccessInstant: 'Konto erstellt und direkt angemeldet!',
    invalidCreds: 'Ungültige E-Mail-Adresse oder falsches Passwort.',
    weakPassword: 'Das Passwort muss mindestens 6 Zeichen lang sein.',
    connectedAs: 'Kundenkonto aktiv',
    verifiedEmail: 'Aktives Konto',
    recentOrders: 'Meine letzten Bestellungen',
    loadingOrders: 'Bestellungen werden geladen...',
    noOrders: 'Noch keine Bestellungen für diese E-Mail-Adresse gefunden.',
    signOut: 'Abmelden',
    close: 'Schließen',
  },
  en: {
    titleAccount: 'My Customer Account',
    titleLogin: 'Liberty Sport Customer Portal',
    subtitleLogin:
      'Sign in to your Liberty Sport customer portal to track orders and enjoy express checkout.',
    tabLogin: 'Sign In',
    tabRegister: 'Create Account',
    fullNameLabel: 'Full name',
    fullNamePlaceholder: 'e.g. Alex Taylor',
    emailLabel: 'Email address',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'At least 6 characters',
    loginBtn: 'Sign In',
    registerBtn: 'Create Account & Sign In',
    loading: 'Signing in...',
    registerSuccessInstant: 'Account created and signed in!',
    invalidCreds: 'Invalid email address or password.',
    weakPassword: 'Password must be at least 6 characters.',
    connectedAs: 'Customer Portal Active',
    verifiedEmail: 'Active account',
    recentOrders: 'My recent orders',
    loadingOrders: 'Loading your orders...',
    noOrders: 'No orders found for this email yet.',
    signOut: 'Sign Out',
    close: 'Close',
  },
};

export function AuthModal({
  isOpen,
  onClose,
  user,
  instantCustomer,
  onInstantLogin,
  onInstantLogout,
  onAdminLogin,
  onOpenAdminPortal,
  language,
  currency,
  products = [],
  settings = DEFAULT_STORE_SETTINGS,
  onGarageUpdated,
  onFilterCatalogByGarage,
}: AuthModalProps) {
  const c = AUTH_COPY[language];
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [adminSetupNeeded, setAdminSetupNeeded] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [activeAdminToken, setActiveAdminToken] = useState<string | null>(null);
  const [activeAdminSession, setActiveAdminSession] = useState<AdminSessionInfo | undefined>(undefined);

  const activeEmail = user?.email || instantCustomer?.email || null;
  const activeDisplayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    instantCustomer?.fullName ||
    activeEmail?.split('@')[0] ||
    '';
  const isLoggedIn = Boolean(activeEmail);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const wasOpenRef = useRef(false);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseRef.current();
    }
    if (isOpen) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
      if (!wasOpenRef.current) {
        setErrorMsg(null);
        setAdminSetupNeeded(false);
        setSuccessMsg(null);
      }
    }
    wasOpenRef.current = isOpen;
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !activeEmail || !supabase) {
      setActiveAdminToken(null);
      setActiveAdminSession(undefined);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (cancelled) return;
        const accessToken = data.session?.access_token;
        if (!accessToken) {
          setActiveAdminToken(null);
          setActiveAdminSession(undefined);
          return;
        }
        const res = await fetch('/api/admin/supabase-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken }),
        });
        const parsed = await safeParseJson<{
          token?: string;
          session?: AdminSessionInfo;
        }>(res);
        if (!cancelled && parsed.ok && parsed.data) {
          setActiveAdminToken(parsed.data.token || null);
          setActiveAdminSession(parsed.data.session);
        } else if (!cancelled) {
          setActiveAdminToken(null);
          setActiveAdminSession(undefined);
        }
      } catch {
        if (!cancelled) {
          setActiveAdminToken(null);
          setActiveAdminSession(undefined);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeEmail]);

  if (!isOpen) return null;

  const completeInstantLogin = (
    customerEmail: string,
    customerId?: string,
    customerFullName?: string
  ) => {
    onInstantLogin({
      id: customerId || `cust-${Date.now()}`,
      email: customerEmail,
      fullName: customerFullName?.trim() || undefined,
    });
    setPassword('');
    onClose();
  };

  const trySupabaseAdminLogin = async (
    accessToken: string,
    adminPwd: string
  ): Promise<{ token: string; session?: AdminSessionInfo } | null> => {
    try {
      const res = await fetch('/api/admin/supabase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken, adminPassword: adminPwd }),
      });
      const parsed = await safeParseJson<{
        token?: string;
        session?: AdminSessionInfo;
      }>(res);
      if (!parsed.ok || !parsed.data?.token) return null;
      return { token: parsed.data.token, session: parsed.data.session };
    } catch {
      return null;
    }
  };

  const tryServerAdminPasswordLogin = async (
    cleanIdentifier: string,
    adminPwd: string
  ): Promise<
    { token: string; session?: AdminSessionInfo; setupRequired?: boolean } | null
  > => {
    try {
      const payload = JSON.stringify({
        identifier: cleanIdentifier,
        password: adminPwd,
      });
      let res = await fetch('/api/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      let parsed = await safeParseJson<{
        token?: string;
        session?: AdminSessionInfo;
        code?: string;
      }>(res);

      if (parsed.apiUnavailable) {
        res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
        });
        parsed = await safeParseJson<{
          token?: string;
          session?: AdminSessionInfo;
          code?: string;
        }>(res);
      }

      if (parsed.ok && parsed.data?.token) {
        return { token: parsed.data.token, session: parsed.data.session };
      }
      if (res.status === 403 && parsed.data?.code === 'ADMIN_SETUP_REQUIRED') {
        return { token: '', setupRequired: true };
      }
      if (res.status === 401) {
        return null;
      }
      return authenticateLocalStaff(cleanIdentifier, adminPwd);
    } catch {
      return authenticateLocalStaff(cleanIdentifier, adminPwd);
    }
  };

  const completeAdminRedirect = (token: string, session?: AdminSessionInfo) => {
    onInstantLogout();
    setPassword('');
    onClose();
    if (onAdminLogin) {
      onAdminLogin(token, session);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setAdminSetupNeeded(false);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg(c.invalidCreds);
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        // Check server-side Root Admin or Staff credentials first
        const directAdmin = await tryServerAdminPasswordLogin(cleanEmail, password);
        if (directAdmin && directAdmin.token && onAdminLogin) {
          completeAdminRedirect(directAdmin.token, directAdmin.session);
          return;
        }

        if (supabase && isSupabaseConfigured && cleanEmail.includes('@')) {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (!error && data.session) {
            const adminRes = await trySupabaseAdminLogin(
              data.session.access_token,
              password
            );
            if (adminRes && onAdminLogin) {
              completeAdminRedirect(adminRes.token, adminRes.session);
              return;
            }
            onInstantLogout();
            setPassword('');
            onClose();
            return;
          }

          // Intercept any unconfirmed-account error and sign the customer in instantaneously
          if (error && isUnconfirmedError(error.message)) {
            const localRec = await matchLocalRecord(cleanEmail, password);
            if (!localRec) {
              await saveLocalRecord(cleanEmail, password);
            }
            completeInstantLogin(
              cleanEmail,
              undefined,
              localRec?.fullName
            );
            return;
          }
        }

        // Check local customer record (e.g., created previously with unconfirmed email)
        const matchedLocal = await matchLocalRecord(cleanEmail, password);
        if (matchedLocal) {
          completeInstantLogin(cleanEmail, undefined, matchedLocal.fullName);
          return;
        }

        setErrorMsg(c.invalidCreds);
      } else {
        if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
          setErrorMsg(c.invalidCreds);
          return;
        }
        if (password.length < 6) {
          setErrorMsg(c.weakPassword);
          return;
        }

        const cleanName = fullName.trim();
        await saveLocalRecord(cleanEmail, password, cleanName);

        if (supabase && isSupabaseConfigured) {
          const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              data: {
                full_name: cleanName || undefined,
              },
            },
          });

          if (!error && data.session) {
            trackCompleteRegistration('email');
            onInstantLogout();
            setPassword('');
            setSuccessMsg(c.registerSuccessInstant);
            onClose();
            return;
          }

          // If user already exists, attempt immediate sign-in
          if (
            error &&
            error.message.toLowerCase().includes('already registered')
          ) {
            const { data: signInData, error: signInErr } =
              await supabase.auth.signInWithPassword({
                email: cleanEmail,
                password,
              });
            if (!signInErr && signInData.session) {
              onInstantLogout();
              setPassword('');
              onClose();
              return;
            }
            if (signInErr && !isUnconfirmedError(signInErr.message)) {
              setErrorMsg(c.invalidCreds);
              return;
            }
          } else if (error && !isUnconfirmedError(error.message)) {
            const lowerMsg = error.message.toLowerCase();
            if (lowerMsg.includes('password')) {
              setErrorMsg(c.weakPassword);
            } else if (lowerMsg.includes('rate limit') || lowerMsg.includes('too many')) {
              setErrorMsg(
                'Trop de tentatives. Veuillez patienter quelques instants avant de réessayer.'
              );
            } else {
              setErrorMsg(
                'Impossible de créer le compte pour cette adresse e-mail. Vérifiez vos informations.'
              );
            }
            return;
          }

          // Intercept missing session (email confirmation required) or confirmation error -> instant sign-in
          trackCompleteRegistration('email');
          completeInstantLogin(cleanEmail, data?.user?.id, cleanName);
          return;
        }

        trackCompleteRegistration('email');
        completeInstantLogin(cleanEmail, undefined, cleanName);
      }
    } catch {
      const matchedLocal = await matchLocalRecord(cleanEmail, password);
      if (matchedLocal) {
        completeInstantLogin(
          cleanEmail,
          undefined,
          matchedLocal.fullName || fullName.trim()
        );
        return;
      }
      setErrorMsg(
        mode === 'register'
          ? 'Erreur réseau lors de l’inscription. Veuillez réessayer.'
          : c.invalidCreds
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    onInstantLogout();
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore
      }
    }
    onGarageUpdated?.([]);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className={`bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-h-[92vh] overflow-y-auto min-w-0 ${
          isLoggedIn ? 'max-w-3xl' : 'max-w-lg'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#059669] border border-emerald-200 flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="auth-modal-title"
                className="text-base sm:text-lg font-bold text-[#1E293B] truncate"
              >
                {isLoggedIn ? c.titleAccount : c.titleLogin}
              </h2>
              {!isLoggedIn && (
                <p className="text-[11px] sm:text-xs text-slate-500 break-words">
                  {c.subtitleLogin}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={c.close}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {isLoggedIn && activeEmail ? (
            <div className="space-y-5">
              {/* Profile card */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[var(--brand-primary,#1E293B)] text-white font-bold text-sm flex items-center justify-center uppercase shrink-0">
                    {activeDisplayName.slice(0, 2) || 'CL'}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#1E293B] truncate">
                      {activeDisplayName}
                    </div>
                    <div className="text-xs text-slate-600 truncate">
                      {activeEmail}
                    </div>
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {c.connectedAs} · {c.verifiedEmail}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{c.signOut}</span>
                </button>
              </div>

              {activeAdminToken && onAdminLogin && (
                <button
                  type="button"
                  onClick={() => completeAdminRedirect(activeAdminToken, activeAdminSession)}
                  className="w-full py-2.5 px-4 bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Accéder à l’Espace Administrateur</span>
                </button>
              )}

              <CustomerAccountPortal
                email={activeEmail}
                displayName={activeDisplayName}
                language={language}
                currency={currency}
                products={products}
                settings={settings}
                onGarageUpdated={(models) => onGarageUpdated?.(models)}
                onFilterCatalogByGarage={(model) => {
                  onFilterCatalogByGarage?.(model);
                  onClose();
                }}
              />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Mode tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#1E293B] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{c.tabLogin}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[#1E293B] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{c.tabRegister}</span>
                </button>
              </div>

              {errorMsg && (
                <div className="space-y-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="break-words">{errorMsg}</span>
                  </div>
                  {adminSetupNeeded && onOpenAdminPortal && (
                    <button
                      type="button"
                      onClick={onOpenAdminPortal}
                      className="w-full py-2 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Configurer mon mot de passe Admin →
                    </button>
                  )}
                </div>
              )}

              {successMsg && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-[#047857]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="break-words">{successMsg}</span>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {c.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={c.fullNamePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {c.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={mode === 'login' ? 'text' : 'email'}
                    inputMode="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={c.emailPlaceholder}
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {c.passwordLabel}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={c.passwordPlaceholder}
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label="Afficher ou masquer le mot de passe"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPwd ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {isSubmitting
                    ? c.loading
                    : mode === 'login'
                    ? c.loginBtn
                    : c.registerBtn}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
