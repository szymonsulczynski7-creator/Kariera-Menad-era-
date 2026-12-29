import {
  CLUBS,
  CLUB_IDS,
  LEAGUES,
  ensureUniqueNumbers,
  formatMoney,
  formatSeason,
  nextId,
  pick,
  playerWage,
  rnd,
} from './data';
import { finishAllRemainingCupRounds, createDomesticCup } from './cup';
import { fitBench, fitXI, getZone, leagueClubs, sortedTableIds, squadOfClub, totalRounds, totalWages, emptyTable } from './engine';
import { NATIONAL_TEAMS, getNation, initIntlState } from './nations';
import { defaultKitsForClub } from './kits';
import { seedInitialPlayerForm } from './form';
import { seedMarketMetadata } from './transfers';
import type {
  ActiveSponsor,
  BoardGoal,
  CareerState,
  CareerTrophyEntry,
  FacilitiesState,
  FacilityKind,
  ManagerOffer,
  Player,
  PressConference,
  PressOption,
  SeasonAwardPlayer,
  SeasonSummaryData,
  SponsorOffer,
  StaffState,
} from './types';

export const DEFAULT_FACILITIES: Required<FacilitiesState> = {
  stadium: 1,
  training: 1,
  academy: 1,
  medical: 1,
  scouting: 1,
};

export const DEFAULT_STAFF: StaffState = {
  assistant: false,
  gkCoach: false,
  doctor: false,
};

export function getFacilityLevel(state: CareerState, kind: FacilityKind): number {
  const fac = state.facilities;
  if (!fac) return 1;
  return Math.max(1, Math.min(5, fac[kind] ?? 1));
}

export function getAcademyBonuses(state: CareerState) {
  const level = getFacilityLevel(state, 'academy');
  const trainLvl = getFacilityLevel(state, 'training');
  return {
    level,
    minOvr: 57 + level * 2,
    maxOvr: 67 + level * 3 + Math.floor((trainLvl - 1) / 2),
    minPot: 72 + level * 3,
    maxPot: Math.min(96, 82 + level * 3),
  };
}

export function getMedicalBonuses(state: CareerState) {
  const level = getFacilityLevel(state, 'medical');
  const injuryReductionPct = (level - 1) * 10; // 0%, 10%, 20%, 30%, 40%
  return {
    level,
    injuryReductionPct,
    staminaDrainMult: 1 - (level - 1) * 0.06, // up to -24% drain during match
    staminaRecoveryBonus: (level - 1) * 3, // +0..+12 recovery after match
  };
}

export function getScoutingBonuses(state: CareerState) {
  const level = getFacilityLevel(state, 'scouting');
  const negotiationBonusPct = (level - 1) * 3.5; // up to +14% negotiation advantage
  return {
    level,
    negotiationBonusPct,
    revealsDomesticExact: level >= 2,
    revealsTop5Exact: level >= 3,
    revealsAllExact: level >= 4,
    highlightsGems: level >= 5,
  };
}

const SAFE_SPONSORS = ['NordBank Group', 'EuroTel Mobile', 'Atlas Energy'];
const BONUS_SPONSORS = ['ApexBet Global', 'Veloce Motors', 'Apex Crypto'];
const YOUTH_SPONSORS = ['Future Academy', 'NextGen Sportswear', 'EduTech Foundation'];

export function generateSponsorOffers(state: CareerState): SponsorOffer[] {
  const clubBudget = Math.max(4, CLUBS[state.club]?.budget ?? 15);
  const scale = Math.max(1, clubBudget);

  const safeUpfront = Math.max(1.8, +(scale * 0.16).toFixed(1));
  const bonusUpfront = Math.max(0.6, +(scale * 0.05).toFixed(1));
  const youthUpfront = Math.max(1.0, +(scale * 0.09).toFixed(1));

  const safeWin = Math.max(0.2, +(scale * 0.012).toFixed(2));
  const bonusWin = Math.max(0.6, +(scale * 0.045).toFixed(2));
  const youthBonusPerApp = Math.max(0.15, +(0.12 + scale * 0.008).toFixed(2));

  const bonusTitle = Math.max(4, +(scale * 0.35).toFixed(1));
  const safeTitle = Math.max(1.5, +(scale * 0.1).toFixed(1));
  const youthTitle = Math.max(2.5, +(scale * 0.18).toFixed(1));

  return [
    {
      id: 'safe',
      name: SAFE_SPONSORS[(state.season + Number(state.club)) % SAFE_SPONSORS.length],
      tagline: 'Sponsor Bezpieczny · Duża gotówka od razu na konto',
      type: 'safe',
      upfront: safeUpfront,
      winBonus: safeWin,
      youthAppBonus: 0,
      titleBonus: safeTitle,
    },
    {
      id: 'bonus',
      name: BONUS_SPONSORS[(state.season + Number(state.club)) % BONUS_SPONSORS.length],
      tagline: 'Sponsor Premiowy · Ogromne bonusy za wygrane i puchary',
      type: 'bonus',
      upfront: bonusUpfront,
      winBonus: bonusWin,
      youthAppBonus: 0,
      titleBonus: bonusTitle,
    },
    {
      id: 'youth',
      name: YOUTH_SPONSORS[(state.season + Number(state.club)) % YOUTH_SPONSORS.length],
      tagline: 'Sponsor Młodzieżowy · Płaci za każdy występ U-21 w meczu',
      type: 'youth',
      upfront: youthUpfront,
      winBonus: +(safeWin * 0.8).toFixed(2),
      youthAppBonus: youthBonusPerApp,
      titleBonus: youthTitle,
    },
  ];
}

export function selectSponsorOffer(state: CareerState, offer: SponsorOffer): CareerState {
  const active: ActiveSponsor = {
    name: offer.name,
    type: offer.type,
    upfrontPaid: offer.upfront,
    winBonus: offer.winBonus,
    youthAppBonus: offer.youthAppBonus,
    titleBonus: offer.titleBonus,
    earnedTotal: offer.upfront,
  };
  return {
    ...state,
    sponsor: active,
    sponsorOffers: null,
    budget: +(state.budget + offer.upfront).toFixed(1),
    news: `Nowy sponsor główny: ${offer.name}! Na konto klubu wpłynęło ${formatMoney(offer.upfront)} z góry.`,
  };
}

export function getFacilityUpgradeCost(
  kind: FacilityKind,
  currentLevel: number,
  clubBudget: number
): number {
  const base = Math.max(3, Math.min(24, clubBudget * 0.28));
  const multMap: Record<FacilityKind, number> = {
    stadium: 1.15,
    training: 1.0,
    academy: 0.95,
    medical: 0.9,
    scouting: 0.92,
  };
  const mult = multMap[kind] ?? 1.0;
  return +Math.max(2.2, base * mult * (0.55 + currentLevel * 0.55)).toFixed(1);
}

export function getStaffHireCost(kind: keyof StaffState, clubBudget: number): number {
  const scale = Math.max(2, Math.min(14, clubBudget * 0.14));
  if (kind === 'assistant') return +Math.max(1.8, scale * 1.0).toFixed(1);
  if (kind === 'gkCoach') return +Math.max(1.5, scale * 0.85).toFixed(1);
  return +Math.max(2.0, scale * 1.15).toFixed(1);
}

export function upgradeFacility(
  state: CareerState,
  kind: FacilityKind
): CareerState | null {
  const cur: Required<FacilitiesState> = {
    ...DEFAULT_FACILITIES,
    ...(state.facilities || {}),
  };
  const lvl = cur[kind] ?? 1;
  if (lvl >= 5) return null;
  const clubBudget = CLUBS[state.club]?.budget ?? 15;
  const cost = getFacilityUpgradeCost(kind, lvl, clubBudget);
  if (state.budget < cost) return null;

  const nextFacilities: Required<FacilitiesState> = { ...cur, [kind]: lvl + 1 };
  const msgs: Record<FacilityKind, string> = {
    stadium: `Rozbudowano stadion do poziomu ${lvl + 1}/5! Wyższe wpływy z biletów u siebie.`,
    training: `Ulepszono ośrodek treningowy do poziomu ${lvl + 1}/5! Zawodnicy rozwijają się szybciej.`,
    academy: `Rozbudowano Ośrodek Akademii do poziomu ${lvl + 1}/5! Lepsze talenty (wyższy OVR i POT) w raportach.`,
    medical: `Ulepszono Sztab Medyczny do poziomu ${lvl + 1}/5! Kontuzje krótsze o ${(lvl) * 10}% i szybsza regeneracja kondycji.`,
    scouting: `Rozbudowano Sieć Skautingu do poziomu ${lvl + 1}/5! Odkrywasz potencjał POT na rynku i skuteczniej negocjujesz.`,
  };

  return {
    ...state,
    facilities: nextFacilities,
    budget: +(state.budget - cost).toFixed(1),
    news: msgs[kind],
  };
}

export function hireStaffMember(
  state: CareerState,
  kind: keyof StaffState
): CareerState | null {
  const cur = state.staff || { ...DEFAULT_STAFF };
  if (cur[kind]) return null;
  const clubBudget = CLUBS[state.club]?.budget ?? 15;
  const cost = getStaffHireCost(kind, clubBudget);
  if (state.budget < cost) return null;

  const labels: Record<keyof StaffState, string> = {
    assistant: 'Asystent Trenera (lepsze morale i głębsze raporty o rywalu)',
    gkCoach: 'Trener Bramkarzy (+2 OVR bramkarzy w meczu)',
    doctor: 'Lekarz Klubowy (skraca czas trwania każdej kontuzji o połowę)',
  };

  return {
    ...state,
    staff: { ...cur, [kind]: true },
    budget: +(state.budget - cost).toFixed(1),
    news: `Zatrudniono: ${labels[kind]} za ${formatMoney(cost)}.`,
  };
}

// ---------- Board Goals (Cele zarządu) ----------

export function generateBoardGoal(
  clubId: string,
  leagueId: number,
  season: number
): BoardGoal {
  const clubs = leagueClubs(leagueId).sort(
    (a, b) => CLUBS[b].ovr - CLUBS[a].ovr || CLUBS[b].budget - CLUBS[a].budget
  );
  const rank = Math.max(1, clubs.indexOf(clubId) + 1);
  const n = clubs.length || 18;
  const [, , , relCount] = LEAGUES[leagueId]?.zones || [4, 1, 1, 3, 0];
  const safeLimit = Math.max(4, n - Math.max(1, relCount));
  const topCutoff = n <= 14 ? 3 : 4;
  const euroCutoff = n <= 14 ? 4 : 6;

  if (rank <= 2) {
    return {
      season,
      title: 'Zdobądź mistrzostwo',
      description: 'Zarząd oczekuje walki o 1. miejsce i tytułu mistrzowskiego.',
      targetPlace: 1,
      minSafePlace: Math.min(safeLimit, 3),
      cupBonusTarget: 'Półfinał Pucharu Kraju',
    };
  }
  if (rank <= 5) {
    return {
      season,
      title: `Zajmij miejsce w TOP ${topCutoff}`,
      description: `Klub celuje w pierwszą ${topCutoff === 3 ? 'trójkę' : 'czwórkę'} i awans do elity europejskiej.`,
      targetPlace: topCutoff,
      minSafePlace: Math.min(safeLimit, euroCutoff + 2),
      cupBonusTarget: 'Ćwierćfinał Pucharu Kraju',
    };
  }
  if (rank <= Math.ceil(n * 0.55)) {
    return {
      season,
      title: `Awansuj do pucharów (TOP ${euroCutoff})`,
      description: `Zajmij miejsce w górnej połowie tabeli (najlepiej TOP ${euroCutoff}).`,
      targetPlace: euroCutoff,
      minSafePlace: Math.min(safeLimit, Math.ceil(n * 0.72)),
    };
  }
  if (rank <= Math.ceil(n * 0.78)) {
    const midPlace = Math.ceil(n / 2);
    return {
      season,
      title: 'Zajmij bezpieczne miejsce w środku tabeli',
      description: `Cel to ukończenie rozgrywek co najmniej w okolicach ${midPlace}. miejsca i pewny byt.`,
      targetPlace: midPlace,
      minSafePlace: safeLimit,
    };
  }
  return {
    season,
    title: 'Utrzymaj się w lidze',
    description: `Najważniejszy cel zarządu to uniknięcie strefy spadkowej (minimum ${safeLimit}. miejsce).`,
    targetPlace: safeLimit,
    minSafePlace: safeLimit,
  };
}

export function evaluateBoardGoalStatus(
  goal: BoardGoal,
  place: number
): { label: string; tone: 'good' | 'warn' | 'bad' } {
  if (place <= goal.targetPlace) {
    return { label: 'Cel realizowany', tone: 'good' };
  }
  if (place <= goal.minSafePlace) {
    return { label: 'Akceptowalnie (poniżej celu)', tone: 'warn' };
  }
  return { label: 'Zagrożony zwolnieniem', tone: 'bad' };
}

// ---------- Manager Job Offers & Career Transfers ----------

export function generateManagerOffers(
  state: CareerState,
  mode: 'sacked' | 'success',
  place = 8
): ManagerOffer[] {
  const curClub = CLUBS[state.club];
  const curOvr = curClub?.ovr ?? 74;
  const others = CLUB_IDS.filter((id) => id !== state.club);

  let pool: string[] = [];
  if (mode === 'sacked') {
    pool = others.filter((id) => {
      const ovr = CLUBS[id].ovr;
      return ovr >= Math.max(60, curOvr - 11) && ovr <= curOvr + 1;
    });
    if (pool.length < 4) {
      pool = others.filter((id) => CLUBS[id].ovr <= curOvr + 2);
    }
  } else {
    const stepUp = place <= 3 ? 6 : place <= 6 ? 3 : 1;
    pool = others.filter((id) => {
      const ovr = CLUBS[id].ovr;
      return ovr >= Math.max(64, curOvr - 2) && ovr <= Math.min(86, curOvr + stepUp);
    });
    if (pool.length < 4) {
      pool = others.filter((id) => CLUBS[id].ovr >= curOvr - 4);
    }
  }

  // Prefer diversity across leagues
  const shuffledPool = [...pool].sort(() => Math.random() - 0.5);
  const pickedIds: string[] = [];
  const usedLeagues = new Set<number>();

  for (const cid of shuffledPool) {
    const lid = CLUBS[cid].leagueId;
    if (!usedLeagues.has(lid) || pickedIds.length >= 2) {
      usedLeagues.add(lid);
      pickedIds.push(cid);
    }
    if (pickedIds.length >= (mode === 'sacked' ? 4 : 3)) break;
  }

  const offers: ManagerOffer[] = pickedIds.map((cid) => {
    const c = CLUBS[cid];
    const lName = LEAGUES[c.leagueId]?.name || '';
    const g = generateBoardGoal(cid, c.leagueId, state.season + (mode === 'success' ? 1 : 0));
    const pitches =
      mode === 'sacked'
        ? [
            'Zarząd wierzy w Twoje doświadczenie i chce dać Ci natychmiastową szansę odbudowy.',
            'Klub szuka zdecydowanego menedżera z wizją na uporządkowanie szatni.',
            'Nowy projekt z czystą kartą oraz pełnym poparciem prezesa.',
          ]
        : [
            'Ambitny projekt pucharowy oraz wysoki budżet na przebudowę składu.',
            'Właściciele szukają trenera, który wyciśnie z kadry walkę o trofea.',
            'Awans sportowy — klub obserwował Twoje świetne wyniki w poprzednim sezonie.',
          ];
    return {
      id: `offer:${cid}:${nextId()}`,
      kind: 'club',
      clubId: cid,
      name: c.name,
      leagueName: lName,
      ovrOrRep: c.ovr,
      budget: c.budget,
      pitch: pick(pitches),
      goalLabel: g.title,
    };
  });

  if (mode === 'success' && !state.intl && offers.length >= 2) {
    const nat = pick(
      NATIONAL_TEAMS.filter((n) => n.reputation >= 74 && n.reputation <= 88)
    );
    offers[offers.length - 1] = {
      id: `offer:nat:${nat.code}:${nextId()}`,
      kind: 'national',
      nationCode: nat.code,
      name: `${nat.flag} Reprezentacja ${nat.name}`,
      leagueName: `Federacja ${nat.federation} (Kadra równoległa)`,
      ovrOrRep: nat.reputation,
      pitch: `Prowadź kadrę ${nat.name} w eliminacjach i wielkich turniejach obok obecnej pracy w klubie!`,
      goalLabel: 'Awans na turniej mistrzowski',
    };
  }

  return offers;
}

export function acceptManagerOffer(
  state: CareerState,
  offer: ManagerOffer,
  advanceNextSeason = false
): CareerState {
  if (offer.kind === 'national' && offer.nationCode) {
    const def = getNation(offer.nationCode);
    const intl = initIntlState(state, offer.nationCode);
    return {
      ...state,
      intl,
      intlOffer: null,
      pendingJobOffers: null,
      isSacked: false,
      news: `Zostałeś selekcjonerem reprezentacji ${def.name} ${def.flag}! Zakładka Kadra jest już gotowa.`,
    };
  }

  const newClubId = offer.clubId || state.club;
  const clubInfo = CLUBS[newClubId];
  const nextLeague = clubInfo.leagueId;
  const nextSeason = advanceNextSeason ? state.season + 1 : state.season;

  const squads = { ...state.squads };
  leagueClubs(nextLeague).forEach((cid) => {
    if (!squads[cid] || squads[cid].length === 0) {
      squads[cid] = squadOfClub(cid);
    }
  });
  seedInitialPlayerForm(squads);
  seedMarketMetadata(squads, newClubId);

  const sq = squads[newClubId] || squadOfClub(newClubId);
  squads[newClubId] = ensureUniqueNumbers(
    sq.map((p) => ({
      ...p,
      f: 100,
      inj: 0,
      susp: 0,
      yellows: 0,
      goals: 0,
      assists: 0,
      apps: 0,
    }))
  );

  const xi = bestXIHelper(squads[newClubId]);
  const nextState: CareerState = {
    ...state,
    club: newClubId,
    league: nextLeague,
    crest: null,
    season: nextSeason,
    round: 0,
    squads,
    xi,
    bench: [],
    kits: defaultKitsForClub(clubInfo),
    table: emptyTable(nextLeague),
    budget: clubInfo.budget,
    wageCap: 0,
    trust: 66,
    morale: 72,
    history: [],
    clubForm: {},
    clubMomentum: {},
    incomingOffers: [],
    shortlistAlerts: [],
    deadline: null,
    pressPending: null,
    sponsor: null,
    sponsorOffers: null,
    tries: {},
    isSacked: false,
    pendingJobOffers: null,
    facilities: {
      stadium: Math.min(5, Math.max(1, Math.round((clubInfo.ovr - 62) / 6))),
      training: Math.min(5, Math.max(1, Math.round((clubInfo.ovr - 62) / 6))),
      academy: Math.min(4, Math.max(1, Math.round((clubInfo.ovr - 64) / 7))),
      medical: Math.min(4, Math.max(1, Math.round((clubInfo.ovr - 64) / 7))),
      scouting: Math.min(4, Math.max(1, Math.round((clubInfo.ovr - 64) / 7))),
    },
    boardGoal: generateBoardGoal(newClubId, nextLeague, nextSeason),
    cup: createDomesticCup(nextLeague, nextSeason, newClubId, totalRounds(nextLeague)),
    news: `Witamy w ${clubInfo.name}! Nowy zarząd stawia cel: ${offer.goalLabel}.`,
  };

  nextState.sponsorOffers = generateSponsorOffers(nextState);
  nextState.bench = fitBench(nextState);
  nextState.wageCap = Math.round(
    (squads[newClubId] || []).reduce((acc, p) => acc + (p.wage ?? playerWage(p)), 0) * 1.15
  );
  return nextState;
}

function bestXIHelper(squad: Player[]): Array<number | null> {
  const left = [...squad]
    .filter((p) => !p.inj && !p.susp)
    .sort((a, b) => b.o - a.o);
  const slots = ['B', 'O', 'O', 'O', 'O', 'P', 'P', 'P', 'N', 'N', 'N'] as const;
  const out = slots.map((pos) => {
    const k = left.findIndex((p) => p.p === pos);
    return k >= 0 ? left.splice(k, 1)[0].id : null;
  });
  return out.map((id) => id ?? left.shift()?.id ?? null);
}

// ---------- Season Awards, Ballon d'Or & Trophy Cabinet ----------

export function computeSeasonSummary(state: CareerState): SeasonSummaryData {
  const order = sortedTableIds(state.table);
  const place = Math.max(1, order.indexOf(state.club) + 1);
  const totalTeams = order.length;
  const points = state.table[state.club]?.[6] ?? 0;
  const goal =
    state.boardGoal || generateBoardGoal(state.club, state.league, state.season);
  const [zone] = getZone(state.league, place - 1, totalTeams);

  // Resolve any remaining AI cup rounds so cup champion is finalized for the gala
  const finishedCup = state.cup
    ? finishAllRemainingCupRounds(state.cup, state.club)
    : null;
  const cupChampId = finishedCup?.bracket.championId || null;

  const goalAchieved = place <= goal.targetPlace;
  const goalPartial = !goalAchieved && place <= goal.minSafePlace;
  const relegated = zone === 'Spadek';
  const sacked =
    state.trust <= 0 ||
    relegated ||
    (!goalAchieved && !goalPartial && state.trust < 42);

  let sackReason: string | undefined;
  if (relegated) sackReason = `Spadek z ${LEAGUES[state.league].name} (${place}. miejsce).`;
  else if (state.trust <= 0) sackReason = 'Zaufanie zarządu spadło do 0%.';
  else if (sacked) sackReason = `Niezrealizowany cel zarządu („${goal.title}”) i zbyt niskie poparcie.`;

  // Top Scorer & Top Assister in user's league
  const leaguePlayers: Array<{ player: Player; clubId: string }> = [];
  leagueClubs(state.league).forEach((cid) => {
    (state.squads[cid] || []).forEach((p) => {
      leaguePlayers.push({ player: p, clubId: cid });
    });
  });

  const sortedScorers = [...leaguePlayers].sort(
    (a, b) => (b.player.goals || 0) - (a.player.goals || 0) || b.player.o - a.player.o
  );
  const topScorerRaw = sortedScorers[0];
  const topScorer: SeasonAwardPlayer | null = topScorerRaw
    ? {
        player: topScorerRaw.player,
        clubId: topScorerRaw.clubId,
        value: topScorerRaw.player.goals || 0,
      }
    : null;

  const sortedAssisters = [...leaguePlayers].sort(
    (a, b) => (b.player.assists || 0) - (a.player.assists || 0) || b.player.o - a.player.o
  );
  const topAssisterRaw = sortedAssisters[0];
  const topAssister: SeasonAwardPlayer | null = topAssisterRaw
    ? {
        player: topAssisterRaw.player,
        clubId: topAssisterRaw.clubId,
        value: topAssisterRaw.player.assists || 0,
      }
    : null;

  // Ballon d'Or candidates across all 15 leagues
  const leagueSet = new Set(leagueClubs(state.league));
  const leagueLeaderId = order[0];
  const scoredCandidates: SeasonAwardPlayer[] = [];

  Object.entries(state.squads).forEach(([cid, list]) => {
    if (cid.startsWith('NAT:')) return;
    const clubOvr = CLUBS[cid]?.ovr ?? 72;
    const inUserLeague = leagueSet.has(cid);

    list.forEach((p) => {
      if (p.o < 74 && !inUserLeague) return;
      if (p.p === 'B' && p.o < 86) return;

      let goals = p.goals || 0;
      let assists = p.assists || 0;
      let trophyBonus = 0;

      if (inUserLeague) {
        if (cid === leagueLeaderId) trophyBonus += 12;
        if (cid === cupChampId) trophyBonus += 7;
        const cPos = order.indexOf(cid) + 1;
        if (cPos <= 4) trophyBonus += 4;
      } else {
        // Deterministic season performance projection for world superstars in other leagues
        const seed = (p.id * 13 + state.season * 31) % 100;
        if (p.o >= 82 || clubOvr >= 80) {
          goals =
            p.p === 'N'
              ? 12 + Math.round((p.o - 78) * 1.4) + (seed % 9)
              : p.p === 'P'
                ? 5 + Math.round((p.o - 78) * 0.7) + (seed % 6)
                : 1 + (seed % 3);
          assists =
            p.p === 'P'
              ? 6 + Math.round((p.o - 79) * 0.8) + (seed % 7)
              : p.p === 'N'
                ? 4 + (seed % 6)
                : 2 + (seed % 4);
          if (clubOvr >= 84 && seed % 3 === 0) trophyBonus += 11;
        }
      }

      const posMultiplier = p.p === 'B' ? 10 : p.p === 'O' ? 5 : 0;
      const score = +(p.o * 2.15 + goals * 1.55 + assists * 1.15 + trophyBonus + posMultiplier).toFixed(1);

      scoredCandidates.push({
        player: inUserLeague ? p : { ...p, goals, assists },
        clubId: cid,
        value: goals,
        score,
      });
    });
  });

  const ballonDorTop3 = scoredCandidates
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, 3);

  const ballonDorWinner = ballonDorTop3[0];
  const ballonDorUserWon = Boolean(ballonDorWinner && ballonDorWinner.clubId === state.club);
  const topScorerUserWon = Boolean(
    topScorer && topScorer.clubId === state.club && topScorer.value > 0
  );

  // Collect new trophies earned by user this season for Gablota Trofeów
  const newTrophies: CareerTrophyEntry[] = [];
  const clubName = CLUBS[state.club]?.name || state.club;
  if (place === 1) {
    newTrophies.push({
      id: `trophy:lg:${state.season}:${state.club}`,
      season: state.season,
      category: 'league',
      title: `Mistrzostwo ${LEAGUES[state.league].name}`,
      subtitle: `${clubName} · ${points} pkt`,
      clubOrNationId: state.club,
    });
  }
  if (cupChampId === state.club && finishedCup) {
    newTrophies.push({
      id: `trophy:cup:${state.season}:${state.club}`,
      season: state.season,
      category: 'cup',
      title: finishedCup.name,
      subtitle: `Zdobywca Pucharu · ${clubName}`,
      clubOrNationId: state.club,
    });
  }
  if (ballonDorUserWon && ballonDorWinner) {
    newTrophies.push({
      id: `trophy:bd:${state.season}:${ballonDorWinner.player.id}`,
      season: state.season,
      category: 'ballon_dor',
      title: `Złota Piłka (${ballonDorWinner.player.n})`,
      subtitle: `${clubName} · ${ballonDorWinner.player.goals || 0} goli, ${ballonDorWinner.player.assists || 0} asyst`,
      clubOrNationId: state.club,
      playerName: ballonDorWinner.player.n,
    });
  }
  if (topScorerUserWon && topScorer) {
    newTrophies.push({
      id: `trophy:ts:${state.season}:${topScorer.player.id}`,
      season: state.season,
      category: 'top_scorer',
      title: `Król Strzelców (${topScorer.player.n})`,
      subtitle: `${LEAGUES[state.league].name} · ${topScorer.value} bramek`,
      clubOrNationId: state.club,
      playerName: topScorer.player.n,
    });
  }

  const offers = generateManagerOffers(state, sacked ? 'sacked' : 'success', place);

  return {
    season: state.season,
    clubId: state.club,
    leagueName: LEAGUES[state.league].name,
    place,
    totalTeams,
    points,
    goal,
    goalAchieved,
    goalPartial,
    sacked,
    sackReason,
    cupChampionId: cupChampId,
    cupName: finishedCup?.name,
    topScorer,
    topAssister,
    ballonDorTop3,
    ballonDorUserWon,
    topScorerUserWon,
    newTrophies,
    offers,
  };
}

export function migrateLegacyTrophies(state: CareerState): CareerTrophyEntry[] {
  const existing = state.careerHistory ? [...state.careerHistory] : [];
  if (existing.length > 0) return existing;

  const out: CareerTrophyEntry[] = [];
  (state.trophies || []).forEach((label, idx) => {
    const isCup = /puchar|cup|pokal|beker|copa|coppa|coupe/i.test(label);
    const isLeague = label.startsWith('Mistrzostwo');
    out.push({
      id: `legacy:${idx}`,
      season: state.season,
      category: isLeague ? 'league' : isCup ? 'cup' : 'intl',
      title: label,
      subtitle: CLUBS[state.club]?.name || 'Kariera menedżera',
      clubOrNationId: state.club,
    });
  });

  (state.intl?.trophies || []).forEach((label, idx) => {
    out.push({
      id: `legacy-intl:${idx}`,
      season: state.season,
      category: 'intl',
      title: label,
      subtitle: state.intl ? `Reprezentacja ${getNation(state.intl.nationCode).name}` : 'Reprezentacja',
      clubOrNationId: state.intl ? `NAT:${state.intl.nationCode}` : undefined,
    });
  });

  return out;
}

const REPORTERS = [
  ['Tomasz Smokowski-Prasa', 'Kanał Sportowy'],
  ['Anna Kowalska', 'Przegląd Futbolowy'],
  ['Marek Wawrzynowski', 'Magazyn Ligowy'],
  ['Krzysztof Stanowski-TV', 'Studio Pomeczowe'],
];

export function generatePressConference(
  state: CareerState,
  lastRes: -1 | 0 | 1 | null
): PressConference {
  const clubName = CLUBS[state.club]?.name || state.club;
  const [reporter, outlet] = pick(REPORTERS);

  if (lastRes === 1) {
    return {
      id: nextId(),
      round: state.round,
      reporter,
      outlet,
      question: `Po ostatnim zwycięstwie kibice ${clubName} są zachwyceni formą zespołu. Czy drużyna utrzyma to tempo w kolejnych kolejkach?`,
      options: [
        {
          id: 'praise',
          label: 'Pochwal zespół za charakter i ofensywę',
          moraleDelta: 6,
          trustDelta: 2,
          headline: `Trener ${clubName}: „Ta szatnia potrafi grać jeszcze odważniej!”`,
          quote: 'Piłkarze zasłużyli na brawa, ale nie zatrzymujemy się i idziemy po kolejne zwycięstwa.',
        },
        {
          id: 'calm',
          label: 'Zdejmij presję i zaapeluj o pokorę',
          moraleDelta: 3,
          trustDelta: 4,
          headline: `Spokój w ${clubName}. Trener tonuje euforię po wygranej`,
          quote: 'Cieszymy się z trzech punktów, lecz sezon jest długi i liczy się tylko najbliższy rywal.',
        },
        {
          id: 'push',
          label: 'Podkręć wymagania przed kolejnym hitem',
          moraleDelta: 1,
          trustDelta: 5,
          headline: `W ${clubName} poprzeczka idzie jeszcze wyżej`,
          quote: 'Wygraliśmy, ale stać nas na więcej w grze bez piłki. Zarząd i kibice mogą oczekiwać progresu.',
        },
      ],
    };
  }

  if (lastRes === -1) {
    return {
      id: nextId(),
      round: state.round,
      reporter,
      outlet,
      question: `Ostatnia porażka wywołała spore poruszenie wśród fanów ${clubName}. Jak zamierza Pan zareagować w szatni?`,
      options: [
        {
          id: 'shield',
          label: 'Weź winę na siebie i chroń piłkarzy',
          moraleDelta: 7,
          trustDelta: -1,
          headline: `Menedżer ${clubName} bierze odpowiedzialność na siebie`,
          quote: 'To ja wybieram taktykę. Szatnia pracuje świetnie i potrzebuje teraz zaufania, a nie paniki.',
        },
        {
          id: 'criticize',
          label: 'Ostro skrytykuj postawę zespołu',
          moraleDelta: -4,
          trustDelta: 4,
          headline: `Mocne słowa po porażce ${clubName}! „Kibice zasługują na walkę”`,
          quote: 'Takie błędy w kryciu nie mogą się powtarzać. Od jutra oczekuję pełnego zaangażowania.',
        },
        {
          id: 'tactical',
          label: 'Zapowiedz zmiany taktyczne na następny mecz',
          moraleDelta: 3,
          trustDelta: 3,
          headline: `Reakcja sztabu ${clubName}: szykowane korekty w składzie`,
          quote: 'Przeanalizowaliśmy grę rywali i zmienimy kilka ról na boisku przed kolejną kolejką.',
        },
      ],
    };
  }

  return {
    id: nextId(),
    round: state.round,
    reporter,
    outlet,
    question: `Przed ${clubName} ważny etap sezonu. Na co obecnie kładzie Pan największy nacisk podczas treningów i okienka?`,
    options: [
      {
        id: 'attack',
        label: 'Obiecaj odważny, widowiskowy futbol',
        moraleDelta: 4,
        trustDelta: 2,
        headline: `${clubName} stawia na widowisko i wysoki pressing`,
        quote: 'Chcemy narzucać własne warunki gry i dawać kibicom powody do dumy na stadionie.',
      },
      {
        id: 'youth',
        label: 'Podkreśl zaufanie do kadry i młodych graczy',
        moraleDelta: 5,
        trustDelta: 2,
        headline: `Młodzież i jedność w szatni fundamentem ${clubName}`,
        quote: 'Każdy w kadrze jest ważny — kto dobrze pracuje na treningu, dostanie swoje minuty.',
      },
      {
        id: 'board',
        label: 'Zapewnij o stabilności finansowej i wynikach',
        moraleDelta: 2,
        trustDelta: 5,
        headline: `Pragmatyczny plan ${clubName} na walkę o cele zarządu`,
        quote: 'Budujemy klub mądrze krok po kroku i pilnujemy celów postawionych przed sezonem.',
      },
    ],
  };
}

export function resolvePressConference(
  state: CareerState,
  option: PressOption
): CareerState {
  const conf = state.pressPending;
  const roundLabel = `Sezon ${formatSeason(state.season)} · Kol. ${state.round}`;
  const clubName = CLUBS[state.club]?.name || state.club;
  const post = {
    id: nextId(),
    author: conf?.reporter || 'Studio Meczowe',
    handle: '@' + (conf?.outlet || 'Prasa').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14),
    type: 'journalist' as const,
    clubId: state.club,
    text: `${option.headline} — „${option.quote}”`,
    tag: `Wywiad · ${clubName}`,
    likes: rnd(550, 6200),
    comments: rnd(70, 820),
    roundLabel,
  };

  return {
    ...state,
    morale: Math.max(15, Math.min(100, state.morale + option.moraleDelta)),
    trust: Math.max(0, Math.min(100, state.trust + option.trustDelta)),
    pressPending: null,
    socialFeed: [post, ...(state.socialFeed || [])].slice(0, 60),
    news: `Konferencja prasowa: ${option.headline} (${option.moraleDelta >= 0 ? '+' : ''}${option.moraleDelta} morale, ${option.trustDelta >= 0 ? '+' : ''}${option.trustDelta} zaufanie).`,
  };
}
