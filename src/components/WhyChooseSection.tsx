import { Building2, ShieldCheck, Truck, FileCheck2 } from 'lucide-react';
import type { TranslationDictionary } from '../i18n/translations';

interface WhyChooseSectionProps {
  t: TranslationDictionary;
}

export function WhyChooseSection({ t }: WhyChooseSectionProps) {
  const pillars = [
    {
      icon: Building2,
      index: '01',
      title: t.why.pillar1Title,
      desc: t.why.pillar1Desc,
      metric: t.why.pillar1Metric,
    },
    {
      icon: ShieldCheck,
      index: '02',
      title: t.why.pillar2Title,
      desc: t.why.pillar2Desc,
      metric: t.why.pillar2Metric,
    },
    {
      icon: Truck,
      index: '03',
      title: t.why.pillar3Title,
      desc: t.why.pillar3Desc,
      metric: t.why.pillar3Metric,
    },
    {
      icon: FileCheck2,
      index: '04',
      title: t.why.pillar4Title,
      desc: t.why.pillar4Desc,
      metric: t.why.pillar4Metric,
    },
  ];

  return (
    <section
      id="why-coval"
      className="py-14 lg:py-16 bg-slate-50 border-b border-slate-200"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--brand-primary,#1E293B)] text-balance">
            {t.why.sectionTitle}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
            {t.why.sectionSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.index}
                className="min-w-0 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="p-2.5 rounded-lg bg-slate-100 text-[var(--brand-accent,#059669)] border border-slate-200">
                      <Icon className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-400 tabular-nums">
                      {pillar.index}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[var(--brand-primary,#1E293B)] leading-snug">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  <span className="text-xs font-mono font-semibold text-[var(--brand-accent,#059669)] tabular-nums">
                    {pillar.metric}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
