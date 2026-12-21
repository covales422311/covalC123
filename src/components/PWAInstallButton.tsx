import { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import type { Language } from '../types/store';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: Language;
}

export function PWAInstallButton({ language }: PWAInstallButtonProps) {
  const { canPromptInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const copy =
    language === 'de'
      ? {
          btn: 'App',
          title: 'App installieren',
          iosHeading: 'Auf iPhone / iPad installieren',
          iosStep1: 'Tippen Sie unten in Safari auf das Teilen-Symbol.',
          iosStep2: 'Wählen Sie „Zum Home-Bildschirm“.',
          iosStep3: 'Bestätigen Sie mit „Hinzufügen“.',
          genericNote:
            'Öffnen Sie das Browser-Menü und wählen Sie „App installieren“ oder „Zum Startbildschirm hinzufügen“, um den Shop als App zu nutzen.',
          close: 'Schließen',
        }
      : language === 'en'
      ? {
          btn: 'App',
          title: 'Install app',
          iosHeading: 'Install on iPhone / iPad',
          iosStep1: 'Tap the Share icon at the bottom of Safari.',
          iosStep2: 'Select "Add to Home Screen".',
          iosStep3: 'Confirm by tapping "Add".',
          genericNote:
            'Open your browser menu and select "Install app" or "Add to Home screen" to use the store as an app.',
          close: 'Close',
        }
      : {
          btn: 'App',
          title: 'Installer l’application',
          iosHeading: 'Installer sur iPhone / iPad',
          iosStep1: 'Appuyez sur l’icône Partager dans Safari.',
          iosStep2: 'Choisissez « Sur l’écran d’accueil ».',
          iosStep3: 'Validez avec « Ajouter ».',
          genericNote:
            'Ouvrez le menu de votre navigateur puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil » pour utiliser la boutique comme une application mobile.',
          close: 'Fermer',
        };

  const handleClick = async () => {
    if (canPromptInstall) {
      await promptInstall();
      return;
    }
    setShowIOSGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title={copy.title}
        aria-label={copy.title}
        className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 hover:text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] sm:min-h-[40px]"
      >
        <Download className="w-3.5 h-3.5 text-[var(--brand-highlight,#10B981)] shrink-0" />
        <span className="hidden xl:inline">{copy.btn}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#059669] shrink-0" />
                <h3 className="text-sm font-bold text-[#0F172A]">
                  {isIOS ? copy.iosHeading : copy.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label={copy.close}
                className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-slate-700">
                <li className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                  <span>1. {copy.iosStep1}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PlusSquare className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <span>2. {copy.iosStep2}</span>
                </li>
                <li className="pl-6">3. {copy.iosStep3}</li>
              </ol>
            ) : (
              <p className="text-xs text-slate-600 leading-relaxed">
                {copy.genericNote}
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              {copy.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
