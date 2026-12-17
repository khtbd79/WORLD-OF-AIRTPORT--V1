import React, { useRef } from 'react';
import { getT } from '../../data/i18n';
import { computeAirportEconomics } from '../../engine/finance';
import { formatBalance, formatCompactCurrency, formatCurrency } from '../../engine/prng';
import { downloadWebIntoAppZip } from '../../storage/db';
import { GameState, LanguageCode } from '../../types/game';
import { FinancialChart } from '../charts/FinancialChart';

interface ReportsViewProps {
  game: GameState;
  language: LanguageCode;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ game, language }) => {
  const t = getT(language);
  const econ = computeAirportEconomics(game);
  const downloadingRef = useRef(false);

  const handleDownloadAppZip = async () => {
    if (downloadingRef.current) return;
    downloadingRef.current = true;
    try {
      await downloadWebIntoAppZip();
    } finally {
      downloadingRef.current = false;
    }
  };

  const labels = game.shiftHistory.map((h) => h.label);
  const cashSeries = game.shiftHistory.map((h) => h.cash);
  const netProfitSeries = game.shiftHistory.map((h) => h.netProfit);
  const revenueSeries = game.shiftHistory.map((h) => h.totalRevenue);
  const upkeepSeries = game.shiftHistory.map((h) => h.totalUpkeep);

  return (
    <div className="space-y-5">
      <header className="w-full rounded-2xl bg-[#252A36] p-1.5">
        <div className="flex w-full items-center justify-center rounded-xl bg-[#F7CA44] px-5 py-2.5 text-lg sm:text-xl font-extrabold text-[#26201C] shadow-sm text-center">
          <span>{t.reports.title}</span>
        </div>
      </header>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="flex flex-col items-center justify-between text-center rounded-2xl bg-[#F6E7D7] px-3.5 py-3.5 sm:p-4 text-[#26201C] min-w-0 overflow-hidden">
          <div className="w-full border-b border-[#DFCEBC]/80 pb-1.5 text-center text-[11px] sm:text-xs font-semibold text-[#665B53] leading-snug">
            {t.hud.cash}
          </div>
          <div className="mt-2 font-mono text-lg sm:text-xl font-extrabold tabular-nums truncate max-w-full">
            {formatBalance(econ.cash)}
          </div>
        </div>
        <div className="flex flex-col items-center justify-between text-center rounded-2xl bg-[#F6E7D7] px-3.5 py-3.5 sm:p-4 text-[#26201C] min-w-0 overflow-hidden">
          <div className="w-full border-b border-[#DFCEBC]/80 pb-1.5 text-center text-[11px] sm:text-xs font-semibold text-[#665B53] leading-snug">
            {t.summaryModal.net}
          </div>
          <div
            className={`mt-2 font-mono text-lg sm:text-xl font-extrabold tabular-nums truncate max-w-full ${
              econ.estimatedNetPerShift >= 0 ? 'text-[#169C5E]' : 'text-[#DC2626]'
            }`}
          >
            {econ.estimatedNetPerShift >= 0 ? '+' : ''}
            {formatCurrency(econ.estimatedNetPerShift)}
          </div>
        </div>
        <div className="flex flex-col items-center justify-between text-center rounded-2xl bg-[#F6E7D7] px-3.5 py-3.5 sm:p-4 text-[#26201C] min-w-0 overflow-hidden">
          <div className="w-full border-b border-[#DFCEBC]/80 pb-1.5 text-center text-[11px] sm:text-xs font-semibold text-[#665B53] leading-snug">
            {t.airports.flightsHandled}
          </div>
          <div className="mt-2 font-mono text-lg sm:text-xl font-extrabold tabular-nums truncate max-w-full">
            {econ.totalFlightsHandledAllTime}
          </div>
        </div>
        <div className="flex flex-col items-center justify-between text-center rounded-2xl bg-[#F6E7D7] px-3.5 py-3.5 sm:p-4 text-[#26201C] min-w-0 overflow-hidden">
          <div className="w-full border-b border-[#DFCEBC]/80 pb-1.5 text-center text-[11px] sm:text-xs font-semibold text-[#665B53] leading-snug">
            {language === 'bn' ? '৩-স্টার আন্তর্জাতিক হাব' : '3-Star International'}
          </div>
          <div className="mt-2 font-mono text-lg sm:text-xl font-extrabold text-[#D97706] tabular-nums truncate max-w-full">
            {econ.threeStarAirportsCount} / {econ.totalAirportsInWorld}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-3xl bg-[#F6E7D7] p-5 text-[#26201C] shadow-lg">
          <h3 className="font-display text-lg font-bold pb-2.5 mb-3 border-b border-[#DFCEBC]/80 text-center">
            {t.reports.cashChart}
          </h3>
          <FinancialChart
            labels={labels}
            series={[
              { id: 'cash', label: t.hud.cash, color: '#169C5E', values: cashSeries },
              {
                id: 'net',
                label: t.summaryModal.net,
                color: '#D97706',
                values: netProfitSeries,
              },
            ]}
            valueFormatter={(v) => formatCompactCurrency(v)}
            emptyLabel={t.reports.noHistory}
          />
        </section>

        <section className="rounded-3xl bg-[#F6E7D7] p-5 text-[#26201C] shadow-lg">
          <h3 className="font-display text-lg font-bold pb-2.5 mb-3 border-b border-[#DFCEBC]/80 text-center">
            {t.reports.revenueChart}
          </h3>
          <FinancialChart
            labels={labels}
            series={[
              {
                id: 'rev',
                label: language === 'bn' ? 'মোট আয়' : 'Revenue',
                color: '#0EA5E9',
                values: revenueSeries,
              },
              {
                id: 'upkeep',
                label: t.fleet.upkeep,
                color: '#DC2626',
                values: upkeepSeries,
              },
            ]}
            valueFormatter={(v) => formatCompactCurrency(v)}
            emptyLabel={t.reports.noHistory}
          />
        </section>
      </div>

      {/* App ZIP Card */}
      <button
        type="button"
        onClick={handleDownloadAppZip}
        className="w-full rounded-3xl bg-[#169C5E] hover:bg-[#138A52] active:scale-[0.99] transition-all p-5 text-white border border-[#34D399]/30 shadow-lg flex items-center justify-center text-center cursor-pointer"
      >
        <span className="font-display text-lg font-extrabold tracking-wide">
          APP ZIP
        </span>
      </button>
    </div>
  );
};
