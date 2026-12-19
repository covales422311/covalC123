import { useMemo } from 'react';

function buildQrMatrix(seed: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array(size).fill(false)
  );
  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const edge = x === 0 || x === 6 || y === 0 || y === 6;
        const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y][ox + x] = edge || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inFinder =
        (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
      if (inFinder) continue;
      hash ^= (x + 17) * (y + 31);
      hash = Math.imul(hash, 16777619);
      grid[y][x] = Math.abs(hash) % 10 > 4;
    }
  }
  return grid;
}

interface QrCodeSvgProps {
  payload: string;
  size?: number;
  label?: string;
}

export function QrCodeSvg({
  payload,
  size = 120,
  label = 'EU 2023/1542 Battery Passport QR',
}: QrCodeSvgProps) {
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
