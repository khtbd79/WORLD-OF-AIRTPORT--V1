import React from 'react';
import { ArrowLeft, Plane } from 'lucide-react';
import { getT } from '../../data/i18n';
import { LanguageCode } from '../../types/game';

interface HowToPlayScreenProps {
  language: LanguageCode;
  onBack: () => void;
}

export const HowToPlayScreen: React.FC<HowToPlayScreenProps> = ({ language, onBack }) => {
  const t = getT(language);

  return (
    <div className="min-h-screen bg-[#191C24] text-white px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
            aria-label={t.selector.back}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <Plane className="h-6 w-6 text-[#F7CA44]" />
            <h1 className="font-display text-2xl sm:text-3xl font-bold">{t.howToPlay.title}</h1>
          </div>
        </header>

        <div className="space-y-4">
          {t.howToPlay.steps.map((step, idx) => (
            <section
              key={idx}
              className="rounded-3xl bg-[#F6E7D7] p-5 sm:p-6 text-[#26201C] shadow-lg"
            >
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#26201C]">
                {step.title}
              </h2>
              <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#4A423C]">
                {step.body}
              </p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
