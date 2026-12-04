interface MediaUploadProgressProps {
  percent: number | null;
  label?: string;
}

export function MediaUploadProgress({
  percent,
  label = 'Envoi du fichier en cours...',
}: MediaUploadProgressProps) {
  if (percent === null || percent < 0) return null;
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));

  return (
    <div
      className="w-full rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 space-y-1.5"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="flex items-center justify-between text-[11px] font-semibold text-[#065F46]">
        <span>{clamped >= 100 ? 'Traitement terminé !' : label}</span>
        <span className="font-mono font-bold tabular-nums">{clamped}%</span>
      </div>
      <div className="w-full h-2 rounded-full bg-emerald-100 overflow-hidden">
        <div
          className="h-full bg-[#059669] transition-all duration-150 ease-out rounded-full"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
