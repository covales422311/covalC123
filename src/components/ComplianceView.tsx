import { useEffect, useState } from 'react';
import { Search, ShieldCheck, X } from 'lucide-react';
import type { Language, StoreSettings } from '../types/store';
import type { LegalDocId } from './LegalPagesModal';
import { V2_TRANSLATIONS } from '../i18n/v2Translations';
import { QrCodeSvg } from './QrCodeSvg';

interface BatteryPassportDto {
  passportId: string;
  batterySerial: string;
  sku: string;
  modelName: string;
  regulationRef: string;
  effectiveDate: string;
  manufacturer: string;
  manufacturingPlant: string;
  chemistry: string;
  capacityKwh: number;
  nominalVoltageV: number;
  carbonFootprintKgCo2ePerKwh: number;
  recycledCobaltPct: number;
  recycledLithiumPct: number;
  recycledNickelPct: number;
  safetyCompliance: string[];
  recyclingInstructions: { fr: string; de: string; en: string };
  linkedVin: string | null;
  linkedOrderNumber: string | null;
  qrPayload: string;
}

interface ComplianceViewProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  settings: StoreSettings;
  onOpenLegal: (doc: LegalDocId) => void;
}

export function ComplianceView({
  isOpen,
  onClose,
  language,
  settings,
  onOpenLegal,
}: ComplianceViewProps) {
  const copy = V2_TRANSLATIONS[language].compliance;
  const [passports, setPassports] = useState<BatteryPassportDto[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<BatteryPassportDto | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/battery-passports')
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d.passports) ? d.passports : [];
        setPassports(list);
        if (list.length > 0) {
          setSelected((prev) => prev || list[0]);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered = passports.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.passportId.toLowerCase().includes(q) ||
      p.batterySerial.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.modelName.toLowerCase().includes(q) ||
      (p.linkedVin || '').toLowerCase().includes(q)
    );
  });

  const homologationRows = [
    {
      cls: 'EPAC 25',
      fr: 'Vélo à assistance électrique (25 km/h, 250 W)',
      de: 'Pedelec EN 15194 (25 km/h, 250 W)',
      license: 'Sans permis',
    },
    {
      cls: 'EDPM / ABE',
      fr: 'Trottinette 25 km/h max (assurance RC)',
      de: 'eKFV / ABE 20 km/h max (Kennzeichen)',
      license: 'FR 14+ / DE 14+',
    },
    {
      cls: 'AM / L1e',
      fr: 'Éq. 50 cm³ · 45 km/h max (BSR / AM)',
      de: 'Kleinkraftrad 45 km/h (AM)',
      license: 'FR 14+ / DE 15+',
    },
    {
      cls: 'A1 / L3e',
      fr: 'Éq. 125 cm³ · jusqu’à 11 kW',
      de: 'Leichtkraftrad bis 11 kW (A1 / B196)',
      license: 'A1 ou B+7h FR / B196 DE',
    },
    {
      cls: 'L6e',
      fr: 'Quadricycle léger 45 km/h (sans permis B)',
      de: 'Leichtkraftfahrzeug 45 km/h',
      license: 'AM (14 FR / 15 DE)',
    },
    {
      cls: 'L7e',
      fr: 'Quadricycle lourd jusqu’à 15 kW / 90 km/h',
      de: 'Schweres Vierradfahrzeug bis 15 kW',
      license: 'Permis B1 / B',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-5 sm:p-8 space-y-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-[#10B981]" />
              <span>{copy.title}</span>
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {copy.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-2 rounded-lg text-slate-500 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Battery Passport Lookup */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">
              {copy.registryTitle}
            </h3>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
              />
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 max-h-[340px] overflow-y-auto">
              {filtered.slice(0, 40).map((p) => {
                const active = selected?.passportId === p.passportId;
                return (
                  <button
                    key={p.passportId}
                    type="button"
                    onClick={() => setSelected(p)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2563EB]/10'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900'
                    }`}
                  >
                    <p className="font-mono text-xs font-semibold text-[#0F172A] dark:text-white">
                      {p.passportId}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {p.modelName} · {p.batterySerial} · {p.capacityKwh} kWh
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6">
            {selected ? (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono text-[#10B981]">
                      {selected.regulationRef} · {selected.effectiveDate}
                    </p>
                    <h4 className="text-xl font-bold text-[#0F172A] dark:text-white">
                      {selected.modelName}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selected.manufacturer} · {selected.manufacturingPlant}
                    </p>
                  </div>
                  <QrCodeSvg payload={selected.qrPayload} size={108} />
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {copy.serial}
                    </dt>
                    <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 break-all">
                      {selected.batterySerial}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {copy.chemistry}
                    </dt>
                    <dd className="font-semibold text-[#0F172A] dark:text-white mt-0.5">
                      {selected.chemistry}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {copy.capacityVoltage}
                    </dt>
                    <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                      {selected.capacityKwh} kWh / {selected.nominalVoltageV} V
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {copy.carbonFootprint}
                    </dt>
                    <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                      {selected.carbonFootprintKgCo2ePerKwh} kg CO₂e/kWh
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {copy.recycledContent}
                    </dt>
                    <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                      Li {selected.recycledLithiumPct}% · Co{' '}
                      {selected.recycledCobaltPct}% · Ni{' '}
                      {selected.recycledNickelPct}%
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      {copy.linkedVin}
                    </dt>
                    <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 break-all">
                      {selected.linkedVin || copy.unassigned}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <p>
                    <strong>{copy.safetyTransport}:</strong>{' '}
                    {selected.safetyCompliance.join(' · ')}
                  </p>
                  <p>{selected.recyclingInstructions[language]}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">{copy.empty}</p>
            )}
          </div>
        </div>

        {/* Road Homologation Reference Table */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-[#0F172A] dark:text-white">
            {copy.matrixTitle}
          </h3>
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full min-w-[600px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">Classe</th>
                  <th className="px-4 py-3 font-medium">France (FR)</th>
                  <th className="px-4 py-3 font-medium">Deutschland (DE)</th>
                  <th className="px-4 py-3 font-medium">Permis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {homologationRows.map((row) => (
                  <tr key={row.cls}>
                    <td className="px-4 py-3 font-mono font-semibold text-[#0F172A] dark:text-white whitespace-nowrap">
                      {row.cls}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {row.fr}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {row.de}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {row.license}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Direct Legal & Merchant Center Links */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div className="space-y-1.5">
            <h4 className="font-semibold text-[#0F172A] dark:text-white">
              {copy.imprintTitle}
            </h4>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              {settings.legal.companyName} · {settings.legal.hqAddress} · SIRET{' '}
              {settings.legal.siret}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal('mentions');
              }}
              className="text-[#2563EB] hover:underline font-medium cursor-pointer"
            >
              {copy.openLegal}
            </button>
          </div>
          <div className="space-y-1.5">
            <h4 className="font-semibold text-[#0F172A] dark:text-white">
              {copy.withdrawalTitle}
            </h4>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              {language === 'de'
                ? '14 Kalendertage ab Erhalt. Rücksendung von Lithium-Akkus in sicherer, zugelassener Transportverpackung.'
                : language === 'en'
                ? '14 calendar days from receipt. Lithium battery returns use certified protective transport packaging.'
                : '14 jours calendaires après réception. Les retours de batteries lithium s’effectuent dans un emballage de transport sécurisé homologué.'}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal('shipping_returns');
              }}
              className="text-[#2563EB] hover:underline font-medium cursor-pointer"
            >
              {copy.openLegal}
            </button>
          </div>
          <div className="space-y-1.5">
            <h4 className="font-semibold text-[#0F172A] dark:text-white">
              {copy.privacyTitle}
            </h4>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              {language === 'de'
                ? 'Verschlüsselte Zahlungsabwicklung über zertifizierte Zahlungsdienstleister; keine Klartext-Kartendaten gespeichert.'
                : language === 'en'
                ? 'Encrypted payment processing via certified providers; no raw card details are ever stored.'
                : 'Paiements sécurisés traités par des prestataires certifiés ; aucune donnée bancaire sensible n’est conservée.'}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal('privacy');
              }}
              className="text-[#2563EB] hover:underline font-medium cursor-pointer"
            >
              {copy.openLegal}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
