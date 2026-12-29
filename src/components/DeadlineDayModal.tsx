import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Flame,
  Inbox,
  Newspaper,
  X,
} from 'lucide-react';
import { CLUBS, POS_LABEL, formatMoney } from '../game/data';
import {
  advanceDeadlineClock,
  buyDeadlineDeal,
  formatDeadlineHour,
  respondDeadlineOffer,
} from '../game/deadline';
import type { CareerState } from '../game/types';
import { ClubBadge } from './ClubBadge';

interface DeadlineDayModalProps {
  state: CareerState;
  onUpdateState: (next: CareerState) => void;
  onClose: () => void;
}

export function DeadlineDayModal({
  state,
  onUpdateState,
  onClose,
}: DeadlineDayModalProps) {
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const dd = state.deadline;
  if (!dd) return null;

  const closed = dd.hour >= 24 || dd.done;
  const pct = Math.min(100, ((dd.hour - 8) / 16) * 100);
  const pendingOffers = dd.incoming.filter((o) => o.status === 'pending');

  const handleAdvance = (hrs: 1 | 3) => {
    setFeedback(null);
    onUpdateState(advanceDeadlineClock(state, hrs));
  };

  const handleBuyDeal = (dealId: number) => {
    const res = buyDeadlineDeal(state, dealId);
    setFeedback({ ok: res.ok, msg: res.msg });
    if (res.ok) onUpdateState(res.state);
  };

  const handleOffer = (offerId: number, accept: boolean) => {
    const res = respondDeadlineOffer(state, offerId, accept);
    setFeedback({ ok: res.ok, msg: res.msg });
    if (res.ok) onUpdateState(res.state);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05070a]/90 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Deadline Day"
    >
      <div className="w-full max-w-4xl bg-[#0e1218] border border-amber-400/50 rounded-xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[94vh]">
        {/* Top Breaking News Ticker */}
        <div className="bg-amber-400 text-[#07110b] px-4 py-2 flex items-center gap-2.5 text-xs font-bold overflow-hidden shrink-0">
          <span className="px-2 py-0.5 rounded bg-[#07110b] text-amber-300 uppercase tracking-wider shrink-0 flex items-center gap-1">
            <Flame size={12} />
            Breaking
          </span>
          <div className="truncate flex-1">
            {dd.news[0]?.text || 'Ostatni dzień okienka transferowego trwa!'}
          </div>
        </div>

        {/* Clock Header */}
        <div className="px-5 py-4 bg-[#12161e] border-b border-[#262e3d] flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-xl grid place-items-center border ${
                closed
                  ? 'bg-red-500/15 border-red-500/50 text-red-400'
                  : 'bg-amber-400/15 border-amber-400/60 text-amber-300'
              }`}
            >
              <Clock size={24} />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Deadline Day · Okno {dd.window === 'summer' ? 'letnie' : 'zimowe'}
              </div>
              <div className="font-display text-3xl sm:text-4xl leading-none text-[#f4f7f5] tabular-nums">
                {formatDeadlineHour(dd.hour)}{' '}
                <span className="text-base text-[#8793a6] font-normal">
                  {closed ? '— Okno zamknięte' : '/ 00:00'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-lg bg-[#090c10] border border-[#262e3d] text-xs tabular-nums">
              Budżet: <b className="text-[#39ff88]">{formatMoney(state.budget)}</b>
            </div>
            {!closed && (
              <>
                <button
                  type="button"
                  onClick={() => handleAdvance(1)}
                  className="h-10 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#07110b] text-xs font-bold transition-colors"
                >
                  +1 godz.
                </button>
                <button
                  type="button"
                  onClick={() => handleAdvance(3)}
                  className="h-10 px-4 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] border border-amber-400/40 text-amber-200 text-xs font-bold transition-colors"
                >
                  +3 godz.
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Zamknij Deadline Day"
              className="w-10 h-10 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] grid place-items-center text-[#d5dde8]"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Countdown progress bar */}
        <div className="h-1.5 bg-[#1d2432] shrink-0">
          <div
            className={`h-full transition-all duration-300 ${closed ? 'bg-red-500' : 'bg-amber-400'}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Main Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {feedback && (
            <div
              role="status"
              className={`rounded-lg px-4 py-2.5 text-sm border flex items-center justify-between gap-2 ${
                feedback.ok
                  ? 'bg-[#12291c] border-[#39ff88]/50 text-[#7affad]'
                  : 'bg-[#2b1518] border-red-500/40 text-red-200'
              }`}
            >
              <span>{feedback.msg}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-xs opacity-75 hover:opacity-100"
              >
                OK
              </button>
            </div>
          )}

          {closed && (
            <div className="rounded-lg bg-[#241618] border border-red-500/40 px-4 py-3 flex items-center gap-3 text-sm text-red-200">
              <AlertTriangle size={18} className="text-red-400 shrink-0" />
              <span>
                Wybiła północ (00:00). Okno transferowe zostało zamknięte — niezłożone
                dokumenty transferowe przepadają.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Last Minute Bargains */}
            <section className="lg:col-span-7 space-y-3">
              <h3 className="font-display text-2xl text-[#f4f7f5] flex items-center gap-2">
                <Flame size={18} className="text-amber-400" />
                Okazje „Last Minute”
              </h3>
              <div className="space-y-2.5">
                {dd.deals.map((deal) => {
                  const seller = CLUBS[deal.sellerClubId];
                  const failed = closed || Boolean(deal.expired);
                  const canAfford = state.budget >= deal.discountPrice;
                  return (
                    <div
                      key={deal.id}
                      className={`rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        deal.claimed
                          ? 'bg-[#12291c] border-[#39ff88]/40'
                          : failed
                            ? 'bg-[#151317] border-[#262e3d] opacity-60'
                            : 'bg-[#12161e] border-[#262e3d] hover:border-amber-400/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ClubBadge id={deal.sellerClubId} size={36} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#f4f7f5] truncate">
                            {deal.player.n}{' '}
                            <span className="text-xs text-[#a9b4c4] font-normal">
                              ({POS_LABEL[deal.player.p]} · OVR {deal.player.o} · {deal.player.a} l.)
                            </span>
                          </div>
                          <div className="text-xs text-[#a9b4c4] truncate tabular-nums">
                            {seller?.name} · Wygasa o{' '}
                            <b className="text-amber-300">{formatDeadlineHour(deal.expiresHour)}</b>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-right tabular-nums">
                          <div className="text-[11px] text-[#7b8799] line-through">
                            {formatMoney(deal.askPrice)}
                          </div>
                          <div className="text-sm font-bold text-[#39ff88]">
                            {formatMoney(deal.discountPrice)}{' '}
                            <span className="text-[11px] text-amber-300">-{deal.discountPct}%</span>
                          </div>
                        </div>

                        {deal.claimed ? (
                          <span className="h-9 px-3 rounded-lg bg-[#39ff88]/20 text-[#39ff88] text-xs font-bold flex items-center gap-1">
                            <Check size={14} /> Kupiony
                          </span>
                        ) : failed ? (
                          <span className="h-9 px-3 rounded-lg bg-[#1d2432] text-[#7b8799] text-xs font-semibold flex items-center">
                            Upadł
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => handleBuyDeal(deal.id)}
                            className="h-9 px-3.5 rounded-lg bg-[#39ff88] hover:bg-[#5cff9d] disabled:opacity-40 text-[#07110b] text-xs font-bold whitespace-nowrap transition-colors"
                          >
                            Domknij deal
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Right: Incoming Last-Minute Offers & News Feed */}
            <div className="lg:col-span-5 space-y-5">
              <section className="space-y-3">
                <h3 className="font-display text-2xl text-[#f4f7f5] flex items-center gap-2">
                  <Inbox size={18} className="text-[#39ff88]" />
                  Oferty za Twoich graczy ({pendingOffers.length})
                </h3>
                {dd.incoming.length === 0 ? (
                  <div className="bg-[#12161e] border border-[#262e3d] rounded-lg p-4 text-xs text-[#a9b4c4]">
                    Na razie brak ofert. Przewiń zegar (+1 lub +3 godz.), aby sprawdzić ruchy rywali.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {dd.incoming.map((o) => {
                      const buyer = CLUBS[o.buyerClubId];
                      return (
                        <div
                          key={o.id}
                          className="bg-[#12161e] border border-[#262e3d] rounded-lg p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#f4f7f5] truncate">
                              {o.playerName}
                            </span>
                            <span className="font-bold text-[#39ff88] tabular-nums shrink-0">
                              {formatMoney(o.fee)}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#a9b4c4] flex items-center justify-between">
                            <span className="truncate">Oferta od: {buyer?.name}</span>
                            <span className="tabular-nums">{formatDeadlineHour(o.hour)}</span>
                          </div>
                          {o.status === 'pending' && !closed ? (
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleOffer(o.id, true)}
                                className="h-8 rounded-lg bg-[#39ff88] hover:bg-[#5cff9d] text-[#07110b] text-xs font-bold"
                              >
                                Przyjmij
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOffer(o.id, false)}
                                className="h-8 rounded-lg bg-[#1d2432] hover:bg-[#2a3447] text-[#f4f7f5] text-xs font-semibold"
                              >
                                Odrzuć
                              </button>
                            </div>
                          ) : (
                            <div className="text-[11px] font-semibold text-[#8793a6]">
                              {o.status === 'accepted'
                                ? 'Sprzedano'
                                : o.status === 'rejected'
                                  ? 'Odrzucono'
                                  : 'Wygasła o 00:00'}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-xl text-[#f4f7f5] flex items-center gap-2">
                  <Newspaper size={16} className="text-amber-300" />
                  Transfery z 15 lig
                </h3>
                <div className="bg-[#12161e] border border-[#262e3d] rounded-lg divide-y divide-[#262e3d] max-h-56 overflow-y-auto">
                  {dd.news.map((item) => (
                    <div key={item.id} className="px-3 py-2 text-xs flex gap-2">
                      <span className="font-mono text-amber-300 shrink-0 tabular-nums">
                        {item.hour}
                      </span>
                      <span className="text-[#d5dde8] leading-snug">{item.text}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] border-t border-[#262e3d] bg-[#12161e] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-[#a9b4c4]">
            {closed
              ? 'Wszystkie dokumenty zostały rozliczone. Możesz wrócić do kolejki.'
              : 'Zatwierdź transakcje przed północą lub zamknij okno i rozegraj mecz.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-lg bg-[#39ff88] hover:bg-[#5cff9d] text-[#07110b] text-sm font-bold shrink-0"
          >
            {closed ? 'Przejdź do meczu' : 'Zamknij'}
          </button>
        </div>
      </div>
    </div>
  );
}
