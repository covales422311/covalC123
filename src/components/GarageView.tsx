import { useEffect, useState } from 'react';
import { Printer, X, CarFront } from 'lucide-react';
import type { Language } from '../types/store';
import { V2_TRANSLATIONS } from '../i18n/v2Translations';
import { QrCodeSvg } from './QrCodeSvg';
import { ProductVisual } from './ProductVisual';

interface GarageDossierDto {
  id: string;
  orderNumber: string;
  sku: string;
  name: string;
  imageUrl: string | null;
  homologation: string;
  vin: string;
  batterySerial: string;
  chargerSerial: string;
  passportId: string;
  cocNumber: string;
  purchaseDate: string;
  warrantyUntil: string;
  market: string;
  warehouse: string;
  batteryPassport: {
    passportId: string;
    regulationRef: string;
    chemistry: string;
    capacityKwh: number;
    carbonFootprintKgCo2ePerKwh: number;
    stateOfHealthPct: number;
    qrPayload: string;
    recyclingInstructions: { fr: string; de: string; en: string };
  } | null;
  maintenanceHistory: Array<{
    id: string;
    date: string;
    service: string;
    workshop: string;
    notes: string;
  }>;
}

interface GarageViewProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  customerEmail?: string | null;
}

export function GarageView({
  isOpen,
  onClose,
  language,
  customerEmail,
}: GarageViewProps) {
  const copy = V2_TRANSLATIONS[language].garage;
  const [vehicles, setVehicles] = useState<GarageDossierDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    const qs = customerEmail
      ? `?email=${encodeURIComponent(customerEmail)}`
      : '';
    fetch(`/api/garage${qs}`)
      .then((r) => r.json())
      .then((d) => setVehicles(Array.isArray(d.vehicles) ? d.vehicles : []))
      .catch(() => setVehicles([]))
      .finally(() => setLoading(false));
  }, [isOpen, customerEmail]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-5 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white flex items-center gap-2">
              <CarFront className="w-6 h-6 text-[#2563EB]" />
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

        {loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            {copy.loading}
          </p>
        ) : vehicles.length === 0 ? (
          <div className="text-center py-14 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg">
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              {copy.empty}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {vehicles.map((v) => (
              <article
                key={v.id}
                className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-[#0F172A]"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  <div className="lg:col-span-4 bg-slate-100 dark:bg-slate-900 min-h-[200px]">
                    <ProductVisual
                      imageUrl={v.imageUrl}
                      alt={v.name}
                      category="electric_scooters"
                      sku={v.sku}
                    />
                  </div>
                  <div className="lg:col-span-8 p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {v.homologation} · {v.market} · {v.orderNumber}
                        </p>
                        <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                          {v.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{copy.printCoc}</span>
                      </button>
                    </div>

                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-100 dark:border-slate-800 text-xs">
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          {copy.vin}
                        </dt>
                        <dd className="font-mono font-semibold text-[#0F172A] dark:text-white break-all">
                          {v.vin}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          {copy.batterySerial}
                        </dt>
                        <dd className="font-mono font-semibold text-[#0F172A] dark:text-white break-all">
                          {v.batterySerial}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          {copy.chargerSerial}
                        </dt>
                        <dd className="font-mono font-semibold text-[#0F172A] dark:text-white break-all">
                          {v.chargerSerial}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          {copy.cocNumber}
                        </dt>
                        <dd className="font-mono font-semibold text-[#0F172A] dark:text-white break-all">
                          {v.cocNumber}
                        </dd>
                      </div>
                    </dl>

                    {v.batteryPassport && (
                      <div className="flex flex-col sm:flex-row items-start gap-4 p-3.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md">
                        <QrCodeSvg
                          payload={v.batteryPassport.qrPayload}
                          size={88}
                        />
                        <div className="space-y-1 text-xs">
                          <p className="font-semibold text-[#0F172A] dark:text-white">
                            {copy.passportTitle} ·{' '}
                            {v.batteryPassport.regulationRef}
                          </p>
                          <p className="font-mono text-slate-600 dark:text-slate-300">
                            {v.batteryPassport.passportId} ·{' '}
                            {v.batteryPassport.chemistry} ·{' '}
                            {v.batteryPassport.capacityKwh} kWh
                          </p>
                          <p className="text-slate-500 dark:text-slate-400">
                            {v.batteryPassport.recyclingInstructions[language]}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="text-xs space-y-1">
                      <p className="font-semibold text-[#0F172A] dark:text-white">
                        {copy.historyTitle} · {copy.warrantyUntil}{' '}
                        {v.warrantyUntil}
                      </p>
                      {v.maintenanceHistory.map((m) => (
                        <div
                          key={m.id}
                          className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-slate-600 dark:text-slate-400"
                        >
                          <span>
                            <strong className="text-[#0F172A] dark:text-white">
                              {m.service}
                            </strong>{' '}
                            — {m.notes}
                          </span>
                          <span className="font-mono whitespace-nowrap shrink-0">
                            {m.date} · {m.workshop}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
