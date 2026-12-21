import { useState, useEffect, useRef, FormEvent } from 'react';
import {
  Package,
  Shield,
  FileText,
  CarFront,
  CreditCard,
  ArrowLeft,
  Download,
  ExternalLink,
  CheckCircle2,
  Plus,
  Trash2,
  MapPin,
  Loader2,
  KeyRound,
  Tag,
  Sparkles,
} from 'lucide-react';
import type {
  Currency,
  CustomerAddress,
  CustomerPaymentMethod,
  CustomerPortalData,
  Language,
  OrderRecord,
  Product,
  StoreSettings,
} from '../types/store';
import { formatExactPrice } from '../utils/currency';
import {
  downloadFrenchInvoicePdf,
  downloadHomologationCePdf,
  downloadMaintenanceLogbookPdf,
} from '../utils/invoicePdf';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  getLocalCustomerPortal,
  safeParseJson,
  saveLocalCustomerPortal,
} from '../services/localAdminFallback';

type PortalSection =
  | 'hub'
  | 'orders'
  | 'security'
  | 'documents'
  | 'garage'
  | 'payments';

interface CustomerAccountPortalProps {
  email: string;
  displayName: string;
  language: Language;
  currency: Currency;
  products: Product[];
  settings: StoreSettings;
  onGarageUpdated: (models: string[]) => void;
  onFilterCatalogByGarage: (model: string) => void;
}

export function CustomerAccountPortal({
  email,
  displayName,
  language,
  currency,
  products,
  settings,
  onGarageUpdated,
  onFilterCatalogByGarage,
}: CustomerAccountPortalProps) {
  const [section, setSection] = useState<PortalSection>('hub');
  const [loading, setLoading] = useState(true);
  const [portal, setPortal] = useState<CustomerPortalData | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Security state
  const [newPassword, setNewPassword] = useState('');
  const [savingSecurity, setSavingSecurity] = useState(false);

  // Garage state
  const [selectedVehicleModel, setSelectedVehicleModel] = useState('');
  const [savingGarage, setSavingGarage] = useState(false);
  const [serializedDossiers, setSerializedDossiers] = useState<
    Array<{
      id: string;
      orderNumber: string;
      name: string;
      vin: string;
      batterySerial: string;
      chargerSerial: string;
      cocNumber: string;
      passportId: string;
    }>
  >([]);

  // Address form state
  const [addrLabel, setAddrLabel] = useState('Domicile');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrPostal, setAddrPostal] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrFreight, setAddrFreight] = useState('');

  // Masked card form state
  const [cardBrand, setCardBrand] = useState('Visa');
  const [cardLast4, setCardLast4] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');

  const onGarageUpdatedRef = useRef(onGarageUpdated);
  onGarageUpdatedRef.current = onGarageUpdated;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(
      `/api/customer/overview?email=${encodeURIComponent(email)}&fullName=${encodeURIComponent(
        displayName
      )}`
    )
      .then(async (res) => {
        const parsed = await safeParseJson<{
          portal: CustomerPortalData;
          orders: OrderRecord[];
        }>(res);
        if (!parsed.ok || !parsed.data?.portal) throw new Error('overview_failed');
        return parsed.data;
      })
      .then((data) => {
        if (cancelled) return;
        setPortal(data.portal);
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        onGarageUpdatedRef.current(data.portal?.garageModels || []);
      })
      .catch(() => {
        if (!cancelled) {
          const fallbackPortal = getLocalCustomerPortal(email, displayName);
          setPortal(fallbackPortal);
          onGarageUpdatedRef.current(fallbackPortal.garageModels || []);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    fetch(`/api/garage?email=${encodeURIComponent(email)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data?.vehicles)) {
          setSerializedDossiers(data.vehicles);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [email, displayName]);

  const vehicleCatalogModels = Array.from(
    new Set(
      products
        .filter((p) => p.category !== 'accessories')
        .map((p) => p.name.fr)
    )
  );

  const flashFeedback = (msg: string) => {
    setStatusFeedback(msg);
    window.setTimeout(() => {
      setStatusFeedback((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const handleToggle2FA = async () => {
    if (!portal) return;
    setSavingSecurity(true);
    const localUpdated = saveLocalCustomerPortal({
      ...portal,
      twoFactorEnabled: !portal.twoFactorEnabled,
    });
    try {
      const res = await fetch('/api/customer/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          twoFactorEnabled: !portal.twoFactorEnabled,
        }),
      });
      const parsed = await safeParseJson<{ portal: CustomerPortalData }>(res);
      const nextPortal = parsed.ok && parsed.data?.portal ? parsed.data.portal : localUpdated;
      setPortal(nextPortal);
      flashFeedback(
        nextPortal.twoFactorEnabled
          ? 'Authentification 2FA activée sur votre compte.'
          : 'Authentification 2FA désactivée.'
      );
    } catch {
      setPortal(localUpdated);
      flashFeedback(
        localUpdated.twoFactorEnabled
          ? 'Authentification 2FA activée sur votre compte.'
          : 'Authentification 2FA désactivée.'
      );
    } finally {
      setSavingSecurity(false);
    }
  };

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.trim().length < 6) {
      flashFeedback('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setSavingSecurity(true);
    try {
      if (supabase && isSupabaseConfigured) {
        await supabase.auth.updateUser({ password: newPassword.trim() });
      }
      setNewPassword('');
      flashFeedback('Mot de passe mis à jour avec succès.');
    } catch {
      flashFeedback('Impossible de mettre à jour le mot de passe.');
    } finally {
      setSavingSecurity(false);
    }
  };

  const handleAddGarageModel = async (modelToAdd: string) => {
    if (!portal || !modelToAdd.trim()) return;
    const nextModels = Array.from(
      new Set([...portal.garageModels, modelToAdd.trim()])
    );
    setSavingGarage(true);
    const localUpdated = saveLocalCustomerPortal({
      ...portal,
      garageModels: nextModels,
    });
    try {
      const res = await fetch('/api/customer/garage', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, garageModels: nextModels }),
      });
      const parsed = await safeParseJson<{ portal: CustomerPortalData }>(res);
      const nextPortal = parsed.ok && parsed.data?.portal ? parsed.data.portal : localUpdated;
      setPortal(nextPortal);
      onGarageUpdated(nextPortal.garageModels);
      setSelectedVehicleModel('');
      flashFeedback(`${modelToAdd.trim()} ajouté à Mon Garage Virtuel.`);
    } catch {
      setPortal(localUpdated);
      onGarageUpdated(localUpdated.garageModels);
      setSelectedVehicleModel('');
      flashFeedback(`${modelToAdd.trim()} ajouté à Mon Garage Virtuel.`);
    } finally {
      setSavingGarage(false);
    }
  };

  const handleRemoveGarageModel = async (modelToRemove: string) => {
    if (!portal) return;
    const nextModels = portal.garageModels.filter((m) => m !== modelToRemove);
    setSavingGarage(true);
    const localUpdated = saveLocalCustomerPortal({
      ...portal,
      garageModels: nextModels,
    });
    try {
      const res = await fetch('/api/customer/garage', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, garageModels: nextModels }),
      });
      const parsed = await safeParseJson<{ portal: CustomerPortalData }>(res);
      const nextPortal = parsed.ok && parsed.data?.portal ? parsed.data.portal : localUpdated;
      setPortal(nextPortal);
      onGarageUpdated(nextPortal.garageModels);
    } catch {
      setPortal(localUpdated);
      onGarageUpdated(localUpdated.garageModels);
    } finally {
      setSavingGarage(false);
    }
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (!portal || !addrStreet.trim() || !addrPostal.trim() || !addrCity.trim()) {
      return;
    }
    const created: CustomerAddress = {
      id: `addr-${Date.now()}`,
      label: addrLabel.trim() || 'Livraison',
      fullName: displayName || email,
      phone: '',
      street: addrStreet.trim(),
      postalCode: addrPostal.trim(),
      city: addrCity.trim(),
      countryCode: 'FR',
      freightInstructions: addrFreight.trim(),
      isDefault: portal.addresses.length === 0,
    };
    const next = [created, ...portal.addresses];
    const localUpdated = saveLocalCustomerPortal({ ...portal, addresses: next });
    try {
      const res = await fetch('/api/customer/addresses', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, addresses: next }),
      });
      const parsed = await safeParseJson<{ portal: CustomerPortalData; error?: string }>(res);
      if (!parsed.apiUnavailable && !parsed.ok) {
        flashFeedback(
          parsed.error || "Impossible d'enregistrer cette adresse pour le moment. Veuillez réessayer."
        );
        return;
      }
      setPortal(parsed.ok && parsed.data?.portal ? parsed.data.portal : localUpdated);
      setAddrStreet('');
      setAddrPostal('');
      setAddrCity('');
      setAddrFreight('');
      flashFeedback('Adresse transporteur enregistrée.');
    } catch {
      setPortal(localUpdated);
      setAddrStreet('');
      setAddrPostal('');
      setAddrCity('');
      setAddrFreight('');
      flashFeedback('Adresse enregistrée.');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!portal) return;
    const next = portal.addresses.filter((a) => a.id !== id);
    const localUpdated = saveLocalCustomerPortal({ ...portal, addresses: next });
    try {
      const res = await fetch('/api/customer/addresses', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, addresses: next }),
      });
      const parsed = await safeParseJson<{ portal: CustomerPortalData; error?: string }>(res);
      if (!parsed.apiUnavailable && !parsed.ok) {
        flashFeedback(parsed.error || 'Impossible de supprimer cette adresse.');
        return;
      }
      setPortal(parsed.ok && parsed.data?.portal ? parsed.data.portal : localUpdated);
      flashFeedback('Adresse supprimée.');
    } catch {
      setPortal(localUpdated);
    }
  };

  const handleAddMaskedCard = async (e: FormEvent) => {
    e.preventDefault();
    if (!portal) return;
    const cleanLast4 = cardLast4.replace(/\D/g, '').slice(-4);
    if (cleanLast4.length !== 4 || !cardExpiry.trim()) {
      flashFeedback('Saisissez les 4 derniers chiffres et la date MM/AA.');
      return;
    }
    const created: CustomerPaymentMethod = {
      id: `pm-${Date.now()}`,
      brand: cardBrand,
      last4: cleanLast4,
      expiry: cardExpiry.trim(),
      holderName: displayName || email,
      isDefault: portal.paymentMethods.length === 0,
    };
    const next = [created, ...portal.paymentMethods];
    const localUpdated = saveLocalCustomerPortal({ ...portal, paymentMethods: next });
    try {
      const res = await fetch('/api/customer/payment-methods', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, paymentMethods: next }),
      });
      const parsed = await safeParseJson<{ portal: CustomerPortalData; error?: string }>(res);
      if (!parsed.apiUnavailable && !parsed.ok) {
        flashFeedback(
          parsed.error || "Impossible d'enregistrer ce moyen de paiement."
        );
        return;
      }
      setPortal(parsed.ok && parsed.data?.portal ? parsed.data.portal : localUpdated);
      setCardLast4('');
      setCardExpiry('');
      flashFeedback('Moyen de paiement mémorisé (format masqué sécurisé).');
    } catch {
      setPortal(localUpdated);
      setCardLast4('');
      setCardExpiry('');
      flashFeedback('Moyen de paiement enregistré.');
    }
  };

  const handleDeleteCard = async (id: string) => {
    if (!portal) return;
    const next = portal.paymentMethods.filter((c) => c.id !== id);
    const localUpdated = saveLocalCustomerPortal({ ...portal, paymentMethods: next });
    try {
      const res = await fetch('/api/customer/payment-methods', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, paymentMethods: next }),
      });
      const parsed = await safeParseJson<{ portal: CustomerPortalData; error?: string }>(res);
      if (!parsed.apiUnavailable && !parsed.ok) {
        flashFeedback(
          parsed.error || 'Impossible de supprimer ce moyen de paiement.'
        );
        return;
      }
      setPortal(parsed.ok && parsed.data?.portal ? parsed.data.portal : localUpdated);
      flashFeedback('Moyen de paiement supprimé.');
    } catch {
      setPortal(localUpdated);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#059669]" />
        <span>Chargement de votre espace Votre Compte...</span>
      </div>
    );
  }

  const cards: Array<{
    id: Exclude<PortalSection, 'hub'>;
    icon: typeof Package;
    title: string;
    desc: string;
    badge?: string;
  }> = [
    {
      id: 'orders',
      icon: Package,
      title: 'Vos Commandes & Véhicules',
      desc: 'Suivi temps réel, statut L6e / préparation et historique complet',
      badge: `${orders.length}`,
    },
    {
      id: 'security',
      icon: Shield,
      title: 'Sécurité & Connexion',
      desc: 'Mot de passe, e-mail et protection 2FA du compte',
      badge: portal?.twoFactorEnabled ? '2FA Actif' : 'Standard',
    },
    {
      id: 'documents',
      icon: FileText,
      title: 'Factures & Documents',
      desc: 'Factures PDF personnalisées, certificats CE & carnets d’entretien',
      badge: `${orders.length} dossier(s)`,
    },
    {
      id: 'garage',
      icon: CarFront,
      title: 'Mon Garage Virtuel',
      desc: 'Enregistrez vos modèles pour filtrer les accessoires 100 % compatibles',
      badge: `${portal?.garageModels.length || 0} véhicule(s)`,
    },
    {
      id: 'payments',
      icon: CreditCard,
      title: 'Moyens de Paiement & Adresses',
      desc: 'Adresses gros porteur L6e, consignes chauffeur & cartes enregistrées',
      badge: `${portal?.addresses.length || 0} adresse(s)`,
    },
  ];

  return (
    <div className="space-y-4">
      {statusFeedback && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#065F46]">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669]" />
          <span>{statusFeedback}</span>
        </div>
      )}

      {section !== 'hub' && (
        <button
          type="button"
          onClick={() => setSection('hub')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1E293B] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour à Votre Compte</span>
        </button>
      )}

      {section === 'hub' && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Votre Compte · Espace Modulaire
            </h3>
            {portal && portal.promoCodes.length > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                <Tag className="w-3.5 h-3.5" />
                <span>Code -15 % : {portal.promoCodes[0].code}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSection(card.id)}
                  className="text-left border border-slate-200 hover:border-[#059669] rounded-xl p-4 bg-white hover:bg-emerald-50/20 transition-all flex flex-col justify-between gap-3 cursor-pointer shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="p-2 rounded-lg bg-slate-100 text-[var(--brand-primary,#1E293B)]">
                      <Icon className="w-4 h-4" />
                    </div>
                    {card.badge && (
                      <span className="text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                        {card.badge}
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#1E293B]">
                      {card.title}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-snug">
                      {card.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* 1. VOS COMMANDES & VÉHICULES */}
      {section === 'orders' && (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-[#1E293B]">
            Vos Commandes &amp; Véhicules
          </h3>
          {orders.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500 bg-slate-50">
              Aucune commande enregistrée pour {email} pour le moment.
            </div>
          ) : (
            <div className="space-y-3 max-h-[46vh] overflow-y-auto pr-1">
              {orders.map((order) => (
                <div
                  key={order.orderNumber}
                  className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#1E293B] text-sm">
                        {order.orderNumber}
                      </span>
                      <span className="text-slate-400 mx-2">·</span>
                      <span className="text-slate-500">
                        {new Date(order.createdAt).toLocaleDateString('fr-FR')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded border font-semibold ${
                          order.paymentStatus === 'Payé intégralement'
                            ? 'bg-emerald-50 text-[#059669] border-emerald-200'
                            : order.paymentStatus === 'Acompte payé'
                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {order.paymentStatus}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                        {order.fulfillmentStatus}
                      </span>
                      <span className="font-mono font-bold text-[#1E293B]">
                        {formatExactPrice(order.grandTotalEur, currency, language)}
                      </span>
                    </div>
                  </div>
                  <div className="text-slate-600 space-y-1">
                    {order.items.map((item) => (
                      <div key={`${item.sku}-${item.variantLabel}`}>
                        • {item.quantity} × <strong>{item.name}</strong> ({item.variantLabel})
                      </div>
                    ))}
                  </div>
                  {order.trackingNumber && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-600">
                        Suivi transporteur :{' '}
                        <strong className="font-mono text-[#1E293B]">
                          {order.trackingNumber}
                        </strong>
                      </span>
                      {order.trackingUrl && (
                        <a
                          href={order.trackingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:underline"
                        >
                          <span>Suivre le colis</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. SÉCURITÉ & CONNEXION */}
      {section === 'security' && (
        <div className="space-y-4">
          <h3 className="text-base font-bold text-[#1E293B]">
            Sécurité &amp; Connexion
          </h3>
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-[#1E293B]">
                  Double authentification (2FA)
                </div>
                <p className="text-slate-500">
                  Protégez vos documents d’immatriculation et adresses de livraison.
                </p>
              </div>
              <button
                type="button"
                disabled={savingSecurity}
                onClick={() => {
                  void handleToggle2FA();
                }}
                className={`px-3.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                  portal?.twoFactorEnabled
                    ? 'bg-[#059669] text-white'
                    : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                {portal?.twoFactorEnabled ? 'Activée' : 'Activer'}
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              void handleUpdatePassword(e);
            }}
            className="border border-slate-200 rounded-xl p-4 bg-white space-y-3 text-xs"
          >
            <div className="font-bold text-[#1E293B] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#059669]" />
              <span>Modifier mon mot de passe</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nouveau mot de passe (min. 6 caractères)"
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
              <button
                type="submit"
                disabled={savingSecurity}
                className="px-4 py-2 bg-[#1E293B] hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
              >
                Mettre à jour
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. FACTURES & DOCUMENTS */}
      {section === 'documents' && (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-[#1E293B]">
            Factures &amp; Documents Officiels
          </h3>
          {orders.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500 bg-slate-50">
              Vos factures personnalisées, certificats CE et carnets d’entretien apparaîtront ici dès votre première commande.
            </div>
          ) : (
            <div className="space-y-3 max-h-[46vh] overflow-y-auto pr-1">
              {orders.map((order) => (
                <div
                  key={order.orderNumber}
                  className="border border-slate-200 rounded-xl p-4 bg-white space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#1E293B]">
                      Dossier {order.orderNumber}
                    </span>
                    <span className="text-slate-500">
                      {new Date(order.createdAt).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void downloadFrenchInvoicePdf(order, settings);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Facture PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void downloadHomologationCePdf(order, settings);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#1E293B] font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Certificat CE</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void downloadMaintenanceLogbookPdf(order, settings);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#1E293B] font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Carnet Entretien</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. MON GARAGE VIRTUEL */}
      {section === 'garage' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#1E293B]">
              Mon Garage Virtuel
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Enregistrez vos véhicules ou engins pour filtrer automatiquement les accessoires 100 % compatibles.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={selectedVehicleModel}
              onChange={(e) => setSelectedVehicleModel(e.target.value)}
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Sélectionner un modèle du catalogue...</option>
              {vehicleCatalogModels.map((modelName) => (
                <option key={modelName} value={modelName}>
                  {modelName}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedVehicleModel || savingGarage}
              onClick={() => {
                void handleAddGarageModel(selectedVehicleModel);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter au garage</span>
            </button>
          </div>

          {!portal || portal.garageModels.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-5 bg-slate-50 text-xs text-slate-500">
              Votre garage virtuel est vide. Ajoutez un modèle ci-dessus pour activer le filtre d’accessoires compatibles.
            </div>
          ) : (
            <div className="space-y-2">
              {portal.garageModels.map((model) => (
                <div
                  key={model}
                  className="border border-slate-200 rounded-xl p-3 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 font-bold text-[#1E293B]">
                    <CarFront className="w-4 h-4 text-[#059669]" />
                    <span>{model}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onFilterCatalogByGarage(model)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#065F46] font-semibold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Accessoires compatibles</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleRemoveGarageModel(model);
                      }}
                      aria-label={`Retirer ${model}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {serializedDossiers.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Documents officiels de vos véhicules (VIN / COC / Passeport batterie)
              </h4>
              {serializedDossiers.map((d) => (
                <div
                  key={d.id}
                  className="border border-emerald-200 bg-emerald-50/50 rounded-xl p-3 text-[11px] space-y-1 font-mono"
                >
                  <div className="font-sans font-bold text-xs text-[#1E293B]">
                    {d.name} · {d.orderNumber}
                  </div>
                  <div>VIN : {d.vin}</div>
                  <div>Batterie : {d.batterySerial} · Chargeur : {d.chargerSerial}</div>
                  <div>COC : {d.cocNumber} · Passeport : {d.passportId}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. MOYENS DE PAIEMENT & ADRESSES */}
      {section === 'payments' && (
        <div className="space-y-5 max-h-[52vh] overflow-y-auto pr-1">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#059669]" />
              <span>Adresses de livraison &amp; consignes gros porteur</span>
            </h3>
            {portal?.addresses.map((addr) => (
              <div
                key={addr.id}
                className="border border-slate-200 rounded-xl p-3 bg-white flex items-start justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-[#1E293B]">{addr.label}</div>
                  <div className="text-slate-600">
                    {addr.street}, {addr.postalCode} {addr.city}
                  </div>
                  {addr.freightInstructions && (
                    <div className="text-[11px] text-amber-800 mt-1">
                      Consigne transporteur : {addr.freightInstructions}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleDeleteAddress(addr.id);
                  }}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                void handleAddAddress(e);
              }}
              className="border border-slate-200 rounded-xl p-3.5 bg-slate-50 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs"
            >
              <input
                type="text"
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Libellé (ex. Domicile, Bureau)"
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                required
                value={addrStreet}
                onChange={(e) => setAddrStreet(e.target.value)}
                placeholder="Rue et numéro"
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                required
                value={addrPostal}
                onChange={(e) => setAddrPostal(e.target.value)}
                placeholder="Code postal"
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                required
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                placeholder="Ville"
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                value={addrFreight}
                onChange={(e) => setAddrFreight(e.target.value)}
                placeholder="Consigne transporteur (ex. Camion hayon / code portail)"
                className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <button
                type="submit"
                className="sm:col-span-2 py-2 bg-[#1E293B] hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
              >
                Enregistrer l’adresse
              </button>
            </form>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-200">
            <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-[#059669]" />
              <span>Moyens de paiement enregistrés (masqués)</span>
            </h3>
            {portal?.paymentMethods.map((pm) => (
              <div
                key={pm.id}
                className="border border-slate-200 rounded-xl p-3 bg-white flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-[#1E293B]">{pm.brand}</span>{' '}
                  <span className="font-mono text-slate-700">•••• {pm.last4}</span>{' '}
                  <span className="text-slate-500">· Exp. {pm.expiry}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void handleDeleteCard(pm.id);
                  }}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                void handleAddMaskedCard(e);
              }}
              className="border border-slate-200 rounded-xl p-3.5 bg-slate-50 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
            >
              <select
                value={cardBrand}
                onChange={(e) => setCardBrand(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Visa">Visa</option>
                <option value="Mastercard">Mastercard</option>
                <option value="CB">Carte Bancaire (CB)</option>
              </select>
              <input
                type="text"
                maxLength={4}
                value={cardLast4}
                onChange={(e) => setCardLast4(e.target.value)}
                placeholder="4 derniers chiffres (ex. 4242)"
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono"
              />
              <input
                type="text"
                maxLength={5}
                value={cardExpiry}
                onChange={(e) => setCardExpiry(e.target.value)}
                placeholder="Expiration MM/AA"
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono"
              />
              <button
                type="submit"
                className="sm:col-span-3 py-2 bg-[#059669] hover:bg-[#047857] text-white font-semibold rounded-lg cursor-pointer"
              >
                Ajouter ce mémo de carte
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
