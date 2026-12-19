import { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Bike,
  CarFront,
  Lock,
  Zap,
} from 'lucide-react';

interface ProductVisualProps {
  imageUrl: string | null | undefined;
  alt: string;
  category: string;
  sku: string;
  accent?: string;
  className?: string;
}

export function ProductVisual({
  imageUrl,
  alt,
  category,
  sku,
  accent = '#0F172A',
  className = '',
}: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (imageUrl && !failed) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover object-center ${className}`}
      />
    );
  }

  const renderIcon = () => {
    if (category.includes('bike') || category === 'ebikes')
      return <Bike className="w-10 h-10 stroke-[1.25]" />;
    if (category.includes('quad'))
      return <CarFront className="w-10 h-10 stroke-[1.25]" />;
    if (category.includes('battery') || category.includes('charger'))
      return <BatteryCharging className="w-10 h-10 stroke-[1.25]" />;
    if (category === 'accessories')
      return <Lock className="w-10 h-10 stroke-[1.25]" />;
    return <Zap className="w-10 h-10 stroke-[1.25]" />;
  };

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center bg-[#EEF2F6] dark:bg-[#162032] text-[#0F172A] dark:text-slate-200 overflow-hidden ${className}`}
      role="img"
      aria-label={alt}
    >
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.12] dark:opacity-[0.18]"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id={`grid-${sku.replace(/[^a-zA-Z0-9_-]/g, '')}`}
            width="28"
            height="28"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 28 0 L 0 0 0 28"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill={`url(#grid-${sku.replace(/[^a-zA-Z0-9_-]/g, '')})`}
        />
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-3 px-6 text-center">
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center border border-slate-300/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80"
          style={{ color: accent === '#0F172A' ? undefined : accent }}
        >
          {renderIcon()}
        </div>
        <span className="font-mono text-[11px] tracking-[0.08em] text-slate-500 dark:text-slate-400 tabular-nums">
          {sku}
        </span>
      </div>
    </div>
  );
}
