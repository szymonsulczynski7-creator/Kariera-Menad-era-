import { CLUBS, CLUB_IDS, playerValue } from './data';
import { totalRounds, totalWages } from './engine';
import { NATIONAL_TEAMS } from './nations';
import { getPlayerPlayStyle } from './playstyles';
import type { BracketMatch, BracketRound, CareerState, Player, TournamentBracket } from './types';

const EXTRA_FLAGS: Record<string, string> = {
  Polska: '🇵🇱',
  Anglia: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  Hiszpania: '🇪🇸',
  Niemcy: '🇩🇪',
  Włochy: '🇮🇹',
  Francja: '🇫🇷',
  Portugalia: '🇵🇹',
  Holandia: '🇳🇱',
  Belgia: '🇧🇪',
  Brazylia: '🇧🇷',
  Argentyna: '🇦🇷',
  Urugwaj: '🇺🇾',
  Kolumbia: '🇨🇴',
  Chile: '🇨🇱',
  Ekwador: '🇪🇨',
  Meksyk: '🇲🇽',
  USA: '🇺🇸',
  Kanada: '🇨🇦',
  Chorwacja: '🇭🇷',
  Serbia: '🇷🇸',
  Słowenia: '🇸🇮',
  Słowacja: '🇸🇰',
  Czechy: '🇨🇿',
  Austria: '🇦🇹',
  Szwajcaria: '🇨🇭',
  Dania: '🇩🇰',
  Szwecja: '🇸🇪',
  Norwegia: '🇳🇴',
  Finlandia: '🇫🇮',
  Islandia: '🇮🇸',
  Szkocja: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  Walia: '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
  Irlandia: '🇮🇪',
  'Irlandia Płn.': '🇬🇧',
  Turcja: '🇹🇷',
  Grecja: '🇬🇷',
  Węgry: '🇭🇺',
  Rumunia: '🇷🇴',
  Bułgaria: '🇧🇬',
  Ukraina: '🇺🇦',
  Maroko: '🇲🇦',
  Senegal: '🇸🇳',
  Nigeria: '🇳🇬',
  Ghana: '🇬🇭',
  Kamerun: 'CM',
  Egipt: '🇪🇬',
  Algieria: '🇩🇿',
  Tunezja: '🇹🇳',
  'WKS': '🇨🇮',
  'Wybrzeże Kości Słoniowej': '🇨🇮',
  Japonia: '🇯🇵',
  'Korea Płd.': '🇰🇷',
  'Korea Południowa': '🇰🇷',
  Australia: '🇦🇺',
  Gruzja: '🇬🇪',
  Kosowo: '🇽🇰',
  'Bośnia i Herc.': '🇧🇦',
  'Bośnia i Hercegowina': '🇧🇦',
  Albania: '🇦🇱',
  Czarnogóra: '🇲🇪',
  'Macedonia Płn.': '🇲🇰',
  Mali: '🇲🇱',
  Gwinea: '🇬🇳',
  Jamajka: '🇯🇲',
  Paragwaj: '🇵🇾',
  Peru: '🇵🇪',
  Wenezuela: '🇻🇪',
};

const FLAG_FIX: Record<string, string> = {
  CM: '🇨🇲',
};

export function getNationFlag(nat?: string): string {
  if (!nat) return '🌍';
  const trimmed = nat.trim();
  const direct = EXTRA_FLAGS[trimmed];
  if (direct) return FLAG_FIX[direct] || direct;
  const lower = trimmed.toLowerCase();
  const matched = NATIONAL_TEAMS.find(
    (n) =>
      n.name.toLowerCase() === lower ||
      n.natKeys.some((k) => k.toLowerCase() === lower)
  );
  if (matched) return matched.flag;
  return '🌍';
}

export function getShortPosCode(p: Player): string {
  const detail = (p.posDetail || '').toUpperCase();
  if (detail === 'BR' || detail === 'GK') return 'BR';
  if (detail === 'ŚO' || detail === 'CB') return 'OŚ';
  if (detail === 'LO' || detail === 'LB' || detail === 'LWB') return 'OL';
  if (detail === 'PO' || detail === 'RB' || detail === 'RWB') return 'OP';
  if (detail === 'ŚPD' || detail === 'CDM') return 'PD';
  if (detail === 'ŚP' || detail === 'CM') return 'PŚ';
  if (detail === 'ŚPO' || detail === 'CAM') return 'PO';
  if (detail === 'LP' || detail === 'LM') return 'LP';
  if (detail === 'PP' || detail === 'RM') return 'PP';
  if (detail === 'LS' || detail === 'LW') return 'LS';
  if (detail === 'PS' || detail === 'RW') return 'PS';
  if (detail === 'N' || detail === 'ST' || detail === 'CF' || detail === 'NAP') return 'NA';
  if (p.p === 'B') return 'BR';
  if (p.p === 'O') return 'OŚ';
  if (p.p === 'P') return 'PŚ';
  return 'NA';
}

export function getPosLineBadgeClass(p: Player): string {
  if (p.p === 'B') return 'bg-amber-500/20 text-amber-300 border-amber-400/35';
  if (p.p === 'O') return 'bg-sky-500/20 text-sky-300 border-sky-400/35';
  if (p.p === 'P') return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35';
  return 'bg-[#A3E635]/20 text-[#A3E635] border-[#A3E635]/40';
}

export function getFootCode(p: Player): 'PN' | 'LN' {
  if (p.foot === 'L') return 'LN';
  if (p.foot === 'P') return 'PN';
  return p.id % 4 === 0 ? 'LN' : 'PN';
}

export function getPlayStyleBadges(p: Player): [string, string] {
  const ps = getPlayerPlayStyle(p);
  const firstMap: Record<string, string> = {
    'Koci Refleks': 'Ref',
    Libero: 'Lib',
    Wahadłowy: 'Wah',
    Przecinak: 'Odb',
    'Mur Obronny': 'Mur',
    Dyrygent: 'Pod',
    'Szybki Bieg': 'Mob',
    Silnik: 'Sil',
    'Szybki Drybler': 'Dry',
    Snajper: 'Str',
    'Lis Pola': 'Gol',
    'Lider Ataku': 'Lid',
  };
  const primary = firstMap[ps.label] || ps.shortLabel.slice(0, 3);
  let secondary = 'Tek';
  if (p.p === 'B') secondary = ps.label === 'Libero' ? 'Roz' : 'Zas';
  else if (p.p === 'O') secondary = p.a <= 24 ? 'Mob' : 'Gło';
  else if (p.p === 'P') secondary = p.o >= 82 ? 'Wiz' : 'Kon';
  else secondary = p.a <= 24 ? 'Dry' : 'Str';
  if (secondary === primary) secondary = p.p === 'N' ? 'Fin' : 'Wal';
  return [primary, secondary];
}

export function getContractExpiryLabel(
  p: Player,
  seasonNumber: number
): { text: string; isExpiring: boolean } {
  const yearsLeft = Math.max(0, p.contractYears ?? 3);
  const baseYear = 2025 + Math.max(1, seasonNumber);
  const endYear = baseYear + yearsLeft;
  const month = yearsLeft <= 1 ? '06' : String(((p.id * 3) % 6) + 4).padStart(2, '0');
  return {
    text: `${month}/${endYear}`,
    isExpiring: yearsLeft <= 1,
  };
}

export function getOvrCircleClass(ovr: number): string {
  if (ovr >= 90) return 'bg-[#A3E635] text-[#0A0D12] border-[#bef264] shadow-[0_0_10px_rgba(163,230,53,0.35)]';
  if (ovr >= 85) return 'bg-[#10B981] text-[#07130e] border-emerald-300/70';
  if (ovr >= 80) return 'bg-emerald-600/90 text-white border-emerald-400/60';
  if (ovr >= 74) return 'bg-sky-600/90 text-white border-sky-400/60';
  if (ovr >= 68) return 'bg-amber-500/90 text-[#0A0D12] border-amber-300/60';
  return 'bg-slate-600/90 text-white border-slate-400/50';
}

export interface WindowCountdownInfo {
  isOpen: boolean;
  shortBadge: string;
  daysRemaining: number;
  longText: string;
  title: string;
}

export function getWindowCountdown(state: CareerState): WindowCountdownInfo {
  const total = totalRounds(state.league);
  const half = Math.floor(total / 2);
  const r = state.round;
  const isSummerOpen = r < 3;
  const isWinterOpen = r >= half && r < half + 3;
  const isOpen = isSummerOpen || isWinterOpen;

  let roundsLeft = 1;
  if (isSummerOpen) roundsLeft = Math.max(1, 3 - r);
  else if (isWinterOpen) roundsLeft = Math.max(1, half + 3 - r);
  else if (r < half) roundsLeft = Math.max(1, half - r);
  else roundsLeft = Math.max(1, total - r + 1);

  const daysRemaining = roundsLeft * 7 + ((total - r) % 5);
  const months = Math.floor(daysRemaining / 30);
  const days = daysRemaining % 30;
  const monthLabel =
    months === 1 ? 'Miesiąc' : months >= 2 && months <= 4 ? 'Miesiące' : 'Miesięcy';
  const longText =
    months > 0 ? `${months} ${monthLabel} ${days} dni` : `${daysRemaining} dni`;

  return {
    isOpen,
    shortBadge: `${daysRemaining}d`,
    daysRemaining,
    longText,
    title: isOpen
      ? 'Do zamknięcia okna transferowego pozostało:'
      : 'Do otwarcia kolejnego okna transferowego pozostało:',
  };
}

const PL_MONTHS_SHORT = [
  'Sie',
  'Sie',
  'Wrz',
  'Paź',
  'Lis',
  'Gru',
  'Sty',
  'Lut',
  'Mar',
  'Kwi',
  'Maj',
];

export function getNextMatchDateLabel(state: CareerState): string {
  const total = totalRounds(state.league);
  const frac = total > 0 ? state.round / total : 0;
  const monthIdx = Math.min(PL_MONTHS_SHORT.length - 1, Math.floor(frac * 10));
  const startYear = 2025 + Math.max(1, state.season);
  const year = monthIdx >= 6 ? startYear + 1 : startYear;
  const day = 8 + ((state.round * 7) % 21);
  return `${day} ${PL_MONTHS_SHORT[monthIdx]} ${year}`;
}

export function getReturnDateInfo(state: CareerState): { date: string; weeksLeft: number } {
  const total = totalRounds(state.league);
  const weeksLeft = Math.max(1, total - state.round);
  const endYear = 2026 + Math.max(1, state.season);
  return {
    date: `30 Cze ${endYear}`,
    weeksLeft,
  };
}

export interface SeasonFinanceBreakdown {
  stadiumIncome: number;
  transferSales: number;
  prizeOtherIncome: number;
  totalIncome: number;
  wagesPaid: number;
  transferBuys: number;
  clubUpgradeOther: number;
  totalExpense: number;
  netBalance: number;
}

export function computeSeasonFinance(state: CareerState): SeasonFinanceBreakdown {
  const tracked = state.seasonFinance;
  const rounds = Math.max(1, state.round);
  const fac = state.facilities || { stadium: 2, training: 2, medical: 2, youth: 2 };
  const homeGames = (state.history || []).filter((h) => h.home === state.club && h.season === state.season).length;
  const estHomeGames = Math.max(homeGames, Math.floor(rounds / 2));
  const weeklyWagesM = totalWages(state) / 1000;

  const fallbackStadium = +(estHomeGames * (1.2 + fac.stadium * 0.65)).toFixed(1);
  const fallbackPrize = +(
    (state.sponsor?.earnedTotal || 0) +
    rounds * (0.45 + (CLUBS[state.club]?.ovr ?? 74) * 0.012)
  ).toFixed(1);
  const fallbackWages = +(weeklyWagesM * rounds).toFixed(1);
  const fallbackUpgrades = +(fac.stadium * 0.8 + fac.training * 0.6 + rounds * 0.15).toFixed(1);

  const stadiumIncome = tracked ? Math.max(tracked.stadiumIncome, 0) : fallbackStadium;
  const transferSales = tracked ? Math.max(tracked.transferSales, 0) : 0;
  const prizeOtherIncome = tracked ? Math.max(tracked.prizeOtherIncome, 0) : fallbackPrize;
  const wagesPaid = tracked ? Math.max(tracked.wagesPaid, 0) : fallbackWages;
  const transferBuys = tracked ? Math.max(tracked.transferBuys, 0) : 0;
  const clubUpgradeOther = tracked ? Math.max(tracked.clubUpgradeOther, 0) : fallbackUpgrades;

  // For older saves where tracked might be zero at round > 0, blend sensible baseline
  const sInc = rounds > 0 && stadiumIncome === 0 ? fallbackStadium : stadiumIncome;
  const pInc = rounds > 0 && prizeOtherIncome === 0 ? fallbackPrize : prizeOtherIncome;
  const wExp = rounds > 0 && wagesPaid === 0 ? fallbackWages : wagesPaid;
  const uExp = rounds > 0 && clubUpgradeOther === 0 ? fallbackUpgrades : clubUpgradeOther;

  const totalIncome = +(sInc + transferSales + pInc).toFixed(1);
  const totalExpense = +(wExp + transferBuys + uExp).toFixed(1);

  return {
    stadiumIncome: +sInc.toFixed(1),
    transferSales: +transferSales.toFixed(1),
    prizeOtherIncome: +pInc.toFixed(1),
    totalIncome,
    wagesPaid: +wExp.toFixed(1),
    transferBuys: +transferBuys.toFixed(1),
    clubUpgradeOther: +uExp.toFixed(1),
    totalExpense,
    netBalance: +(totalIncome - totalExpense).toFixed(1),
  };
}

export function buildChampionsLeagueBracket(state: CareerState): TournamentBracket {
  const topClubs = [...CLUB_IDS]
    .sort((a, b) => (CLUBS[b]?.ovr ?? 70) - (CLUBS[a]?.ovr ?? 70))
    .slice(0, 16);

  if (!topClubs.includes(state.club)) {
    topClubs[15] = state.club;
  }

  const total = totalRounds(state.league);
  const progress = state.round / Math.max(1, total);

  const detScore = (seed: number, a: string, b: string) => {
    const ao = CLUBS[a]?.ovr ?? 78;
    const bo = CLUBS[b]?.ovr ?? 78;
    const h = Math.abs(Math.sin((seed + 1) * 12.9898 + state.season * 78.233)) * 10000;
    const r = h - Math.floor(h);
    const diff = (ao - bo) / 8 + (r - 0.5) * 1.4;
    const hs = Math.max(0, Math.min(4, Math.round(1.4 + diff * 0.7 + (r > 0.65 ? 1 : 0))));
    let as = Math.max(0, Math.min(4, Math.round(1.1 - diff * 0.65 + (r < 0.3 ? 1 : 0))));
    if (hs === as) as = Math.max(0, hs + (diff >= 0 ? -1 : 1));
    return { hs, as, winner: hs > as ? a : b };
  };

  const r16Played = progress >= 0.45;
  const qfPlayed = progress >= 0.68;
  const sfPlayed = progress >= 0.85;
  const finalPlayed = progress >= 0.98;

  const r16Pairs: Array<[string, string]> = Array.from({ length: 8 }, (_, i) => [
    topClubs[i],
    topClubs[15 - i],
  ]);

  const r16Matches: BracketMatch[] = r16Pairs.map(([h, a], i) => {
    if (!r16Played) {
      return { id: `ucl-r16-${i}`, stage: 'r16', homeId: h, awayId: a, played: false };
    }
    const sc = detScore(i + 10, h, a);
    return {
      id: `ucl-r16-${i}`,
      stage: 'r16',
      homeId: h,
      awayId: a,
      homeScore: sc.hs,
      awayScore: sc.as,
      played: true,
      winnerId: sc.winner,
    };
  });

  const qfMatches: BracketMatch[] = Array.from({ length: 4 }, (_, i) => {
    const h = r16Matches[i * 2].winnerId || null;
    const a = r16Matches[i * 2 + 1].winnerId || null;
    if (!qfPlayed || !h || !a) {
      return { id: `ucl-qf-${i}`, stage: 'qf', homeId: h, awayId: a, played: false };
    }
    const sc = detScore(i + 30, h, a);
    return {
      id: `ucl-qf-${i}`,
      stage: 'qf',
      homeId: h,
      awayId: a,
      homeScore: sc.hs,
      awayScore: sc.as,
      played: true,
      winnerId: sc.winner,
    };
  });

  const sfMatches: BracketMatch[] = Array.from({ length: 2 }, (_, i) => {
    const h = qfMatches[i * 2].winnerId || null;
    const a = qfMatches[i * 2 + 1].winnerId || null;
    if (!sfPlayed || !h || !a) {
      return { id: `ucl-sf-${i}`, stage: 'sf', homeId: h, awayId: a, played: false };
    }
    const sc = detScore(i + 50, h, a);
    return {
      id: `ucl-sf-${i}`,
      stage: 'sf',
      homeId: h,
      awayId: a,
      homeScore: sc.hs,
      awayScore: sc.as,
      played: true,
      winnerId: sc.winner,
    };
  });

  const fh = sfMatches[0].winnerId || null;
  const fa = sfMatches[1].winnerId || null;
  const fSc = finalPlayed && fh && fa ? detScore(99, fh, fa) : null;
  const finalMatch: BracketMatch = {
    id: 'ucl-final-0',
    stage: 'final',
    homeId: fh,
    awayId: fa,
    homeScore: fSc?.hs,
    awayScore: fSc?.as,
    played: Boolean(fSc),
    winnerId: fSc?.winner || null,
  };

  const rounds: BracketRound[] = [
    { stage: 'r16', label: '1/8 finału', matches: r16Matches },
    { stage: 'qf', label: 'Ćwierćfinały', matches: qfMatches },
    { stage: 'sf', label: 'Półfinały', matches: sfMatches },
    { stage: 'final', label: 'Finał', matches: [finalMatch] },
  ];

  return {
    title: `Liga Mistrzów UEFA · ${2025 + Math.max(1, state.season)}/${String((2026 + Math.max(1, state.season)) % 100).padStart(2, '0')}`,
    kind: 'club_cup',
    rounds,
    championId: finalMatch.winnerId || null,
  };
}

export function getPlayerExactValue(p: Player): number {
  return playerValue(p);
}
