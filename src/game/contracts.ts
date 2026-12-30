import { CLUBS, nextId, playerWage, rnd } from './data';
import type { CareerState, Player, SocialPost } from './types';

export interface ContractDemand {
  idealWage: number;
  minAcceptWage: number;
  idealYears: number;
  suggestedBonus: number;
  willingToRenew: boolean;
  moodNote: string;
}

export interface ContractOffer {
  years: number;
  wage: number; // tys. €/tydz.
  signingBonus: number; // mln €
}

export interface ContractNegotiationResult {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counter?: ContractOffer;
  nextState?: CareerState;
}

export function getContractBaseYear(season: number): number {
  return 2025 + Math.max(1, season);
}

export function evaluateContractDemand(
  player: Player,
  state: CareerState
): ContractDemand {
  const curWage = player.wage ?? playerWage(player);
  const fairWage = playerWage(player);
  const yearsLeft = Math.max(1, player.contractYears ?? 3);

  // Ideal length based on player age
  const idealYears =
    player.a <= 22 ? 5 : player.a <= 26 ? 4 : player.a <= 29 ? 3 : player.a <= 32 ? 2 : 1;

  // Player demands slightly more if current wage is below fair value or contract is expiring
  const formBonus = (player.formMod ?? 0) > 0 ? 1 + (player.formMod ?? 0) * 0.02 : 1;
  const expiringPremium = yearsLeft <= 1 ? 1.12 : 1.03;
  const ageFactor = player.a >= 33 ? 0.88 : player.a >= 31 ? 0.94 : player.a <= 23 ? 1.08 : 1.0;
  const roleFactor =
    player.squadRole === 'key'
      ? 1.12
      : player.squadRole === 'starter'
        ? 1.04
        : player.squadRole === 'rotation'
          ? 0.96
          : 0.92;

  const baseTarget = Math.max(curWage * 0.96, fairWage) * formBonus * expiringPremium * ageFactor * roleFactor;
  const idealWage = Math.max(5, Math.round(baseTarget));
  const minAcceptWage = Math.max(5, Math.round(idealWage * 0.88));

  // Modest signing bonus proportional to player OVR/wage (in mln €)
  const suggestedBonus = +Math.max(
    0.05,
    Math.min(4.5, (idealWage * 0.012) * (yearsLeft <= 1 ? 1.35 : 1))
  ).toFixed(2);

  // Morale / bench frustration can make a player reluctant
  const veryUnhappy = (player.benchStreak ?? 0) >= 6 || state.morale < 30;
  const willingToRenew = !veryUnhappy;

  let moodNote = 'Chętny do rozmów o nowej umowie.';
  if (veryUnhappy) {
    moodNote = 'Sfrustrowany brakiem gry — oczekuje wyraźnej podwyżki.';
  } else if ((player.yearsAtClub ?? 1) >= 4) {
    moodNote = 'Związany z klubem — docenia długoterminową ofertę.';
  } else if (yearsLeft <= 1) {
    moodNote = 'Kontrakt wygasa po sezonie — agent stawia twardsze warunki.';
  } else if (player.a >= 32) {
    moodNote = 'Doświadczony zawodnik — woli krótszą, pewną umowę.';
  }

  return {
    idealWage,
    minAcceptWage,
    idealYears,
    suggestedBonus,
    willingToRenew,
    moodNote,
  };
}

export function estimateRenewalChance(
  player: Player,
  state: CareerState,
  offer: ContractOffer
): { pct: number; label: string } {
  const demand = evaluateContractDemand(player, state);
  const wageRatio = offer.wage / Math.max(1, demand.idealWage);
  const yearDiff = Math.abs(offer.years - demand.idealYears);
  const bonusBoost =
    demand.suggestedBonus > 0
      ? Math.min(0.2, (offer.signingBonus / demand.suggestedBonus) * 0.1)
      : 0.05;
  const loyaltyBoost = (player.yearsAtClub ?? 1) >= 4 ? 0.06 : 0;
  const moraleBoost = (state.morale - 60) / 300;
  const unhappinessPenalty = demand.willingToRenew ? 0 : -0.22;

  const raw =
    0.15 +
    (wageRatio - 0.72) * 2.1 -
    yearDiff * 0.07 +
    bonusBoost +
    loyaltyBoost +
    moraleBoost +
    unhappinessPenalty;

  const pct = Math.max(5, Math.min(99, Math.round(raw * 100)));
  const label =
    pct >= 85
      ? 'Pewne'
      : pct >= 65
        ? 'Wysokie'
        : pct >= 40
          ? 'Średnie'
          : 'Niskie';
  return { pct, label };
}

export function submitContractOffer(
  state: CareerState,
  playerId: number,
  offer: ContractOffer
): ContractNegotiationResult {
  const squad = state.squads[state.club] || [];
  const player = squad.find((p) => p.id === playerId);
  if (!player) {
    return { status: 'rejected', message: 'Nie znaleziono zawodnika w kadrze.' };
  }

  const bonus = Math.max(0, +offer.signingBonus.toFixed(2));
  if (bonus > state.budget) {
    return {
      status: 'rejected',
      message: `Brakuje środków w budżecie na premię za podpis (${bonus.toFixed(2)} mln €).`,
    };
  }

  const years = Math.max(1, Math.min(5, Math.round(offer.years)));
  const wage = Math.max(5, Math.round(offer.wage));
  const demand = evaluateContractDemand(player, state);
  const { pct } = estimateRenewalChance(player, state, { years, wage, signingBonus: bonus });

  // Strong offers auto-accept; borderline offers counter; very low offers reject
  const accepted = pct >= 78 || (pct >= 45 && Math.random() * 100 < pct);

  if (accepted) {
    const clubName = CLUBS[state.club]?.name || state.club;
    const endYear = getContractBaseYear(state.season) + years;
    const nextSquad = squad.map((p) =>
      p.id === playerId
        ? {
            ...p,
            wage,
            contractYears: years,
            benchStreak: 0,
          }
        : p
    );
    const nextBudget = +Math.max(0, state.budget - bonus).toFixed(2);
    const nextFinance = state.seasonFinance
      ? {
          ...state.seasonFinance,
          clubUpgradeOther: +(state.seasonFinance.clubUpgradeOther + bonus).toFixed(2),
        }
      : undefined;

    const post: SocialPost = {
      id: nextId(),
      author: `${clubName} Oficjalnie`,
      handle: `@${clubName.replace(/\s+/g, '')}`,
      type: 'club',
      clubId: state.club,
      text: `OFICJALNIE: ${player.n} przedłuża kontrakt z ${clubName} do ${endYear} roku (${years} ${years === 1 ? 'rok' : years < 5 ? 'lata' : 'lat'})!`,
      tag: 'Kontrakt',
      likes: rnd(3500, 48000),
      comments: rnd(250, 4200),
      roundLabel: `Kolejka ${state.round + 1}`,
    };

    const nextState: CareerState = {
      ...state,
      squads: { ...state.squads, [state.club]: nextSquad },
      budget: nextBudget,
      morale: Math.min(100, state.morale + (player.o >= 78 ? 2 : 1)),
      news: `OFICJALNIE: ${player.n} podpisał nowy kontrakt (${years} ${years === 1 ? 'rok' : years < 5 ? 'lata' : 'lat'}, ${wage} tys. €/tydz.).`,
      socialFeed: [post, ...(state.socialFeed || [])].slice(0, 60),
      seasonFinance: nextFinance,
    };

    const newWages = nextSquad.reduce((acc, p) => acc + (p.wage ?? playerWage(p)), 0);
    const wageNote =
      newWages > nextState.wageCap ? ' Uwaga: przekroczono limit płac!' : '';

    return {
      status: 'accepted',
      message: `${player.n} przyjął ofertę i zostaje w klubie do ${endYear} roku!${wageNote}`,
      nextState,
    };
  }

  // Counter-offer when close enough
  if (wage >= demand.minAcceptWage * 0.78) {
    const counterWage = Math.max(
      wage + Math.max(2, Math.round((demand.idealWage - wage) * 0.65)),
      demand.minAcceptWage
    );
    const counterBonus = +Math.max(bonus, demand.suggestedBonus * 0.85).toFixed(2);
    const counterYears =
      Math.abs(years - demand.idealYears) >= 2 ? demand.idealYears : years;
    return {
      status: 'counter',
      message: `Agent ${player.n}: „Doceniamy ofertę, ale oczekujemy lepszych warunków — oto nasza kontroferta.”`,
      counter: {
        years: counterYears,
        wage: counterWage,
        signingBonus: Math.min(counterBonus, Math.max(0, state.budget)),
      },
    };
  }

  return {
    status: 'rejected',
    message: `Agent ${player.n} odrzucił ofertę — zaproponowana tygodniówka (${wage} tys. €) jest zdecydowanie za niska (oczekuje ok. ${demand.idealWage} tys. €).`,
  };
}

export interface AIContractRenewalSummary {
  renewedCount: number;
  expiredToFreeCount: number;
  posts: SocialPost[];
}

/**
 * Processes contract expirations and renewals for all AI-controlled clubs.
 * Key/young/prime players are realistically extended (2–4 years with updated wages),
 * while some aging/surplus players leave as free agents to keep the market fresh.
 */
export function processAIContractRenewals(
  state: CareerState,
  mode: 'midseason' | 'season_end'
): AIContractRenewalSummary {
  let renewedCount = 0;
  let expiredToFreeCount = 0;
  const posts: SocialPost[] = [];
  const freePool = state.free || [];
  const freeNames = new Set(freePool.map((p) => p.n.toLowerCase()));
  const endYearBase = getContractBaseYear(state.season);

  Object.keys(state.squads).forEach((cid) => {
    if (cid === state.club || cid.startsWith('NAT:')) return;
    const club = CLUBS[cid];
    if (!club) return;
    const squad = state.squads[cid] || [];
    if (!squad.length) return;

    const sortedByOvr = [...squad].sort((a, b) => b.o - a.o);
    const coreIds = new Set(sortedByOvr.slice(0, 15).map((p) => p.id));
    const kept: Player[] = [];

    squad.forEach((p) => {
      if (mode === 'midseason') {
        // In mid-season, AI proactively locks down expiring key/young stars (~45% chance per key player)
        if ((p.contractYears ?? 3) <= 1 && (coreIds.has(p.id) || (p.a <= 23 && p.pot >= club.ovr - 1) || p.o >= 84)) {
          const isSuperstar = p.o >= 84 && p.a <= 31;
          const chance = isSuperstar ? 0.85 : p.o >= club.ovr + 1 ? 0.58 : p.a <= 24 ? 0.48 : 0.32;
          if (Math.random() < chance) {
            const newYears = p.a <= 24 ? rnd(3, 5) : p.a <= 29 ? rnd(2, 4) : rnd(1, 2);
            const newWage = Math.max(
              p.wage ?? playerWage(p),
              Math.round(playerWage(p) * (1.04 + Math.random() * 0.1))
            );
            p.contractYears = newYears;
            p.wage = newWage;
            renewedCount++;
            if (p.o >= 81 && posts.length < 3) {
              posts.push({
                id: nextId(),
                author: 'Fabrizio Insider',
                handle: '@FabrizioInsider',
                type: 'insider',
                clubId: cid,
                text: `Here we go! ${p.n} (${p.o} OVR) przedłuża kontrakt z ${club.name} do ${endYearBase + newYears} roku!`,
                tag: 'Kontrakt',
                likes: rnd(12000, 95000),
                comments: rnd(900, 7500),
                roundLabel: `Kolejka ${state.round + 1}`,
              });
            }
          }
        }
        kept.push(p);
        return;
      }

      // Season-end rollover for AI clubs
      const curYears = p.contractYears ?? 3;
      if (curYears > 1) {
        p.contractYears = curYears - 1;
        kept.push(p);
        return;
      }

      // Expiring contract (<= 1 year): decide renew vs expire to free agency
      const isCore = coreIds.has(p.id);
      const isProspect = p.a <= 23 && p.pot >= club.ovr - 2;
      const isOldSurplus = p.a >= 31 && p.o <= club.ovr - 2;
      const minSquadSafe = kept.length + (squad.length - kept.length - 1) <= 17;

      const isSuperstar = p.o >= 84 && p.a <= 31;
      const renewProb = isSuperstar
        ? 0.98
        : minSquadSafe
          ? 0.96
          : isCore
            ? p.a >= 33
              ? 0.68
              : 0.88
            : isProspect
              ? 0.84
              : isOldSurplus
                ? 0.25
                : 0.56;

      if (Math.random() < renewProb) {
        const newYears = p.a <= 23 ? rnd(3, 5) : p.a <= 28 ? rnd(2, 4) : p.a <= 31 ? rnd(1, 3) : rnd(1, 2);
        const newWage = Math.max(
          5,
          Math.round(playerWage(p) * (p.a >= 32 ? 0.92 : 1.02 + Math.random() * 0.08))
        );
        p.contractYears = newYears;
        p.wage = newWage;
        renewedCount++;
        kept.push(p);

        if (p.o >= 80 && posts.length < 3) {
          posts.push({
            id: nextId(),
            author: 'Sky Transfer News',
            handle: '@SkyTransfers',
            type: 'journalist',
            clubId: cid,
            text: `OFICJALNIE: ${club.name} zatrzymuje gwiazdę! ${p.n} podpisał nową umowę do ${endYearBase + newYears + 1} roku.`,
            tag: 'Kontrakt',
            likes: rnd(9000, 72000),
            comments: rnd(600, 5200),
            roundLabel: `Sezon ${state.season + 1}`,
          });
        }
      } else if (!freeNames.has(p.n.toLowerCase()) && freePool.length < 90) {
        // Released as a free agent!
        freeNames.add(p.n.toLowerCase());
        freePool.push({
          ...p,
          contractYears: 0,
          transferListed: false,
          loanListed: false,
          releaseClause: null,
          wage: Math.max(5, Math.round(playerWage(p) * 0.95)),
        });
        expiredToFreeCount++;
      } else {
        // Fallback: keep with 1-year extension
        p.contractYears = 1;
        kept.push(p);
      }
    });

    state.squads[cid] = kept;
  });

  state.free = freePool;
  return { renewedCount, expiredToFreeCount, posts };
}
