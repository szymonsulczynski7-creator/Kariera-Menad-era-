import { Building2, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { formatMoney, formatSeason } from '../game/data';
import { totalWages } from '../game/engine';
import { computeSeasonFinance } from '../game/skHelpers';
import type { CareerState } from '../game/types';

interface FinancesViewProps {
  state: CareerState;
  onOpenFacilities: () => void;
  onOpenSponsor: () => void;
}

interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

function DonutChart({
  title,
  total,
  slices,
  accentClass,
  icon,
}: {
  title: string;
  total: number;
  slices: DonutSlice[];
  accentClass: string;
  icon: React.ReactNode;
}) {
  const safeTotal = Math.max(total, 0.01);
  const radius = 58;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <section className="fc-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="font-display text-xl sm:text-2xl text-[#f4f7f5] leading-none">
            {title}
          </h3>
        </div>
        <span className={`font-display text-xl tabular-nums ${accentClass}`}>
          {formatMoney(total)}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className="relative w-40 h-40 shrink-0">
          <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" aria-label={title}>
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth={strokeWidth}
            />
            {total > 0 &&
              slices.map((slice) => {
                if (slice.value <= 0) return null;
                const frac = slice.value / safeTotal;
                const dash = frac * circumference;
                const offset = -cumulative * circumference;
                cumulative += frac;
                return (
                  <circle
                    key={slice.label}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${Math.max(dash - 1.5, 0.5)} ${circumference}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
            <span className="text-[10px] uppercase tracking-wider text-[#8f9db2]">Suma</span>
            <span className={`font-display text-lg leading-tight tabular-nums ${accentClass}`}>
              {formatMoney(total)}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2.5 tabular-nums">
          {slices.map((slice) => {
            const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
            return (
              <div
                key={slice.label}
                className="rounded-xl bg-[#0A0D12]/65 border border-white/8 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-xs text-[#e2e8f0] truncate">{slice.label}</span>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold text-[#f4f7f5]">{formatMoney(slice.value)}</div>
                  <div className="text-[10px] text-[#8f9db2]">{pct}%</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FinancesView({
  state,
  onOpenFacilities,
  onOpenSponsor,
}: FinancesViewProps) {
  const fin = computeSeasonFinance(state);
  const wages = totalWages(state);
  const wageRatio = Math.min(100, Math.round((wages / Math.max(1, state.wageCap)) * 100));
  const fac = state.facilities || { stadium: 2, training: 2, medical: 2, youth: 2 };

  const incomeSlices: DonutSlice[] = [
    { label: 'Stadion / Bilety', value: fin.stadiumIncome, color: '#A3E635' },
    { label: 'Sprzedaż zawodników', value: fin.transferSales, color: '#10B981' },
    { label: 'Nagrody / Inne', value: fin.prizeOtherIncome, color: '#38bdf8' },
  ];

  const expenseSlices: DonutSlice[] = [
    { label: 'Wynagrodzenia', value: fin.wagesPaid, color: '#f59e0b' },
    { label: 'Zakupy zawodników', value: fin.transferBuys, color: '#ef4444' },
    { label: 'Rozbudowa klubu / Inne', value: fin.clubUpgradeOther, color: '#a855f7' },
  ];

  return (
    <div className="space-y-4 fc-view-enter">
      {/* Top Budget Header */}
      <section className="fc-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#A3E635]/15 text-[#A3E635] grid place-items-center shrink-0">
              <Wallet size={20} />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl text-[#f4f7f5] leading-none">
                Finanse sezonu
              </h2>
              <p className="text-xs text-[#9ca8ba] mt-0.5">
                Sezon {formatSeason(state.season)} · Podsumowanie przychodów i kosztów
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenFacilities}
            className="h-9 px-3.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-semibold text-[#f4f7f5] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Building2 size={14} className="text-[#A3E635]" />
            Stadion {fac.stadium}/5 · Infrastruktura
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
          <div className="rounded-xl bg-[#0A0D12]/70 border border-white/10 p-3">
            <div className="text-[11px] text-[#8f9db2]">Aktualny budżet</div>
            <div
              className={`font-display text-2xl leading-tight mt-0.5 ${
                state.budget < 0 ? 'text-red-400' : 'text-[#A3E635]'
              }`}
            >
              {formatMoney(state.budget)}
            </div>
          </div>
          <div className="rounded-xl bg-[#0A0D12]/70 border border-white/10 p-3">
            <div className="text-[11px] text-[#8f9db2]">Bilans sezonu</div>
            <div
              className={`font-display text-2xl leading-tight mt-0.5 ${
                fin.netBalance >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {fin.netBalance >= 0 ? '+' : ''}
              {formatMoney(fin.netBalance)}
            </div>
          </div>
          <div className="rounded-xl bg-[#0A0D12]/70 border border-white/10 p-3">
            <div className="text-[11px] text-[#8f9db2]">Tygodniówki</div>
            <div
              className={`font-display text-2xl leading-tight mt-0.5 ${
                wages > state.wageCap ? 'text-red-400' : 'text-[#f4f7f5]'
              }`}
            >
              {formatMoney(wages / 1000)}
            </div>
          </div>
          <div className="rounded-xl bg-[#0A0D12]/70 border border-white/10 p-3">
            <div className="text-[11px] text-[#8f9db2]">Limit płac</div>
            <div className="font-display text-2xl leading-tight mt-0.5 text-[#d5dde8]">
              {formatMoney(state.wageCap / 1000)}
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] tabular-nums">
            <span className="text-[#9ca8ba]">Wykorzystanie budżetu płacowego</span>
            <span className={wages > state.wageCap ? 'text-red-400 font-semibold' : 'text-[#A3E635] font-semibold'}>
              {wageRatio}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                wages > state.wageCap ? 'bg-red-500' : wageRatio > 85 ? 'bg-amber-400' : 'bg-[#A3E635]'
              }`}
              style={{ width: `${wageRatio}%` }}
            />
          </div>
        </div>
      </section>

      {/* Two Donut Charts: Dochody & Wydatki */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DonutChart
          title="Dochody"
          total={fin.totalIncome}
          slices={incomeSlices}
          accentClass="text-[#A3E635]"
          icon={<TrendingUp size={18} className="text-[#A3E635]" />}
        />
        <DonutChart
          title="Wydatki"
          total={fin.totalExpense}
          slices={expenseSlices}
          accentClass="text-red-400"
          icon={<TrendingDown size={18} className="text-red-400" />}
        />
      </div>

      {/* Sponsor & Commitments */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="fc-card rounded-2xl p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl text-[#f4f7f5]">Sponsor główny</h3>
            {!state.sponsor && state.sponsorOffers && state.sponsorOffers.length > 0 && (
              <button
                type="button"
                onClick={onOpenSponsor}
                className="h-8 px-3 rounded-lg bg-[#A3E635] text-[#0A0D12] text-xs font-bold"
              >
                Wybierz ofertę
              </button>
            )}
          </div>
          {state.sponsor ? (
            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#9ca8ba]">Partner</span>
                <b className="text-[#f4f7f5]">{state.sponsor.name}</b>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9ca8ba]">Zarobiono w sezonie</span>
                <b className="text-emerald-400">+{formatMoney(state.sponsor.earnedTotal)}</b>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#9ca8ba]">
              Brak aktywnego sponsora na koszulki. Wybierz ofertę, aby zwiększyć przychody.
            </p>
          )}
        </section>

        <section className="fc-card rounded-2xl p-4 sm:p-5 space-y-2.5">
          <h3 className="font-display text-xl text-[#f4f7f5]">Raty i klauzule</h3>
          {(state.installments?.length || 0) === 0 &&
          (state.bonuses?.length || 0) === 0 &&
          (state.sellOns?.length || 0) === 0 ? (
            <p className="text-xs text-[#9ca8ba]">
              Brak aktywnych rat transferowych, bonusów ani klauzul procentowych.
            </p>
          ) : (
            <div className="space-y-1.5 text-xs tabular-nums">
              {(state.installments || []).map((inst) => (
                <div key={inst.id} className="flex justify-between gap-2">
                  <span className="text-[#d5dde8] truncate">Rata: {inst.playerName}</span>
                  <span className={inst.direction === 'pay' ? 'text-amber-300 shrink-0' : 'text-emerald-400 shrink-0'}>
                    {inst.direction === 'pay' ? '-' : '+'}
                    {formatMoney(inst.amountPerSeason)}/sez ({inst.seasonsLeft})
                  </span>
                </div>
              ))}
              {(state.bonuses || []).map((b) => (
                <div key={b.id} className="flex justify-between gap-2">
                  <span className="text-[#d5dde8] truncate">
                    Bonus {b.type === 'apps20' ? '20m' : '15g'}: {b.playerName}
                  </span>
                  <span className={b.direction === 'receive' ? 'text-emerald-400 shrink-0' : 'text-amber-300 shrink-0'}>
                    {b.direction === 'receive' ? '+' : '-'}
                    {formatMoney(b.amount)}
                  </span>
                </div>
              ))}
              {(state.sellOns || []).map((so, i) => (
                <div key={`${so.playerId}-${i}`} className="flex justify-between gap-2">
                  <span className="text-[#d5dde8] truncate">Klauzula %: {so.playerName}</span>
                  <span className={so.direction === 'receive' ? 'text-emerald-400 shrink-0' : 'text-amber-300 shrink-0'}>
                    {so.direction === 'receive' ? '+' : '-'}
                    {so.pct}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
