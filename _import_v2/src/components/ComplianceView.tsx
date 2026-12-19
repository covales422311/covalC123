import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { BatteryPassport, Locale } from '../types';
import { TRANSLATIONS } from '../i18n';
import { QrCodeSvg } from './QrCodeSvg';

interface ComplianceViewProps {
  locale: Locale;
}

export function ComplianceView({ locale }: ComplianceViewProps) {
  const t = TRANSLATIONS[locale];
  const [passports, setPassports] = useState<BatteryPassport[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<BatteryPassport | null>(null);

  useEffect(() => {
    fetch('/api/battery-passports')
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d.passports) ? d.passports : [];
        setPassports(list);
        if (list.length > 0) setSelected(list[0]);
      })
      .catch(() => {});
  }, []);

  const filtered = passports.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.passportId.toLowerCase().includes(q) ||
      p.batterySerial.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.linkedVin || '').toLowerCase().includes(q)
    );
  });

  const homologationRows = [
    { cls: 'EPAC 25', fr: 'Vélo à assistance électrique (25 km/h, 250 W)', de: 'Pedelec EN 15194 (25 km/h, 250 W)', license: 'No license required' },
    { cls: 'EDPM / ABE', fr: 'Trottinette 25 km/h max (assurance RC)', de: 'eKFV / ABE 20 km/h max (Kennzeichen)', license: 'FR 14+ / DE 14+' },
    { cls: 'AM / L1e', fr: 'Éq. 50 cm³ · 45 km/h max (BSR / AM)', de: 'Kleinkraftrad 45 km/h (AM)', license: 'FR 14+ / DE 15+' },
    { cls: 'A1 / L3e', fr: 'Éq. 125 cm³ · jusqu’à 11 kW', de: 'Leichtkraftrad bis 11 kW (A1 / B196)', license: 'A1 or B+7h FR / B196 DE' },
    { cls: 'L6e', fr: 'Quadricycle léger 45 km/h (sans permis B)', de: 'Leichtkraftfahrzeug 45 km/h', license: 'AM (from 14 FR / 15 DE)' },
    { cls: 'L7e', fr: 'Quadricycle lourd jusqu’à 15 kW / 90 km/h', de: 'Schweres Vierradfahrzeug bis 15 kW', license: 'B1 / B license' },
  ];

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 space-y-14">
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          {t.sections.complianceTitle}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.sections.complianceSub}</p>
      </div>

      {/* Interactive Battery Passport Lookup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-lg font-semibold text-[#0F172A] dark:text-white">
            EU 2023/1542 Art. 77 Passport Registry
          </h2>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search passport ID, battery serial, VIN…"
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-[#0F172A] max-h-[380px] overflow-y-auto">
            {filtered.map((p) => {
              const active = selected?.passportId === p.passportId;
              return (
                <button
                  key={p.passportId}
                  type="button"
                  onClick={() => setSelected(p)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    active ? 'bg-[#2563EB]/10' : 'hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <p className="font-mono text-xs font-semibold text-[#0F172A] dark:text-white">{p.passportId}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {p.modelName} · {p.batterySerial} · {p.capacityKwh} kWh
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-6 md:p-8">
          {selected ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start justify-between gap-6">
                <div className="space-y-2">
                  <p className="text-xs font-mono text-[#10B981]">
                    {selected.regulationRef} · Effective {selected.effectiveDate}
                  </p>
                  <h3 className="text-2xl font-bold text-[#0F172A] dark:text-white">{selected.modelName}</h3>
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400 break-all">
                    {selected.qrPayload}
                  </p>
                </div>
                <QrCodeSvg payload={selected.qrPayload} size={118} />
              </div>

              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-5 border-y border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Battery Serial</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5">{selected.batterySerial}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Chemistry</dt>
                  <dd className="font-semibold text-[#0F172A] dark:text-white mt-0.5">{selected.chemistry}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Capacity / Voltage</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                    {selected.capacityKwh} kWh / {selected.nominalVoltageV} V
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Carbon Footprint</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                    {selected.carbonFootprintKgCo2ePerKwh} kg CO₂e/kWh
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Recycled Content</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">
                    Li {selected.recycledLithiumPct}% · Co {selected.recycledCobaltPct}% · Ni {selected.recycledNickelPct}%
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Linked VIN / Order</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5 break-all">
                    {selected.linkedVin || 'In stock (unassigned)'}
                  </dd>
                </div>
              </dl>

              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  <strong>Safety & Transport:</strong> {selected.safetyCompliance.join(' · ')}
                </p>
                <p>{selected.recyclingInstructions[locale]}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Select a battery passport to inspect its regulated EU metadata.</p>
          )}
        </div>
      </div>

      {/* Road Homologation Reference Table (FR / DE) */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-[#0F172A] dark:text-white">
          FR / DE Road Homologation Matrix
        </h2>
        <div className="overflow-x-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full min-w-[640px] text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3.5 font-medium">Class</th>
                <th className="px-5 py-3.5 font-medium">France (FR)</th>
                <th className="px-5 py-3.5 font-medium">Deutschland (DE)</th>
                <th className="px-5 py-3.5 font-medium">License</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {homologationRows.map((row) => (
                <tr key={row.cls}>
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#0F172A] dark:text-white whitespace-nowrap">
                    {row.cls}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">{row.fr}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">{row.de}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">{row.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legal Notice & 14-day EU Withdrawal */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-400">
        <div className="space-y-2">
          <h3 className="font-semibold text-[#0F172A] dark:text-white">{t.legal.imprint}</h3>
          <p className="text-xs leading-relaxed">
            E-Mobility Premium Europe SAS · Lyon Hub (FR-LYO) & Munich Atelier (DE-MUN). Invoices archived 10 years in structured electronic format with local FR/DE VAT IDs and EU OSS ledger.
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold text-[#0F172A] dark:text-white">{t.legal.withdrawal}</h3>
          <p className="text-xs leading-relaxed">
            Consumers across the EU benefit from a statutory 14-day withdrawal period after delivery. Lithium-ion batteries must be returned in UN-approved packaging (ADR Class 9).
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold text-[#0F172A] dark:text-white">{t.legal.privacy}</h3>
          <p className="text-xs leading-relaxed">
            Payment card credentials are delegated strictly to hosted PCI-compliant checkout providers. No raw PAN or private secrets are stored on our application servers.
          </p>
        </div>
      </div>
    </section>
  );
}
