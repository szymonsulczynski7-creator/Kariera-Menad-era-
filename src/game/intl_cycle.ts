import { CLUBS, nextId, norm, rnd } from './data';
import { getEffectiveOvr, getPlayerFormMod } from './form';
import { NATIONAL_TEAMS, getEligibleNationPlayers, getNation } from './nations';
import type {
  CareerState,
  IntlCycleYear,
  IntlFriendlyPlan,
  IntlGroupRow,
  IntlState,
  NationalTeamDef,
  NationsLeagueDiv,
  Player,
  SocialPost,
} from './types';

export const CYCLE_LABELS: Record<IntlCycleYear, { title: string; desc: string }> = {
  1: {
    title: 'Sezon 1: Liga Narodów',
    desc: 'Faza grupowa Dywizji A–D (awanse i spadki) + Final Four dla Dywizji A.',
  },
  2: {
    title: 'Sezon 2: EURO / Copa',
    desc: 'Eliminacje, losowanie z 4 koszyków oraz turniej finałowy od 1/8 finału.',
  },
  3: {
    title: 'Sezon 3: Liga Narodów + el. MŚ',
    desc: 'Nowa edycja Ligi Narodów po awansach/spadkach oraz start Eliminacji MŚ.',
  },
  4: {
    title: 'Sezon 4: Eliminacje + Mundial',
    desc: 'Finał Eliminacji MŚ, Mistrzostwa Świata (1/8 → finał) i gala wręczenia medali.',
  },
};

export const INTL_BREAK_ROUNDS = [4, 9, 14, 19, 24];

export function cycleYearOf(season: number): IntlCycleYear {
  const m = ((Math.max(1, season) - 1) % 4) + 1;
  return m as IntlCycleYear;
}

export function initNationsLeagueDivisions(): Record<string, NationsLeagueDiv> {
  const sorted = [...NATIONAL_TEAMS].sort((a, b) => b.reputation - a.reputation);
  const map: Record<string, NationsLeagueDiv> = {};
  sorted.forEach((n, idx) => {
    if (idx < 20) map[n.code] = 'A';
    else if (idx < 52) map[n.code] = 'B';
    else if (idx < 100) map[n.code] = 'C';
    else map[n.code] = 'D';
  });
  return map;
}

export function promoteDivision(div: NationsLeagueDiv): NationsLeagueDiv {
  if (div === 'D') return 'C';
  if (div === 'C') return 'B';
  if (div === 'B') return 'A';
  return 'A';
}

export function relegateDivision(div: NationsLeagueDiv): NationsLeagueDiv {
  if (div === 'A') return 'B';
  if (div === 'B') return 'C';
  if (div === 'C') return 'D';
  return 'D';
}

export function buildFourPots(pool?: NationalTeamDef[]): string[][] {
  const teams = [...(pool || NATIONAL_TEAMS)].sort((a, b) => b.reputation - a.reputation);
  const q = Math.max(1, Math.floor(teams.length / 4));
  return [
    teams.slice(0, q).map((n) => n.code),
    teams.slice(q, q * 2).map((n) => n.code),
    teams.slice(q * 2, q * 3).map((n) => n.code),
    teams.slice(q * 3).map((n) => n.code),
  ];
}

export function drawGroupFromPots(nationCode: string, pots: string[][]): string[] {
  const opponents: string[] = [];
  pots.forEach((pot) => {
    if (pot.includes(nationCode)) return;
    const candidates = pot.filter((c) => c !== nationCode && !opponents.includes(c));
    if (candidates.length > 0) {
      opponents.push(candidates[Math.floor(Math.random() * candidates.length)]);
    }
  });
  // Ensure always 3 opponents
  if (opponents.length < 3) {
    const rest = NATIONAL_TEAMS.map((n) => n.code).filter(
      (c) => c !== nationCode && !opponents.includes(c)
    );
    while (opponents.length < 3 && rest.length > 0) {
      const idx = Math.floor(Math.random() * rest.length);
      opponents.push(rest.splice(idx, 1)[0]);
    }
  }
  return opponents.slice(0, 3);
}

export function makeEmptyGroupTable(nationCode: string, opponents: string[]): IntlGroupRow[] {
  return [nationCode, ...opponents].map((code) => ({
    code,
    name: getNation(code).name,
    p: 0,
    w: 0,
    d: 0,
    l: 0,
    gf: 0,
    ga: 0,
    pts: 0,
  }));
}

export function getCycleTournamentTitle(
  def: NationalTeamDef,
  year: IntlCycleYear,
  div: NationsLeagueDiv
): string {
  if (year === 1 || year === 3) {
    const prefix = def.confed === 'UEFA' ? 'Liga Narodów UEFA' : 'Liga Narodów';
    return `${prefix} (Dywizja ${div})`;
  }
  if (year === 2) {
    if (def.confed === 'CONMEBOL') return 'Copa América';
    if (def.confed === 'CAF') return 'Puchar Narodów Afryki';
    if (def.confed === 'AFC') return 'Puchar Azji';
    if (def.confed === 'CONCACAF') return 'Złoty Puchar CONCACAF';
    if (def.confed === 'OFC') return 'Puchar Narodów Oceanii';
    return 'EURO — Mistrzostwa Europy';
  }
  return 'Mistrzostwa Świata (Mundial)';
}

export function getFriendlyTier(oppCode: string): 'top' | 'mid' | 'low' {
  const rep = getNation(oppCode).reputation;
  if (rep >= 84) return 'top';
  if (rep >= 76) return 'mid';
  return 'low';
}

export function getFriendlyCandidates(myCode: string): Record<'top' | 'mid' | 'low', NationalTeamDef[]> {
  const others = NATIONAL_TEAMS.filter((n) => n.code !== myCode).sort(
    (a, b) => b.reputation - a.reputation
  );
  return {
    top: others.filter((n) => n.reputation >= 84),
    mid: others.filter((n) => n.reputation >= 76 && n.reputation < 84),
    low: others.filter((n) => n.reputation < 76),
  };
}

export function describeFriendlyReward(tier: IntlFriendlyPlan['tier']): string {
  if (tier === 'top') return 'Duży wzrost reputacji (+10) i zgrania (+8) przy dobrym wyniku.';
  if (tier === 'mid') return 'Zbalansowany wzrost zgrania (+5) i zaufania federacji (+5).';
  return 'Wygrana szybko podnosi morale i poparcie kibiców (+9).';
}

/** Picks best balanced 25 healthy players using Dynamic OVR (base + formMod). */
export function assistantPickSquad(
  state: CareerState,
  nationCode: string
): Player[] {
  const eligible = getEligibleNationPlayers(state, nationCode)
    .map((x) => x.player)
    .filter((p) => p.inj === 0)
    .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a));

  const chosen: Player[] = [];
  const used = new Set<string>();

  const addByPos = (pos: Player['p'], target: number) => {
    for (const p of eligible) {
      if (chosen.filter((x) => x.p === pos).length >= target) break;
      const key = norm(p.n);
      if (p.p === pos && !used.has(key) && chosen.length < 25) {
        used.add(key);
        chosen.push({ ...p });
      }
    }
  };
  addByPos('B', 3);
  addByPos('O', 8);
  addByPos('P', 8);
  addByPos('N', 6);

  for (const p of eligible) {
    if (chosen.length >= 25) break;
    const key = norm(p.n);
    if (!used.has(key)) {
      used.add(key);
      chosen.push({ ...p });
    }
  }
  return chosen;
}

/** Generates journalist & fan Social Media posts reacting to confirmed national squad call-ups. */
export function makeCallupSocialPosts(
  state: CareerState,
  intl: IntlState,
  selectedPlayers: Player[]
): SocialPost[] {
  const def = getNation(intl.nationCode);
  const selectedIds = new Set(selectedPlayers.map((p) => p.id));
  const selectedNames = new Set(selectedPlayers.map((p) => norm(p.n)));

  const allEligible = getEligibleNationPlayers(state, intl.nationCode);
  const snubbed = allEligible
    .filter(
      (x) =>
        x.player.inj === 0 &&
        !selectedIds.has(x.player.id) &&
        !selectedNames.has(norm(x.player.n))
    )
    .sort((a, b) => b.player.o - a.player.o)[0]?.player;

  const hotPick = [...selectedPlayers].sort(
    (a, b) => getPlayerFormMod(b) - getPlayerFormMod(a)
  )[0];
  const natStar = selectedPlayers.find((p) => intl.naturalizedIds.includes(p.id));
  const avgOvr = selectedPlayers.length
    ? Math.round(
        selectedPlayers.reduce((sum, p) => sum + getEffectiveOvr(p), 0) /
          selectedPlayers.length
      )
    : 75;

  const posts: SocialPost[] = [
    {
      id: nextId(),
      author: `${def.federation} Oficjalnie`,
      handle: `@${def.federation.replace(/\s+/g, '')}`,
      type: 'club',
      text: `${def.flag} Kadra ${def.name} na zgrupowanie (${selectedPlayers.length} zawodników, śr. ef. OVR ${avgOvr}) zatwierdzona! ${hotPick && getPlayerFormMod(hotPick) > 0 ? `W świetnej formie przyjeżdża ${hotPick.n} (${hotPick.o} ↑ +${getPlayerFormMod(hotPick)}).` : 'Czas na walkę o punkty!'}`,
      tag: 'Powołania',
      likes: rnd(9500, 42000),
      comments: rnd(1200, 5800),
      roundLabel: intl.callupWindowLabel || intl.tournamentName,
    },
  ];

  if (snubbed) {
    posts.push({
      id: nextId(),
      author: 'Tomasz Komentator',
      handle: '@KadraAnaliza',
      type: 'journalist',
      text: `🚨 Zaskoczenie w powołaniach ${def.name}! Na liście zabrakło miejsca dla ${snubbed.n} (${snubbed.o} OVR). Kibice w sieci są podzieleni — czy selekcjoner nie popełnia błędu?`,
      tag: 'Brak gwiazdy!',
      likes: rnd(6200, 31000),
      comments: rnd(1400, 6900),
      roundLabel: intl.callupWindowLabel || intl.tournamentName,
    });
  } else {
    posts.push({
      id: nextId(),
      author: `Kibice ${def.name}`,
      handle: `@${def.code}Ultras`,
      type: 'fan',
      text: `Solidne powołania na ${intl.callupWindowLabel || intl.tournamentName}! Najlepsi zawodnicy w kadrze — jedziemy po zwycięstwo ${def.flag}!`,
      tag: 'Kadra',
      likes: rnd(4800, 22000),
      comments: rnd(650, 3200),
      roundLabel: intl.callupWindowLabel || intl.tournamentName,
    });
  }

  if (natStar) {
    posts.push({
      id: nextId(),
      author: `Kibice ${def.name}`,
      handle: `@${def.code}Fans`,
      type: 'fan',
      text: `Ciekawy ruch selekcjonera: w kadrze na zgrupowanie jest naturalizowany ${natStar.n} (${natStar.o} OVR). Zobaczymy, jak zaprezentuje się w koszulce ${def.name}!`,
      tag: 'Naturalizacja',
      likes: rnd(3800, 19000),
      comments: rnd(900, 4400),
      roundLabel: intl.callupWindowLabel || intl.tournamentName,
    });
  }

  return posts;
}

export function shouldTriggerClubIntlBreak(state: CareerState): boolean {
  if (state.mode === 'national' || !state.intl) return false;
  if (state.intl.stage === 'done') return false;
  if (!INTL_BREAK_ROUNDS.includes(state.round)) return false;
  return state.intl.lastBreakRound !== state.round;
}

export function getWindowLabelForIntl(intl: IntlState): string {
  if (intl.scheduledFriendly) return 'Mecz towarzyski';
  if (intl.stage === 'nations_group') return `Liga Narodów (Dyw. ${intl.nlDivision || 'A'})`;
  if (intl.stage === 'nl_sf' || intl.stage === 'nl_final') return 'Final Four Ligi Narodów';
  if (intl.stage === 'qualifiers') return `Eliminacje ${intl.tournamentName}`;
  if (intl.stage === 'wc_qual') return 'Eliminacje MŚ';
  if (intl.stage === 'group' || intl.stage === 'r16' || intl.stage === 'qf' || intl.stage === 'sf' || intl.stage === 'final') {
    return intl.tournamentName;
  }
  return 'Zgrupowanie kadry';
}

export function buildDivisionsSnapshot(intl: IntlState): Array<{ div: NationsLeagueDiv; codes: string[] }> {
  const map = intl.nationsLeagueDivisions || initNationsLeagueDivisions();
  return (['A', 'B', 'C', 'D'] as NationsLeagueDiv[]).map((div) => ({
    div,
    codes: NATIONAL_TEAMS.filter((n) => (map[n.code] || 'C') === div)
      .sort((a, b) => b.reputation - a.reputation)
      .map((n) => n.code),
  }));
}

export function clubNameSafe(clubId: string): string {
  if (clubId === 'EXT') return 'Liga zagraniczna';
  return CLUBS[clubId]?.name || 'Wolny agent';
}
