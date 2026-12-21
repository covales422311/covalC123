import { useEffect } from 'react';
import { X, ArrowLeftRight } from 'lucide-react';
import type { Currency, Language, Product } from '../types/store';
import { V2_TRANSLATIONS } from '../i18n/v2Translations';
import { formatPrice } from '../utils/currency';
import { ProductVisual } from './ProductVisual';

interface CompareViewProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  currency: Currency;
  items: Product[];
  onRemove: (productId: string) => void;
  onAddToCart: (product: Product) => void;
}

export function CompareView({
  isOpen,
  onClose,
  language,
  currency,
  items,
  onRemove,
  onAddToCart,
}: CompareViewProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const copy = V2_TRANSLATIONS[language].compare;

  const rows: Array<{ label: string; render: (p: Product) => string }> = [
    { label: copy.homologation, render: (p) => p.homologation[language] || '—' },
    { label: copy.range, render: (p) => p.highlights.range[language] || '—' },
    { label: copy.power, render: (p) => p.highlights.power[language] || '—' },
    { label: copy.topSpeed, render: (p) => p.highlights.maxSpeed[language] || '—' },
    { label: copy.weight, render: (p) => p.highlights.weight[language] || `${p.weightKg} kg` },
    {
      label: copy.chargeTime,
      render: (p) => p.highlights.chargingTime?.[language] || '—',
    },
    {
      label: copy.stock,
      render: (p) =>
        p.inStock && p.stockCount > 0 ? `${p.stockCount} u.` : 'Sur réservation',
    },
    { label: copy.warranty, render: (p) => p.warranty[language] || '2 ans' },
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
        className="w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-5 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-[#2563EB]" />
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

        {items.length === 0 ? (
          <div className="text-center py-14 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {copy.empty}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] rounded-md cursor-pointer"
            >
              {copy.browseCatalog}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full min-w-[600px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="p-4 text-left text-xs font-medium text-slate-500 dark:text-slate-400 w-44 align-bottom">
                    {copy.specCol}
                  </th>
                  {items.map((item) => (
                    <th
                      key={item.id}
                      className="p-4 text-left align-top border-l border-slate-100 dark:border-slate-800"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
                            {item.name[language]}
                          </p>
                          <button
                            type="button"
                            onClick={() => onRemove(item.id)}
                            aria-label={`${copy.remove} ${item.name[language]}`}
                            className="p-1 text-slate-400 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="aspect-[4/3] w-full max-w-[200px] rounded-md overflow-hidden bg-slate-100 dark:bg-slate-900">
                          <ProductVisual
                            imageUrl={item.image}
                            alt={item.name[language]}
                            category={item.category}
                            sku={item.sku}
                          />
                        </div>
                        <p className="font-mono text-lg font-bold tabular-nums text-[#0F172A] dark:text-white">
                          {formatPrice(item.priceEur, currency, language)}
                        </p>
                        <button
                          type="button"
                          onClick={() => onAddToCart(item)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-blue-700 rounded-md cursor-pointer"
                        >
                          {copy.addToCart}
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.label}
                    className="border-t border-slate-100 dark:border-slate-800"
                  >
                    <td className="px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {row.label}
                    </td>
                    {items.map((item) => (
                      <td
                        key={item.id}
                        className="px-4 py-3 text-xs sm:text-sm font-mono tabular-nums text-[#0F172A] dark:text-slate-100 border-l border-slate-100 dark:border-slate-800"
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
      </div>
    </div>
  );
}
