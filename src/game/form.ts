import { CLUBS, nextId, rnd } from './data';
import type { CareerState, MatchEvent, Player, SocialPost } from './types';

export type MomentumStatus = 'hot' | 'crisis' | null;

export interface ClubMomentumInfo {
  status: MomentumStatus;
  bonus: number; // -6..+5
  label: string;
  streak: Array<'W' | 'D' | 'L'>;
}

export function clampFormMod(val: number): number {
  return Math.max(-5, Math.min(5, Math.round(val)));
}

export function getPlayerFormMod(p: Player): number {
  return clampFormMod(p.formMod ?? 0);
}

export function getEffectiveOvr(p: Player, momentumBonus = 0): number {
  return Math.max(40, Math.min(99, Math.round(p.o + getPlayerFormMod(p) + momentumBonus)));
}

/**
 * Computes a club's live Momentum status ("Na fali" / "Kryzys Formy") from its recent results.
 * - Giants (OVR >= 78) fall into Kryzys Formy after 2+ consecutive defeats (-4 to -6 OVR).
 * - Other clubs fall into Kryzys Formy after 3+ consecutive defeats (-5 OVR).
 * - Underdogs (OVR < 78) gain "Na fali" (+3 to +5 OVR) on winning/unbeaten streaks.
 * - Giants gain "Na fali" (+3 OVR) on 3+ consecutive wins.
 */
export function getClubMomentum(
  state: CareerState,
  teamId: string
): ClubMomentumInfo {
  const club = CLUBS[teamId];
  const streak = state.clubForm?.[teamId] || [];
  if (!club || streak.length < 2) {
    return { status: null, bonus: 0, label: 'Neutralna', streak };
  }

  const isGiant = club.ovr >= 78;
  const tail = (n: number) => streak.slice(-n);

  // Count trailing consecutive losses & wins
  let lossRun = 0;
  for (let i = streak.length - 1; i >= 0; i--) {
    if (streak[i] === 'L') lossRun++;
    else break;
  }
  let winRun = 0;
  for (let i = streak.length - 1; i >= 0; i--) {
    if (streak[i] === 'W') winRun++;
    else break;
  }
  let unbeatenRun = 0;
  for (let i = streak.length - 1; i >= 0; i--) {
    if (streak[i] !== 'L') unbeatenRun++;
    else break;
  }

  // Crisis rules
  if (isGiant && lossRun >= 3) {
    return { status: 'crisis', bonus: -6, label: 'Kryzys Formy', streak: tail(5) };
  }
  if (isGiant && lossRun >= 2) {
    return { status: 'crisis', bonus: -4, label: 'Kryzys Formy', streak: tail(5) };
  }
  if (!isGiant && lossRun >= 3) {
    return { status: 'crisis', bonus: -5, label: 'Kryzys Formy', streak: tail(5) };
  }

  // Hot streak rules ("Na fali")
  if (!isGiant && winRun >= 3) {
    return { status: 'hot', bonus: 5, label: 'Na fali', streak: tail(5) };
  }
  if (!isGiant && (winRun >= 2 || (unbeatenRun >= 3 && streak.slice(-3).includes('W')))) {
    return { status: 'hot', bonus: 3, label: 'Na fali', streak: tail(5) };
  }
  if (isGiant && winRun >= 3) {
    return { status: 'hot', bonus: 3, label: 'Na fali', streak: tail(5) };
  }

  return { status: null, bonus: 0, label: 'Neutralna', streak: tail(5) };
}

export function pushClubResult(
  clubForm: Record<string, Array<'W' | 'D' | 'L'>>,
  clubId: string,
  outcome: 'W' | 'D' | 'L'
): void {
  const prev = clubForm[clubId] || [];
  clubForm[clubId] = [...prev, outcome].slice(-5);
}

/**
 * Seeds subtle initial form arrows (-2..+2) across world squads so Dynamic OVR
 * is alive and immediately readable on turn 1.
 */
export function seedInitialPlayerForm(squads: Record<string, Player[]>): void {
  Object.values(squads).forEach((sq) => {
    sq.forEach((p, idx) => {
      if (p.formMod !== undefined) return;
      const roll = (p.id * 7 + idx * 13) % 11;
      if (roll === 0) p.formMod = 2;
      else if (roll === 1 || roll === 2) p.formMod = 1;
      else if (roll === 9) p.formMod = -1;
      else if (roll === 10) p.formMod = -2;
      else p.formMod = 0;
    });
  });
}

/**
 * Updates form arrows (-5..+5) for every player in a squad after a match:
 * - Good match rating (> 7.5), goals -> form rises (+1..+2)
 * - Poor rating (< 6.2), defeat -> form drops (-1..+2)
 * - Injury -> sharp drop (-2)
 * - Sitting on the bench 2+ consecutive games -> -1
 */
export function updateSquadFormAfterMatch(
  squad: Player[],
  teamId: string,
  playedIds: Set<number>,
  ev: MatchEvent[],
  res: -1 | 0 | 1,
  goalsAgainst: number
): void {
  const goalsByPid = new Map<number, number>();
  const yellowByPid = new Set<number>();
  const redByPid = new Set<number>();
  const injByPid = new Set<number>();

  ev.forEach((e) => {
    if (e.t !== teamId || !e.pid) return;
    if (e.k === 'g') goalsByPid.set(e.pid, (goalsByPid.get(e.pid) || 0) + 1);
    if (e.k === 'y') yellowByPid.add(e.pid);
    if (e.k === 'r') redByPid.add(e.pid);
    if (e.k === 'i') injByPid.add(e.pid);
  });

  squad.forEach((p) => {
    const cur = getPlayerFormMod(p);
    const played = playedIds.has(p.id);

    if (injByPid.has(p.id)) {
      p.formMod = clampFormMod(cur - 2);
      p.lastRating = 6.0;
      p.benchStreak = 0;
      return;
    }

    if (!played) {
      p.benchStreak = (p.benchStreak || 0) + 1;
      if (p.inj > 0) {
        if (Math.random() < 0.35) p.formMod = clampFormMod(cur - 1);
      } else if (p.benchStreak >= 2) {
        p.formMod = clampFormMod(cur - 1);
      }
      return;
    }

    p.benchStreak = 0;
    const g = goalsByPid.get(p.id) || 0;
    let rating = 6.6 + res * 0.55 + (Math.random() - 0.45) * 1.1;
    rating += g * 1.05;
    if ((p.p === 'B' || p.p === 'O') && goalsAgainst === 0) rating += 0.65;
    if ((p.p === 'B' || p.p === 'O') && goalsAgainst >= 3) rating -= 0.7;
    if (yellowByPid.has(p.id)) rating -= 0.25;
    if (redByPid.has(p.id)) rating -= 1.4;
    rating = Math.max(4.8, Math.min(9.8, +rating.toFixed(1)));
    p.lastRating = rating;

    let delta = 0;
    if (rating >= 8.3 || g >= 2) delta = 2;
    else if (rating > 7.5 || g === 1) delta = 1;
    else if (rating < 5.7 || redByPid.has(p.id)) delta = -2;
    else if (rating < 6.2 || (res === -1 && Math.random() < 0.55)) delta = -1;
    else if (res === 1 && cur < 0) delta = 1; // gentle recovery after winning

    p.formMod = clampFormMod(cur + delta);
  });
}

export function makeUpsetSocialPosts(
  state: CareerState,
  winnerId: string,
  loserId: string,
  scoreStr: string,
  isHomeWinner: boolean
): SocialPost[] {
  const winner = CLUBS[winnerId];
  const loser = CLUBS[loserId];
  if (!winner || !loser) return [];

  const loserCrisis = getClubMomentum(state, loserId).status === 'crisis';
  const roundLabel = `K.${state.round + 1}`;

  return [
    {
      id: nextId(),
      author: 'Ekstraklasa & Europa Live',
      handle: '@SensacjeLive',
      type: 'journalist',
      clubId: winnerId,
      text: `🚨 SENSACJA KOLEJKI! ${winner.name} pokonuje giganta ${loser.name} (${scoreStr})${isHomeWinner ? ' przed własną publicznością' : ' na wyjeździe'}! ${loserCrisis ? `${loser.name} pogrąża się w głębokim kryzysie formy!` : 'Niesamowity efekt Kopciuszka!'}`,
      tag: 'Sensacja kolejki!',
      likes: rnd(18000, 92000),
      comments: rnd(2400, 11500),
      roundLabel,
    },
    {
      id: nextId(),
      author: `Kibice ${loser.name}`,
      handle: `@${loser.abbr}Fans`,
      type: 'fan',
      clubId: loserId,
      text: `Wstyd... Porażka ${scoreStr} z ${winner.name}. Gwiazdy bez formy, trener musi wstrząsnąć szatnią zanim ten kryzys wymknie się spod kontroli!`,
      tag: 'Kryzys Formy',
      likes: rnd(5400, 29000),
      comments: rnd(900, 4800),
      roundLabel,
    },
  ];
}

export function makeCrisisSocialPost(
  state: CareerState,
  clubId: string,
  label: string
): SocialPost | null {
  const club = CLUBS[clubId];
  if (!club) return null;
  return {
    id: nextId(),
    author: 'Magazyn Futbolu',
    handle: '@MagazynFutbolu',
    type: 'journalist',
    clubId,
    text: `📉 ALARM W ${club.name.toUpperCase()}! Zespół wpada w „${label}” po serii słabych wyników. Forma i morale lecą w dół — następna kolejka będzie kluczowa.`,
    tag: label,
    likes: rnd(7200, 34000),
    comments: rnd(1100, 5200),
    roundLabel: `K.${state.round + 1}`,
  };
}
