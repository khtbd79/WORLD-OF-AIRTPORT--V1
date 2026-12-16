import React from 'react';
import { ArrowRight, PlaneTakeoff, X } from 'lucide-react';
import { getT } from '../../data/i18n';
import { formatCurrency } from '../../engine/prng';
import { LanguageCode, ShiftSummary } from '../../types/game';

interface TurnSummaryModalProps {
  summary: ShiftSummary;
  language: LanguageCode;
  onClose: () => void;
}

export const TurnSummaryModal: React.FC<TurnSummaryModalProps> = ({
  summary,
  language,
  onClose,
}) => {
  const t = getT(language);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-[#F6E7D7] p-6 text-[#26201C] shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#191C24] text-[#F7CA44]">
              <PlaneTakeoff className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold leading-tight">
                {t.summaryModal.title}
              </h3>
              <p className="font-mono text-xs font-semibold text-[#665B53]">
                {t.hud.shiftLabel} {summary.shift}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFE0CF] hover:bg-[#E4D1BD] text-[#26201C]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 rounded-2xl bg-[#EFE0CF] p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[#5E544C]">{t.summaryModal.flights}</span>
            <span className="font-mono font-bold tabular-nums">
              {summary.flightsHandledThisShift}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#5E544C]">{t.summaryModal.passengers}</span>
            <span className="font-mono font-bold tabular-nums">
              {summary.passengersServed.toLocaleString()}
            </span>
          </div>
          <div className="border-t border-[#DFCEBC] my-1" />
          <div className="flex items-center justify-between">
            <span className="text-[#5E544C]">{t.summaryModal.handling}</span>
            <span className="font-mono font-bold text-[#169C5E] tabular-nums">
              +{formatCurrency(summary.handlingIncome)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#5E544C]">{t.summaryModal.fleet}</span>
            <span className="font-mono font-bold text-[#169C5E] tabular-nums">
              +{formatCurrency(summary.fleetRouteIncome)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#5E544C]">{t.summaryModal.facility}</span>
            <span className="font-mono font-bold text-[#169C5E] tabular-nums">
              +{formatCurrency(summary.facilityIncome)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#5E544C]">{t.summaryModal.upkeep}</span>
            <span className="font-mono font-bold text-[#DC2626] tabular-nums">
              -{formatCurrency(summary.upkeepPaid)}
            </span>
          </div>
          <div className="border-t border-[#DFCEBC] pt-2 flex items-center justify-between text-base">
            <span className="font-bold text-[#26201C]">{t.summaryModal.net}</span>
            <span
              className={`font-mono font-extrabold tabular-nums ${
                summary.netShiftProfit >= 0 ? 'text-[#169C5E]' : 'text-[#DC2626]'
              }`}
            >
              {summary.netShiftProfit >= 0 ? '+' : ''}
              {formatCurrency(summary.netShiftProfit)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F7CA44] hover:bg-[#EBBF36] px-5 py-3 text-sm sm:text-base font-bold text-[#26201C]"
        >
          <span>{t.summaryModal.continueBtn}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
