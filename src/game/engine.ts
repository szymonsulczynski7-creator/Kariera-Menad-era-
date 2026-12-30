import {
  CLUBS,
  CLUB_IDS,
  DEFAULT_LINE_INSTR,
  FORM_ROWS,
  LEAGUES,
  PRESETS,
  REAL_SQUADS,
  ROLES,
  ROLE_FX,
  SET_PIECE_LABELS,
  calculateMarketValue,
  ensureUniqueNumbers,
  getSlots,
  norm,
  pick,
  playerWage,
  rnd,
} from './data';
import {
  collectAllUsedNames,
  getRealFreeAgents,
  parseRealEntry,
  pickRealFiller,
  pickRealYouth,
} from './squads/real_pool';
import { defaultKitsForClub, resolveMatchKits } from './kits';
import { processAIContractRenewals } from './contracts';
import {
  NATIONAL_TEAMS,
  refreshIntlScoutReport,
  seedEligibilityMetadata,
  upgradeIntlState,
} from './nations';
import { getWindowLabelForIntl, shouldTriggerClubIntlBreak } from './intl_cycle';
import {
  getClubMomentum,
  getEffectiveOvr,
  makeCrisisSocialPost,
  makeUpsetSocialPosts,
  pushClubResult,
  seedInitialPlayerForm,
  updateSquadFormAfterMatch,
} from './form';
import {
  createInitialSocialPosts,
  generateMatchSocialPosts,
  generateSeasonSocialPost,
} from './social';
import {
  DEFAULT_FACILITIES,
  DEFAULT_STAFF,
  generatePressConference,
  generateSponsorOffers,
} from './office_features';
import { getPlayerPlayStyle } from './playstyles';
import {
  advancePositionTraining,
  detailedToBasePos,
  getDetailedPositionPenalty,
  getKnownPositions,
  getSlotDetailedPosition,
} from './positions';
import {
  PLAYER_INSTRUCTION_MAP,
  detectRoleFromCoords,
  getAttackFocusMeta,
  getDefLineMeta,
  getInPossessionMeta,
  getOutOfPossessionMeta,
  getPassingStyleMeta,
  getPlannedOpponentStyle,
  getPlayerInstructions,
  getPressLevelMeta,
  getRoleFit,
} from './tactics';
import { generateRoundTransferActivity, seedMarketMetadata } from './transfers';
import type {
  CareerState,
  FormKey,
  MatchEvent,
  MatchRecord,
  MatchState,
  MatchWeather,
  Player,
  Position,
  PresetStyle,
  SetPieceKey,
  ShotOutcomeType,
  TableRow,
  TeamTalkKey,
} from './types';

export const leagueClubs = (li: number): string[] =>
  CLUB_IDS.filter((id) => CLUBS[id].leagueId === li);

export const totalRounds = (leagueId: number): number => {
  const n = leagueClubs(leagueId).length;
  return 2 * (n + (n % 2) - 1);
};

export const squadOfClub = (id: string): Player[] => {
  const club = CLUBS[id];
  const raw = REAL_SQUADS[club.name];
  const sq: Player[] = raw
    ? raw
        .split(';')
        .map((r) => r.trim())
        .filter(Boolean)
        .map(parseRealEntry)
    : [];

  // For smaller leagues whose squads are not yet fully listed, backfill missing
  // positions strictly from real footballers in the European pool (no random names).
  if (sq.length < 18) {
    const targets: Array<[Position, number]> = [
      ['B', 2],
      ['O', 6],
      ['P', 6],
      ['N', 4],
    ];
    const usedNames = new Set(sq.map((x) => x.n));
    targets.forEach(([pos, count]) => {
      while (sq.filter((x) => x.p === pos).length < count) {
        const rp = pickRealFiller(pos, usedNames, club.ovr);
        if (!rp) break;
        usedNames.add(rp.n);
        sq.push(rp);
      }
    });
  } else if (!sq.some((x) => x.p === 'B')) {
    const usedNames = new Set(sq.map((x) => x.n));
    const rp = pickRealFiller('B', usedNames, club.ovr);
    if (rp) sq.push(rp);
  }
  return ensureUniqueNumbers(sq);
};

export const posPenalty = (p: Player, pos: Position): number => {
  const known = getKnownPositions(p);
  if (known.some((dp) => detailedToBasePos(dp) === pos)) return 0;
  if (p.p === 'B' || pos === 'B') return 12;
  const dist = Math.abs('OPN'.indexOf(p.p) - 'OPN'.indexOf(pos));
  return dist === 1 ? 4 : 7;
};

export function bestXI(squad: Player[], form: FormKey): Array<number | null> {
  const left = squad
    .filter((p) => !p.inj && !p.susp && !p.loanBackTo)
    .sort((a, b) => b.o * (0.7 + b.f / 333) - a.o * (0.7 + a.f / 333));
  const slots = getSlots(form);
  const out = slots.map((pos) => {
    const k = left.findIndex((p) => p.p === pos);
    return k >= 0 ? left.splice(k, 1)[0].id : null;
  });
  return out.map((id) => id ?? left.shift()?.id ?? null);
}

export const fitXI = (s: CareerState): Array<number | null> => {
  const sq = s.squads[s.club] || [];
  const slots = getSlots(s.form);
  const used = new Set<number>();
  const xi = slots.map((_, i) => {
    const p = sq.find((x) => x.id === s.xi[i]);
    if (!p || p.inj || p.susp || p.loanBackTo || used.has(p.id)) return null;
    used.add(p.id);
    return p.id;
  });
  return xi.map((id, i) => {
    if (id !== null) return id;
    const c = sq
      .filter((p) => !p.inj && !p.susp && !p.loanBackTo && !used.has(p.id))
      .sort(
        (a, b) =>
          b.o - posPenalty(b, slots[i]) - (a.o - posPenalty(a, slots[i]))
      )[0];
    if (c) used.add(c.id);
    return c?.id ?? null;
  });
};

export const BENCH_MAX = 9;

export const fitBench = (s: CareerState): number[] => {
  const sq = s.squads[s.club] || [];
  const xiSet = new Set(s.xi.filter((id): id is number => id !== null));
  const used = new Set<number>();
  const kept: number[] = [];

  (s.bench || []).forEach((id) => {
    if (kept.length >= BENCH_MAX || xiSet.has(id) || used.has(id)) return;
    const p = sq.find((x) => x.id === id);
    if (!p || p.inj || p.susp || p.loanBackTo) return;
    used.add(id);
    kept.push(id);
  });

  if (kept.length < BENCH_MAX) {
    const avail = sq
      .filter((p) => !p.inj && !p.susp && !p.loanBackTo && !xiSet.has(p.id) && !used.has(p.id))
      .sort((a, b) => b.o - a.o);

    // Prefer keeping 1 goalkeeper on the bench if none is already there
    const hasGK = kept.some((id) => sq.find((p) => p.id === id)?.p === 'B');
    if (!hasGK) {
      const gkIdx = avail.findIndex((p) => p.p === 'B');
      if (gkIdx >= 0) {
        const gk = avail.splice(gkIdx, 1)[0];
        used.add(gk.id);
        kept.push(gk.id);
      }
    }

    for (const p of avail) {
      if (kept.length >= BENCH_MAX) break;
      used.add(p.id);
      kept.push(p.id);
    }
  }

  return kept;
};

export const totalWages = (s: CareerState): number =>
  (s.squads[s.club] || []).reduce((acc, p) => acc + (p.wage ?? playerWage(p)), 0);

export const emptyTable = (li: number): Record<string, TableRow> =>
  Object.fromEntries(leagueClubs(li).map((id) => [id, [0, 0, 0, 0, 0, 0, 0]]));

export const setPieceSkill = (p: Player | undefined, k: SetPieceKey): number => {
  if (!p) return 0;
  if (k === 'pen') return Math.round(58 + (p.o - 60) * 0.8 + (p.p === 'N' ? 5 : 0));
  if (k === 'fk') return Math.round(3 + (p.o - 60) * 0.3 + (p.p === 'P' ? 4 : p.id % 4));
  if (k === 'cor') return Math.round(20 + (p.o - 60) * 0.7 + (p.p === 'P' ? 8 : p.id % 6));
  return Math.round(Math.min(99, p.a * 2 + (p.o - 60)));
};

export function upgradeState(raw: CareerState | null): CareerState | null {
  if (!raw || !raw.club || !raw.squads?.[raw.club]) return null;
  if (raw.mode !== 'national' && !CLUBS[raw.club]) return null;
  const s = structuredClone(raw);
  if (!FORM_ROWS[s.form]) s.form = '4-3-3';
  if (!s.ins) {
    s.ins = [...PRESETS['Zrównoważony']];
    s.style = 'Zrównoważony';
  }
  if (!s.roles) s.roles = {};
  if (!s.xi || s.xi.length !== 11) {
    s.xi = bestXI(s.squads[s.club], s.form);
  }
  if (!s.sp) {
    s.sp = {};
    const on = s.squads[s.club].filter((p) => s.xi.includes(p.id));
    (Object.keys(SET_PIECE_LABELS) as SetPieceKey[]).forEach((k) => {
      s.sp[k] = [...on]
        .filter((p) => p.p !== 'B')
        .sort((a, b) => setPieceSkill(b, k) - setPieceSkill(a, k))[0]?.id;
    });
  }
  Object.keys(s.squads).forEach((cid) => {
    s.squads[cid] = ensureUniqueNumbers(s.squads[cid] || []);
  });
  if (!s.history) s.history = [];
  if (!s.tries) s.tries = {};
  if (!s.youth) s.youth = [];
  if (!s.trophies) s.trophies = [];
  if (!s.installments) s.installments = [];
  if (!s.bonuses) s.bonuses = [];
  if (!s.buybacks) s.buybacks = [];
  if (!s.sellOns) s.sellOns = [];
  if (!s.lineInstr) s.lineInstr = { ...DEFAULT_LINE_INSTR };
  if (!s.tackle) s.tackle = 'normal';
  if (typeof s.offsideTrap !== 'boolean') s.offsideTrap = false;
  if (!s.mode) s.mode = 'club';
  if (!s.kits && s.mode !== 'national' && CLUBS[s.club]) {
    s.kits = defaultKitsForClub(CLUBS[s.club]);
  }
  if (!s.clubForm) s.clubForm = {};
  if (!s.clubMomentum) s.clubMomentum = {};
  if (!s.inPossession) s.inPossession = 'wide';
  if (!s.outOfPossession) s.outOfPossession = 'midblock';
  if (!s.facilities) s.facilities = { ...DEFAULT_FACILITIES };
  if (!s.staff) s.staff = { ...DEFAULT_STAFF };
  if (!s.shortlistIds) s.shortlistIds = [];
  if (!s.shortlistAlerts) s.shortlistAlerts = [];
  if (!s.incomingOffers) s.incomingOffers = [];
  seedMarketMetadata(s.squads, s.club);
  if (s.mode !== 'national' && !s.sponsor && !s.sponsorOffers) {
    s.sponsorOffers = generateSponsorOffers(s);
  }
  seedEligibilityMetadata(s.squads);
  seedInitialPlayerForm(s.squads);
  upgradeIntlState(s);
  s.bench = fitBench(s);
  if (!s.socialFeed || s.socialFeed.length === 0) {
    if (s.mode !== 'national') {
      s.socialFeed = createInitialSocialPosts(s);
    } else {
      s.socialFeed = [];
    }
  }
  return s;
}

export function createNewGame(clubId: string, crest: string | null = null): CareerState {
  const li = CLUBS[clubId].leagueId;
  const squads: Record<string, Player[]> = {};
  CLUB_IDS.filter((i) => CLUBS[i].leagueId === li || REAL_SQUADS[CLUBS[i].name]).forEach(
    (i) => {
      squads[i] = squadOfClub(i);
    }
  );
  seedEligibilityMetadata(squads);
  seedInitialPlayerForm(squads);
  seedMarketMetadata(squads, clubId);
  const xi = bestXI(squads[clubId], '4-3-3');
  const on = squads[clubId].filter((p) => xi.includes(p.id));
  const sp: Partial<Record<SetPieceKey, number>> = {};
  (Object.keys(SET_PIECE_LABELS) as SetPieceKey[]).forEach((k) => {
    sp[k] = [...on]
      .filter((p) => p.p !== 'B')
      .sort((a, b) => setPieceSkill(b, k) - setPieceSkill(a, k))[0]?.id;
  });

  const s: CareerState = {
    club: clubId,
    league: li,
    crest,
    season: 1,
    round: 0,
    squads,
    xi,
    bench: [],
    form: '4-3-3',
    style: 'Zrównoważony',
    ins: [...PRESETS['Zrównoważony']],
    inPossession: 'wide',
    outOfPossession: 'midblock',
    lineInstr: { ...DEFAULT_LINE_INSTR },
    tackle: 'normal',
    offsideTrap: false,
    roles: {},
    sp,
    table: emptyTable(li),
    budget: CLUBS[clubId].budget,
    wageCap: 0,
    trust: 65,
    morale: 70,
    trophies: [],
    training: 'technika',
    youth: [],
    scout: null,
    news: `Zarząd ${CLUBS[clubId].name} wita w klubie. Powodzenia w nowym sezonie!`,
    tries: {},
    free: (() => {
      const usedSquadNames = new Set(
        Object.values(squads)
          .flat()
          .map((p) => norm(p.n))
      );
      return getRealFreeAgents().filter((p) => !usedSquadNames.has(norm(p.n)));
    })(),
    history: [],
    installments: [],
    bonuses: [],
    buybacks: [],
    sellOns: [],
    socialFeed: [],
    mode: 'club',
    kits: defaultKitsForClub(CLUBS[clubId]),
    deadline: null,
    intl: null,
    intlOffer: null,
    clubForm: {},
    clubMomentum: {},
    shortlistIds: [],
    shortlistAlerts: [],
    incomingOffers: [],
    facilities: { ...DEFAULT_FACILITIES },
    staff: { ...DEFAULT_STAFF },
    sponsor: null,
    sponsorOffers: null,
    pressPending: null,
  };
  s.sponsorOffers = generateSponsorOffers(s);
  s.bench = fitBench(s);
  s.socialFeed = createInitialSocialPosts(s);
  s.wageCap = Math.round(totalWages(s) * 1.12);
  return s;
}

export function syncLatestSquads(raw: CareerState): CareerState {
  const s = structuredClone(raw);

  // Track the highest existing player ID so newly added players never collide with saved IDs.
  let maxId = 0;
  Object.values(s.squads || {}).forEach((sq) => {
    (sq || []).forEach((p) => {
      if (p.id > maxId) maxId = p.id;
    });
  });
  (s.free || []).forEach((p) => {
    if (p.id > maxId) maxId = p.id;
  });
  (s.youth || []).forEach((p) => {
    if (p.id > maxId) maxId = p.id;
  });
  const usedIds = new Set<number>();
  const allocFreshId = () => {
    maxId += 1;
    usedIds.add(maxId);
    return maxId;
  };

  Object.keys(s.squads || {}).forEach((cid) => {
    if (cid.startsWith('NAT:') || !CLUBS[cid]) return;
    const oldSquad = s.squads[cid] || [];
    const oldByName = new Map<string, Player>();
    oldSquad.forEach((p) => {
      oldByName.set(norm(p.n), p);
    });

    const freshSquad = squadOfClub(cid).map((np) => {
      const old = oldByName.get(norm(np.n));
      if (old && !usedIds.has(old.id)) {
        usedIds.add(old.id);
        return {
          ...old,
          n: np.n,
          p: np.p,
          posDetail: np.posDetail,
          nat: np.nat,
          a: np.a,
          o: np.o,
          pot: np.pot,
          num: np.num,
          foot: np.foot ?? old.foot,
          id: old.id,
        };
      }
      return {
        ...np,
        id: allocFreshId(),
      };
    });

    s.squads[cid] = ensureUniqueNumbers(freshSquad);
  });

  // Remove any player now present in a club squad from free agents to prevent duplicates.
  const usedSquadNames = new Set(
    Object.values(s.squads)
      .flat()
      .map((p) => norm(p.n))
  );
  s.free = (s.free || []).filter((p) => !usedSquadNames.has(norm(p.n)));

  seedEligibilityMetadata(s.squads);
  seedInitialPlayerForm(s.squads);
  seedMarketMetadata(s.squads, s.club);

  if (s.mode !== 'national' && s.squads[s.club]) {
    const validIds = new Set(s.squads[s.club].map((p) => p.id));
    s.xi = fitXI(s);
    s.bench = fitBench(s);

    const onField = s.squads[s.club].filter((p) => s.xi.includes(p.id));
    const nextSp = { ...(s.sp || {}) };
    (Object.keys(SET_PIECE_LABELS) as SetPieceKey[]).forEach((k) => {
      const cur = nextSp[k];
      if (!cur || !validIds.has(cur)) {
        nextSp[k] = [...onField]
          .filter((p) => p.p !== 'B')
          .sort((a, b) => setPieceSkill(b, k) - setPieceSkill(a, k))[0]?.id;
      }
    });
    s.sp = nextSp;

    const minCap = Math.round(totalWages(s) * 1.15);
    if ((s.wageCap || 0) < minCap) {
      s.wageCap = minCap;
    }

    if (s.shortlistIds) {
      const allValid = new Set(
        Object.values(s.squads)
          .flat()
          .map((p) => p.id)
      );
      s.shortlistIds = s.shortlistIds.filter((id) => allValid.has(id));
    }
  }

  s.news =
    'Zsynchronizowano aktualne składy 2026/27. Rozegrane kolejki, tabela, trofea i budżet zostały zachowane.';
  return s;
}

export function recalculateMarketValues(raw: CareerState): CareerState {
  const s = structuredClone(raw);

  const updatePlayerVal = (p: Player) => {
    const val = calculateMarketValue(p);
    p.marketValue = val;
    if (p.releaseClause !== undefined && p.releaseClause !== null) {
      const mod = (Math.abs(p.id) * 11 + p.o) % 12;
      if (mod <= 2) {
        p.releaseClause = Math.max(0.25, +(val * (1.05 + (Math.abs(p.id) % 3) * 0.1)).toFixed(1));
      } else {
        p.releaseClause = Math.max(0.5, +(val * (1.55 + (Math.abs(p.id) % 4) * 0.15)).toFixed(1));
      }
    }
  };

  Object.values(s.squads || {}).forEach((sq) => {
    (sq || []).forEach(updatePlayerVal);
  });
  (s.free || []).forEach(updatePlayerVal);
  (s.youth || []).forEach(updatePlayerVal);

  if (s.mode !== 'national' && CLUBS[s.club]) {
    if (s.season === 1 && s.round === 0 && s.budget < CLUBS[s.club].budget) {
      s.budget = CLUBS[s.club].budget;
    }
    const minCap = Math.round(totalWages(s) * 1.15);
    if ((s.wageCap || 0) < minCap) {
      s.wageCap = minCap;
    }
  }

  s.news =
    'Przeliczono wyceny rynkowe wszystkich zawodników według algorytmu Transfermarkt 2026/27.';
  return s;
}

export function getFixtures(s: CareerState, r: number): Array<[string, string]> {
  const t: Array<string | null> = [...leagueClubs(s.league)];
  if (t.length % 2) t.push(null);
  const m = t.length;
  const a = t.slice(1);
  for (let i = 0; i < r % (m - 1); i++) {
    a.unshift(a.pop() ?? null);
  }
  const u = [t[0], ...a];
  return Array.from({ length: m / 2 }, (_, i) => {
    let p: [string | null, string | null] = [u[i], u[m - 1 - i]];
    if ((r + i) % 2) p = [p[1], p[0]];
    return r >= m - 1 ? ([p[1], p[0]] as [string | null, string | null]) : p;
  }).filter((p): p is [string, string] => Boolean(p[0] && p[1]));
}

export const sortedTableIds = (t: Record<string, TableRow>): string[] =>
  Object.keys(t).sort(
    (a, b) =>
      t[b][6] - t[a][6] ||
      t[b][4] - t[b][5] - (t[a][4] - t[a][5]) ||
      t[b][4] - t[a][4]
  );

export const isWindowOpen = (s: CareerState): boolean => {
  const half = Math.floor(totalRounds(s.league) / 2);
  return s.round < 3 || (s.round >= half && s.round < half + 3);
};

export const getZone = (
  li: number,
  i: number,
  n: number
): [string, string] => {
  const [a, b, c, d, e] = LEAGUES[li].zones;
  if (i < a) return ['Liga Mistrzów', '#59adff'];
  if (i < a + b) return ['Liga Europy', '#f59e0b'];
  if (i < a + b + c) return ['Liga Konferencji', '#22c55e'];
  if (i >= n - d) return ['Spadek', '#ef4444'];
  if (i >= n - d - e) return ['Baraż o utrzymanie', '#c084fc'];
  return ['', 'transparent'];
};

export function teamPower(s: CareerState, id: string): number {
  const me = id === s.club;
  const sq = s.squads[id] || [];
  const form: FormKey = me ? s.form : '4-3-3';
  const ids = me ? s.xi : bestXI(sq, form);
  const momBonus = getClubMomentum(s, id).bonus;
  const slots = getSlots(form);
  let sum = 0;
  const isFreeform = s.tacticMode === 'freeform' && Boolean(s.customCoords);
  slots.forEach((pos, i) => {
    const p = sq.find((x) => x.id === ids[i]);
    if (p && !p.inj) {
      const role = me ? s.roles[i] || ROLES[pos][0] : ROLES[pos][0];
      const fitBonus = me ? getRoleFit(p, role).bonus : 0;
      const gkBonus = me && pos === 'B' && s.staff?.gkCoach ? 2 : 0;
      const slotDp = getSlotDetailedPosition(form, i, me && isFreeform, me ? s.customCoords : undefined);
      const penalty = me ? getDetailedPositionPenalty(p, slotDp).penalty : posPenalty(p, pos);
      sum +=
        (getEffectiveOvr(p, momBonus) + fitBonus + gkBonus) * (0.82 + p.f * 0.0018) -
        penalty;
    }
  });
  return sum / 11 + (me ? (s.morale - 60) / 12 : 0);
}

export function pickMatchWeather(season: number, round: number, total: number): MatchWeather {
  const frac = total > 0 ? round / total : 0.5;
  const r = Math.random();
  // Mid-season winter rounds favor snow/rain; early/late season favors sun/clear
  if (frac > 0.36 && frac < 0.66) {
    if (r < 0.28) return 'snow';
    if (r < 0.62) return 'rain';
    return 'clear';
  }
  if (r < 0.32) return 'sun';
  if (r < 0.58) return 'rain';
  return 'clear';
}

export function startMatch(s: CareerState, teams: [string, string]): MatchState {
  const opp = teams.find((t) => t !== s.club) || teams[1];
  const on: Record<string, Array<number | null>> = {
    [s.club]: fitXI(s),
    [opp]: bestXI(s.squads[opp] || [], '4-3-3'),
  };
  const sta: Record<number, number> = {};
  Object.entries(on).forEach(([t, ids]) => {
    ids.forEach((id) => {
      const p = (s.squads[t] || []).find((x) => x.id === id);
      if (p) sta[p.id] = p.f;
    });
  });
  const style = s.mode === 'national' ? pick(Object.keys(PRESETS) as PresetStyle[]) : getPlannedOpponentStyle(s, opp);
  const { homeKit, awayKit } = resolveMatchKits(
    CLUBS[teams[0]],
    CLUBS[teams[1]],
    s.club,
    s.kits
  );
  return {
    teams,
    opp,
    oppStyle: style,
    min: 0,
    ev: [],
    on,
    sta,
    off: [],
    subs: 0,
    yel: {},
    cmd: null,
    st: {
      [teams[0]]: { s: 0, c: 0, sp: 0, r: 0, y: 0 },
      [teams[1]]: { s: 0, c: 0, sp: 0, r: 0, y: 0 },
    },
    homeKit,
    awayKit,
    weather: pickMatchWeather(s.season, s.round, totalRounds(s.league)),
  };
}

export function stepMatch(s: CareerState, old: MatchState): MatchState {
  const m = structuredClone(old);
  const me = s.club;
  const min = ++m.min;

  const inPosMeta = getInPossessionMeta(s.inPossession);
  const outPosMeta = getOutOfPossessionMeta(s.outOfPossession);
  const passingMeta = getPassingStyleMeta(s.passingStyle);
  const attackMeta = getAttackFocusMeta(s.attackFocus);
  const defLineMeta = getDefLineMeta(s.defLineLevel);
  const pressMeta = getPressLevelMeta(s.pressLevel);

  const getTac = (t: string): [number, number, number, number] => {
    if (t !== me) return PRESETS[m.oppStyle] || PRESETS['Zrównoważony'];
    const [l, p, tm, w] = s.ins || [3, 3, 3, 3];
    const baseLine = s.defLineLevel ? defLineMeta.lineVal : (l ?? 3);
    const adjL = Math.max(
      1,
      Math.min(5, Math.round(baseLine + passingMeta.lineMod + pressMeta.lineMod))
    );
    const adjPr = Math.max(
      1,
      Math.min(
        5,
        Math.round(p + outPosMeta.pressMod + passingMeta.pressMod + pressMeta.pressMod)
      )
    );
    const adjTm = Math.max(
      1,
      Math.min(
        5,
        Math.round(
          tm +
            inPosMeta.tempoMod +
            outPosMeta.tempoMod +
            passingMeta.tempoMod +
            attackMeta.tempoMod +
            pressMeta.tempoMod
        )
      )
    );
    const adjW = Math.max(
      1,
      Math.min(
        5,
        Math.round(
          w +
            inPosMeta.widthMod +
            outPosMeta.widthMod +
            passingMeta.widthMod +
            attackMeta.widthMod
        )
      )
    );
    if (m.cmd === 'bus') return [1, 1, adjTm, adjW];
    if (m.cmd === 'all') return [5, 4, 5, adjW];
    if (m.cmd === 'time') return [2, 2, 1, adjW];
    if (m.cmd === 'press') return [adjL, 5, adjTm, adjW];
    return [adjL, adjPr, adjTm, adjW];
  };

  const getTeam = (t: string) => {
    const form: FormKey = t === me ? s.form : '4-3-3';
    const slots = getSlots(form);
    const isFreeform = t === me && s.tacticMode === 'freeform' && s.customCoords;
    return (m.on[t] || [])
      .map((id, i) => {
        const p = (s.squads[t] || []).find((x) => x.id === id);
        if (!p || m.off.includes(p.id)) return null;
        const cc = isFreeform ? s.customCoords?.[i] : undefined;
        const detectedPos = cc ? detectRoleFromCoords(cc.x, cc.y, i === 0).basePos : slots[i];
        const slotDp = getSlotDetailedPosition(form, i, Boolean(isFreeform), isFreeform ? s.customCoords : undefined);
        return {
          p,
          pos: detectedPos,
          slotDp,
          role: t === me ? s.roles[i] || (ROLES[slots[i]]?.[0] || 'Klasyczny') : (ROLES[slots[i]]?.[0] || 'Klasyczny'),
          instrs: t === me ? getPlayerInstructions(s, p.id) : [],
        };
      })
      .filter(
        (
          x
        ): x is {
          p: Player;
          pos: Position;
          slotDp: ReturnType<typeof getSlotDetailedPosition>;
          role: string;
          instrs: ReturnType<typeof getPlayerInstructions>;
        } => x !== null
      );
  };

  const getInfo = (t: string) => {
    const x = getTeam(t);
    const momBonus = getClubMomentum(s, t).bonus;
    let a = 0;
    let d = 0;
    x.forEach(({ p, pos, slotDp, role, instrs }) => {
      const fitBonus = t === me ? getRoleFit(p, role).bonus : 0;
      const gkBonus = t === me && pos === 'B' && s.staff?.gkCoach ? 2 : 0;
      const eff = getEffectiveOvr(p, momBonus) + fitBonus + gkBonus;
      const penalty = t === me ? getDetailedPositionPenalty(p, slotDp).penalty : posPenalty(p, pos);
      const v = eff * (0.75 + (m.sta[p.id] ?? 100) * 0.0025) - penalty;
      const r = ROLE_FX[role] || [0, 0];
      let instrAtt = 0;
      let instrDef = 0;
      instrs.forEach((iid) => {
        const def = PLAYER_INSTRUCTION_MAP[iid];
        if (def) {
          instrAtt += def.attMod;
          instrDef += def.defMod;
        }
      });
      a += v + r[0] * 4 + instrAtt * 2.2;
      d += v + r[1] * 4 + instrDef * 2.2;
    });
    const cap = t === me && x.some((q) => q.p.id === s.sp.cap);
    const talkAtt = t === me ? m.talkAttBonus || 0 : 0;
    const talkDef = t === me ? m.talkDefBonus || 0 : 0;
    // Explicit home advantage (+2.4 OVR) + morale + captaincy
    const bonus = (t === m.teams[0] ? 2.4 : 0) + (t === me ? (s.morale - 60) / 14 + (cap ? 1 : 0) : 0);
    let att = a / 11 + bonus + talkAtt;
    let def = d / 11 + bonus + talkDef;
    const f = t === me ? getSlots(s.form) : [];
    if (f.length) {
      att += (f.filter((c) => c === 'N').length - 2) * 0.8;
      def += (f.filter((c) => c === 'O').length - 4) * 1.2;
    }
    if (t === me && m.cmd === 'bus') {
      att -= 8;
      def += 6;
    }
    if (t === me && m.cmd === 'all') {
      att += 6;
      def -= 7;
    }
    if (t === me) {
      att +=
        inPosMeta.attMod +
        outPosMeta.attMod +
        passingMeta.attMod +
        attackMeta.attMod +
        defLineMeta.attMod +
        pressMeta.attMod;
      def +=
        inPosMeta.defMod +
        outPosMeta.defMod +
        passingMeta.defMod +
        attackMeta.defMod +
        defLineMeta.defMod +
        pressMeta.defMod;
      const li = s.lineInstr || DEFAULT_LINE_INSTR;
      if (li.def === 'stay') {
        att -= 1.0;
        def += 2.0;
      } else {
        att += 2.0;
        def -= 1.2;
      }
      if (li.mid === 'mark') {
        def += 1.4;
        att -= 0.4;
      } else {
        att += 1.8;
        def -= 1.0;
      }
      if (li.att === 'run') {
        att += 1.6;
        def -= 0.6;
      } else {
        att += 0.9;
        def += 0.7;
      }
      if (s.tackle === 'aggressive') {
        def += 1.4;
      } else if (s.tackle === 'cautious') {
        def -= 0.6;
      }
    }
    return { x, att, def, cap };
  };

  const infoMap: Record<string, ReturnType<typeof getInfo>> = {
    [m.teams[0]]: getInfo(m.teams[0]),
    [m.teams[1]]: getInfo(m.teams[1]),
  };

  const add = (
    t: string,
    k: MatchEvent['k'],
    txt: string,
    pid?: number,
    apid?: number,
    shotType?: ShotOutcomeType,
    curved?: boolean
  ) => m.ev.push({ m: min, t, k, txt, pid, apid, shotType, curved });

  const slow = m.cmd === 'time' ? 0.55 : 1;

  m.teams.forEach((t) => {
    const o = m.teams.find((x) => x !== t)!;
    const A = infoMap[t];
    const D = infoMap[o];
    const [, pr, tm, w] = getTac(t);
    const [ol, , otm] = getTac(o);
    if (!A.x.length) return;

    const isGegen =
      t === me &&
      (s.pressLevel === 'gegenpress' ||
        s.outOfPossession === 'gegenpress' ||
        s.style === 'Gegenpressing' ||
        m.cmd === 'press');
    const lateGegenFatigue = isGegen && min >= 60 ? 0.055 : 0;
    const outDrain =
      t === me
        ? (s.outOfPossession === 'gegenpress' ? 0.04 : s.inPossession === 'patient' ? -0.025 : 0) +
          passingMeta.staDrain +
          attackMeta.staDrain +
          pressMeta.staDrain +
          lateGegenFatigue
        : 0;
    A.x.forEach(({ p, role, instrs }) => {
      const instrDrain = instrs.reduce(
        (sum, iid) => sum + (PLAYER_INSTRUCTION_MAP[iid]?.staDrain || 0),
        0
      );
      m.sta[p.id] = Math.max(
        20,
        (m.sta[p.id] ?? p.f) -
          Math.max(
            0.05,
            0.1 + pr * 0.06 + tm * 0.015 + (role === 'Box-to-Box' ? 0.05 : 0) + outDrain + instrDrain
          )
      );
    });

    const myGoalsNow = scoreOf(m.ev, t);
    const oppGoalsNow = scoreOf(m.ev, o);
    const cbJoinsBox = t === me && m.cmd === 'all' && min >= 80 && myGoalsNow < oppGoalsNow;

    const pickScorer = (): Player => {
      const pool = A.x.flatMap((q) => {
        const base = { N: 6, P: 3, O: cbJoinsBox ? 4 : 1, B: 0 }[q.pos];
        const mod =
          q.role === 'Lis pola karnego'
            ? 5
            : q.role === 'Schodzący napastnik'
              ? 3
              : q.role === 'Fałszywa 9'
                ? -2
                : 0;
        const instrMod = q.instrs.reduce(
          (sum, iid) => sum + (PLAYER_INSTRUCTION_MAP[iid]?.scoreWeight || 0),
          0
        );
        return Array(Math.max(0, base + mod + instrMod)).fill(q.p) as Player[];
      });
      return pool.length ? pick(pool) : A.x[0].p;
    };

    const keeper = D.x.find((q) => q.pos === 'B')?.p;
    const spTaker = (k: SetPieceKey): Player =>
      (t === me ? A.x.find((q) => q.p.id === s.sp[k])?.p : undefined) || pickScorer();

    const pickAssister = (scorerId: number): number | undefined => {
      const mates = A.x.filter((q) => q.p.id !== scorerId && q.pos !== 'B');
      if (!mates.length) return undefined;
      const weighted = mates.flatMap((q) => {
        const instrMod = q.instrs.reduce(
          (sum, iid) => sum + (PLAYER_INSTRUCTION_MAP[iid]?.assistWeight || 0),
          0
        );
        const wt = Math.max(1, (q.pos === 'P' ? 4 : q.pos === 'N' ? 3 : 1) + instrMod);
        return Array(wt).fill(q.p.id) as number[];
      });
      return pick(weighted);
    };

    const st = m.st[t];
    const takeShot = (p: Player, prob: number, how: string, forcedAssisterId?: number) => {
      st.s++;
      const isFinesse =
        how.includes('wolnego') ||
        (p.posDetail !== 'ŚO' && Math.random() < 0.34);
      if (Math.random() < prob) {
        st.c++;
        const allowAssist = !how.includes('rzutu karnego') && !how.includes('rzutu wolnego');
        const apid = allowAssist ? forcedAssisterId ?? pickAssister(p.id) : undefined;
        const topCorner = Math.random() < 0.42;
        add(
          t,
          'g',
          topCorner
            ? `GOL! ${p.n} posyła piłkę w samo okienko ${how}!`
            : `GOL! ${p.n} ${how}`,
          p.id,
          apid,
          topCorner ? 'top_corner' : isFinesse ? 'finesse' : undefined,
          isFinesse || topCorner
        );
      } else if (Math.random() < 0.12) {
        // Woodwork hit -> occasional realistic rebound
        st.s++;
        const bar = Math.random() < 0.45 ? 'poprzeczkę' : 'słupek';
        const rebPlayer = pickScorer();
        if (Math.random() < 0.16) {
          st.c++;
          add(
            t,
            's',
            `${p.n} trafia w ${bar} — piłka wraca w pole gry!`,
            p.id,
            undefined,
            'woodwork',
            isFinesse
          );
          add(
            t,
            'g',
            `GOL! ${rebPlayer.n} pakuje dobitkę po odbiciu od ${bar === 'poprzeczkę' ? 'poprzeczki' : 'słupka'}!`,
            rebPlayer.id,
            p.id,
            'rebound_goal',
            false
          );
        } else {
          add(
            t,
            's',
            `${p.n} ${how} — huknął w ${bar}!`,
            p.id,
            undefined,
            'woodwork',
            isFinesse
          );
        }
      } else if (Math.random() < 0.46) {
        st.c++;
        const parriedToCorner = Math.random() < 0.44;
        if (parriedToCorner) {
          st.r++;
          add(
            t,
            's',
            `${keeper ? keeper.n : 'Bramkarz'} wyciąga się jak struna i paruje strzał ${p.n} na rzut rożny!`,
            p.id,
            undefined,
            'parried_corner',
            isFinesse
          );
        } else {
          add(
            t,
            's',
            `${keeper ? keeper.n : 'Bramkarz'} broni: ${p.n} ${how}`,
            p.id,
            undefined,
            'saved',
            isFinesse
          );
        }
      } else {
        add(
          t,
          's',
          `${p.n} ${how}, ale niecelnie`,
          p.id,
          undefined,
          'wide',
          isFinesse
        );
      }
    };

    // Flatter scaling + Cinderella Effect: hot underdog at home vs giant in crisis gets a real upset chance
    const myMom = getClubMomentum(s, t);
    const oppMom = getClubMomentum(s, o);
    const ovrGap = (CLUBS[o]?.ovr ?? 75) - (CLUBS[t]?.ovr ?? 75);
    const isCinderella = ovrGap >= 6 && (t === m.teams[0] || myMom.status === 'hot' || oppMom.status === 'crisis');
    const cinderellaBoost = isCinderella
      ? 1 + (oppMom.status === 'crisis' ? 0.14 : 0.07) + (myMom.status === 'hot' ? 0.1 : 0) + (t === m.teams[0] ? 0.06 : 0)
      : 1;
    const leadNow = myGoalsNow - oppGoalsNow;
    const leadDamp = leadNow >= 4 ? 0.58 : leadNow >= 3 ? 0.78 : 1;
    const q = Math.max(
      0.42,
      Math.min(1.95, Math.exp((A.att - D.def) / 21) * slow * cinderellaBoost * leadDamp)
    );

    const myTackle = t === me ? s.tackle || 'normal' : 'normal';
    const oppOffsideTrap = o === me ? Boolean(s.offsideTrap) : false;
    const myLine = t === me ? s.lineInstr || DEFAULT_LINE_INSTR : DEFAULT_LINE_INSTR;

    if (Math.random() < 0.078 * q * (1 + (tm - 3) * 0.08)) {
      const trap = 0.04 + 0.055 * (ol - 1) + (oppOffsideTrap ? 0.14 : 0);
      if (Math.random() < trap) {
        st.sp++;
        add(
          t,
          'o',
          `Spalony: ${pickScorer().n}${oppOffsideTrap || ol > 3 ? ' wpada w pułapkę ofsajdową' : ''}`
        );
      } else {
        const high = ol > 3 && tm > 3;
        const shooter = pickScorer();
        const shooterPs = getPlayerPlayStyle(shooter);
        const creator = A.x.find((q) => q.p.id !== shooter.id && q.pos === 'P')?.p;
        const creatorPs = creator ? getPlayerPlayStyle(creator) : null;
        const how = oppOffsideTrap
          ? 'łamie pułapkę ofsajdową i ucieka obrońcom'
          : cbJoinsBox && shooter.p === 'O'
            ? 'wchodzi w pole karne na va banque i uderza głową!'
            : t === me && creator && creatorPs && s.passingStyle === 'short' && Math.random() < 0.42
              ? `po świetnym prostopadłym podaniu z głębi pola (${creator.n} w stylu ${creatorPs.label}!)`
              : t === me && (s.passingStyle === 'counter' || s.style === 'Kontratak') && Math.random() < 0.48
                ? 'po błyskawicznym kontrataku skrzydłem po odbiorze!'
                : t === me && s.passingStyle === 'long' && Math.random() < 0.45
                  ? 'po długim podaniu za plecy obrony'
                  : t === me && s.passingStyle === 'short' && Math.random() < 0.45
                    ? 'po serii szybkich podań tiki-taka'
                    : Math.random() < 0.25
                      ? `w stylu ${shooterPs.label}!`
                      : high
                        ? 'ucieka za linię obrony'
                        : t === me && s.attackFocus === 'left' && Math.random() < 0.45
                          ? 'po akcji lewym skrzydłem'
                          : t === me && s.attackFocus === 'right' && Math.random() < 0.45
                            ? 'po akcji prawym skrzydłem'
                            : myLine.att === 'run' && Math.random() < 0.45
                              ? 'wbiega za plecy obrońców'
                              : w > 3
                                ? 'po dośrodkowaniu ze skrzydła'
                                : w < 3
                                  ? 'po kombinacji środkiem'
                                  : tm < 3
                                    ? 'po długiej wymianie podań'
                                    : 'uderza z pola karnego';
        takeShot(
          shooter,
          0.09 *
            (high || oppOffsideTrap ? 1.26 : 1) *
            (ol === 1 ? 0.78 : 1) *
            (tm < 3 ? 1.08 : 1),
          how,
          creator?.id
        );
      }
    }

    const tackleBonus = myTackle === 'aggressive' ? 1.45 : myTackle === 'cautious' ? 0.75 : 1;
    const turnoverBonus =
      t === me ? (pressMeta.turnoverMult || 1) * (passingMeta.turnoverMult || 1) : 1;
    if (Math.random() < 0.0011 * pr * q * tackleBonus * turnoverBonus * (otm < 3 ? 1.4 : 1)) {
      takeShot(
        pickScorer(),
        0.18,
        t === me && s.pressLevel === 'gegenpress'
          ? 'po wysokim gegenpressingu i natychmiastowym odbiorze'
          : myTackle === 'aggressive'
            ? 'po ostrym odbiorze i błyskawicznej kontrze'
            : 'po wysokim odbiorze i szybkiej kontrze'
      );
    }

    if (Math.random() < (0.032 + 0.01 * w) * q) {
      st.r++;
      if (Math.random() < 0.2) {
        const k = spTaker('cor');
        takeShot(pickScorer(), setPieceSkill(k, 'cor') / 560, `głową po rożnym (${k.n})`, k.id);
      }
    }

    if (Math.random() < 0.0015 * q * (w < 3 ? 1.3 : 1)) {
      const k = spTaker('pen');
      const teamLabel = CLUBS[t]?.name || (t === m.teams[0] ? m.homeName : m.awayName) || t;
      add(t, 'i2', `Rzut karny dla ${teamLabel}!`);
      takeShot(k, setPieceSkill(k, 'pen') / 100, 'z rzutu karnego');
    }

    if (Math.random() < 0.009 * q * (w < 3 ? 1.3 : 1)) {
      const k = spTaker('fk');
      takeShot(k, setPieceSkill(k, 'fk') / 150, 'z rzutu wolnego');
    }

    const cardMult = myTackle === 'aggressive' ? 2.15 : myTackle === 'cautious' ? 0.55 : 1;
    if (Math.random() < (0.007 + 0.004 * pr) * cardMult * (A.cap ? 0.85 : 1)) {
      const p = pick(A.x).p;
      if (myTackle === 'aggressive' && Math.random() < 0.14) {
        st.y++;
        m.off.push(p.id);
        add(t, 'r', `Czerwona kartka po agresywnym wślizgu: ${p.n}`, p.id);
      } else {
        st.y++;
        m.yel[p.id] = (m.yel[p.id] || 0) + 1;
        if (m.yel[p.id] > 1) {
          m.off.push(p.id);
          add(t, 'r', `Druga żółta, czerwona: ${p.n}`, p.id);
        } else {
          add(
            t,
            'y',
            `Żółta kartka: ${p.n}${
              myTackle === 'aggressive'
                ? ' po agresywnym wślizgu'
                : pr > 3
                  ? ' po agresywnym pressingu'
                  : ''
            }`,
            p.id
          );
        }
      }
    }

    const v = pick(A.x).p;
    if (Math.random() < ((m.sta[v.id] ?? 100) < 55 ? 0.0016 : 0.0005)) {
      m.off.push(v.id);
      add(t, 'i', `Kontuzja: ${v.n}`, v.id);
    }
  });

  return m;
}

export const scoreOf = (ev: MatchEvent[], teamId: string): number =>
  ev.filter((e) => e.t === teamId && e.k === 'g').length;

function addTableResult(
  t: Record<string, TableRow>,
  h: string,
  a: string,
  x: number,
  y: number
): void {
  const entries: Array<[string, number, number]> = [
    [h, x, y],
    [a, y, x],
  ];
  entries.forEach(([id, f, g]) => {
    const r = t[id];
    if (!r) return;
    r[0]++;
    r[f > g ? 1 : f === g ? 2 : 3]++;
    r[4] += f;
    r[5] += g;
    r[6] += f > g ? 3 : f === g ? 1 : 0;
  });
}

export function finishRound(
  old: CareerState,
  h: string | null,
  a: string | null,
  ev: MatchEvent[],
  mt?: MatchState | null
): CareerState {
  const s = structuredClone(old);
  const me = s.club;
  const bye = !h || !a;
  const opp = h === me ? a : h;

  if (!s.clubForm) s.clubForm = {};
  if (!s.clubMomentum) s.clubMomentum = {};
  const dynamicPosts = [] as NonNullable<CareerState['socialFeed']>;
  const prevUserMom = getClubMomentum(s, me).status;
  let aiUpsetPosted = false;

  const recordOutcomeAndMomentum = (
    homeId: string,
    awayId: string,
    hg: number,
    ag: number,
    isUserMatch: boolean
  ) => {
    const prevHomeStatus = getClubMomentum(s, homeId).status;
    const prevAwayStatus = getClubMomentum(s, awayId).status;

    pushClubResult(s.clubForm!, homeId, hg > ag ? 'W' : hg === ag ? 'D' : 'L');
    pushClubResult(s.clubForm!, awayId, ag > hg ? 'W' : hg === ag ? 'D' : 'L');

    const homeMom = getClubMomentum(s, homeId);
    const awayMom = getClubMomentum(s, awayId);
    s.clubMomentum![homeId] = homeMom.status;
    s.clubMomentum![awayId] = awayMom.status;

    // Detect Cinderella upset
    if (hg !== ag && CLUBS[homeId] && CLUBS[awayId]) {
      const winnerId = hg > ag ? homeId : awayId;
      const loserId = hg > ag ? awayId : homeId;
      const isHomeWinner = winnerId === homeId;
      const loserPrevStatus = isHomeWinner ? prevAwayStatus : prevHomeStatus;
      const ovrGap = CLUBS[loserId].ovr - CLUBS[winnerId].ovr;
      const isUpset = ovrGap >= 7 || (loserPrevStatus === 'crisis' && ovrGap >= 3);
      if (isUpset && (isUserMatch || !aiUpsetPosted)) {
        dynamicPosts.push(
          ...makeUpsetSocialPosts(s, winnerId, loserId, `${hg}:${ag}`, isHomeWinner)
        );
        if (!isUserMatch) aiUpsetPosted = true;
      }
    }

    // Alert when a giant newly enters Kryzys Formy
    [
      [homeId, prevHomeStatus, homeMom] as const,
      [awayId, prevAwayStatus, awayMom] as const,
    ].forEach(([cid, prevSt, curMom]) => {
      if (
        prevSt !== 'crisis' &&
        curMom.status === 'crisis' &&
        CLUBS[cid] &&
        (CLUBS[cid].ovr >= 78 || cid === me)
      ) {
        const post = makeCrisisSocialPost(s, cid, curMom.label);
        if (post) dynamicPosts.push(post);
      }
    });
  };

  getFixtures(s, s.round).forEach(([x, y]) => {
    if (x === me || y === me) {
      const hx = scoreOf(ev, x);
      const hy = scoreOf(ev, y);
      addTableResult(s.table, x, y, hx, hy);
      recordOutcomeAndMomentum(x, y, hx, hy, true);
    } else {
      const dummy = { ...s, club: '-' };
      const p = [teamPower(dummy, x) + 2.4, teamPower(dummy, y)];
      const g = [0, 0];
      for (let m = 0; m < 90; m++) {
        [0, 1].forEach((i) => {
          let rate = Math.max(
            0.0045,
            Math.min(0.028, 0.0128 * Math.exp((p[i] - p[1 - i]) / 19.5))
          );
          if (g[i] - g[1 - i] >= 3) rate *= 0.62;
          if (Math.random() < rate) g[i]++;
        });
      }
      addTableResult(s.table, x, y, g[0], g[1]);
      recordOutcomeAndMomentum(x, y, g[0], g[1], false);

      // Track approximate goals, assists, apps, and clean sheets for AI teams so league rankings stay alive
      [x, y].forEach((tid, idx) => {
        const sq = s.squads[tid] || [];
        const xiIds = bestXI(sq, '4-3-3').filter((id): id is number => id !== null);
        const xiSet = new Set(xiIds);
        sq.forEach((pl) => {
          if (xiSet.has(pl.id)) {
            pl.apps = (pl.apps || 0) + 1;
            if (g[1 - idx] === 0 && pl.p === 'B') {
              pl.cleanSheets = (pl.cleanSheets || 0) + 1;
            }
          }
        });
        const scorers = sq.filter((pl) => pl.p !== 'B' && xiSet.has(pl.id));
        const fallbackScorers = scorers.length ? scorers : sq.filter((pl) => pl.p !== 'B');
        for (let k = 0; k < g[idx]; k++) {
          if (!fallbackScorers.length) break;
          const pool = fallbackScorers.flatMap((pl) =>
            Array(pl.p === 'N' ? 5 : pl.p === 'P' ? 2 : 1).fill(pl)
          );
          const sc = pick(pool);
          sc.goals = (sc.goals || 0) + 1;
          if (Math.random() < 0.72) {
            const assistPool = fallbackScorers
              .filter((pl) => pl.id !== sc.id)
              .flatMap((pl) => Array(pl.p === 'P' ? 4 : pl.p === 'N' ? 2 : 1).fill(pl));
            if (assistPool.length) {
              const ap = pick(assistPool);
              ap.assists = (ap.assists || 0) + 1;
            }
          }
        }
      });
    }
  });

  // Track player appearances, goals, and assists from the live match
  ev.forEach((e) => {
    if (e.k === 'g' && e.pid) {
      const pl = (s.squads[e.t] || []).find((p) => p.id === e.pid);
      if (pl) pl.goals = (pl.goals || 0) + 1;
      if (e.apid && e.apid !== e.pid) {
        const apl = (s.squads[e.t] || []).find((p) => p.id === e.apid);
        if (apl) apl.assists = (apl.assists || 0) + 1;
      }
    }
  });

  const gf = bye ? 0 : scoreOf(ev, me);
  const ga = bye || !opp ? 0 : scoreOf(ev, opp);
  const res: -1 | 0 | 1 = bye ? 0 : gf > ga ? 1 : gf === ga ? 0 : -1;

  if (!bye && h && a) {
    const record: MatchRecord = {
      season: s.season,
      round: s.round + 1,
      home: h,
      away: a,
      hg: scoreOf(ev, h),
      ag: scoreOf(ev, a),
      outcome: res > 0 ? 'W' : res === 0 ? 'R' : 'P',
    };
    s.history = [...(s.history || []), record].slice(-40);
  }

  const nextUserMom = getClubMomentum(s, me).status;
  const momMoraleDelta =
    prevUserMom !== 'crisis' && nextUserMom === 'crisis'
      ? -6
      : prevUserMom !== 'hot' && nextUserMom === 'hot'
        ? 4
        : 0;
  const assistantBonus = s.staff?.assistant && res > 0 ? 1 : 0;
  s.morale = Math.max(20, Math.min(100, s.morale + res * 8 + momMoraleDelta + assistantBonus));

  const trainLvl = s.facilities?.training ?? 1;
  const trainingBoost = (trainLvl - 1) * 0.03;
  const gkCoachBoost = s.staff?.gkCoach ? 0.05 : 0;

  const trainPos = { atak: 'N', obrona: 'OB', technika: 'P', regeneracja: '' }[
    s.training
  ];
  const playedIds = new Set<number>();
  (s.squads[me] || []).forEach((p) => {
    const played = mt?.sta[p.id] != null;
    if (played) {
      p.apps = (p.apps || 0) + 1;
      playedIds.add(p.id);
    }
    // Serve existing injuries and suspensions BEFORE adding new ones from this match
    if (p.inj > 0) p.inj--;
    if (p.susp && p.susp > 0) p.susp--;
    p.f = Math.round(
      Math.max(
        40,
        Math.min(
          100,
          (played ? mt!.sta[p.id] + 18 : p.f + 14) +
            (s.training === 'regeneracja' ? 12 : 5)
        )
      )
    );
    if (
      p.o < p.pot &&
      Math.random() <
        (trainPos.includes(p.p) ? 0.14 : 0.03) +
          (played && p.a < 23 ? 0.06 : 0) +
          trainingBoost +
          (p.p === 'B' ? gkCoachBoost : 0)
    ) {
      p.o++;
    }
  });

  if (!bye) {
    if (ga === 0) {
      const gk = (s.squads[me] || []).find((p) => p.p === 'B' && playedIds.has(p.id));
      if (gk) gk.cleanSheets = (gk.cleanSheets || 0) + 1;
    }
    updateSquadFormAfterMatch(s.squads[me] || [], me, playedIds, ev, res, ga);
    if (opp && s.squads[opp]) {
      const oppPlayedIds = new Set<number>(
        (mt?.on[opp] || []).filter((id): id is number => id !== null)
      );
      s.squads[opp].forEach((p) => {
        if (oppPlayedIds.has(p.id)) {
          p.apps = (p.apps || 0) + 1;
          if (gf === 0 && p.p === 'B') {
            p.cleanSheets = (p.cleanSheets || 0) + 1;
          }
        }
      });
      updateSquadFormAfterMatch(
        s.squads[opp],
        opp,
        oppPlayedIds,
        ev,
        (-res) as -1 | 0 | 1,
        gf
      );
    }
  }

  // Apply new discipline suspensions (red card = 1 match; every 4th yellow card = 1 match) & injuries (1-6 weeks, halved with Club Doctor)
  const disciplineNotes: string[] = [];
  const hasDoctor = Boolean(s.staff?.doctor);
  ev.forEach((e) => {
    if (e.t !== me || !e.pid) return;
    const p = s.squads[me].find((pl) => pl.id === e.pid);
    if (!p) return;
    if (e.k === 'i') {
      const rawWks = rnd(1, 6);
      const wks = hasDoctor ? Math.max(1, Math.ceil(rawWks / 2)) : rawWks;
      p.inj = wks;
      disciplineNotes.push(`${p.n}: kontuzja (${wks} tyg.${hasDoctor ? ' · lekarz' : ''})`);
    } else if (e.k === 'r') {
      p.susp = 1;
      disciplineNotes.push(`${p.n}: zawieszenie na 1 mecz (CK)`);
    } else if (e.k === 'y') {
      p.yellows = (p.yellows || 0) + 1;
      if (p.yellows % 4 === 0) {
        p.susp = 1;
        disciplineNotes.push(`${p.n}: zawieszenie na 1 mecz (4. ŻK)`);
      }
    }
  });

  const stadiumLvl = s.facilities?.stadium ?? 1;
  const ticketIncome = !bye && h === me ? +(0.25 + (stadiumLvl - 1) * 0.35).toFixed(2) : 0;

  let sponsorPayout = 0;
  let sponsorMsg = '';
  if (s.sponsor && !bye) {
    if (res > 0 && s.sponsor.winBonus > 0) {
      sponsorPayout += s.sponsor.winBonus;
    }
    if (s.sponsor.youthAppBonus > 0) {
      const u21Apps = (s.squads[me] || []).filter(
        (p) => playedIds.has(p.id) && p.a < 21
      ).length;
      if (u21Apps > 0) {
        sponsorPayout += +(u21Apps * s.sponsor.youthAppBonus).toFixed(2);
      }
    }
    sponsorPayout = +sponsorPayout.toFixed(2);
    if (sponsorPayout > 0) {
      s.sponsor.earnedTotal = +(s.sponsor.earnedTotal + sponsorPayout).toFixed(1);
      sponsorMsg = ` Sponsor (${s.sponsor.name}): +${sponsorPayout.toFixed(1).replace('.', ',')} mln €.`;
    }
  }

  const w = totalWages(s);
  const matchPrize = res > 0 ? 1.5 : res === 0 && !bye ? 0.5 : 0;
  const money =
    (s.wageCap - w) / 1000 +
    matchPrize +
    ticketIncome +
    sponsorPayout;
  s.budget = +(s.budget + money).toFixed(1);
  const prevFin = s.seasonFinance || {
    stadiumIncome: 0,
    transferSales: 0,
    prizeOtherIncome: 0,
    wagesPaid: 0,
    transferBuys: 0,
    clubUpgradeOther: 0,
  };
  s.seasonFinance = {
    ...prevFin,
    stadiumIncome: +(prevFin.stadiumIncome + ticketIncome).toFixed(1),
    prizeOtherIncome: +(prevFin.prizeOtherIncome + matchPrize + sponsorPayout).toFixed(1),
    wagesPaid: +(prevFin.wagesPaid + w / 1000).toFixed(1),
  };

  // Check achievement bonus clauses (20 apps or 15 goals)
  (s.bonuses || []).forEach((b) => {
    if (b.triggered) return;
    const ownerId = b.direction === 'pay' ? me : b.clubId;
    const pl = (s.squads[ownerId] || []).find((p) => p.id === b.playerId);
    if (!pl) return;
    const hit =
      (b.type === 'apps20' && (pl.apps || 0) >= 20) ||
      (b.type === 'goals15' && (pl.goals || 0) >= 15);
    if (hit) {
      b.triggered = true;
      const delta = b.direction === 'pay' ? -b.amount : b.amount;
      s.budget = +(s.budget + delta).toFixed(1);
      s.news += ` Bonus (${b.playerName}): ${b.direction === 'pay' ? '-' : '+'}${b.amount.toFixed(1).replace('.', ',')} mln €.`;
    }
  });
  s.bonuses = (s.bonuses || []).filter((b) => !b.triggered);

  const place = sortedTableIds(s.table).indexOf(me) + 1;
  const exp = leagueClubs(s.league).filter((i) => CLUBS[i].ovr > CLUBS[me].ovr).length + 3;
  if (!bye) {
    s.trust = Math.max(
      0,
      Math.min(
        100,
        s.trust + res * 4 + (place <= exp ? 1 : -1) - (s.budget < 0 ? 6 : 0) - (w > s.wageCap ? 2 : 0)
      )
    );
  }

  // Advance EA FC-style position retraining progress each league round
  const posTrainRes = advancePositionTraining(s.squads[me] || []);
  s.squads[me] = posTrainRes.updated;

  s.round++;
  s.tries = {};
  s.deadline = null;
  s.news =
    bye || !h || !a
      ? 'Pauza w tej kolejce. Drużyna zregenerowała siły.'
      : `Wynik ostatniego meczu: ${CLUBS[h].name} ${scoreOf(ev, h)}:${scoreOf(ev, a)} ${CLUBS[a].name}.${ticketIncome > 0 && stadiumLvl > 1 ? ` Bilety: +${ticketIncome.toFixed(1).replace('.', ',')} mln €.` : ''}${sponsorMsg}`;
  if (posTrainRes.completedNotes.length > 0) {
    s.news += ` Trening pozycji: ${posTrainRes.completedNotes.join(' ')}`;
  }
  if (disciplineNotes.length > 0) {
    s.news += ` Raport: ${disciplineNotes.slice(0, 2).join(', ')}.`;
  }

  const transferActivity = generateRoundTransferActivity(s, s.round);
  s.incomingOffers = transferActivity.incomingOffers;
  s.shortlistAlerts = transferActivity.shortlistAlerts;
  if (transferActivity.note) {
    s.news += transferActivity.note;
  }

  if (!bye && s.mode !== 'national' && s.round >= 2 && s.round % 3 === 0 && !s.pressPending) {
    s.pressPending = generatePressConference(s, res);
  }

  // High reputation club manager gets offered a parallel National Team role
  if (
    s.mode !== 'national' &&
    !s.intl &&
    !s.intlOffer &&
    s.trust >= 80 &&
    s.round >= 3 &&
    Math.random() < 0.35
  ) {
    const clubCountry = LEAGUES[s.league].country;
    const matchNation =
      NATIONAL_TEAMS.find((n) => n.leagueCountries.includes(clubCountry)) ||
      pick(NATIONAL_TEAMS);
    s.intlOffer = matchNation.code;
    s.news += ` Federacja ${matchNation.federation} oferuje Ci prowadzenie reprezentacji ${matchNation.name}!`;
  }

  // Mandatory international break call-up gate in dual club + NT mode
  if (shouldTriggerClubIntlBreak(s) && s.intl) {
    s.intl.callupConfirmed = false;
    s.intl.callupPendingBreak = true;
    s.intl.callupWindowLabel = getWindowLabelForIntl(s.intl);
    refreshIntlScoutReport(s);
    s.news += ` PRZERWA REPREZENTACYJNA! Powołaj kadrę ${s.intl.nationCode} (23–26 zawodników).`;
  }

  if (s.scout && --s.scout <= 0) {
    const used = collectAllUsedNames(s.squads, s.youth, s.free);
    const y = pickRealYouth(used, 16, 22, Math.min(90, 82 + trainLvl));
    if (y) {
      y.pot = Math.max(y.pot, rnd(86, 94));
      s.youth.push(y);
      s.news += ` Skaut odkrył talent: ${y.n} (potencjał ${y.pot}) — czeka w Akademii.`;
    } else {
      s.news += ' Skaut zakończył obserwacje — brak nowych wolnych talentów w bazie.';
    }
    s.scout = null;
  }

  if (s.round % 4 === 0) {
    const used = collectAllUsedNames(s.squads, s.youth, s.free);
    const found: Player[] = [];
    for (let i = 0; i < 3; i++) {
      const y = pickRealYouth(used, 16, 21, 74 + trainLvl * 2);
      if (!y) break;
      used.add(y.n);
      found.push(y);
    }
    if (found.length) {
      s.youth = [...s.youth, ...found].slice(-6);
      s.news += ' Nowy raport z akademii juniorów.';
    }
  }

  if (s.round === Math.floor(totalRounds(s.league) / 2)) {
    const aiMid = processAIContractRenewals(s, 'midseason');
    if (aiMid.posts.length > 0) {
      dynamicPosts.push(...aiMid.posts);
    }
  }

  if (!bye && h && a) {
    const newPosts = generateMatchSocialPosts(
      s,
      h,
      a,
      scoreOf(ev, h),
      scoreOf(ev, a),
      ev
    );
    s.socialFeed = [...dynamicPosts, ...newPosts, ...(s.socialFeed || [])].slice(0, 60);
  } else if (dynamicPosts.length > 0) {
    s.socialFeed = [...dynamicPosts, ...(s.socialFeed || [])].slice(0, 60);
  }

  s.xi = fitXI(s);
  s.bench = fitBench(s);
  return s;
}

export function advanceSeason(o: CareerState): CareerState {
  const s = structuredClone(o);
  const order = sortedTableIds(s.table);
  const place = order.indexOf(s.club) + 1;
  const n = order.length;
  const z = getZone(s.league, place - 1, n)[0];

  if (place === 1) {
    s.trophies.push(`Mistrzostwo: ${LEAGUES[s.league].name}, sezon ${s.season}`);
    s.trust = Math.min(100, s.trust + 20);
  }
  if (z.startsWith('Liga')) {
    s.trophies.push(`Awans do: ${z}, sezon ${s.season}`);
    s.budget += z === 'Liga Mistrzów' ? 20 : z === 'Liga Europy' ? 8 : 4;
  }
  if (z === 'Spadek' || (z.startsWith('Baraż') && Math.random() < 0.5)) {
    s.trust = 0;
  }

  let sponsorTitlePayout = 0;
  if (s.sponsor && (place === 1 || z.startsWith('Liga'))) {
    sponsorTitlePayout = place === 1 ? s.sponsor.titleBonus : +(s.sponsor.titleBonus * 0.5).toFixed(1);
    s.budget = +(s.budget + sponsorTitlePayout).toFixed(1);
  }

  s.budget = +(s.budget + ((n + 1 - place) * CLUBS[s.club].budget) / (n * 1.6)).toFixed(1);
  s.seasonFinance = {
    stadiumIncome: 0,
    transferSales: 0,
    prizeOtherIncome: 0,
    wagesPaid: 0,
    transferBuys: 0,
    clubUpgradeOther: 0,
  };

  // Process transfer installments across seasons
  let instNote = '';
  const remainingInst = (s.installments || []).filter((inst) => {
    const delta = inst.direction === 'pay' ? -inst.amountPerSeason : inst.amountPerSeason;
    s.budget = +(s.budget + delta).toFixed(1);
    inst.seasonsLeft -= 1;
    instNote = ' Rozliczono raty transferowe.';
    return inst.seasonsLeft > 0;
  });
  s.installments = remainingInst;

  // Expire buy-back clauses older than 2 seasons
  s.buybacks = (s.buybacks || []).filter((bb) => bb.expiresSeason >= s.season + 1);

  // Return expired loans to parent clubs, complete loan-back arrivals, and send departing players to buyers
  const mySquad = s.squads[s.club] || [];
  const stayed: Player[] = [];
  let loanReturned = 0;
  let loanBackArrived = 0;
  let loanBackDeparted = 0;
  mySquad.forEach((p) => {
    if (p.loanFrom && (p.loanSeasonsLeft ?? 1) <= 1) {
      const parent = s.squads[p.loanFrom];
      if (parent) {
        parent.push({ ...p, loanFrom: null, loanBuyOption: null, loanSeasonsLeft: 0 });
      }
      loanReturned++;
    } else if (p.leavingTo) {
      const buyer = s.squads[p.leavingTo];
      if (buyer) {
        buyer.push({
          ...p,
          leavingTo: null,
          loanFrom: null,
          loanBuyOption: null,
          loanSeasonsLeft: 0,
          transferListed: false,
          loanListed: false,
        });
      }
      loanBackDeparted++;
    } else {
      if (p.loanFrom) p.loanSeasonsLeft = (p.loanSeasonsLeft ?? 1) - 1;
      if (p.loanBackTo) {
        p.loanBackTo = null;
        loanBackArrived++;
      }
      if (p.contractYears && p.contractYears > 1) p.contractYears--;
      stayed.push(p);
    }
  });
  s.squads[s.club] = stayed;

  Object.values(s.squads)
    .flat()
    .forEach((p) => {
      p.a++;
      p.f = 100;
      p.inj = 0;
      p.susp = 0;
      p.yellows = 0;
      p.goals = 0;
      p.assists = 0;
      p.apps = 0;
      p.cleanSheets = 0;
      p.formMod = 0;
      p.benchStreak = 0;
      p.lastRating = undefined;
      p.yearsAtClub = (p.yearsAtClub ?? 1) + 1;
      if (p.a < 24) p.o = Math.min(p.pot, p.o + rnd(0, 2));
      if (p.a > 32) p.o = Math.max(50, p.o - rnd(0, 2));
    });
  if (s.intl) {
    s.intl.naturalizedThisSeason = 0;
  }

  const aiContracts = processAIContractRenewals(s, 'season_end');
  const myExpiring = (s.squads[s.club] || []).filter((p) => (p.contractYears ?? 3) <= 1).length;

  const seasonPost = generateSeasonSocialPost(s, place, place === 1);
  s.socialFeed = [seasonPost, ...aiContracts.posts, ...(s.socialFeed || [])].slice(0, 60);
  Object.keys(s.squads).forEach((cid) => {
    s.squads[cid] = ensureUniqueNumbers(s.squads[cid] || []);
  });
  s.season++;
  s.round = 0;
  s.deadline = null;
  s.history = [];
  s.clubForm = {};
  s.clubMomentum = {};
  s.incomingOffers = [];
  s.pressPending = null;
  s.sponsor = null;
  s.sponsorOffers = generateSponsorOffers(s);
  seedMarketMetadata(s.squads, s.club);
  s.xi = fitXI(s);
  s.bench = fitBench(s);
  s.table = emptyTable(s.league);
  const contractNote = `${aiContracts.renewedCount > 0 ? ` Kluby rywali przedłużyły ${aiContracts.renewedCount} kontraktów.` : ''}${aiContracts.expiredToFreeCount > 0 ? ` Wolni agenci: +${aiContracts.expiredToFreeCount}.` : ''}${myExpiring > 0 ? ` Uwaga: ${myExpiring} graczy w Twojej kadrze ma wygasający kontrakt!` : ''}`;
  s.news = `Sezon zakończony na ${place}. miejscu. Startują nowe rozgrywki — wybierz nowego sponsora!${instNote}${loanReturned > 0 ? ` Zakończono wypożyczenia (${loanReturned}).` : ''}${loanBackArrived > 0 ? ` Do kadry dołączyli zawodnicy z wypożyczeń zwrotnych (${loanBackArrived}).` : ''}${loanBackDeparted > 0 ? ` Do nowych klubów odeszli zawodnicy po sezonie (${loanBackDeparted}).` : ''}${contractNote}`;
  return s;
}

export function applyTeamTalk(
  state: CareerState,
  match: MatchState,
  talk: TeamTalkKey
): { state: CareerState; match: MatchState } {
  const me = state.club;
  const opp = match.opp;
  const gf = scoreOf(match.ev, me);
  const ga = scoreOf(match.ev, opp);
  const leading = gf > ga;
  const trailing = gf < ga;

  let moraleDelta = 0;
  let attBonus = 0;
  let defBonus = 0;
  let msg = '';

  if (talk === 'praise') {
    if (leading) {
      moraleDelta = 5;
      attBonus = 1.6;
      defBonus = 1.4;
      msg = 'Szatnia: Pochwała zadziałała — drużyna wychodzi pewna siebie.';
    } else if (!trailing) {
      moraleDelta = 2;
      attBonus = 0.8;
      defBonus = 0.6;
      msg = 'Szatnia: Pochwała podniosła nastrój przed drugą połową.';
    } else {
      moraleDelta = -3;
      attBonus = -0.8;
      defBonus = -0.5;
      msg = 'Szatnia: Zawodnicy są zaskoczeni pochwałą przy niekorzystnym wyniku.';
    }
  } else if (talk === 'motivate') {
    moraleDelta = trailing ? 6 : 4;
    attBonus = 2.4;
    defBonus = 0.6;
    msg = 'Szatnia: Płomienna mowa! Zespół wychodzi z ogromną energią w ataku.';
  } else if (talk === 'criticize') {
    if (trailing) {
      moraleDelta = -2;
      attBonus = 2.0;
      defBonus = 1.8;
      msg = 'Szatnia: Ostra reprymenda wstrząsnęła zespołem — piłkarze chcą się zrehabilitować.';
    } else {
      moraleDelta = -7;
      attBonus = -1.2;
      defBonus = -0.8;
      msg = 'Szatnia: Krytyka przy dobrym wyniku wywołała spięcie w zespole.';
    }
  } else {
    moraleDelta = 3;
    attBonus = 0.4;
    defBonus = 2.2;
    msg = 'Szatnia: Spokojna korekta taktyczna wzmocniła organizację defensywną.';
  }

  const nextState: CareerState = {
    ...state,
    morale: Math.max(20, Math.min(100, state.morale + moraleDelta)),
  };
  const nextMatch: MatchState = {
    ...match,
    talkDone: true,
    talkChoice: talk,
    talkAttBonus: attBonus,
    talkDefBonus: defBonus,
    talkMsg: msg,
    ev: [...match.ev, { m: 45, t: me, k: 'z', txt: msg }],
  };
  return { state: nextState, match: nextMatch };
}

export interface ScorerEntry {
  player: Player;
  clubId: string;
  goals: number;
}

export function getTopScorers(s: CareerState, limit = 10): ScorerEntry[] {
  const entries: ScorerEntry[] = [];
  leagueClubs(s.league).forEach((cid) => {
    (s.squads[cid] || []).forEach((p) => {
      if ((p.goals || 0) > 0) {
        entries.push({ player: p, clubId: cid, goals: p.goals || 0 });
      }
    });
  });
  return entries
    .sort((a, b) => b.goals - a.goals || (a.player.apps || 0) - (b.player.apps || 0) || b.player.o - a.player.o)
    .slice(0, limit);
}

export interface StatRankEntry {
  player: Player;
  clubId: string;
  value: number;
}

export function getTopAssists(s: CareerState, limit = 20): StatRankEntry[] {
  const entries: StatRankEntry[] = [];
  leagueClubs(s.league).forEach((cid) => {
    (s.squads[cid] || []).forEach((p) => {
      if ((p.assists || 0) > 0) {
        entries.push({ player: p, clubId: cid, value: p.assists || 0 });
      }
    });
  });
  return entries
    .sort((a, b) => b.value - a.value || (a.player.apps || 0) - (b.player.apps || 0) || b.player.o - a.player.o)
    .slice(0, limit);
}

export function getTopCleanSheets(s: CareerState, limit = 20): StatRankEntry[] {
  const entries: StatRankEntry[] = [];
  leagueClubs(s.league).forEach((cid) => {
    (s.squads[cid] || []).forEach((p) => {
      if ((p.cleanSheets || 0) > 0) {
        entries.push({ player: p, clubId: cid, value: p.cleanSheets || 0 });
      }
    });
  });
  return entries
    .sort((a, b) => b.value - a.value || (a.player.apps || 0) - (b.player.apps || 0) || b.player.o - a.player.o)
    .slice(0, limit);
}

export const STADIUM_BANNER_SRC = '/src/assets/images/stadium_hero_banner_1798497129652.jpg';
