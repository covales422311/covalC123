import { useMemo } from 'react';
import { buildQrMatrix } from '../utils/format';

interface QrCodeSvgProps {
  payload: string;
  size?: number;
  label?: string;
}

export function QrCodeSvg({ payload, size = 128, label = 'EU 2023/1542 Battery Passport QR' }: QrCodeSvgProps) {
  const matrix = useMemo(() => buildQrMatrix(payload, 21), [payload]);
  const cell = size / 21;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      className="bg-white p-2 rounded-md border border-slate-200 dark:border-slate-700 shrink-0"
    >
      <rect width={size} height={size} fill="#FFFFFF" />
      {matrix.map((row, y) =>
        row.map((dark, x) =>
          dark ? (
            <rect
              key={`${x}-${y}`}
              x={x * cell}
              y={y * cell}
              width={cell + 0.15}
              height={cell + 0.15}
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
}
