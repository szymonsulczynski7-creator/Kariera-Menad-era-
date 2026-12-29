import { useEffect, useState } from 'react';

export const CACHE_KEY = 'fc27_media_cache';
export const API_BASE = 'https://www.thesportsdb.com/api/v1/json/123';

export interface SportsDbTeam {
  idTeam?: string | null;
  strTeam?: string | null;
  strTeamAlternate?: string | null;
  strSport?: string | null;
  strCountry?: string | null;
  strLeague?: string | null;
  strBadge?: string | null;
  strTeamBadge?: string | null;
}

export interface SportsDbPlayer {
  strPlayer?: string | null;
  strTeam?: string | null;
  strSport?: string | null;
  strPosition?: string | null;
  strNationality?: string | null;
  strCutout?: string | null;
  strThumb?: string | null;
}

export function stripDiacritics(input: string): string {
  return input
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .replace(/ø/g, 'o')
    .replace(/Ø/g, 'O')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .replace(/ß/g, 'ss')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/ð/g, 'd')
    .replace(/þ/g, 'th')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normKey(s: string): string {
  return stripDiacritics(s)
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CLUB_STOP_WORDS = new Set([
  'fc',
  'cf',
  'afc',
  'sc',
  'ac',
  'as',
  'rc',
  'fk',
  'sk',
  'nk',
  'sv',
  'tsg',
  'vfb',
  'ogc',
  'osc',
  'sco',
  'kv',
  'kaa',
  'rsc',
  'krc',
  'bsc',
  'bk',
  'if',
  'ff',
  'gf',
  'ob',
  'cd',
  'ud',
  'sd',
  'rcd',
  'ca',
  'us',
  'ss',
  'ssc',
  'fsv',
  'vfl',
  'estac',
  'raal',
  'gks',
  'scr',
  'wsg',
  'tsv',
  'de',
  'la',
  'del',
  'da',
  'do',
  'du',
  '1',
]);

export function coreClubName(s: string): string {
  const tokens = normKey(s).split(' ').filter(Boolean);
  const filtered = tokens.filter((t) => !CLUB_STOP_WORDS.has(t));
  return (filtered.length > 0 ? filtered : tokens).join(' ');
}

const NON_SENIOR_MENS_RE =
  /\b(women|woman|femenino|femenina|femminile|feminine|frauen|damen|ladies|vrouwen|kobiety|jong|u17|u18|u19|u20|u21|u23|ii|iii|castilla|juvenil|reserves|reserve|academy|youth|esports|futsal|beach)\b/;
const RESERVE_LETTER_SUFFIX_RE = /\s+(b|c)$/;

function isNonSeniorMensTeam(rawTeamName: string, rawLeagueName: string, queryNorm: string): boolean {
  const t = normKey(rawTeamName);
  const l = normKey(rawLeagueName);
  if (NON_SENIOR_MENS_RE.test(t) && !NON_SENIOR_MENS_RE.test(queryNorm)) return true;
  if (NON_SENIOR_MENS_RE.test(l)) return true;
  if (RESERVE_LETTER_SUFFIX_RE.test(t) && !RESERVE_LETTER_SUFFIX_RE.test(queryNorm)) return true;
  return false;
}

export const CLUB_ALIASES: Record<string, string[]> = {
  // Premier League
  Brighton: ['Brighton and Hove Albion', 'Brighton & Hove Albion', 'Brighton'],
  Bournemouth: ['Bournemouth', 'AFC Bournemouth'],
  'Manchester United': ['Manchester United', 'Man United', 'Man Utd'],
  'Manchester City': ['Manchester City', 'Man City'],
  'Tottenham Hotspur': ['Tottenham Hotspur', 'Tottenham'],
  'Newcastle United': ['Newcastle United', 'Newcastle'],
  'Ipswich Town': ['Ipswich Town', 'Ipswich'],
  'Wolverhampton Wanderers': ['Wolverhampton Wanderers', 'Wolves'],
  // La Liga
  'Real Madryt': ['Real Madrid'],
  'FC Barcelona': ['Barcelona', 'FC Barcelona'],
  'Atlético Madryt': ['Atletico Madrid'],
  'Real Betis': ['Real Betis', 'Betis'],
  'Celta Vigo': ['Celta Vigo', 'RC Celta', 'Celta de Vigo'],
  'Deportivo A Coruña': ['Deportivo de La Coruña', 'Deportivo A Coruña', 'RC Deportivo'],
  'Racing Santander': ['Racing Santander', 'Racing de Santander'],
  'Alavés': ['Deportivo Alaves', 'Alaves'],
  'Elche CF': ['Elche'],
  'Levante UD': ['Levante'],
  'Málaga CF': ['Malaga'],
  Espanyol: ['RCD Espanyol Barcelona', 'Espanyol'],
  // Serie A
  'Inter Mediolan': ['Inter Milan', 'Inter', 'FC Internazionale Milano'],
  'AS Roma': ['Roma', 'AS Roma'],
  Napoli: ['Napoli', 'SSC Napoli'],
  Como: ['Como', 'Como 1907'],
  Parma: ['Parma', 'Parma Calcio 1913'],
  // Bundesliga
  'Bayern Monachium': ['Bayern Munich', 'FC Bayern Munich', 'Bayern Munchen'],
  'Bayer Leverkusen': ['Bayer Leverkusen', 'Bayer 04 Leverkusen'],
  'Borussia Mönchengladbach': [
    'Borussia Monchengladbach',
    'Monchengladbach',
    "Borussia M'gladbach",
  ],
  'RB Lipsk': ['RB Leipzig'],
  'Werder Brema': ['Werder Bremen'],
  'Hamburger SV': ['Hamburger SV', 'Hamburg', 'HSV'],
  '1. FC Köln': ['FC Koln', 'Koln'],
  '1. FSV Mainz 05': ['Mainz 05', 'Mainz', 'FSV Mainz 05'],
  'FC Augsburg': ['Augsburg', 'FC Augsburg'],
  'Schalke 04': ['Schalke 04', 'Schalke'],
  'SC Paderborn': ['SC Paderborn', 'Paderborn', 'SC Paderborn 07'],
  // Ligue 1
  PSG: ['Paris Saint-Germain', 'Paris SG', 'PSG'],
  'Olympique Marsylia': ['Marseille', 'Olympique de Marseille', 'Olympique Marseille'],
  'Olympique Lyon': ['Lyon', 'Olympique Lyonnais'],
  'Lille OSC': ['Lille', 'LOSC Lille'],
  'OGC Nice': ['Nice', 'OGC Nice'],
  'Stade Rennais': ['Rennes', 'Stade Rennais'],
  'Stade Brestois': ['Brest', 'Stade Brestois'],
  'RC Strasbourg': ['Strasbourg', 'RC Strasbourg', 'RC Strasbourg Alsace'],
  'Toulouse FC': ['Toulouse', 'Toulouse FC'],
  Auxerre: ['Auxerre', 'AJ Auxerre'],
  'ESTAC Troyes': ['Troyes', 'ESTAC Troyes'],
  // Eredivisie
  'Ajax Amsterdam': ['Ajax', 'AFC Ajax'],
  'PSV Eindhoven': ['PSV Eindhoven', 'PSV'],
  Feyenoord: ['Feyenoord', 'Feyenoord Rotterdam'],
  'NEC Nijmegen': ['NEC Nijmegen', 'NEC'],
  'SC Cambuur': ['Cambuur', 'SC Cambuur'],
  // Liga Portugal
  'Sporting CP': ['Sporting Lisbon', 'Sporting CP'],
  Benfica: ['Benfica', 'SL Benfica'],
  'Vitória Guimarães': ['Vitoria Guimaraes', 'Vitoria de Guimaraes', 'Vitoria SC'],
  'Estoril Praia': ['Estoril', 'Estoril Praia'],
  'CD Nacional': ['Nacional', 'CD Nacional', 'Nacional da Madeira'],
  'Santa Clara': ['Santa Clara', 'CD Santa Clara'],
  'Estrela Amadora': ['Estrela da Amadora', 'Estrela Amadora'],
  'Académico Viseu': ['Academico de Viseu', 'Academico Viseu'],
  // Jupiler Pro League
  'Royal Antwerp': ['Antwerp', 'Royal Antwerp'],
  'Sporting Charleroi': ['Charleroi', 'Sporting Charleroi'],
  'Union Saint-Gilloise': ['Union SG', 'Union Saint-Gilloise', 'Royale Union Saint-Gilloise'],
  'Standard Liège': ['Standard Liege'],
  'OH Leuven': ['OH Leuven', 'Oud-Heverlee Leuven'],
  'Sint-Truiden': ['Sint-Truiden', 'STVV', 'Sint-Truidense'],
  'RAAL La Louvière': ['RAAL La Louviere', 'La Louviere'],
  'KV Mechelen': ['Mechelen', 'KV Mechelen'],
  Westerlo: ['Westerlo', 'KVC Westerlo'],
  // Super Lig
  Amedspor: ['Amed', 'Amedspor'],
  'İstanbul Başakşehir': ['Istanbul Basaksehir', 'Basaksehir'],
  'Çaykur Rizespor': ['Caykur Rizespor', 'Rizespor'],
  Erzurumspor: ['Erzurumspor', 'Erzurumspor FK', 'BB Erzurumspor'],
  'Gaziantep FK': ['Gaziantep FK', 'Gaziantep'],
  // Chance Liga
  'Sparta Praga': ['Sparta Prague'],
  'Slavia Praga': ['Slavia Prague'],
  'Viktoria Pilzno': ['Viktoria Plzen'],
  'Baník Ostrawa': ['Banik Ostrava'],
  'Sigma Ołomuniec': ['Sigma Olomouc'],
  'Slovan Liberec': ['Slovan Liberec', 'FC Slovan Liberec'],
  'Hradec Králové': ['Hradec Kralove', 'FC Hradec Kralove'],
  Pardubice: ['Pardubice', 'FK Pardubice'],
  // Scotland
  'Heart of Midlothian': ['Hearts', 'Heart of Midlothian'],
  'Dundee FC': ['Dundee', 'Dundee FC'],
  'St Mirren': ['St Mirren', 'St. Mirren'],
  'St Johnstone': ['St Johnstone', 'St. Johnstone'],
  // Austria
  'Rapid Wiedeń': ['Rapid Wien', 'Rapid Vienna'],
  'Austria Wiedeń': ['Austria Wien', 'Austria Vienna'],
  'RB Salzburg': ['Red Bull Salzburg', 'RB Salzburg'],
  LASK: ['LASK', 'LASK Linz'],
  'Wolfsberger AC': ['Wolfsberger AC', 'Wolfsberg', 'WAC'],
  'Grazer AK': ['Grazer AK', 'GAK', 'Grazer AK 1902'],
  'SCR Altach': ['Altach', 'SCR Altach', 'Rheindorf Altach'],
  // Switzerland
  'BSC Young Boys': ['Young Boys', 'BSC Young Boys'],
  'Grasshopper Club Zürich': ['Grasshoppers', 'Grasshopper Club Zurich'],
  // Denmark
  'FC Kopenhaga': ['FC Copenhagen', 'Copenhagen'],
  'Aarhus GF': ['AGF Aarhus', 'AGF', 'Aarhus GF'],
  Sønderjyske: ['Sonderjyske', 'SonderjyskE'],
  // Poland
  'Legia Warszawa': ['Legia Warsaw', 'Legia Warszawa'],
  Cracovia: ['Cracovia', 'Cracovia Krakow', 'KS Cracovia'],
};

const LEAGUE_COUNTRY_EN: Record<string, string[]> = {
  Anglia: ['england', 'english'],
  Hiszpania: ['spain', 'spanish'],
  Włochy: ['italy', 'italian'],
  Niemcy: ['germany', 'german'],
  Francja: ['france', 'french', 'monaco'],
  Holandia: ['netherlands', 'dutch', 'holland'],
  Portugalia: ['portugal', 'portuguese'],
  Belgia: ['belgium', 'belgian'],
  Turcja: ['turkey', 'turkish', 'turkiye'],
  Czechy: ['czech', 'czechia'],
  Szkocja: ['scotland', 'scottish'],
  Austria: ['austria', 'austrian'],
  Szwajcaria: ['switzerland', 'swiss', 'liechtenstein'],
  Dania: ['denmark', 'danish'],
  Polska: ['poland', 'polish'],
};

export const LEAGUE_SPORTSDB_MAP: Record<string, string> = {
  'Premier League': 'English Premier League',
  'La Liga': 'Spanish La Liga',
  'Serie A': 'Italian Serie A',
  Bundesliga: 'German Bundesliga',
  'Ligue 1': 'French Ligue 1',
  Eredivisie: 'Dutch Eredivisie',
  'Liga Portugal': 'Portuguese Primeira Liga',
  'Jupiler Pro League': 'Belgian Pro League',
  'Süper Lig': 'Turkish Super Lig',
  'Chance Liga': 'Czech First League',
  'Scottish Premiership': 'Scottish Premiership',
  'Admiral Bundesliga': 'Austrian Bundesliga',
  'Super League': 'Swiss Super League',
  Superliga: 'Danish Superliga',
  'PKO BP Ekstraklasa': 'Polish Ekstraklasa',
};

export function getTargetNames(clubName: string): string[] {
  const aliases = CLUB_ALIASES[clubName] || [];
  const all = [clubName, ...aliases];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of all) {
    const n = normKey(name);
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

function scoreClubNameMatch(
  candidateTeam: string,
  candidateAlt: string,
  targetNorms: string[]
): number {
  const tNorm = normKey(candidateTeam);
  const tCore = coreClubName(candidateTeam);
  const altList = candidateAlt
    .split(/[,;/|]/)
    .map((x) => normKey(x))
    .filter(Boolean);
  const altCores = altList.map((x) => coreClubName(x)).filter((x) => x.length >= 3);

  let best = 0;

  for (const target of targetNorms) {
    const targetCore = coreClubName(target);
    if (tNorm === target) {
      best = Math.max(best, 220);
    } else if (altList.includes(target)) {
      best = Math.max(best, 190);
    } else if (targetCore.length >= 3 && tCore === targetCore) {
      best = Math.max(best, 175);
    } else if (targetCore.length >= 3 && altCores.includes(targetCore)) {
      best = Math.max(best, 155);
    } else if (targetCore.length >= 4 && tCore.length >= 4) {
      const aTokens = tCore.split(' ').sort().join(' ');
      const bTokens = targetCore.split(' ').sort().join(' ');
      if (aTokens === bTokens) {
        best = Math.max(best, 145);
      }
    }
  }

  return best;
}

export function pickBestTeamRecord(
  teams: SportsDbTeam[],
  clubName: string,
  leagueCountry?: string
): { badge: string; idTeam: string } {
  const targetNorms = getTargetNames(clubName);
  const primaryQueryNorm = targetNorms[0] || '';
  const countryHints = leagueCountry ? LEAGUE_COUNTRY_EN[leagueCountry] || [] : [];

  let bestScore = 0;
  let bestUrl = '';
  let bestId = '';

  for (const t of teams) {
    if (t.strSport && t.strSport !== 'Soccer') continue;
    const badge = (t.strTeamBadge || t.strBadge || '').trim();
    if (!badge) continue;

    if (isNonSeniorMensTeam(t.strTeam || '', t.strLeague || '', primaryQueryNorm)) {
      continue;
    }

    const tCountry = normKey(t.strCountry || '');
    const tLeague = normKey(t.strLeague || '');
    if (countryHints.length > 0 && tCountry) {
      const countryOk = countryHints.some((h) => tCountry.includes(h));
      if (!countryOk) continue;
    }

    const nameScore = scoreClubNameMatch(
      t.strTeam || '',
      t.strTeamAlternate || '',
      targetNorms
    );
    if (nameScore < 140) continue;

    let score = nameScore;
    if (countryHints.length > 0) {
      if (countryHints.some((h) => tCountry.includes(h) || tLeague.includes(h))) {
        score += 30;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestUrl = badge;
      bestId = (t.idTeam || '').trim();
    }
  }

  return { badge: bestUrl, idTeam: bestId };
}

export function pickBestTeamMatch(
  teams: SportsDbTeam[],
  clubName: string,
  leagueCountry?: string
): string {
  return pickBestTeamRecord(teams, clubName, leagueCountry).badge;
}

export function scorePlayerNameMatch(candidateName: string, playerName: string): number {
  const pNorm = normKey(playerName);
  const cNorm = normKey(candidateName);
  if (!pNorm || !cNorm) return 0;

  if (cNorm === pNorm) return 200;

  const pTokens = pNorm.split(' ').filter(Boolean);
  const cTokens = cNorm.split(' ').filter(Boolean);

  if (pTokens.length >= 2 && pTokens.length === cTokens.length) {
    const pSorted = [...pTokens].sort().join(' ');
    const cSorted = [...cTokens].sort().join(' ');
    if (pSorted === cSorted) return 185;
  }

  if (
    pTokens.length >= 2 &&
    cTokens.length >= 2 &&
    pTokens[0] === cTokens[0] &&
    pTokens[pTokens.length - 1] === cTokens[cTokens.length - 1]
  ) {
    return 145;
  }

  if (pTokens.length >= 2 && cTokens.length > pTokens.length) {
    let idx = 0;
    for (const tok of cTokens) {
      if (tok === pTokens[idx]) idx++;
      if (idx === pTokens.length) return 125;
    }
  }

  return 0;
}

export function pickBestPlayerMatch(
  players: SportsDbPlayer[],
  playerName: string,
  clubName?: string
): string {
  const soccer = players.filter(
    (p) =>
      (!p.strSport || p.strSport === 'Soccer') &&
      p.strPosition !== 'Manager' &&
      p.strPosition !== 'Coach' &&
      (p.strCutout || p.strThumb)
  );
  if (soccer.length === 0) return '';

  const cNorms = clubName ? getTargetNames(clubName).map((n) => coreClubName(n)) : [];

  let bestScore = 0;
  let bestUrl = '';

  for (const p of soccer) {
    const nameScore = scorePlayerNameMatch(p.strPlayer || '', playerName);
    if (nameScore === 0) continue;

    let score = nameScore;
    const candidateTeamCore = coreClubName(p.strTeam || '');
    if (
      cNorms.length > 0 &&
      candidateTeamCore &&
      cNorms.some((c) => c.length >= 3 && (candidateTeamCore === c || candidateTeamCore.includes(c)))
    ) {
      score += 45;
    }

    if (p.strCutout) score += 20;

    if (score > bestScore) {
      bestScore = score;
      bestUrl = (p.strCutout || p.strThumb || '').trim();
    }
  }

  return bestUrl;
}

const WIKI_FOOTBALL_RE =
  /\b(football|footballer|soccer|goalkeeper|midfielder|defender|striker|winger|forward|full-back|centre-back|wing-back|piłkarz|pilkarz|bramkarz|obrońca|obronca|pomocnik|napastnik)\b/i;
const WIKI_NON_PERSON_DESC_RE =
  /\b(football club|sports club|association football season|season of|award|trophy|tournament|competition|stadion|stadium|lista w projekcie|wikimedia)\b/i;

export interface WikiQueryPage {
  title?: string;
  description?: string;
  extract?: string;
  thumbnail?: { source?: string };
  missing?: unknown;
}

interface WikiQueryResponse {
  query?: {
    pages?: Record<string, WikiQueryPage>;
  };
}

export function scoreWikiPlayerPage(
  page: WikiQueryPage,
  playerName: string,
  clubName?: string
): number {
  if (page.missing !== undefined || !page.thumbnail?.source) return 0;
  const desc = page.description || '';
  if (WIKI_NON_PERSON_DESC_RE.test(desc)) return 0;

  const bio = `${desc} ${page.extract || ''}`;
  if (!WIKI_FOOTBALL_RE.test(bio)) return 0;

  const cleanTitle = (page.title || '').replace(/\([^)]*\)/g, '').trim();
  const nameScore = scorePlayerNameMatch(cleanTitle, playerName);
  if (nameScore < 140) return 0;

  let score = nameScore;
  if (clubName) {
    const core = coreClubName(CLUB_ALIASES[clubName]?.[0] || clubName);
    if (core.length >= 3 && normKey(bio).includes(core)) {
      score += 40;
    }
  }
  return score;
}

export async function queryWikiBatchPages(
  lang: 'en' | 'pl',
  titles: string[],
  withExtract = true
): Promise<{ ok: boolean; pages: WikiQueryPage[] }> {
  if (titles.length === 0) return { ok: true, pages: [] };
  const props = withExtract ? 'pageimages|description|extracts' : 'pageimages|description';
  const extra = withExtract ? '&exintro=1&explaintext=1&exchars=220' : '';
  const url =
    `https://${lang}.wikipedia.org/w/api.php?action=query` +
    `&titles=${encodeURIComponent(titles.join('|'))}` +
    `&redirects=1&prop=${props}${extra}&pithumbsize=240&format=json&origin=*`;
  try {
    const res = await fetch(url);
    if (!res.ok) return { ok: false, pages: [] };
    const text = await res.text();
    if (!text.trim().startsWith('{')) return { ok: false, pages: [] };
    const data = JSON.parse(text) as WikiQueryResponse;
    return { ok: true, pages: Object.values(data.query?.pages || {}) };
  } catch {
    return { ok: false, pages: [] };
  }
}

export const JSDELIVR_LOGOS_INDEX_URL =
  'https://data.jsdelivr.com/v1/packages/gh/luukhopman/football-logos@master?structure=flat';
export const JSDELIVR_LOGOS_CDN =
  'https://cdn.jsdelivr.net/gh/luukhopman/football-logos@master';

export const LEAGUE_LOGO_FOLDER_MAP: Record<string, string> = {
  'Premier League': 'England - Premier League',
  'La Liga': 'Spain - LaLiga',
  'Serie A': 'Italy - Serie A',
  Bundesliga: 'Germany - Bundesliga',
  'Ligue 1': 'France - Ligue 1',
  Eredivisie: 'Netherlands - Eredivisie',
  'Liga Portugal': 'Portugal - Liga Portugal',
  'Jupiler Pro League': 'Belgium - Jupiler Pro League',
  'Süper Lig': 'Türkiye - Süper Lig',
  'Chance Liga': 'Czech Republic - Chance Liga',
  'Scottish Premiership': 'Scotland - Scottish Premiership',
  'Admiral Bundesliga': 'Austria - Bundesliga',
  'Super League': 'Switzerland - Super League',
  Superliga: 'Denmark - Superliga',
  'PKO BP Ekstraklasa': 'Poland - PKO BP Ekstraklasa',
};

const WIKI_CLUB_TITLES: Record<string, string> = {
  'Coventry City': 'Coventry City F.C.',
  'Hull City': 'Hull City A.F.C.',
  'Deportivo A Coruña': 'Deportivo de La Coruña',
  'Málaga CF': 'Málaga CF',
  'Racing Santander': 'Racing de Santander',
  'SV Elversberg': 'SV Elversberg',
  'SC Paderborn': 'SC Paderborn 07',
  'Le Mans': 'Le Mans FC',
  'ADO Den Haag': 'ADO Den Haag',
  'Académico Viseu': 'Académico de Viseu F.C.',
  'SK Beveren': 'S.K. Beveren',
  'Lommel SK': 'Lommel S.K.',
  Amedspor: 'Amed S.K.',
  'Çorum FK': 'Çorum F.K.',
  Erzurumspor: 'Erzurumspor F.K.',
  'Artis Brno': 'SK Artis Brno',
  'FC Vaduz': 'FC Vaduz',
  'Wieczysta Kraków': 'Wieczysta Kraków',
};

const EXTRA_LOGO_NOISE_TOKENS = new Set([
  '29',
  'bc',
  'cfc',
  'acf',
  'calcio',
  'jk',
  'vv',
  'vk',
  'tv',
  'gd',
  'balompie',
  'ankara',
  'rotterdam',
  'enschede',
  'prague',
  'sfk',
  'rfc',
]);

function extraCoreClubName(s: string): string {
  const base = coreClubName(s);
  const tokens = base
    .split(' ')
    .filter((t) => t && !/^(18|19|20)\d{2}$/.test(t) && !EXTRA_LOGO_NOISE_TOKENS.has(t));
  return tokens.join(' ') || base;
}

interface CdnLogoEntry {
  path: string;
  name: string;
}

let cdnLogosByFolder: Map<string, CdnLogoEntry[]> | null = null;
let cdnLogosPromise: Promise<Map<string, CdnLogoEntry[]> | null> | null = null;

async function loadCdnLogosIndex(): Promise<Map<string, CdnLogoEntry[]> | null> {
  if (cdnLogosByFolder) return cdnLogosByFolder;
  if (cdnLogosPromise) return cdnLogosPromise;

  cdnLogosPromise = (async () => {
    try {
      const res = await fetch(JSDELIVR_LOGOS_INDEX_URL, { mode: 'cors' });
      if (!res.ok) return null;
      const data = (await res.json()) as { files?: Array<{ name?: string }> };
      const allFiles = (data.files || [])
        .map((f) => f.name || '')
        .filter(
          (n) =>
            /\.(png|svg|webp)$/i.test(n) &&
            (n.startsWith('/logos/') || n.startsWith('/history/'))
        );

      // Prefer newest logos first: /logos/ first, then /history/ sorted descending by season
      const ordered = [
        ...allFiles.filter((f) => f.startsWith('/logos/')),
        ...allFiles.filter((f) => f.startsWith('/history/')).sort().reverse(),
      ];

      const map = new Map<string, CdnLogoEntry[]>();
      for (const p of ordered) {
        const parts = p.split('/');
        const folder = parts[1] === 'logos' ? parts[2] : parts[3];
        const fname = parts[parts.length - 1].replace(/\.(png|svg|webp)$/i, '');
        if (!folder || !fname) continue;
        let list = map.get(folder);
        if (!list) {
          list = [];
          map.set(folder, list);
        }
        list.push({ path: p, name: fname });
      }
      cdnLogosByFolder = map;
      return map;
    } catch {
      return null;
    } finally {
      cdnLogosPromise = null;
    }
  })();

  return cdnLogosPromise;
}

function buildCdnLogoUrl(repoPath: string): string {
  return (
    JSDELIVR_LOGOS_CDN +
    repoPath
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/')
  );
}

export async function fetchCdnLeagueBadges(
  leagueName: string,
  clubNames: string[]
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const folder = LEAGUE_LOGO_FOLDER_MAP[leagueName];
  if (!folder || clubNames.length === 0) return result;

  const index = await loadCdnLogosIndex();
  const entries = index?.get(folder) || [];
  if (entries.length === 0) return result;

  for (const clubName of clubNames) {
    const targets = getTargetNames(clubName);
    const tCores = targets.map((t) => coreClubName(t));
    const tExtra = targets.map((t) => extraCoreClubName(t));

    // Strict 3-tier priority so e.g. FC Barcelona never collides with Espanyol
    const hit =
      entries.find((e) => targets.includes(normKey(e.name))) ||
      entries.find((e) => {
        const ec = coreClubName(e.name);
        return ec.length >= 3 && tCores.includes(ec);
      }) ||
      entries.find((e) => {
        const ee = extraCoreClubName(e.name);
        return ee.length >= 3 && tExtra.includes(ee);
      });

    if (hit) {
      result[normKey(clubName)] = buildCdnLogoUrl(hit.path);
    }
  }

  return result;
}

function extractInfoboxCrestFile(wikitext: string): string | null {
  if (!wikitext) return null;
  const ibStart = wikitext.search(
    /\{\{\s*(?:Infobox football club|Infobox sports club|Klub piłkarski infobox|Infobox - fotbalový klub|Ficha de equipo de fútbol|Infobox Fußballklub|Infobox)/i
  );
  const block = ibStart >= 0 ? wikitext.slice(ibStart, ibStart + 2800) : wikitext;
  const patterns = [
    /\|\s*(?:logo|crest|emblem|badge|herb|image_logo|znak|escudo|wappen)\s*=\s*(?:<!--[\s\S]*?-->\s*)?(?:\[\[)?(?:File:|Plik:|Image:|Archivo:|Soubor:|Datei:)?([^\n|{}\]]+)/i,
    /\|\s*(?:image|grafika|obrázek|imagen)\s*=\s*(?:<!--[\s\S]*?-->\s*)?(?:\[\[)?(?:File:|Plik:|Image:|Archivo:|Soubor:|Datei:)?([^\n|{}\]]+)/i,
  ];
  for (const re of patterns) {
    const m = block.match(re);
    if (!m) continue;
    const file = m[1].replace(/<!--[\s\S]*?-->/g, '').trim();
    if (!file || /^(none|no image|missing)/i.test(file)) continue;
    if (!/\.(svg|png|jpe?g|webp|gif)$/i.test(file)) continue;
    return file.replace(/^(?:File:|Plik:|Image:|Archivo:|Soubor:|Datei:)/i, '').trim();
  }
  return null;
}

interface WikiRevisionResponse {
  query?: {
    normalized?: Array<{ from: string; to: string }>;
    redirects?: Array<{ from: string; to: string }>;
    pages?: Record<
      string,
      {
        title?: string;
        missing?: unknown;
        revisions?: Array<{ slots?: { main?: { '*': string } } }>;
      }
    >;
  };
}

interface WikiImageInfoResponse {
  query?: {
    normalized?: Array<{ from: string; to: string }>;
    redirects?: Array<{ from: string; to: string }>;
    pages?: Record<
      string,
      {
        title?: string;
        missing?: unknown;
        imageinfo?: Array<{ thumburl?: string; url?: string }>;
      }
    >;
  };
}

async function fetchWikiJsonWithRetry<T>(url: string): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url);
      if (res.status === 429) {
        const retryHdr = Number(res.headers.get('retry-after') || 0);
        const waitMs =
          retryHdr > 0 && retryHdr <= 25
            ? retryHdr * 1000
            : 3500 * (attempt + 1);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      if (!res.ok) return null;
      const text = await res.text();
      if (!text.trim().startsWith('{')) {
        await new Promise((r) => setTimeout(r, 3500 * (attempt + 1)));
        continue;
      }
      return JSON.parse(text) as T;
    } catch {
      return null;
    }
  }
  return null;
}

async function fetchWikiCrestsForLang(
  lang: 'en' | 'pl',
  clubNames: string[],
  out: Record<string, string>
): Promise<void> {
  if (clubNames.length === 0) return;

  for (let i = 0; i < clubNames.length; i += 20) {
    const chunk = clubNames.slice(i, i + 20);
    // Map query title -> clubName
    const queryTitleToClub = new Map<string, string>();
    const titles: string[] = [];

    for (const name of chunk) {
      const preferred = WIKI_CLUB_TITLES[name] || CLUB_ALIASES[name]?.[0] || name;
      const list =
        lang === 'en' && !WIKI_CLUB_TITLES[name]
          ? [preferred, `${preferred} F.C.`, `${preferred} FC`]
          : [preferred];
      for (const t of list) {
        if (!queryTitleToClub.has(t)) {
          queryTitleToClub.set(t, name);
          titles.push(t);
        }
      }
    }

    const revUrl =
      `https://${lang}.wikipedia.org/w/api.php?action=query` +
      `&titles=${encodeURIComponent(titles.join('|'))}` +
      `&prop=revisions&rvprop=content&rvslots=main&rvsection=0&redirects=1&format=json&origin=*`;
    const revData = await fetchWikiJsonWithRetry<WikiRevisionResponse>(revUrl);
    if (!revData) continue;

    // Build canonical reverse mapping: finalTitle -> originalQueryTitle
    const aliasBack = new Map<string, string[]>();
    const pushBack = (to: string, from: string) => {
      const arr = aliasBack.get(to) || [];
      arr.push(from);
      aliasBack.set(to, arr);
    };
    for (const n of revData.query?.normalized || []) pushBack(n.to, n.from);
    for (const r of revData.query?.redirects || []) pushBack(r.to, r.from);

    const resolveOriginClub = (finalTitle: string): string | null => {
      const visited = new Set<string>();
      const stack = [finalTitle];
      while (stack.length > 0) {
        const cur = stack.pop()!;
        if (visited.has(cur)) continue;
        visited.add(cur);
        if (queryTitleToClub.has(cur)) return queryTitleToClub.get(cur)!;
        for (const prev of aliasBack.get(cur) || []) stack.push(prev);
      }
      return null;
    };

    const fileToClubs = new Map<string, string[]>();
    const fileTitles: string[] = [];

    for (const page of Object.values(revData.query?.pages || {})) {
      if (page.missing !== undefined || !page.title) continue;
      const wt = page.revisions?.[0]?.slots?.main?.['*'] || '';
      const file = extractInfoboxCrestFile(wt);
      if (!file) continue;

      let clubName = resolveOriginClub(page.title);
      if (!clubName) {
        const pCore = coreClubName(page.title);
        clubName =
          chunk.find((cn) =>
            getTargetNames(cn).some((tn) => coreClubName(tn) === pCore)
          ) || null;
      }
      if (!clubName || out[normKey(clubName)]) continue;

      const fileKey = `File:${file.replace(/_/g, ' ')}`;
      const existing = fileToClubs.get(fileKey) || [];
      if (!existing.includes(clubName)) {
        existing.push(clubName);
        fileToClubs.set(fileKey, existing);
        if (existing.length === 1) fileTitles.push(`File:${file}`);
      }
    }

    if (fileTitles.length === 0) continue;

    const infoUrl =
      `https://${lang}.wikipedia.org/w/api.php?action=query` +
      `&titles=${encodeURIComponent(fileTitles.join('|'))}` +
      `&prop=imageinfo&iiprop=url&iiurlwidth=240&format=json&origin=*`;
    const infoData = await fetchWikiJsonWithRetry<WikiImageInfoResponse>(infoUrl);
    if (!infoData) continue;

    const imgBack = new Map<string, string>();
    for (const n of infoData.query?.normalized || []) imgBack.set(n.to, n.from);
    for (const r of infoData.query?.redirects || []) imgBack.set(r.to, r.from);

    for (const page of Object.values(infoData.query?.pages || {})) {
      if (page.missing !== undefined || !page.title) continue;
      const imgUrl = page.imageinfo?.[0]?.thumburl || page.imageinfo?.[0]?.url || '';
      if (!imgUrl) continue;

      let lookupKey = page.title.replace(/_/g, ' ');
      let clubs = fileToClubs.get(lookupKey);
      if (!clubs) {
        const prev = imgBack.get(page.title);
        if (prev) {
          lookupKey = prev.replace(/_/g, ' ');
          clubs = fileToClubs.get(lookupKey);
        }
      }
      if (!clubs) {
        // Match normalized filename case-insensitively
        const normT = normKey(page.title);
        for (const [k, v] of fileToClubs.entries()) {
          if (normKey(k) === normT) {
            clubs = v;
            break;
          }
        }
      }
      if (!clubs) continue;
      for (const cn of clubs) {
        out[normKey(cn)] = imgUrl;
      }
    }
  }
}

export async function fetchWikipediaClubBadgesBatch(
  clubNames: string[]
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (clubNames.length === 0) return out;

  await fetchWikiCrestsForLang('en', clubNames, out);

  const stillMissing = clubNames.filter((n) => !out[normKey(n)]);
  if (stillMissing.length > 0) {
    await fetchWikiCrestsForLang('pl', stillMissing, out);
  }

  return out;
}

export async function fetchWikipediaClubBadgeFallback(clubName: string): Promise<string> {
  const map = await fetchWikipediaClubBadgesBatch([clubName]);
  return map[normKey(clubName)] || '';
}

export async function safeFetchJson<T>(
  url: string
): Promise<
  | { status: 'ok'; data: T }
  | { status: 'rate_limited'; retryAfterSec?: number }
  | { status: 'error' }
> {
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (res.status === 429) {
      const hdr = Number(res.headers.get('retry-after') || 0);
      return {
        status: 'rate_limited',
        retryAfterSec: Number.isFinite(hdr) && hdr > 0 ? hdr : undefined,
      };
    }
    if (!res.ok) return { status: 'error' };
    const text = await res.text();
    if (!text.trim().startsWith('{')) {
      if (text.includes('1015') || text.toLowerCase().includes('cloudflare')) {
        return { status: 'rate_limited' };
      }
      return { status: 'error' };
    }
    return { status: 'ok', data: JSON.parse(text) as T };
  } catch {
    return { status: 'error' };
  }
}

// ---------- Data-Pack-Backed Reactive Media Lookup Store ----------

type Listener = () => void;
const clubListeners = new Map<string, Set<Listener>>();
const playerListeners = new Map<string, Set<Listener>>();

let packClubMap: Record<string, string> = {};
let packPlayerMap: Record<string, string> = {};
const brokenClubKeys = new Set<string>();
const brokenPlayerKeys = new Set<string>();

function readLocalMediaMirror(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      v?: number;
      mode?: string;
      clubs?: Record<string, string>;
      players?: Record<string, string>;
    };
    if (parsed?.mode !== 'datapacks') return;
    if (parsed.clubs && typeof parsed.clubs === 'object') {
      packClubMap = { ...parsed.clubs };
    }
    if (parsed.players && typeof parsed.players === 'object') {
      packPlayerMap = { ...parsed.players };
    }
  } catch {
    // Ignore storage read errors
  }
}

readLocalMediaMirror();

export function syncMediaLookupMaps(
  clubs: Record<string, string>,
  players: Record<string, string>
): void {
  packClubMap = { ...clubs };
  packPlayerMap = { ...players };
  brokenClubKeys.clear();
  brokenPlayerKeys.clear();

  clubListeners.forEach((set) => set.forEach((fn) => fn()));
  playerListeners.forEach((set) => set.forEach((fn) => fn()));
}

export function getCachedClubBadge(clubName: string): string | undefined {
  const k = normKey(clubName);
  if (!k || brokenClubKeys.has(k)) return undefined;
  return packClubMap[k] || undefined;
}

export function getCachedPlayerPhoto(playerName: string): string | undefined {
  const k = normKey(playerName);
  if (!k || brokenPlayerKeys.has(k)) return undefined;
  return packPlayerMap[k] || undefined;
}

export function markClubBadgeBroken(clubName: string): void {
  const k = normKey(clubName);
  if (!k) return;
  brokenClubKeys.add(k);
  clubListeners.get(k)?.forEach((fn) => fn());
}

export function markPlayerPhotoBroken(playerName: string): void {
  const k = normKey(playerName);
  if (!k) return;
  brokenPlayerKeys.add(k);
  playerListeners.get(k)?.forEach((fn) => fn());
}

export function prefetchLeagueBadges(
  _leagueName: string,
  _clubNames: string[],
  _leagueCountry?: string
): void {
  // No-op: Badges and faces are explicitly fetched via user-controlled Data Packs
}

export function useClubBadge(
  clubName?: string,
  _leagueCountry?: string,
  enabled = true
): string | null {
  const key = clubName ? normKey(clubName) : '';
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!key) return;
    let set = clubListeners.get(key);
    if (!set) {
      set = new Set();
      clubListeners.set(key, set);
    }
    const listener = () => setTick((t) => t + 1);
    set.add(listener);
    return () => {
      set?.delete(listener);
    };
  }, [key]);

  if (!enabled || !key || brokenClubKeys.has(key)) return null;
  return packClubMap[key] || null;
}

export function usePlayerPhoto(
  playerName?: string,
  _clubName?: string,
  enabled = true,
  _highPriority = false
): string | null {
  const key = playerName ? normKey(playerName) : '';
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!key) return;
    let set = playerListeners.get(key);
    if (!set) {
      set = new Set();
      playerListeners.set(key, set);
    }
    const listener = () => setTick((t) => t + 1);
    set.add(listener);
    return () => {
      set?.delete(listener);
    };
  }, [key]);

  if (!enabled || !key || brokenPlayerKeys.has(key)) return null;
  return packPlayerMap[key] || null;
}
