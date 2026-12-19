import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import type { GarageVehicle, Locale } from '../types';
import { TRANSLATIONS } from '../i18n';
import { QrCodeSvg } from './QrCodeSvg';
import { ProductVisual } from './ProductVisual';

interface GarageViewProps {
  locale: Locale;
}

export function GarageView({ locale }: GarageViewProps) {
  const t = TRANSLATIONS[locale];
  const [vehicles, setVehicles] = useState<GarageVehicle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/garage')
      .then((r) => r.json())
      .then((d) => setVehicles(Array.isArray(d.vehicles) ? d.vehicles : []))
      .finally(() => setLoading(false));
  }, []);

  const handlePrintCoc = (v: GarageVehicle) => {
    window.print();
    void v;
  };

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 space-y-10">
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          {t.sections.garageTitle}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.sections.garageSub}</p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading garage dossiers…</p>
      ) : vehicles.length === 0 ? (
        <p className="text-sm text-slate-500">No vehicles registered yet. Complete a checkout to auto-create your vehicle dossier.</p>
      ) : (
        <div className="space-y-8">
          {vehicles.map((v) => (
            <article
              key={v.id}
              className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-4 bg-slate-100 dark:bg-slate-900 min-h-[240px]">
                  <ProductVisual
                    imageUrl={v.imageUrl}
                    alt={v.name}
                    category="escooter_l3e"
                    sku={v.sku}
                  />
                </div>
                <div className="lg:col-span-8 p-6 md:p-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {v.homologation.replace(/_/g, ' ')} · Market {v.market} · Order {v.orderId}
                      </p>
                      <h2 className="text-2xl font-bold text-[#0F172A] dark:text-white">{v.name}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handlePrintCoc(v)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Dossier / COC</span>
                    </button>
                  </div>

                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">VIN</dt>
                      <dd className="font-mono font-semibold text-[#0F172A] dark:text-white break-all">{v.vin}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Battery Serial</dt>
                      <dd className="font-mono font-semibold text-[#0F172A] dark:text-white break-all">{v.batterySerial}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Charger ID</dt>
                      <dd className="font-mono font-semibold text-[#0F172A] dark:text-white break-all">{v.chargerSerial}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">COC Certificate</dt>
                      <dd className="font-mono font-semibold text-[#0F172A] dark:text-white break-all">{v.cocNumber}</dd>
                    </div>
                  </dl>

                  {v.batteryPassport && (
                    <div className="flex flex-col sm:flex-row items-start gap-5 p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md">
                      <QrCodeSvg payload={v.batteryPassport.qrPayload} size={96} />
                      <div className="space-y-1.5 text-xs">
                        <p className="font-semibold text-[#0F172A] dark:text-white">
                          Digital Battery Passport · {v.batteryPassport.regulationRef}
                        </p>
                        <p className="font-mono text-slate-600 dark:text-slate-300">
                          ID: {v.batteryPassport.passportId} · {v.batteryPassport.chemistry} · {v.batteryPassport.capacityKwh} kWh
                        </p>
                        <p className="text-slate-600 dark:text-slate-400">
                          Carbon footprint: <span className="font-mono tabular-nums">{v.batteryPassport.carbonFootprintKgCo2ePerKwh}</span> kg CO₂e/kWh · SOH <span className="font-mono tabular-nums">{v.batteryPassport.stateOfHealthPct}%</span>
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">{v.batteryPassport.recyclingInstructions[locale]}</p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
                      Maintenance History · Warranty until {v.warrantyUntil}
                    </h3>
                    <div className="space-y-2">
                      {v.maintenanceHistory.map((m) => (
                        <div key={m.id} className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 text-xs pb-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
                          <div>
                            <span className="font-medium text-[#0F172A] dark:text-white">{m.service}</span>
                            <span className="text-slate-500 dark:text-slate-400"> — {m.notes}</span>
                          </div>
                          <span className="font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                            {m.date} · {m.workshop}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
