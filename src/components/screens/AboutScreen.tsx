import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { getT } from '../../data/i18n';
import { LanguageCode } from '../../types/game';
import { WorldOfAirportsLogo } from '../common/AviationVisuals';

interface AboutScreenProps {
  language: LanguageCode;
  onBack: () => void;
}

export const AboutScreen: React.FC<AboutScreenProps> = ({ language, onBack }) => {
  const t = getT(language);

  return (
    <div className="min-h-screen bg-[#191C24] text-white px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
            aria-label={t.selector.back}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{t.about.title}</h1>
        </header>

        <section className="rounded-3xl bg-[#F6E7D7] p-6 text-[#26201C] shadow-xl space-y-4">
          <div className="rounded-2xl bg-[#191C24] p-5 flex justify-center">
            <WorldOfAirportsLogo />
          </div>
          <div className="grid grid-cols-2 gap-3 text-center text-xs">
            <div className="rounded-2xl bg-[#EFE0CF] p-3">
              <div className="text-[#665B53] font-semibold">
                {language === 'bn' ? 'মোড' : 'Mode'}
              </div>
              <div className="mt-0.5 font-mono font-bold text-[#26201C]">Offline</div>
            </div>
            <div className="rounded-2xl bg-[#EFE0CF] p-3">
              <div className="text-[#665B53] font-semibold">
                {language === 'bn' ? 'এয়ারপোর্ট' : 'Airports'}
              </div>
              <div className="mt-0.5 font-mono font-bold text-[#26201C]">10 Hubs</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
