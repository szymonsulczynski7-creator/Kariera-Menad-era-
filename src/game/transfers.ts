import {
  CLUBS,
  ensureUniqueNumbers,
  formatMoney,
  nextId,
  pick,
  playerValue,
  playerWage,
  rnd,
} from './data';
import { fitBench, fitXI, leagueClubs } from './engine';
import { collectAllUsedNames, pickRealFiller } from './squads/real_pool';
import { generateTransferSocialPosts } from './social';
import type {
  CareerState,
  ContractOffer,
  IncomingClubOffer,
  Player,
  SellDemand,
  ShortlistAlert,
  SquadRole,
  TransferOffer,
} from './types';

export const SQUAD_ROLE_LABEL: Record<SquadRole, string> = {
  key: 'Kluczowy zawodnik',
  starter: 'Pierwszy skład',
  rotation: 'Rotacja',
  prospect: 'Młody talent',
};

export const BONUS_TYPE_LABEL: Record<TransferOffer['bonusType'], string> = {
  none: 'Brak bonusów',
  apps20: 'Po 20 meczach',
  goals15: 'Po 15 golach',
};

export const SELL_ON_OPTIONS = [0, 10, 15, 20, 25];

export function seedMarketMetadata(squads: Record<string, Player[]>, userClubId?: string): void {
  Object.entries(squads).forEach(([cid, list]) => {
    list.forEach((p) => {
      if (p.contractYears === undefined) {
        const mod = (Math.abs(p.id) * 7 + p.a) % 10;
        if (p.o >= 84 && p.a <= 31) {
          // Stars / world-class players never start with expiring 1-year deals
          p.contractYears = mod <= 2 ? 3 : mod <= 6 ? 4 : 5;
        } else if (p.o >= 78 && p.a <= 29) {
          p.contractYears = mod <= 2 ? 2 : mod <= 6 ? 3 : 4;
        } else {
          p.contractYears = mod === 0 ? 1 : mod <= 3 ? 2 : mod <= 7 ? 3 : 4;
        }
      }
      if (p.releaseClause === undefined) {
        const val = playerValue(p);
        const mod = (p.id * 11 + p.o) % 12;
        if (mod <= 2) {
          // ~25% have attractive low release clauses
          p.releaseClause = Math.max(0.5, +(val * (1.05 + (p.id % 3) * 0.1)).toFixed(1));
        } else if (mod <= 6) {
          p.releaseClause = Math.max(1.0, +(val * (1.55 + (p.id % 4) * 0.15)).toFixed(1));
        } else {
          p.releaseClause = null;
        }
      }
      if (cid !== userClubId && p.transferListed === undefined) {
        const clubOvr = CLUBS[cid]?.ovr ?? 74;
        const surplus = p.o <= clubOvr - 2 || (p.a >= 31 && p.o <= clubOvr);
        p.transferListed = surplus && (p.id + p.a) % 7 === 0;
      }
    });
  });
}

export function getClubAskPrice(p: Player): number {
  const marketVal = playerValue(p);
  const years = p.contractYears ?? 3;
  if (p.transferListed) {
    return +Math.max(0.15, marketVal * 0.74).toFixed(1);
  }
  if (years <= 0) return 0; // Bosman (<= 6 months remaining)
  let mult: number;
  if (years === 1) {
    mult = 0.65; // -35% with 1 year left
  } else if (years === 2) {
    mult = 1.0;
  } else if (years === 3) {
    mult = 1.12;
  } else {
    // 4-5 years left: +25% to +40% above Market Value
    mult = 1.25 + (Math.abs(p.id) % 4) * 0.05;
  }
  return +Math.max(0.15, marketVal * mult).toFixed(1);
}

export function getLoanBackDiscountPct(p: Player): number {
  return p.a <= 21 ? 20 : 16;
}

export function getBuyAskPrice(p: Player, loanBack = false): number {
  const base = getClubAskPrice(p);
  if (!loanBack) return base;
  const pct = getLoanBackDiscountPct(p);
  return +Math.max(0.3, base * (1 - pct / 100)).toFixed(1);
}

export interface EvalResult {
  accepted: boolean;
  message: string;
  counterNote?: string;
}

export function evaluateBuyOffer(
  state: CareerState,
  target: Player,
  sellerClubId: string,
  offer: TransferOffer
): EvalResult {
  const isLoanBack = offer.dealType === 'permanent' && Boolean(offer.loanBack);
  const asking = getBuyAskPrice(target, isLoanBack);
  const mySquad = state.squads[state.club] || [];
  const swapPlayer = offer.swapPlayerId
    ? mySquad.find((x) => x.id === offer.swapPlayerId)
    : undefined;

  if (offer.upfront > state.budget) {
    return {
      accepted: false,
      message: `Kwota od razu (${formatMoney(offer.upfront)}) przekracza dostępny budżet (${formatMoney(state.budget)}).`,
    };
  }
  if (swapPlayer && mySquad.length <= 14) {
    return {
      accepted: false,
      message: 'Nie możesz oddać zawodnika w rozliczeniu — kadra spadłaby poniżej minimum 14 graczy.',
    };
  }

  if (
    offer.dealType === 'permanent' &&
    (target.contractYears ?? 3) <= 0 &&
    offer.upfront === 0
  ) {
    return {
      accepted: true,
      message: `Wygasły kontrakt (Bosman): możesz podpisać ${target.n} za 0 € bez opłaty dla klubu!`,
    };
  }

  if (
    offer.dealType === 'permanent' &&
    target.releaseClause &&
    offer.upfront >= target.releaseClause
  ) {
    return {
      accepted: true,
      message: `Wpłacono klauzulę odstępnego (${formatMoney(target.releaseClause)})! ${CLUBS[sellerClubId].name} nie może zablokować transferu.`,
    };
  }

  if (offer.dealType === 'loan') {
    const loanFeeMin = Math.max(0.2, +(playerValue(target) * 0.08).toFixed(1));
    const optMin = +(asking * 0.95).toFixed(1);
    const totalLoanScore = offer.upfront + offer.loanBuyOption * 0.12;
    if (offer.upfront < loanFeeMin * 0.85) {
      return {
        accepted: false,
        message: `${CLUBS[sellerClubId].name} oczekuje wyższej opłaty za wypożyczenie (ok. ${formatMoney(loanFeeMin)}).`,
      };
    }
    if (offer.loanBuyOption > 0 && offer.loanBuyOption < optMin * 0.85) {
      return {
        accepted: false,
        message: `Opcja wykupu jest zbyt niska. Klub oczekuje minimum ${formatMoney(optMin)}.`,
      };
    }
    if (totalLoanScore >= loanFeeMin * 0.9) {
      return {
        accepted: true,
        message: `${CLUBS[sellerClubId].name} akceptuje warunki wypożyczenia! Przejdź do rozmowy z agentem.`,
      };
    }
  }

  const swapVal = swapPlayer ? playerValue(swapPlayer) * 0.92 : 0;
  const installmentVal = offer.installments * 0.88;
  const bonusWeight =
    offer.bonusType === 'apps20' ? 0.65 : offer.bonusType === 'goals15' ? 0.45 : 0;
  const bonusVal = offer.bonusType === 'none' ? 0 : offer.bonusAmount * bonusWeight;
  const sellOnVal = asking * (offer.sellOnPct / 100) * 0.48;

  const totalScore = offer.upfront + swapVal + installmentVal + bonusVal + sellOnVal;
  const tries = (state.tries[target.id] || 0) + 1;
  const loanBackEase = isLoanBack ? (target.a <= 21 ? 0.94 : 0.97) : 1;
  const required = asking * (tries > 1 ? 0.94 : 1) * loanBackEase;

  if (tries > 3) {
    return {
      accepted: false,
      message: `${CLUBS[sellerClubId].name} zerwał negocjacje. Wróć do rozmów w kolejnej kolejce.`,
    };
  }

  if (totalScore >= required) {
    return {
      accepted: true,
      message: isLoanBack
        ? `${CLUBS[sellerClubId].name} chętnie przyjmuje ofertę z wypożyczeniem zwrotnym! Przejdź do rozmowy z agentem.`
        : `${CLUBS[sellerClubId].name} przyjmuje ofertę łączoną! Teraz ustal warunki kontraktu z agentem.`,
    };
  }

  const gap = +(required - totalScore).toFixed(1);
  if (totalScore >= required * 0.8) {
    return {
      accepted: false,
      message: `Blisko porozumienia, ale brakuje jeszcze ok. ${formatMoney(gap)} w wycenie pakietu (próba ${tries}/3).`,
      counterNote: 'Zwiększ gotówkę, raty, dorzuć bonus lub wyższy % z następnego transferu.',
    };
  }

  return {
    accepted: false,
    message: `Oferta zdecydowanie za niska. ${CLUBS[sellerClubId].name} wycenia gracza na ok. ${formatMoney(asking)} (próba ${tries}/3).`,
  };
}

export function expectedContract(
  state: CareerState,
  player: Player
): ContractOffer {
  const clubOvr = CLUBS[state.club].ovr;
  const baseWage = playerWage(player);
  const diff = Math.max(-6, Math.min(10, player.o - clubOvr));
  const desiredWage = Math.max(5, Math.round(baseWage * (1 + diff * 0.04)));

  let role: SquadRole = 'rotation';
  if (player.o >= clubOvr + 1) role = 'key';
  else if (player.o >= clubOvr - 2) role = 'starter';
  else if (player.a <= 21) role = 'prospect';

  const years = player.a >= 31 ? 2 : player.a <= 22 ? 4 : 3;
  const releaseClause = +(playerValue(player) * 1.85).toFixed(1);

  return { wage: desiredWage, years, role, releaseClause };
}

export function evaluateAgentOffer(
  state: CareerState,
  player: Player,
  contract: ContractOffer
): EvalResult {
  const desired = expectedContract(state, player);
  const roleRank: Record<SquadRole, number> = {
    prospect: 0,
    rotation: 1,
    starter: 2,
    key: 3,
  };
  const roleDiff = roleRank[contract.role] - roleRank[desired.role];

  // Lower release clause or higher role slightly lowers wage expectations
  let wageReq = desired.wage;
  if (roleDiff > 0) wageReq *= 0.92;
  if (roleDiff < 0) wageReq *= 1 + Math.abs(roleDiff) * 0.14;
  if (contract.releaseClause && contract.releaseClause < playerValue(player) * 1.45) {
    wageReq *= 0.92;
  }
  if (contract.years === 5 && player.a < 29) {
    wageReq *= 1.04;
  }

  wageReq = Math.max(5, Math.round(wageReq));

  if (contract.years < 1 || contract.years > 5) {
    return { accepted: false, message: 'Długość umowy musi mieścić się w przedziale 1–5 lat.' };
  }
  if (player.a >= 33 && contract.years > 3) {
    return {
      accepted: false,
      message: 'Agent proponuje krótszą umowę (maks. 3 lata) dla doświadczonego zawodnika.',
    };
  }
  if (contract.wage < wageReq * 0.92) {
    return {
      accepted: false,
      message: `Agent odrzuca propozycję. Oczekuje min. ${wageReq} tys. €/tydz. przy tej roli i długości umowy.`,
    };
  }
  if (roleDiff < -1) {
    return {
      accepted: false,
      message: `${player.n} uważa, że zasługuje co najmniej na rolę „${SQUAD_ROLE_LABEL[desired.role]}”.`,
    };
  }

  return {
    accepted: true,
    message: `Agent akceptuje kontrakt! ${player.n} dołącza do ${CLUBS[state.club].name}.`,
  };
}

export function finalizeBuyTransfer(
  state: CareerState,
  target: Player,
  sellerClubId: string | 'free',
  offer: TransferOffer | null,
  contract: ContractOffer
): CareerState {
  const next = structuredClone(state);
  const me = state.club;
  const acquired: Player = {
    ...target,
    wage: contract.wage,
    contractYears: contract.years,
    squadRole: contract.role,
    releaseClause: contract.releaseClause,
    transferListed: false,
    loanListed: false,
    apps: target.apps || 0,
    goals: target.goals || 0,
  };
  next.shortlistIds = (next.shortlistIds || []).filter((id) => id !== target.id);
  next.shortlistAlerts = (next.shortlistAlerts || []).filter((a) => a.playerId !== target.id);

  if (sellerClubId === 'free' || !offer) {
    next.free = next.free.filter((x) => x.id !== target.id);
    next.squads[me] = ensureUniqueNumbers([...next.squads[me], acquired]);
    next.bench = fitBench(next);
    next.socialFeed = [
      ...generateTransferSocialPosts(next, acquired, 'free', 0),
      ...(next.socialFeed || []),
    ].slice(0, 60);
    next.news = `Wolny transfer: ${target.n} podpisał ${contract.years}-letni kontrakt (${contract.wage} tys. €/tydz.).`;
    return next;
  }

  // Handle permanent vs loan vs loan-back
  const isLoanBack = offer.dealType === 'permanent' && Boolean(offer.loanBack);
  if (offer.dealType === 'loan') {
    acquired.loanFrom = sellerClubId;
    acquired.loanBuyOption = offer.loanBuyOption > 0 ? offer.loanBuyOption : null;
    acquired.loanSeasonsLeft = 1;
  } else if (isLoanBack) {
    acquired.loanBackTo = sellerClubId;
    acquired.loanFrom = null;
    acquired.loanBuyOption = null;
    acquired.loanSeasonsLeft = 0;
  }

  // Remove target from seller
  next.squads[sellerClubId] = (next.squads[sellerClubId] || []).filter(
    (x) => x.id !== target.id
  );

  // Swap player
  if (offer.dealType === 'permanent' && offer.swapPlayerId) {
    const swapP = next.squads[me].find((x) => x.id === offer.swapPlayerId);
    if (swapP) {
      next.squads[me] = next.squads[me].filter((x) => x.id !== swapP.id);
      next.squads[sellerClubId].push(swapP);
      next.xi = fitXI(next);
    }
  }

  // Ensure seller retains minimum squad size using a real footballer from the pool
  if (next.squads[sellerClubId].length < 13) {
    const used = collectAllUsedNames(next.squads, next.youth, next.free);
    const replacement = pickRealFiller(target.p, used, CLUBS[sellerClubId].ovr);
    if (replacement) {
      next.squads[sellerClubId].push(replacement);
    }
  }
  next.squads[sellerClubId] = ensureUniqueNumbers(next.squads[sellerClubId]);

  next.squads[me] = ensureUniqueNumbers([...next.squads[me], acquired]);
  next.xi = fitXI(next);
  next.bench = fitBench(next);
  next.budget = +(next.budget - offer.upfront).toFixed(1);
  if (offer.upfront > 0) {
    const fin = next.seasonFinance || {
      stadiumIncome: 0,
      transferSales: 0,
      prizeOtherIncome: 0,
      wagesPaid: 0,
      transferBuys: 0,
      clubUpgradeOther: 0,
    };
    next.seasonFinance = {
      ...fin,
      transferBuys: +(fin.transferBuys + offer.upfront).toFixed(1),
    };
  }

  if (offer.dealType === 'permanent') {
    if (offer.installments > 0) {
      next.installments = [
        ...(next.installments || []),
        {
          id: nextId(),
          playerName: target.n,
          amountPerSeason: +(offer.installments / 2).toFixed(1),
          seasonsLeft: 2,
          direction: 'pay',
        },
      ];
    }
    if (offer.bonusType !== 'none' && offer.bonusAmount > 0) {
      next.bonuses = [
        ...(next.bonuses || []),
        {
          id: nextId(),
          playerId: target.id,
          playerName: target.n,
          clubId: sellerClubId,
          type: offer.bonusType,
          amount: offer.bonusAmount,
          direction: 'pay',
          triggered: false,
        },
      ];
    }
    if (offer.sellOnPct > 0) {
      next.sellOns = [
        ...(next.sellOns || []),
        {
          playerId: target.id,
          playerName: target.n,
          pct: offer.sellOnPct,
          direction: 'pay',
        },
      ];
    }
    next.news = isLoanBack
      ? `Transfer z wypożyczeniem zwrotnym: ${target.n} należy już do klubu (${formatMoney(offer.upfront)} teraz${offer.installments > 0 ? ` + ${formatMoney(offer.installments)} w ratach` : ''}), ale do końca sezonu pozostaje w ${CLUBS[sellerClubId].name}.`
      : `Transfer: ${target.n} dołącza do klubu (${formatMoney(offer.upfront)} teraz${offer.installments > 0 ? ` + ${formatMoney(offer.installments)} w ratach` : ''}).`;
    next.socialFeed = [
      ...generateTransferSocialPosts(
        next,
        acquired,
        'buy',
        offer.upfront + offer.installments,
        sellerClubId
      ),
      ...(next.socialFeed || []),
    ].slice(0, 60);
  } else {
    next.news = `Wypożyczenie: ${target.n} dołącza na sezon z ${CLUBS[sellerClubId].name}${acquired.loanBuyOption ? ` (opcja wykupu ${formatMoney(acquired.loanBuyOption)})` : ''}.`;
    next.socialFeed = [
      ...generateTransferSocialPosts(next, acquired, 'loan', offer.upfront, sellerClubId),
      ...(next.socialFeed || []),
    ].slice(0, 60);
  }

  return next;
}

export function evaluateSellDemand(
  player: Player,
  demand: SellDemand
): EvalResult {
  const baseVal = playerValue(player);
  const clausePenalty =
    (demand.buybackEnabled ? baseVal * 0.14 : 0) +
    baseVal * (demand.sellOnPct / 100) * 0.25 +
    demand.bonusAppsAmount * 0.45;
  const effectiveAsk = demand.price + clausePenalty;
  const loanBackMult = demand.loanBack ? 0.85 : 1;
  const maxWilling = baseVal * 1.18 * loanBackMult;

  if (demand.price <= 0) {
    return { accepted: false, message: 'Cena sprzedaży musi być większa od zera.' };
  }
  if (demand.buybackEnabled && demand.buybackPrice < baseVal * 0.9) {
    return {
      accepted: false,
      message: `Klauzula pierwokupu jest zbyt niska dla kupującego. Ustaw min. ${formatMoney(+(baseVal * 0.9).toFixed(1))}.`,
    };
  }
  if (effectiveAsk <= maxWilling) {
    return {
      accepted: true,
      message: demand.loanBack
        ? `Oferta zaakceptowana! Otrzymasz ${formatMoney(demand.price)} od razu, a ${player.n} zostaje u Ciebie na wypożyczeniu do końca sezonu.`
        : `Oferta zaakceptowana! Klub kupujący godzi się na ${formatMoney(demand.price)} oraz Twoje klauzule.`,
    };
  }

  const maxCash = Math.max(0.2, +(maxWilling - clausePenalty).toFixed(1));
  return {
    accepted: false,
    message: demand.loanBack
      ? `Przy wypożyczeniu zwrotnym do końca sezonu kupujący obniża ofertę o 15% (maks. ok. ${formatMoney(maxCash)}).`
      : `Kupujący uważa żądania za zbyt wysokie. Przy tych klauzulach może zapłacić ok. ${formatMoney(maxCash)}.`,
  };
}

export function finalizeSellTransfer(
  state: CareerState,
  player: Player,
  demand: SellDemand
): CareerState {
  const next = structuredClone(state);
  const me = state.club;
  const buyers = leagueClubs(state.league).filter((id) => id !== me);
  const buyerId = buyers[Math.floor(Math.random() * buyers.length)];

  if (demand.loanBack && buyerId) {
    // Keep player in our squad until end of season; cash arrives immediately.
    next.squads[me] = next.squads[me].map((x) =>
      x.id === player.id
        ? {
            ...x,
            leavingTo: buyerId,
            transferListed: false,
            loanListed: false,
          }
        : x
    );
  } else {
    next.squads[me] = next.squads[me].filter((x) => x.id !== player.id);
    next.xi = fitXI(next);
    next.bench = fitBench(next);
    if (buyerId) {
      next.squads[buyerId] = ensureUniqueNumbers([
        ...next.squads[buyerId],
        { ...player, loanFrom: null, loanBuyOption: null, leavingTo: null },
      ]);
    }
  }

  // If we owe a sell-on clause to a previous club, deduct it
  const owedSellOn = (next.sellOns || []).find(
    (s) => s.playerId === player.id && s.direction === 'pay'
  );
  let netProceeds = demand.price;
  if (owedSellOn) {
    netProceeds = +(demand.price * (1 - owedSellOn.pct / 100)).toFixed(1);
    next.sellOns = (next.sellOns || []).filter((s) => s !== owedSellOn);
  }
  next.budget = +(next.budget + netProceeds).toFixed(1);

  if (demand.buybackEnabled && buyerId) {
    next.buybacks = [
      ...(next.buybacks || []),
      {
        id: nextId(),
        playerId: player.id,
        playerName: player.n,
        buyerClubId: buyerId,
        price: demand.buybackPrice,
        expiresSeason: state.season + 2,
      },
    ];
  }
  if (demand.sellOnPct > 0) {
    next.sellOns = [
      ...(next.sellOns || []),
      {
        playerId: player.id,
        playerName: player.n,
        pct: demand.sellOnPct,
        direction: 'receive',
      },
    ];
  }
  if (netProceeds > 0) {
    const fin = next.seasonFinance || {
      stadiumIncome: 0,
      transferSales: 0,
      prizeOtherIncome: 0,
      wagesPaid: 0,
      transferBuys: 0,
      clubUpgradeOther: 0,
    };
    next.seasonFinance = {
      ...fin,
      transferSales: +(fin.transferSales + netProceeds).toFixed(1),
    };
  }
  if (demand.bonusAppsAmount > 0 && buyerId) {
    next.bonuses = [
      ...(next.bonuses || []),
      {
        id: nextId(),
        playerId: player.id,
        playerName: player.n,
        clubId: buyerId,
        type: 'apps20',
        amount: demand.bonusAppsAmount,
        direction: 'receive',
        triggered: false,
      },
    ];
  }

  next.socialFeed = [
    ...generateTransferSocialPosts(next, player, 'sell', demand.price, buyerId),
    ...(next.socialFeed || []),
  ].slice(0, 60);
  next.news =
    demand.loanBack && buyerId
      ? `Sprzedano z wypożyczeniem zwrotnym: ${player.n} za ${formatMoney(demand.price)} do ${CLUBS[buyerId].name} (zostaje w składzie do końca sezonu)${owedSellOn ? ` (po potrąceniu ${owedSellOn.pct}%: ${formatMoney(netProceeds)})` : ''}.`
      : `Sprzedano: ${player.n} za ${formatMoney(demand.price)}${buyerId ? ` do ${CLUBS[buyerId].name}` : ''}${owedSellOn ? ` (po potrąceniu ${owedSellOn.pct}% dla poprzedniego klubu: ${formatMoney(netProceeds)})` : ''}.`;
  return next;
}

export function triggerBuyback(state: CareerState, buybackId: number): CareerState | null {
  const bb = (state.buybacks || []).find((b) => b.id === buybackId);
  if (!bb || state.budget < bb.price) return null;
  const sellerSquad = state.squads[bb.buyerClubId] || [];
  const player = sellerSquad.find((p) => p.id === bb.playerId);
  if (!player) return null;

  const next = structuredClone(state);
  next.squads[bb.buyerClubId] = next.squads[bb.buyerClubId].filter(
    (p) => p.id !== bb.playerId
  );
  next.squads[state.club] = ensureUniqueNumbers([...next.squads[state.club], player]);
  next.bench = fitBench(next);
  next.budget = +(next.budget - bb.price).toFixed(1);
  next.buybacks = (next.buybacks || []).filter((b) => b.id !== buybackId);
  next.socialFeed = [
    ...generateTransferSocialPosts(next, player, 'buyback', bb.price, bb.buyerClubId),
    ...(next.socialFeed || []),
  ].slice(0, 60);
  next.news = `Klauzula pierwokupu: ${player.n} wraca do klubu za ${formatMoney(bb.price)}.`;
  return next;
}

export function exerciseLoanBuyOption(state: CareerState, playerId: number): CareerState | null {
  const p = (state.squads[state.club] || []).find((x) => x.id === playerId);
  if (!p || !p.loanFrom || !p.loanBuyOption || state.budget < p.loanBuyOption) return null;
  const next = structuredClone(state);
  const np = next.squads[state.club].find((x) => x.id === playerId)!;
  next.budget = +(next.budget - (np.loanBuyOption || 0)).toFixed(1);
  next.news = `Wykupiono wypożyczonego zawodnika: ${np.n} za ${formatMoney(np.loanBuyOption || 0)}.`;
  np.loanFrom = null;
  np.loanBuyOption = null;
  np.loanSeasonsLeft = 0;
  return next;
}

export function togglePlayerListing(
  state: CareerState,
  playerId: number,
  kind: 'transfer' | 'loan'
): CareerState {
  const next = structuredClone(state);
  const sq = next.squads[next.club] || [];
  const p = sq.find((x) => x.id === playerId);
  if (!p || p.loanFrom) return state;

  if (kind === 'transfer') {
    p.transferListed = !p.transferListed;
    if (p.transferListed) p.loanListed = false;
    next.news = p.transferListed
      ? `${p.n} trafił na Listę Transferową — inne kluby wkrótce prześlą oferty.`
      : `Zdjęto ${p.n} z Listy Transferowej.`;
  } else {
    p.loanListed = !p.loanListed;
    if (p.loanListed) p.transferListed = false;
    next.news = p.loanListed
      ? `${p.n} trafił na Listę Wypożyczeń — kluby szukające wzmocnień mogą złożyć ofertę.`
      : `Zdjęto ${p.n} z Listy Wypożyczeń.`;
  }
  return next;
}

export function toggleShortlist(state: CareerState, playerId: number): CareerState {
  const cur = state.shortlistIds || [];
  const exists = cur.includes(playerId);
  const nextIds = exists ? cur.filter((id) => id !== playerId) : [...cur, playerId];
  return {
    ...state,
    shortlistIds: nextIds,
    shortlistAlerts: exists
      ? (state.shortlistAlerts || []).filter((a) => a.playerId !== playerId)
      : state.shortlistAlerts,
  };
}

export function respondToIncomingOffer(
  state: CareerState,
  offerId: number,
  accept: boolean
): CareerState {
  const offer = (state.incomingOffers || []).find((o) => o.id === offerId);
  if (!offer) return state;

  const next = structuredClone(state);
  next.incomingOffers = (next.incomingOffers || []).filter((o) => o.id !== offerId);

  if (!accept) {
    next.news = `Odrzucono ofertę ${CLUBS[offer.buyerClubId]?.name || ''} za ${offer.playerName}.`;
    return next;
  }

  const mySquad = next.squads[next.club] || [];
  if (mySquad.length <= 14) {
    next.news = 'Nie można zaakceptować oferty — kadra liczy minimalne 14 zawodników.';
    return next;
  }

  const player = mySquad.find((p) => p.id === offer.playerId);
  if (!player) return next;

  next.squads[next.club] = mySquad.filter((p) => p.id !== offer.playerId);
  next.xi = fitXI(next);
  next.bench = fitBench(next);
  next.incomingOffers = (next.incomingOffers || []).filter((o) => o.playerId !== offer.playerId);

  if (offer.dealType === 'loan') {
    const loanedOut: Player = {
      ...player,
      loanListed: false,
      transferListed: false,
      loanFrom: next.club,
      loanBuyOption: offer.loanBuyOption ?? null,
      loanSeasonsLeft: 1,
    };
    if (next.squads[offer.buyerClubId]) {
      next.squads[offer.buyerClubId] = ensureUniqueNumbers([
        ...next.squads[offer.buyerClubId],
        loanedOut,
      ]);
    }
    next.budget = +(next.budget + offer.fee).toFixed(1);
    next.socialFeed = [
      ...generateTransferSocialPosts(next, player, 'loan', offer.fee, offer.buyerClubId),
      ...(next.socialFeed || []),
    ].slice(0, 60);
    next.news = `Wypożyczono ${player.n} do ${CLUBS[offer.buyerClubId]?.name} (opłata ${formatMoney(offer.fee)}).`;
    return next;
  }

  // Permanent incoming offer sale
  if (next.squads[offer.buyerClubId]) {
    next.squads[offer.buyerClubId] = ensureUniqueNumbers([
      ...next.squads[offer.buyerClubId],
      { ...player, transferListed: false, loanListed: false, loanFrom: null, loanBuyOption: null },
    ]);
  }
  next.budget = +(next.budget + offer.fee).toFixed(1);
  next.socialFeed = [
    ...generateTransferSocialPosts(next, player, 'sell', offer.fee, offer.buyerClubId),
    ...(next.socialFeed || []),
  ].slice(0, 60);
  next.news = `Zaakceptowano ofertę! ${player.n} odchodzi do ${CLUBS[offer.buyerClubId]?.name} za ${formatMoney(offer.fee)}.`;
  return next;
}

export function generateRoundTransferActivity(
  state: CareerState,
  round: number
): {
  incomingOffers: IncomingClubOffer[];
  shortlistAlerts: ShortlistAlert[];
  note: string;
} {
  const me = state.club;
  const mySquad = state.squads[me] || [];
  const otherClubs = Object.keys(state.squads).filter((id) => id !== me && CLUBS[id]);

  // Keep non-expired incoming offers & clean sold players
  const existingIncoming = (state.incomingOffers || []).filter(
    (o) => o.expiresRound >= round && mySquad.some((p) => p.id === o.playerId)
  );
  const incomingOffers = [...existingIncoming];
  const notes: string[] = [];

  // Generate AI offers for user's transferListed / loanListed players
  const listed = mySquad.filter(
    (p) =>
      (p.transferListed || p.loanListed) &&
      !p.loanFrom &&
      !p.loanBackTo &&
      !p.leavingTo &&
      !incomingOffers.some((o) => o.playerId === p.id)
  );

  if (listed.length > 0 && otherClubs.length > 0 && mySquad.length > 14) {
    const picked = pick(listed);
    const buyerId = pick(otherClubs);
    const val = playerValue(picked);
    if (picked.transferListed && Math.random() < 0.72) {
      const fee = +Math.max(0.3, val * (rnd(82, 108) / 100)).toFixed(1);
      incomingOffers.push({
        id: nextId(),
        playerId: picked.id,
        playerName: picked.n,
        buyerClubId: buyerId,
        dealType: 'transfer',
        fee,
        expiresRound: round + 2,
      });
      notes.push(`${CLUBS[buyerId].name} złożył ofertę ${formatMoney(fee)} za ${picked.n}`);
    } else if (picked.loanListed && Math.random() < 0.72) {
      const fee = +Math.max(0.2, val * 0.1).toFixed(1);
      const opt = +Math.max(0.5, val * 1.05).toFixed(1);
      incomingOffers.push({
        id: nextId(),
        playerId: picked.id,
        playerName: picked.n,
        buyerClubId: buyerId,
        dealType: 'loan',
        fee,
        loanBuyOption: opt,
        expiresRound: round + 2,
      });
      notes.push(`${CLUBS[buyerId].name} chce wypożyczyć ${picked.n}`);
    }
  }

  // Generate Shortlist Rival Bid Alerts
  const shortlistIds = state.shortlistIds || [];
  let shortlistAlerts = (state.shortlistAlerts || []).filter((a) =>
    shortlistIds.includes(a.playerId)
  );

  if (shortlistIds.length > 0 && otherClubs.length > 1 && Math.random() < 0.45) {
    const candidateId = pick(shortlistIds);
    let foundSeller: string | null = null;
    let foundPlayer: Player | undefined;
    for (const [cid, list] of Object.entries(state.squads)) {
      if (cid === me) continue;
      const pl = list.find((p) => p.id === candidateId);
      if (pl) {
        foundSeller = cid;
        foundPlayer = pl;
        break;
      }
    }
    if (
      foundSeller &&
      foundPlayer &&
      !shortlistAlerts.some((a) => a.playerId === foundPlayer!.id)
    ) {
      const rivals = otherClubs.filter((id) => id !== foundSeller);
      if (rivals.length > 0) {
        const rivalId = pick(rivals);
        const bid = +Math.max(0.4, playerValue(foundPlayer) * (rnd(92, 112) / 100)).toFixed(1);
        shortlistAlerts = [
          ...shortlistAlerts,
          {
            id: nextId(),
            playerId: foundPlayer.id,
            playerName: foundPlayer.n,
            sellerClubId: foundSeller,
            rivalClubId: rivalId,
            rivalBid: bid,
          },
        ].slice(-4);
        notes.push(`ALARM z Listy Życzeń: ${CLUBS[rivalId].name} licytuje ${foundPlayer.n}!`);
      }
    }
  }

  return {
    incomingOffers,
    shortlistAlerts,
    note: notes.length > 0 ? ` ${notes[0]}.` : '',
  };
}

