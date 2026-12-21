import { useState, useEffect, useRef, FormEvent } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Lock,
  Trash2,
  KeyRound,
  RefreshCw,
  Check,
  Users,
} from 'lucide-react';
import type { StaffAccountView, StaffPermissions } from '../../types/store';
import {
  createLocalStaffAccount,
  deleteLocalStaffAccount,
  listLocalStaffAccounts,
  patchLocalStaffAccount,
  safeParseJson,
} from '../../services/localAdminFallback';

interface StaffRbacPanelProps {
  token: string;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

const PERMISSION_LABELS: Array<{
  key: keyof StaffPermissions;
  label: string;
  hint: string;
}> = [
  {
    key: 'viewOrders',
    label: 'Consulter les commandes',
    hint: 'Lecture des commandes clients et factures',
  },
  {
    key: 'editOrders',
    label: 'Modifier les statuts commandes',
    hint: 'Expédition T2 et statut paiement',
  },
  {
    key: 'hideRevenue',
    label: 'Masquer totalement le chiffre d’affaires',
    hint: 'Remplace tous les montants € par "Masqué (RBAC)"',
  },
  {
    key: 'hideCatalog',
    label: 'Masquer totalement le catalogue',
    hint: 'Empêche de consulter ou modifier la liste produits',
  },
  {
    key: 'editCatalog',
    label: 'Modifier le catalogue & CSV/JSON',
    hint: 'Édition prix, stocks, suppression et import/export',
  },
  {
    key: 'manageXpAkontche',
    label: 'Accès module XP AKONTCHE',
    hint: 'Analyse photo et ajout rapide de fiches',
  },
  {
    key: 'manageBranding',
    label: 'Studio Style & Facturation PDF',
    hint: 'Personnalisation logo, polices, couleurs et filigrane',
  },
  {
    key: 'manageSettings',
    label: 'Paramètres légaux, partenaires & logistique',
    hint: 'Taxes, frais de transport et fournisseurs',
  },
  {
    key: 'managePayments',
    label: 'Hub Gestion des Paiements (11 passerelles)',
    hint: 'Clés API, transactions et remboursements',
  },
  {
    key: 'manageCommunications',
    label: 'Workflow Emails T1–T4',
    hint: 'Relances SAV J+7 et codes promo J+21',
  },
  {
    key: 'viewCustomers',
    label: 'Consulter données clients',
    hint: 'Accès aux adresses et historiques clients',
  },
];

const DEFAULT_STAFF_PERMISSIONS: StaffPermissions = {
  viewOrders: true,
  editOrders: false,
  hideRevenue: false,
  hideCatalog: false,
  editCatalog: false,
  manageXpAkontche: false,
  viewCustomers: true,
  manageBranding: false,
  manageSettings: false,
  managePayments: false,
  manageCommunications: false,
};

const RBAC_ROLE_PRESETS: Array<{
  id: string;
  label: string;
  description: string;
  permissions: StaffPermissions;
}> = [
  {
    id: 'admin_general',
    label: 'Admin Général',
    description: 'Tous les droits opérationnels (hors modification du compte Root)',
    permissions: {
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
    },
  },
  {
    id: 'stock',
    label: 'Stock & Logistique',
    description: 'Catalogue, CSV/Excel, XP AKONTCHE & préparation commandes (CA masqué)',
    permissions: {
      viewOrders: true,
      editOrders: true,
      hideRevenue: true,
      hideCatalog: false,
      editCatalog: true,
      manageXpAkontche: true,
      viewCustomers: false,
      manageBranding: false,
      manageSettings: false,
      managePayments: false,
      manageCommunications: false,
    },
  },
  {
    id: 'comptabilite',
    label: 'Comptabilité & Finance',
    description: 'Facturation FR/DE, passerelles de paiement, TVA & exports comptables',
    permissions: {
      viewOrders: true,
      editOrders: false,
      hideRevenue: false,
      hideCatalog: false,
      editCatalog: false,
      manageXpAkontche: false,
      viewCustomers: true,
      manageBranding: false,
      manageSettings: true,
      managePayments: true,
      manageCommunications: false,
    },
  },
  {
    id: 'support',
    label: 'Support Client & SAV',
    description: 'Suivi commandes, clients & relances e-mails T1–T4 (CA masqué)',
    permissions: {
      viewOrders: true,
      editOrders: true,
      hideRevenue: true,
      hideCatalog: false,
      editCatalog: false,
      manageXpAkontche: false,
      viewCustomers: true,
      manageBranding: false,
      manageSettings: false,
      managePayments: false,
      manageCommunications: true,
    },
  },
];

function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#';
  const buf = new Uint32Array(10);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < buf.length; i++) {
      buf[i] = Math.floor(Math.random() * chars.length);
    }
  }
  let out = 'LS-';
  for (let i = 0; i < buf.length; i++) {
    out += chars[buf[i] % chars.length];
  }
  return out;
}

export function StaffRbacPanel({
  token,
  onNotify,
  onError,
}: StaffRbacPanelProps) {
  const [staff, setStaff] = useState<StaffAccountView[]>([]);
  const [rootIdentifier, setRootIdentifier] = useState('topisaid0@gmail.com');
  const [isLoading, setIsLoading] = useState(true);

  // Create collaborator form
  const [identifier, setIdentifier] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [tempPassword, setTempPassword] = useState(() =>
    generateTempPassword()
  );
  const [newPerms, setNewPerms] = useState<StaffPermissions>(
    DEFAULT_STAFF_PERMISSIONS
  );
  const [isCreating, setIsCreating] = useState(false);

  // Reset temp password state
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  const isLocalOnly = !token || token === 'local-admin-session';

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const loadStaff = async () => {
    setIsLoading(true);
    if (isLocalOnly) {
      setStaff(listLocalStaffAccounts());
      setIsLoading(false);
      return;
    }
    try {
      const res = await fetch('/api/admin/staff', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await safeParseJson<{
        staff?: StaffAccountView[];
        rootIdentifier?: string;
        error?: string;
      }>(res);
      if (parsed.apiUnavailable) {
        setStaff(listLocalStaffAccounts());
        return;
      }
      if (!parsed.ok || !parsed.data) {
        onErrorRef.current(parsed.error || 'Accès réservé exclusivement à l’Admin Principal.');
        return;
      }
      setStaff(parsed.data.staff || []);
      if (parsed.data.rootIdentifier) setRootIdentifier(parsed.data.rootIdentifier);
    } catch {
      setStaff(listLocalStaffAccounts());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadStaff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const applyLocalCreate = () => {
    const localRes = createLocalStaffAccount({
      identifier: identifier.trim(),
      displayName: displayName.trim() || identifier.trim(),
      tempPassword: tempPassword.trim(),
      permissions: newPerms,
    });
    if (localRes.error || !localRes.staff) {
      onError(localRes.error || 'Création collaborateur impossible.');
      return;
    }
    setStaff(localRes.staff);
    onNotify(
      `Collaborateur "${identifier.trim()}" créé (Mode Local). Mot de passe temporaire : ${tempPassword.trim()}`
    );
    setIdentifier('');
    setDisplayName('');
    setTempPassword(generateTempPassword());
    setNewPerms(DEFAULT_STAFF_PERMISSIONS);
  };

  const handleCreateStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !tempPassword.trim()) {
      onError('Identifiant et mot de passe temporaire requis.');
      return;
    }
    setIsCreating(true);
    if (isLocalOnly) {
      applyLocalCreate();
      setIsCreating(false);
      return;
    }
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          identifier: identifier.trim(),
          displayName: displayName.trim() || identifier.trim(),
          tempPassword: tempPassword.trim(),
          permissions: newPerms,
        }),
      });
      const parsed = await safeParseJson<{
        staff?: StaffAccountView[];
        error?: string;
      }>(res);
      if (parsed.apiUnavailable) {
        applyLocalCreate();
        return;
      }
      if (!parsed.ok || !parsed.data?.staff) {
        onError(parsed.error || 'Création collaborateur impossible.');
        return;
      }
      setStaff(parsed.data.staff);
      onNotify(
        `Collaborateur "${identifier.trim()}" créé. Mot de passe temporaire à communiquer : ${tempPassword.trim()}`
      );
      setIdentifier('');
      setDisplayName('');
      setTempPassword(generateTempPassword());
      setNewPerms(DEFAULT_STAFF_PERMISSIONS);
    } catch {
      applyLocalCreate();
    } finally {
      setIsCreating(false);
    }
  };

  const handlePatchStaff = async (
    id: string,
    patch: {
      active?: boolean;
      permissions?: Partial<StaffPermissions>;
      tempPassword?: string;
    },
    successMsg: string
  ) => {
    const applyLocalPatch = () => {
      const localRes = patchLocalStaffAccount(id, patch);
      if (localRes.staff) {
        setStaff(localRes.staff);
        onNotify(successMsg);
      } else {
        onError(localRes.error || 'Mise à jour impossible.');
      }
    };

    if (isLocalOnly) {
      applyLocalPatch();
      return;
    }
    try {
      const res = await fetch(`/api/admin/staff/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      const parsed = await safeParseJson<{
        staff?: StaffAccountView[];
        error?: string;
      }>(res);
      if (parsed.apiUnavailable) {
        applyLocalPatch();
        return;
      }
      if (!parsed.ok || !parsed.data?.staff) {
        onError(parsed.error || 'Mise à jour impossible.');
        return;
      }
      setStaff(parsed.data.staff);
      onNotify(successMsg);
    } catch {
      applyLocalPatch();
    }
  };

  const handleDeleteStaff = async (member: StaffAccountView) => {
    const applyLocalDelete = () => {
      setStaff(deleteLocalStaffAccount(member.id));
      onNotify(`Accès staff "${member.identifier}" révoqué.`);
    };

    if (isLocalOnly) {
      applyLocalDelete();
      return;
    }
    try {
      const res = await fetch(
        `/api/admin/staff/${encodeURIComponent(member.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const parsed = await safeParseJson<{
        staff?: StaffAccountView[];
        error?: string;
      }>(res);
      if (parsed.apiUnavailable) {
        applyLocalDelete();
        return;
      }
      if (!parsed.ok || !parsed.data?.staff) {
        onError(parsed.error || 'Suppression impossible.');
        return;
      }
      setStaff(parsed.data.staff);
      onNotify(`Accès staff "${member.identifier}" révoqué.`);
    } catch {
      applyLocalDelete();
    }
  };

  return (
    <div className="space-y-6">
      {/* Locked Root Admin Banner */}
      <div className="bg-[#1E293B] text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 border border-slate-700">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#059669]/20 border border-[#10B981]/40 text-[#10B981] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold">
                Compte Racine Admin Principal (Verrouillé &amp; Protégé)
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold">
                <Lock className="w-3 h-3" />
                Root Protégé
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Identifiant maître :{' '}
              <span className="font-mono font-semibold text-white">
                {rootIdentifier}
              </span>{' '}
              · Aucun collaborateur staff ne peut consulter, modifier ou
              réinitialiser le mot de passe ou l’adresse e-mail de l’Admin
              Principal.
            </p>
          </div>
        </div>
      </div>

      {/* Add Collaborator Form */}
      <form
        onSubmit={handleCreateStaff}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#059669]" />
            <h3 className="text-sm font-bold text-[#1E293B]">
              Ajouter un Admin Secondaire / Collaborateur Staff
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            Changement de mot de passe imposé dès la 1ère connexion
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Identifiant ou Email collaborateur *
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="ex: atelier.lyon ou staff@libertysport.fr"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nom affiché / Poste
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ex : Responsable Logistique"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mot de passe unique temporaire *
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50"
              />
              <button
                type="button"
                onClick={() => setTempPassword(generateTempPassword())}
                title="Générer un nouveau mot de passe temporaire"
                className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 1-Click RBAC Role Presets */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#1E293B]">
              Profils Rôles Rapides (1 clic) &amp; Droits Granulaires RBAC
            </div>
            <span className="text-[11px] text-slate-500">
              Cliquez un profil puis ajustez les cases si besoin
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {RBAC_ROLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setNewPerms(preset.permissions);
                  if (!displayName.trim()) setDisplayName(preset.label);
                }}
                className="text-left p-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#059669] hover:bg-emerald-50/40 transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-[#1E293B]">
                  {preset.label}
                </div>
                <div className="text-[10px] text-slate-500 leading-snug mt-0.5">
                  {preset.description}
                </div>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
            {PERMISSION_LABELS.map((perm) => (
              <label
                key={perm.key}
                className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={newPerms[perm.key]}
                  onChange={(e) =>
                    setNewPerms((prev) => ({
                      ...prev,
                      [perm.key]: e.target.checked,
                    }))
                  }
                  className="mt-0.5 accent-[#059669]"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#1E293B]">
                    {perm.label}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-snug">
                    {perm.hint}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isCreating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>
              {isCreating
                ? 'Création...'
                : 'Créer le compte collaborateur'}
            </span>
          </button>
        </div>
      </form>

      {/* Existing Staff Accounts */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#059669]" />
            <span>Collaborateurs enregistrés ({staff.length})</span>
          </h3>
        </div>

        {isLoading ? (
          <div className="text-xs text-slate-500 py-4">
            Chargement des comptes staff...
          </div>
        ) : staff.length === 0 ? (
          <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-4">
            Aucun collaborateur secondaire configuré pour le moment.
          </div>
        ) : (
          <div className="space-y-4">
            {staff.map((member) => (
              <div
                key={member.id}
                className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#1E293B]">
                        {member.displayName}
                      </span>
                      <span className="text-xs font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                        {member.identifier}
                      </span>
                      {member.mustChangePassword && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                          Mot de passe temporaire en attente
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Créé le {member.createdAt.slice(0, 10)}
                      {member.lastLoginAt
                        ? ` · Dernière connexion : ${member.lastLoginAt.slice(0, 16)}`
                        : ' · Jamais connecté'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handlePatchStaff(
                          member.id,
                          { active: !member.active },
                          member.active
                            ? `Accès suspendu pour ${member.identifier}.`
                            : `Accès réactivé pour ${member.identifier}.`
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        member.active
                          ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                          : 'bg-slate-100 border-slate-300 text-slate-600'
                      }`}
                    >
                      {member.active ? 'Compte Actif' : 'Suspendu'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(
                          resetTargetId === member.id ? null : member.id
                        );
                        setResetPasswordValue(generateTempPassword());
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Réinitialiser MDP</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteStaff(member)}
                      title="Supprimer ce collaborateur"
                      className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {resetTargetId === member.id && (
                  <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200">
                    <span className="text-xs font-semibold text-amber-900">
                      Nouveau mot de passe temporaire :
                    </span>
                    <input
                      type="text"
                      value={resetPasswordValue}
                      onChange={(e) => setResetPasswordValue(e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-mono border border-amber-300 rounded bg-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await handlePatchStaff(
                          member.id,
                          { tempPassword: resetPasswordValue.trim() },
                          `Mot de passe temporaire mis à jour pour ${member.identifier} : ${resetPasswordValue.trim()}`
                        );
                        setResetTargetId(null);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#1E293B] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Valider</span>
                    </button>
                  </div>
                )}

                {/* Quick Role Preset Bar + Inline Permissions Checkboxes */}
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-500 mr-1">
                      Appliquer un rôle :
                    </span>
                    {RBAC_ROLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          handlePatchStaff(
                            member.id,
                            { permissions: preset.permissions },
                            `Profil "${preset.label}" appliqué à ${member.identifier}.`
                          )
                        }
                        className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:border-[#059669] text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {PERMISSION_LABELS.map((perm) => (
                    <label
                      key={perm.key}
                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(member.permissions[perm.key])}
                        onChange={(e) =>
                          handlePatchStaff(
                            member.id,
                            {
                              permissions: { [perm.key]: e.target.checked },
                            },
                            `Permissions mises à jour pour ${member.identifier}.`
                          )
                        }
                        className="accent-[#059669]"
                      />
                      <span className="truncate" title={perm.hint}>
                        {perm.label}
                      </span>
                    </label>
                  ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
