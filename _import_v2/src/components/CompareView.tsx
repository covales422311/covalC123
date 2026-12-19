import { X } from 'lucide-react';
import type { CatalogItem, Locale } from '../types';
import { TRANSLATIONS } from '../i18n';
import { formatBatteryCap, formatEur, formatPower } from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface CompareViewProps {
  locale: Locale;
  items: CatalogItem[];
  onRemove: (id: string) => void;
  onAddToCart: (item: CatalogItem) => void;
  onBrowseCatalog: () => void;
}

export function CompareView({ locale, items, onRemove, onAddToCart, onBrowseCatalog }: CompareViewProps) {
  const t = TRANSLATIONS[locale];

  const rows: Array<{ label: string; render: (p: CatalogItem) => string }> = [
    { label: t.filters.homologation, render: (p) => p.homologation.replace(/_/g, ' ') },
    { label: t.product.range, render: (p) => (p.rangeKm ? `${p.rangeKm} km` : '—') },
    { label: t.product.battery, render: (p) => formatBatteryCap(p.batteryWh) },
    { label: t.product.power, render: (p) => formatPower(p.motorPowerW) },
    { label: t.product.chargeTime, render: (p) => (p.chargeTimeHours ? `${p.chargeTimeHours} h` : '—') },
    { label: t.product.topSpeed, render: (p) => (p.maxSpeedKmh ? `${p.maxSpeedKmh} km/h` : '—') },
    { label: t.product.weight, render: (p) => `${p.weightKg} kg` },
    { label: 'Shipping Class', render: (p) => p.shippingClass.replace(/_/g, ' ') },
    { label: 'Warehouse', render: (p) => p.availability.preferredWarehouse },
    { label: t.product.inStock, render: (p) => `${p.availability.bomConstrainedAvailable} unit(s)` },
    { label: 'Markets', render: (p) => p.homologationMarkets.join(' · ') },
  ];

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 space-y-8">
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          {t.sections.compareTitle}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.sections.compareSub}</p>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Select up to 3 vehicles from the catalog to compare specs side by side.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] dark:bg-[#2563EB] rounded-md cursor-pointer"
          >
            {t.nav.catalog}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th className="p-5 text-left text-xs font-medium text-slate-500 dark:text-slate-400 w-48 align-bottom">
                  Specification
                </th>
                {items.map((item) => (
                  <th key={item.id} className="p-5 text-left align-top border-l border-slate-100 dark:border-slate-800">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-base font-semibold text-[#0F172A] dark:text-white">{item.name[locale]}</p>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remove ${item.name[locale]}`}
                          className="p-1 text-slate-400 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="aspect-[4/3] w-full max-w-[240px] rounded-md overflow-hidden bg-slate-100 dark:bg-slate-900">
                        <ProductVisual
                          imageUrl={item.imageUrl}
                          alt={item.name[locale]}
                          category={item.category}
                          sku={item.sku}
                          accent={item.visualAccent}
                        />
                      </div>
                      <p className="font-mono text-lg font-bold tabular-nums text-[#0F172A] dark:text-white">
                        {formatEur(item.priceTtc, locale)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onAddToCart(item)}
                        disabled={item.availability.bomConstrainedAvailable <= 0}
                        className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] dark:bg-[#2563EB] disabled:opacity-40 rounded-md cursor-pointer"
                      >
                        {t.product.addToBag}
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="px-5 py-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">{row.label}</td>
                  {items.map((item) => (
                    <td
                      key={item.id}
                      className="px-5 py-3.5 text-sm font-mono tabular-nums text-[#0F172A] dark:text-slate-100 border-l border-slate-100 dark:border-slate-800"
                    >
                      {row.render(item)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
