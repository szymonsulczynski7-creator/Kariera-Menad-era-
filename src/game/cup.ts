import { CLUBS, CLUB_IDS, LEAGUES, pick, rnd } from './data';
import { NATIONAL_TEAMS, getNation } from './nations';
import type {
  BracketMatch,
  BracketRound,
  BracketStageKey,
  CareerState,
  DomesticCupState,
  IntlState,
  MatchState,
  PenaltyShootoutResult,
  TournamentBracket,
} from './types';

export const CUP_NAMES_BY_COUNTRY: Record<string, string> = {
  Anglia: 'FA Cup',
  Hiszpania: 'Copa del Rey',
  Włochy: 'Coppa Italia',
  Niemcy: 'DFB-Pokal',
  Francja: 'Coupe de France',
  Holandia: 'KNVB Beker',
  Portugalia: 'Taça de Portugal',
  Belgia: 'Beker van België',
  Turcja: 'Türkiye Kupası',
  Czechy: 'MOL Cup',
  Szkocja: 'Scottish Cup',
  Austria: 'ÖFB-Cup',
  Szwajcaria: 'Schweizer Cup',
  Dania: 'DBU Pokalen',
  Polska: 'Puchar Polski',
};

export const STAGE_ORDER: BracketStageKey[] = ['r16', 'qf', 'sf', 'final'];

export const STAGE_TITLE: Record<BracketStageKey, string> = {
  r16: '1/8 finału',
  qf: 'Ćwierćfinały',
  sf: 'Półfinały',
  final: 'Finał',
};

export function getCupName(leagueId: number): string {
  const country = LEAGUES[leagueId]?.country || '';
  return CUP_NAMES_BY_COUNTRY[country] || 'Puchar Kraju';
}

function shuffled<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function simSingleMatch(
  homeOvr: number,
  awayOvr: number,
  isKnockout = true
): { homeScore: number; awayScore: number; penHome?: number; penAway?: number; homeWon: boolean } {
  let hg = 0;
  let ag = 0;
  const diff = homeOvr + 2.0 - awayOvr;
  for (let m = 0; m < 90; m++) {
    let hRate = Math.max(0.0045, Math.min(0.028, 0.0128 * Math.exp(diff / 19.5)));
    let aRate = Math.max(0.0045, Math.min(0.028, 0.0128 * Math.exp(-diff / 19.5)));
    if (hg - ag >= 3) hRate *= 0.62;
    if (ag - hg >= 3) aRate *= 0.62;
    if (Math.random() < hRate) hg++;
    if (Math.random() < aRate) ag++;
  }
  if (!isKnockout || hg !== ag) {
    return { homeScore: hg, awayScore: ag, homeWon: hg >= ag };
  }
  // Extra time + penalties
  for (let m = 0; m < 30; m++) {
    const hRate = Math.max(0.004, Math.min(0.024, 0.011 * Math.exp(diff / 20)));
    const aRate = Math.max(0.004, Math.min(0.024, 0.011 * Math.exp(-diff / 20)));
    if (Math.random() < hRate) hg++;
    if (Math.random() < aRate) ag++;
  }
  if (hg !== ag) {
    return { homeScore: hg, awayScore: ag, homeWon: hg > ag };
  }
  let ph = 0;
  let pa = 0;
  for (let i = 1; i <= 5; i++) {
    if (Math.random() < 0.76) ph++;
    if (Math.random() < 0.75) pa++;
    const rem = 5 - i;
    if (ph > pa + rem || pa > ph + rem) break;
  }
  while (ph === pa) {
    const p1 = Math.random() < 0.75;
    const p2 = Math.random() < 0.75;
    if (p1) ph++;
    if (p2) pa++;
    if (ph !== pa) break;
    if (ph > 10) {
      ph++;
      break;
    }
  }
  return {
    homeScore: hg,
    awayScore: ag,
    penHome: ph,
    penAway: pa,
    homeWon: ph > pa,
  };
}

function makeEmptyRound(stage: BracketStageKey, count: number, isTwoLegged = false): BracketRound {
  return {
    stage,
    label: STAGE_TITLE[stage],
    isTwoLegged,
    matches: Array.from({ length: count }, (_, idx) => ({
      id: `${stage}-${idx}`,
      stage,
      homeId: null,
      awayId: null,
      played: false,
    })),
  };
}

export function createDomesticCup(
  leagueId: number,
  season: number,
  userClubId: string,
  totalLeagueRounds: number
): DomesticCupState {
  const cupName = getCupName(leagueId);
  const inLeague = CLUB_IDS.filter((id) => CLUBS[id].leagueId === leagueId);

  let pool: string[] = [userClubId, ...shuffled(inLeague.filter((id) => id !== userClubId))];
  if (pool.length < 16) {
    const guests = shuffled(CLUB_IDS.filter((id) => CLUBS[id].leagueId !== leagueId)).slice(
      0,
      16 - pool.length
    );
    pool = [...pool, ...guests];
  } else if (pool.length > 16) {
    pool = pool.slice(0, 16);
  }
  pool = shuffled(pool);

  const r16Matches: BracketMatch[] = Array.from({ length: 8 }, (_, i) => ({
    id: `r16-${i}`,
    stage: 'r16',
    homeId: pool[i * 2],
    awayId: pool[i * 2 + 1],
    played: false,
  }));

  const bracket: TournamentBracket = {
    title: `${cupName} · Sezon ${season}`,
    kind: 'club_cup',
    rounds: [
      { stage: 'r16', label: STAGE_TITLE.r16, matches: r16Matches },
      makeEmptyRound('qf', 4, false),
      makeEmptyRound('sf', 2, true),
      makeEmptyRound('final', 1, false),
    ],
    championId: null,
  };

  const r16Round = Math.max(2, Math.round(totalLeagueRounds * 0.2));
  const qfRound = Math.max(r16Round + 3, Math.round(totalLeagueRounds * 0.45));
  const sfRound = Math.max(qfRound + 3, Math.round(totalLeagueRounds * 0.7));
  const finalRound = Math.max(sfRound + 3, totalLeagueRounds - 2);

  return {
    name: cupName,
    season,
    bracket,
    currentStage: 'r16',
    userEliminated: false,
    scheduledRounds: {
      r16: r16Round,
      qf: qfRound,
      sf: sfRound,
      final: finalRound,
    },
    playedStages: [],
  };
}

export function getUserPendingCupMatch(
  state: CareerState
): { stage: BracketStageKey; match: BracketMatch; oppId: string; isHome: boolean; legNote?: string } | null {
  const cup = state.cup;
  if (!cup || state.mode === 'national' || cup.currentStage === 'done' || cup.userEliminated) {
    return null;
  }
  const stage = cup.currentStage;
  const dueRound = cup.scheduledRounds[stage];
  if (state.round < dueRound) return null;

  const roundObj = cup.bracket.rounds.find((r) => r.stage === stage);
  if (!roundObj) return null;
  const m = roundObj.matches.find(
    (x) => !x.played && (x.homeId === state.club || x.awayId === state.club)
  );
  if (!m || !m.homeId || !m.awayId) return null;

  const isHome = m.homeId === state.club;
  const oppId = isHome ? m.awayId : m.homeId;
  return {
    stage,
    match: m,
    oppId,
    isHome,
    legNote: roundObj.isTwoLegged ? 'Dwumecz · Rewanż decydujący' : undefined,
  };
}

function advanceWinnersToNextStage(
  rounds: BracketRound[],
  completedStage: BracketStageKey
): BracketStageKey | 'done' {
  const idx = STAGE_ORDER.indexOf(completedStage);
  if (idx < 0 || idx === STAGE_ORDER.length - 1) {
    return 'done';
  }
  const nextStage = STAGE_ORDER[idx + 1];
  const curRound = rounds.find((r) => r.stage === completedStage);
  const nextRound = rounds.find((r) => r.stage === nextStage);
  if (!curRound || !nextRound) return 'done';

  curRound.matches.forEach((m, mIdx) => {
    const targetIdx = Math.floor(mIdx / 2);
    const slot = nextRound.matches[targetIdx];
    if (!slot) return;
    if (mIdx % 2 === 0) slot.homeId = m.winnerId || null;
    else slot.awayId = m.winnerId || null;
  });

  return nextStage;
}

export function resolveCupRound(
  cup: DomesticCupState,
  userClubId: string,
  userMatchResult?: {
    stage: BracketStageKey;
    homeScore: number;
    awayScore: number;
    penHome?: number;
    penAway?: number;
    winnerId: string;
  }
): DomesticCupState {
  const next = structuredClone(cup);
  const stage = userMatchResult?.stage || next.currentStage;
  if (stage === 'done') return next;

  const roundObj = next.bracket.rounds.find((r) => r.stage === stage);
  if (!roundObj) return next;

  roundObj.matches.forEach((m) => {
    if (m.played || !m.homeId || !m.awayId) return;
    const includesUser = m.homeId === userClubId || m.awayId === userClubId;

    if (includesUser && userMatchResult) {
      if (roundObj.isTwoLegged) {
        const leg1 = simSingleMatch(
          CLUBS[m.awayId]?.ovr ?? 74,
          CLUBS[m.homeId]?.ovr ?? 74,
          false
        );
        m.leg1HomeScore = leg1.awayScore;
        m.leg1AwayScore = leg1.homeScore;
        m.leg2HomeScore = userMatchResult.homeScore;
        m.leg2AwayScore = userMatchResult.awayScore;
        m.homeScore = userMatchResult.homeScore + (m.leg1HomeScore || 0);
        m.awayScore = userMatchResult.awayScore + (m.leg1AwayScore || 0);
        // Live knockout match winner always determines tie if user won/lost on pitch/penalties
        if (m.homeScore === m.awayScore || userMatchResult.penHome !== undefined) {
          m.winnerId = userMatchResult.winnerId;
          m.penHome = userMatchResult.penHome;
          m.penAway = userMatchResult.penAway;
        } else {
          m.winnerId = userMatchResult.winnerId;
        }
      } else {
        m.homeScore = userMatchResult.homeScore;
        m.awayScore = userMatchResult.awayScore;
        m.penHome = userMatchResult.penHome;
        m.penAway = userMatchResult.penAway;
        m.winnerId = userMatchResult.winnerId;
      }
      m.played = true;
      if (m.winnerId !== userClubId) {
        next.userEliminated = true;
      }
    } else {
      const hOvr = CLUBS[m.homeId]?.ovr ?? 74;
      const aOvr = CLUBS[m.awayId]?.ovr ?? 74;
      if (roundObj.isTwoLegged) {
        const l1 = simSingleMatch(hOvr, aOvr, false);
        const l2 = simSingleMatch(aOvr, hOvr, false);
        m.leg1HomeScore = l1.homeScore;
        m.leg1AwayScore = l1.awayScore;
        m.leg2HomeScore = l2.awayScore;
        m.leg2AwayScore = l2.homeScore;
        m.homeScore = l1.homeScore + l2.awayScore;
        m.awayScore = l1.awayScore + l2.homeScore;
        if (m.homeScore === m.awayScore) {
          const decider = simSingleMatch(hOvr, aOvr, true);
          m.penHome = decider.penHome ?? rnd(4, 5);
          m.penAway = decider.penAway ?? rnd(2, 4);
          m.winnerId = (m.penHome ?? 5) > (m.penAway ?? 3) ? m.homeId : m.awayId;
        } else {
          m.winnerId = m.homeScore > m.awayScore ? m.homeId : m.awayId;
        }
      } else {
        const sim = simSingleMatch(hOvr, aOvr, true);
        m.homeScore = sim.homeScore;
        m.awayScore = sim.awayScore;
        m.penHome = sim.penHome;
        m.penAway = sim.penAway;
        m.winnerId = sim.homeWon ? m.homeId : m.awayId;
      }
      m.played = true;
      if (includesUser && m.winnerId !== userClubId) {
        next.userEliminated = true;
      }
    }
  });

  if (!next.playedStages.includes(stage)) {
    next.playedStages.push(stage);
  }

  const nextStage = advanceWinnersToNextStage(next.bracket.rounds, stage);
  next.currentStage = nextStage;
  if (nextStage === 'done') {
    const finalMatch = next.bracket.rounds.find((r) => r.stage === 'final')?.matches[0];
    next.bracket.championId = finalMatch?.winnerId || null;
  }

  return next;
}

export function autoAdvanceCupIfUserOut(state: CareerState): DomesticCupState | null {
  const cup = state.cup ? structuredClone(state.cup) : null;
  if (!cup || cup.currentStage === 'done') return cup;
  const pending = getUserPendingCupMatch(state);
  if (pending) return cup;

  // If user is eliminated, auto-simulate any cup stage whose round has arrived
  let cur = cup;
  while (
    cur.currentStage !== 'done' &&
    cur.userEliminated &&
    state.round >= cur.scheduledRounds[cur.currentStage]
  ) {
    cur = resolveCupRound(cur, state.club);
  }
  return cur;
}

export function finishAllRemainingCupRounds(cup: DomesticCupState, userClubId: string): DomesticCupState {
  let cur = structuredClone(cup);
  let guard = 0;
  while (cur.currentStage !== 'done' && guard < 6) {
    cur = resolveCupRound(cur, userClubId);
    guard++;
  }
  return cur;
}

export function buildMatchWinnerFromState(
  match: MatchState,
  homeScore: number,
  awayScore: number
): { winnerId: string; penHome?: number; penAway?: number } {
  const [home, away] = match.teams;
  if (match.penalties) {
    return {
      winnerId: match.penalties.winner,
      penHome: match.penalties.home,
      penAway: match.penalties.away,
    };
  }
  return {
    winnerId: homeScore >= awayScore ? home : away,
  };
}

// ---------- International Tournament Full Bracket Builder ----------

export function buildIntlBracketTree(intl: IntlState): TournamentBracket {
  const isNations =
    intl.stage === 'nations_group' ||
    intl.stage === 'nl_sf' ||
    intl.stage === 'nl_final' ||
    (intl.tournamentName || '').includes('Liga Narodów');
  const myCode = intl.nationCode;

  if (isNations) {
    const sfOpp = intl.knockoutOpponents.sf || 'FR';
    const finalOpp = intl.knockoutOpponents.final || 'ES';
    const others = shuffled(
      NATIONAL_TEAMS.filter(
        (n) => n.code !== myCode && n.code !== sfOpp && n.code !== finalOpp && n.reputation >= 82
      ).map((n) => n.code)
    );
    const altTeam = others[0] || 'DE';

    const sfHist = (intl.bracketHistory || []).find((x) => x.stage === 'sf');
    const finalHist = (intl.bracketHistory || []).find((x) => x.stage === 'final');

    const sfMatch1: BracketMatch = {
      id: 'sf-0',
      stage: 'sf',
      homeId: myCode,
      awayId: sfOpp,
      played: Boolean(sfHist?.played),
      winnerId: sfHist?.played ? (sfHist.won ? myCode : sfOpp) : null,
    };
    if (sfHist?.score) {
      const [h, a] = sfHist.score.split(':').map((n) => parseInt(n, 10));
      if (!Number.isNaN(h) && !Number.isNaN(a)) {
        sfMatch1.homeScore = h;
        sfMatch1.awayScore = a;
      }
    }

    const sf2Sim = sfHist?.played
      ? simSingleMatch(getNation(finalOpp).reputation, getNation(altTeam).reputation, true)
      : null;

    const sfMatch2: BracketMatch = {
      id: 'sf-1',
      stage: 'sf',
      homeId: finalOpp,
      awayId: altTeam,
      played: Boolean(sfHist?.played),
      homeScore: sf2Sim?.homeScore,
      awayScore: sf2Sim?.awayScore,
      penHome: sf2Sim?.penHome,
      penAway: sf2Sim?.penAway,
      winnerId: sfHist?.played ? finalOpp : null,
    };

    const finalMatch: BracketMatch = {
      id: 'final-0',
      stage: 'final',
      homeId: sfMatch1.winnerId || null,
      awayId: sfMatch2.winnerId || null,
      played: Boolean(finalHist?.played),
      winnerId: finalHist?.played
        ? finalHist.won
          ? myCode
          : finalOpp
        : null,
    };
    if (finalHist?.score) {
      const [h, a] = finalHist.score.split(':').map((n) => parseInt(n, 10));
      if (!Number.isNaN(h) && !Number.isNaN(a)) {
        finalMatch.homeScore = h;
        finalMatch.awayScore = a;
      }
    }

    return {
      title: `${intl.tournamentName} — Final Four`,
      kind: 'intl',
      rounds: [
        { stage: 'sf', label: 'Półfinały', matches: [sfMatch1, sfMatch2] },
        { stage: 'final', label: 'Finał', matches: [finalMatch] },
      ],
      championId: finalMatch.winnerId || null,
    };
  }

  // Full 16-team knockout bracket (EURO / Copa América / Mundial)
  const r16Opp = intl.knockoutOpponents.r16 || 'HR';
  const qfOpp = intl.knockoutOpponents.qf || 'NL';
  const sfOpp = intl.knockoutOpponents.sf || 'FR';
  const finalOpp = intl.knockoutOpponents.final || 'AR';

  const used = new Set([myCode, r16Opp, qfOpp, sfOpp, finalOpp]);
  const fillerPool = shuffled(
    NATIONAL_TEAMS.filter((n) => !used.has(n.code) && n.reputation >= 74).map((n) => n.code)
  );
  const takeFiller = () => fillerPool.shift() || pick(NATIONAL_TEAMS).code;

  // Seed each 1/8 branch so qfOpp, sfOpp, and finalOpp land cleanly on the opposite sub-brackets
  const r16Pairs: Array<[string, string]> = [
    [myCode, r16Opp],
    [qfOpp, takeFiller()],
    [sfOpp, takeFiller()],
    [takeFiller(), takeFiller()],
    [finalOpp, takeFiller()],
    [takeFiller(), takeFiller()],
    [takeFiller(), takeFiller()],
    [takeFiller(), takeFiller()],
  ];

  const r16Round: BracketRound = {
    stage: 'r16',
    label: STAGE_TITLE.r16,
    matches: r16Pairs.map(([h, a], i) => ({
      id: `r16-${i}`,
      stage: 'r16',
      homeId: h,
      awayId: a,
      played: false,
    })),
  };

  const tree: TournamentBracket = {
    title: `${intl.tournamentName} — Faza pucharowa`,
    kind: 'intl',
    rounds: [
      r16Round,
      makeEmptyRound('qf', 4, false),
      makeEmptyRound('sf', 2, false),
      makeEmptyRound('final', 1, false),
    ],
    championId: null,
  };

  // Backfill any already-played bracketHistory for backward compatibility with existing saves
  const histStages: Array<'r16' | 'qf' | 'sf' | 'final'> = ['r16', 'qf', 'sf', 'final'];
  for (const st of histStages) {
    const hist = (intl.bracketHistory || []).find((x) => x.stage === st);
    if (!hist?.played) break;
    const [hStr, aStr] = (hist.score || '1:0').split(':');
    const hs = parseInt(hStr, 10) || 1;
    const as = parseInt(aStr, 10) || 0;
    syncIntlBracketRound(tree, myCode, st, hs, as, Boolean(hist.won));
  }

  return tree;
}

export function syncIntlBracketRound(
  tree: TournamentBracket,
  myCode: string,
  stage: BracketStageKey,
  myGoals: number,
  oppGoals: number,
  userWon: boolean,
  penResult?: PenaltyShootoutResult | null
): void {
  const roundObj = tree.rounds.find((r) => r.stage === stage);
  if (!roundObj) return;

  roundObj.matches.forEach((m, idx) => {
    if (m.played) return;
    if (!m.homeId || !m.awayId) return;

    const isUserMatch = m.homeId === myCode || m.awayId === myCode;
    if (isUserMatch) {
      const userIsHome = m.homeId === myCode;
      m.homeScore = userIsHome ? myGoals : oppGoals;
      m.awayScore = userIsHome ? oppGoals : myGoals;
      if (penResult) {
        m.penHome = userIsHome ? penResult.home : penResult.away;
        m.penAway = userIsHome ? penResult.away : penResult.home;
      }
      m.winnerId = userWon ? myCode : userIsHome ? m.awayId : m.homeId;
      m.played = true;
    } else {
      // Keep canonical bracket finalists aligned on top-half / bottom-half until defeated or met
      const sim = simSingleMatch(
        getNation(m.homeId).reputation,
        getNation(m.awayId).reputation,
        true
      );
      m.homeScore = sim.homeScore;
      m.awayScore = sim.awayScore;
      m.penHome = sim.penHome;
      m.penAway = sim.penAway;
      m.winnerId = sim.homeWon ? m.homeId : m.awayId;
      // Preserve visual match #0 pairing consistency
      if (idx === 1 && !m.winnerId) m.winnerId = m.homeId;
      m.played = true;
    }
  });

  const nextStage = advanceWinnersToNextStage(tree.rounds, stage);
  if (nextStage === 'done') {
    const finalM = tree.rounds.find((r) => r.stage === 'final')?.matches[0];
    tree.championId = finalM?.winnerId || null;
  }
}
