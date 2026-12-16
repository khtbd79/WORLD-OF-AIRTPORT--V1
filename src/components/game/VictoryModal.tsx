import React, { useState } from 'react';
import { Award } from 'lucide-react';
import woaVictoryImg from '../../assets/images/woa_victory_emblem_1797400836560.jpg';
import { getT } from '../../data/i18n';
import { formatCurrency } from '../../engine/prng';
import { AirportEconomicsSummary, LanguageCode } from '../../types/game';

interface VictoryModalProps {
  economics: AirportEconomicsSummary;
  language: LanguageCode;
  onContinueSandbox: () => void;
  onNewGame: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  economics,
  language,
  onContinueSandbox,
  onNewGame,
}) => {
  const [imgErr, setImgErr] = useState(false);
  const t = getT(language);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-[#F6E7D7] p-6 text-center text-[#26201C] shadow-2xl space-y-5">
        <div className="mx-auto h-28 w-28 overflow-hidden rounded-3xl bg-[#191C24] flex items-center justify-center shadow-lg">
          {!imgErr ? (
            <img
              src={woaVictoryImg}
              alt="Aviation Empire Trophy"
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <Award className="h-12 w-12 text-[#F7CA44]" />
          )}
        </div>

        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#26201C]">
            {t.victory.title}
          </h2>
          <p className="mt-2 text-sm text-[#5E544C] leading-relaxed">
            {t.victory.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#EFE0CF] p-3 text-xs">
          <div>
            <div className="text-[10px] text-[#665B53]">{t.hud.airportsOwned}</div>
            <div className="font-mono font-bold tabular-nums mt-0.5">
              {economics.airportsCount}/{economics.totalAirportsInWorld}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#665B53]">3★</div>
            <div className="font-mono font-bold text-[#D97706] tabular-nums mt-0.5">
              {economics.threeStarAirportsCount}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#665B53]">{t.hud.cash}</div>
            <div className="font-mono font-bold text-[#169C5E] tabular-nums mt-0.5">
              {formatCurrency(economics.cash)}
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onContinueSandbox}
            className="w-full min-h-[48px] rounded-2xl bg-[#F7CA44] hover:bg-[#EBBF36] px-5 py-3 text-sm font-bold text-[#26201C]"
          >
            {t.victory.continueEndless}
          </button>
          <button
            type="button"
            onClick={onNewGame}
            className="w-full min-h-[46px] rounded-2xl bg-[#26201C] hover:bg-[#3A312B] px-5 py-2.5 text-sm font-bold text-white"
          >
            {t.victory.newGame}
          </button>
        </div>
      </div>
    </div>
  );
};
