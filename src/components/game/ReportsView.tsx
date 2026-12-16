import React from 'react';
import { getT } from '../../data/i18n';
import { computeAirportEconomics } from '../../engine/finance';
import { formatCompactCurrency, formatCurrency } from '../../engine/prng';
import { GameState, LanguageCode } from '../../types/game';
import { FinancialChart } from '../charts/FinancialChart';

interface ReportsViewProps {
  game: GameState;
  language: LanguageCode;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ game, language }) => {
  const t = getT(language);
  const econ = computeAirportEconomics(game);

  const labels = game.shiftHistory.map((h) => h.label);
  const cashSeries = game.shiftHistory.map((h) => h.cash);
  const netProfitSeries = game.shiftHistory.map((h) => h.netProfit);
  const revenueSeries = game.shiftHistory.map((h) => h.totalRevenue);
  const upkeepSeries = game.shiftHistory.map((h) => h.totalUpkeep);

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
          {t.reports.title}
        </h2>
        <p className="mt-1 text-sm text-white/75">{t.reports.subtitle}</p>
      </header>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#F6E7D7] p-4 text-[#26201C]">
          <div className="text-xs font-semibold text-[#665B53]">{t.hud.cash}</div>
          <div className="mt-1 font-mono text-xl font-extrabold tabular-nums">
            {formatCurrency(econ.cash)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#F6E7D7] p-4 text-[#26201C]">
          <div className="text-xs font-semibold text-[#665B53]">
            {t.hud.shiftIncome}
          </div>
          <div className="mt-1 font-mono text-xl font-extrabold text-[#169C5E] tabular-nums">
            {econ.estimatedNetPerShift >= 0 ? '+' : ''}
            {formatCurrency(econ.estimatedNetPerShift)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#F6E7D7] p-4 text-[#26201C]">
          <div className="text-xs font-semibold text-[#665B53]">
            {t.airports.flightsHandled}
          </div>
          <div className="mt-1 font-mono text-xl font-extrabold tabular-nums">
            {econ.totalFlightsHandledAllTime}
          </div>
        </div>
        <div className="rounded-2xl bg-[#F6E7D7] p-4 text-[#26201C]">
          <div className="text-xs font-semibold text-[#665B53]">
            {language === 'bn' ? '৩-স্টার আন্তর্জাতিক হাব' : '3-Star International'}
          </div>
          <div className="mt-1 font-mono text-xl font-extrabold text-[#D97706] tabular-nums">
            {econ.threeStarAirportsCount} / {econ.totalAirportsInWorld}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-3xl bg-[#F6E7D7] p-5 text-[#26201C] shadow-lg">
          <h3 className="font-display text-lg font-bold mb-3">{t.reports.cashChart}</h3>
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
          <h3 className="font-display text-lg font-bold mb-3">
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

      {/* Transactions Ledger */}
      <section className="rounded-3xl bg-[#F6E7D7] p-5 sm:p-6 text-[#26201C] shadow-lg space-y-3">
        <h3 className="font-display text-lg font-bold">{t.reports.ledger}</h3>
        <div className="divide-y divide-[#DFCEBC]">
          {game.transactions.slice(0, 35).map((tx) => (
            <div
              key={tx.id}
              className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
            >
              <div className="min-w-0">
                <div className="font-semibold text-[#26201C] truncate">
                  {language === 'bn' ? tx.descriptionBn : tx.descriptionEn}
                </div>
                <div className="text-[11px] font-mono text-[#665B53]">
                  {t.hud.shiftLabel} {tx.shift} · {tx.category}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`font-mono font-bold tabular-nums ${
                    tx.amount >= 0 ? 'text-[#169C5E]' : 'text-[#DC2626]'
                  }`}
                >
                  {tx.amount >= 0 ? '+' : ''}
                  {formatCurrency(tx.amount)}
                </div>
                <div className="font-mono text-[11px] text-[#665B53] tabular-nums">
                  {formatCurrency(tx.balanceAfter)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
