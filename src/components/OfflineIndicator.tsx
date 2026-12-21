import { WifiOff } from 'lucide-react';
import type { Language } from '../types/store';
import { useOnlineStatus } from '../hooks/usePWAInstall';

interface OfflineIndicatorProps {
  language: Language;
}

export function OfflineIndicator({ language }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  const text =
    language === 'de'
      ? 'Offline-Modus — Einige Live-Daten (Lager, Zahlung) sind vorübergehend nicht verfügbar.'
      : language === 'en'
      ? 'Offline mode — Some live data (stock, checkout) is temporarily unavailable.'
      : 'Hors connexion — Certaines fonctions en direct (stock, paiement) sont temporairement indisponibles.';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-[60] bg-amber-950 text-amber-50 border border-amber-700 rounded-lg px-4 py-2.5 shadow-lg flex items-center gap-2.5 text-xs font-medium"
    >
      <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
      <span>{text}</span>
    </div>
  );
}
