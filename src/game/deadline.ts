import {
  CLUBS,
  LEAGUES,
  ensureUniqueNumbers,
  formatMoney,
  nextId,
  pick,
  playerValue,
  rnd,
} from './data';
import { fitBench, fitXI, totalRounds } from './engine';
import { generateTransferSocialPosts } from './social';
import { isNationId } from './nations';
import type {
  CareerState,
  DeadlineDayState,
  DeadlineDeal,
  DeadlineIncomingOffer,
  DeadlineNewsItem,
  Player,
} from './types';

export function isDeadlineDayRound(state: CareerState): boolean {
  if (state.mode === 'national') return false;
  const half = Math.floor(totalRounds(state.league) / 2);
  return state.round === 2 || state.round === half + 2;
}

export function deadlineWindowKind(state: CareerState): 'summer' | 'winter' {
  return state.round <= 3 ? 'summer' : 'winter';
}

export function formatDeadlineHour(hour: number): string {
  if (hour >= 24) return '00:00';
  return `${String(Math.max(0, Math.floor(hour))).padStart(2, '0')}:00`;
}

function makeRivalBreakingNews(state: CareerState, hour: number): DeadlineNewsItem {
  const clubIds = Object.keys(state.squads).filter((id) => id !== state.club && !isNationId(id) && CLUBS[id]);
  const fromId = pick(clubIds);
  const toId = pick(clubIds.filter((id) => id !== fromId));
  const sq = state.squads[fromId] || [];
  const star = sq.length ? pick([...sq].sort((a, b) => b.o - a.o).slice(0, 5)) : null;
  const leagueName = toId && CLUBS[toId] ? LEAGUES[CLUBS[toId].leagueId]?.name || 'Europa' : 'Europa';

  if (!star || !fromId || !toId) {
    return {
      id: nextId(),
      hour: formatDeadlineHour(hour),
      text: `Gorączka Deadline Day! Kluby z 15 lig gorączkowo przesyłają dokumenty przed północą.`,
    };
  }

  const fee = +(playerValue(star) * (0.9 + Math.random() * 0.35)).toFixed(1);
  const templates = [
    `HERE WE GO! ${star.n} (${CLUBS[fromId].name}) przenosi się do ${CLUBS[toId].name} za ${formatMoney(fee)}!`,
    `PILNE (${leagueName}): ${CLUBS[toId].name} dopina wypożyczenie z opcją wykupu — ${star.n} już na testach medycznych.`,
    `BREAKING: ${CLUBS[fromId].name} odrzucił ofertę ${formatMoney(fee)} za ${star.n} od ${CLUBS[toId].name}!`,
    `OFICJALNIE: ${CLUBS[toId].name} bije rekord ostatniego dnia i ściąga ${star.n} (${formatMoney(fee)}).`,
  ];
  return {
    id: nextId(),
    hour: formatDeadlineHour(hour),
    text: pick(templates),
    hot: true,
  };
}

function generateIncomingOffer(state: CareerState, hour: number): DeadlineIncomingOffer | null {
  const mySquad = state.squads[state.club] || [];
  if (mySquad.length <= 15) return null;
  const candidates = [...mySquad].sort((a, b) => b.o - a.o).slice(0, 8);
  const target = pick(candidates);
  if (!target) return null;

  const buyers = Object.keys(state.squads).filter(
    (id) => id !== state.club && !isNationId(id) && CLUBS[id]
  );
  const buyerClubId = pick(buyers);
  if (!buyerClubId) return null;

  const fee = +(playerValue(target) * (1.05 + Math.random() * 0.35)).toFixed(1);
  return {
    id: nextId(),
    playerId: target.id,
    playerName: target.n,
    buyerClubId,
    fee,
    hour,
    status: 'pending',
  };
}

export function createDeadlineDay(state: CareerState): DeadlineDayState {
  const window = deadlineWindowKind(state);
  const pool: Array<{ player: Player; sellerClubId: string }> = [];
  Object.keys(state.squads).forEach((cid) => {
    if (cid === state.club || isNationId(cid) || !CLUBS[cid]) return;
    (state.squads[cid] || []).forEach((p) => {
      if (p.o >= CLUBS[state.club].ovr - 7 && p.o <= CLUBS[state.club].ovr + 6 && !p.inj) {
        pool.push({ player: p, sellerClubId: cid });
      }
    });
  });
  if (pool.length < 5) {
    Object.keys(state.squads).forEach((cid) => {
      if (cid === state.club || isNationId(cid) || !CLUBS[cid]) return;
      (state.squads[cid] || []).forEach((p) => pool.push({ player: p, sellerClubId: cid }));
    });
  }

  const chosenDeals: DeadlineDeal[] = [];
  const usedIds = new Set<number>();
  for (let i = 0; i < 5 && pool.length > 0; i++) {
    const entry = pick(pool);
    if (usedIds.has(entry.player.id)) continue;
    usedIds.add(entry.player.id);
    const ask = +(playerValue(entry.player) * 1.05).toFixed(1);
    const pct = rnd(16, 32);
    const discountPrice = Math.max(0.3, +(ask * (1 - pct / 100)).toFixed(1));
    chosenDeals.push({
      id: nextId(),
      player: entry.player,
      sellerClubId: entry.sellerClubId,
      askPrice: ask,
      discountPrice,
      discountPct: pct,
      expiresHour: pick([14, 17, 20, 22, 24]),
    });
  }

  const firstOffer = generateIncomingOffer(state, 8);
  const news: DeadlineNewsItem[] = [
    {
      id: nextId(),
      hour: '08:00',
      text: `Zaczynamy DEADLINE DAY (${window === 'summer' ? 'lato' : 'zima'})! Zegar odlicza do 00:00 — potem spóźnione dokumenty przepadają.`,
      hot: true,
    },
    makeRivalBreakingNews(state, 8),
    makeRivalBreakingNews(state, 8),
  ];

  return {
    window,
    round: state.round,
    hour: 8,
    news,
    deals: chosenDeals,
    incoming: firstOffer ? [firstOffer] : [],
    done: false,
  };
}

export function advanceDeadlineClock(state: CareerState, addHours: 1 | 3): CareerState {
  if (!state.deadline) return state;
  const next = structuredClone(state);
  const dd = next.deadline!;
  const newHour = Math.min(24, dd.hour + addHours);
  dd.hour = newHour;

  // Add breaking news
  for (let h = 0; h < Math.min(2, addHours); h++) {
    dd.news = [makeRivalBreakingNews(next, newHour), ...dd.news].slice(0, 14);
  }

  // Random incoming offer for a key player every few hours
  if (newHour < 24 && Math.random() < (addHours === 3 ? 0.85 : 0.45)) {
    const existingPending = dd.incoming.filter((o) => o.status === 'pending').length;
    if (existingPending < 3) {
      const offer = generateIncomingOffer(next, newHour);
      if (offer && !dd.incoming.some((x) => x.playerId === offer.playerId && x.status === 'pending')) {
        dd.incoming = [offer, ...dd.incoming];
        dd.news = [
          {
            id: nextId(),
            hour: formatDeadlineHour(newHour),
            text: `OFERTA LAST-MINUTE: ${CLUBS[offer.buyerClubId]?.name} kusi ${offer.playerName} (${formatMoney(offer.fee)})!`,
            hot: true,
          },
          ...dd.news,
        ].slice(0, 14);
      }
    }
  }

  // Expire deals past their hour
  dd.deals = dd.deals.map((d) => {
    if (!d.claimed && !d.expired && newHour >= d.expiresHour) {
      return { ...d, expired: true };
    }
    return d;
  });

  if (newHour >= 24) {
    dd.done = true;
    dd.incoming = dd.incoming.map((o) =>
      o.status === 'pending' ? { ...o, status: 'expired' } : o
    );
    dd.news = [
      {
        id: nextId(),
        hour: '00:00',
        text: 'WYBIŁA PÓŁNOC! Okno transferowe oficjalnie zamknięte. Niezłożone dokumenty przepadają!',
        hot: true,
      },
      ...dd.news,
    ].slice(0, 14);
    next.news = 'Deadline Day zakończony o 00:00. Okno transferowe zamknięte.';
  }

  return next;
}

export function buyDeadlineDeal(
  state: CareerState,
  dealId: number
): { state: CareerState; ok: boolean; msg: string } {
  const dd = state.deadline;
  if (!dd || dd.hour >= 24) {
    return {
      state,
      ok: false,
      msg: 'Spóźnienie z dokumentami! Zegar wybił 00:00 — okno transferowe jest zamknięte.',
    };
  }
  const deal = dd.deals.find((d) => d.id === dealId);
  if (!deal || deal.claimed || deal.expired) {
    return { state, ok: false, msg: 'Ta okazja Last Minute już wygasła.' };
  }
  if (state.budget < deal.discountPrice) {
    return {
      state,
      ok: false,
      msg: `Za mało środków w budżecie (potrzebujesz ${formatMoney(deal.discountPrice)}).`,
    };
  }

  const next = structuredClone(state);
  const targetDeal = next.deadline!.deals.find((d) => d.id === dealId)!;
  targetDeal.claimed = true;

  next.budget = +(next.budget - deal.discountPrice).toFixed(1);
  if (next.squads[deal.sellerClubId]) {
    next.squads[deal.sellerClubId] = next.squads[deal.sellerClubId].filter(
      (p) => p.id !== deal.player.id
    );
  }
  const acquired: Player = {
    ...deal.player,
    yearsAtClub: 1,
  };
  next.squads[next.club] = ensureUniqueNumbers([...next.squads[next.club], acquired]);
  next.xi = fitXI(next);
  next.bench = fitBench(next);
  next.deadline!.news = [
    {
      id: nextId(),
      hour: formatDeadlineHour(next.deadline!.hour),
      text: `HERE WE GO! ${CLUBS[next.club].name} zdążył przed północą — ${acquired.n} kupiony z promocji za ${formatMoney(deal.discountPrice)}!`,
      hot: true,
    },
    ...next.deadline!.news,
  ].slice(0, 14);
  next.socialFeed = [
    ...generateTransferSocialPosts(next, acquired, 'buy', deal.discountPrice, deal.sellerClubId),
    ...(next.socialFeed || []),
  ].slice(0, 60);
  next.news = `Deadline Day hit! ${acquired.n} dołącza za ${formatMoney(deal.discountPrice)} (-${deal.discountPct}%).`;

  return {
    state: next,
    ok: true,
    msg: `Dokumenty zatwierdzone! ${acquired.n} dołącza do klubu za ${formatMoney(deal.discountPrice)}.`,
  };
}

export function respondDeadlineOffer(
  state: CareerState,
  offerId: number,
  accept: boolean
): { state: CareerState; ok: boolean; msg: string } {
  const dd = state.deadline;
  if (!dd) return { state, ok: false, msg: 'Brak aktywnego Deadline Day.' };
  const offer = dd.incoming.find((o) => o.id === offerId);
  if (!offer || offer.status !== 'pending') {
    return { state, ok: false, msg: 'Ta oferta nie jest już aktywna.' };
  }

  const next = structuredClone(state);
  const target = next.deadline!.incoming.find((o) => o.id === offerId)!;

  if (!accept) {
    target.status = 'rejected';
    return { state: next, ok: true, msg: `Odrzucono ofertę za ${offer.playerName}.` };
  }

  const mySquad = next.squads[next.club] || [];
  if (mySquad.length <= 14) {
    return { state, ok: false, msg: 'Nie możesz sprzedać gracza — kadra spadłaby poniżej 14 zawodników.' };
  }
  const p = mySquad.find((x) => x.id === offer.playerId);
  if (!p) {
    target.status = 'expired';
    return { state: next, ok: false, msg: 'Zawodnika nie ma już w kadrze.' };
  }

  target.status = 'accepted';
  next.squads[next.club] = mySquad.filter((x) => x.id !== p.id);
  if (next.squads[offer.buyerClubId]) {
    next.squads[offer.buyerClubId] = ensureUniqueNumbers([
      ...next.squads[offer.buyerClubId],
      { ...p, yearsAtClub: 1 },
    ]);
  }
  next.budget = +(next.budget + offer.fee).toFixed(1);
  next.xi = fitXI(next);
  next.bench = fitBench(next);
  next.deadline!.news = [
    {
      id: nextId(),
      hour: formatDeadlineHour(next.deadline!.hour),
      text: `OFICJALNIE: ${p.n} odchodzi z ${CLUBS[next.club].name} do ${CLUBS[offer.buyerClubId]?.name} za ${formatMoney(offer.fee)}!`,
      hot: true,
    },
    ...next.deadline!.news,
  ].slice(0, 14);
  next.socialFeed = [
    ...generateTransferSocialPosts(next, p, 'sell', offer.fee, offer.buyerClubId),
    ...(next.socialFeed || []),
  ].slice(0, 60);

  return {
    state: next,
    ok: true,
    msg: `Sprzedano ${p.n} do ${CLUBS[offer.buyerClubId]?.name} za ${formatMoney(offer.fee)}!`,
  };
}
