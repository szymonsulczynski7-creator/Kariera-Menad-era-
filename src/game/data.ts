import { ADMIRAL_BUNDESLIGA_SQUADS } from './squads/admiral_bundesliga';
import { BUNDESLIGA_SQUADS } from './squads/bundesliga';
import { CHANCE_LIGA_SQUADS } from './squads/chance_liga';
import { EKSTRAKLASA_SQUADS } from './squads/ekstraklasa';
import { EREDIVISIE_SQUADS } from './squads/eredivisie';
import { JUPILER_PRO_LEAGUE_SQUADS } from './squads/jupiler_pro_league';
import { LA_LIGA_SQUADS } from './squads/la_liga';
import { LIGA_PORTUGAL_SQUADS } from './squads/liga_portugal';
import { LIGUE_1_SQUADS } from './squads/ligue_1';
import { PREMIER_LEAGUE_SQUADS } from './squads/premier_league';
import { SCOTTISH_PREMIERSHIP_SQUADS } from './squads/scottish_premiership';
import { SERIE_A_SQUADS } from './squads/serie_a';
import { SUPER_LEAGUE_SQUADS } from './squads/super_league';
import { SUPER_LIG_SQUADS } from './squads/super_lig';
import { SUPERLIGA_SQUADS } from './squads/superliga';
import type {
  ClubInfo,
  FormKey,
  LeagueDef,
  LineInstructions,
  Player,
  Position,
  PresetStyle,
  SetPieceKey,
  TackleMode,
  TrainingKey,
} from './types';

type RawLeague = [string, string, string, string];

const RAW_LEAGUES: RawLeague[] = [
  [
    'Premier League',
    'Anglia',
    '5,1,1,3,0',
    'Arsenal,85,175,e01,fff;Aston Villa,81,80,7a003c,95bfe5;Bournemouth,78,60,da291c,000;Brentford,78,58,d20000,fff;Brighton,79,70,0057b8,fff;Chelsea,83,165,034694,fff;Crystal Palace,79,62,1b458f,c4122e;Everton,77,55,039,fff;Fulham,77,55,fff,000;Ipswich Town,74,48,0054a6,fff;Liverpool,85,170,c8102e,00b2a9;Manchester City,86,200,6cabdd,fff;Manchester United,81,120,da291c,000;Newcastle United,81,100,000,fff;Nottingham Forest,78,65,d00,fff;Tottenham Hotspur,81,105,fff,132257;Coventry City,74,48,6cabdd,fff;Hull City,73,45,f5971d,000;Leeds United,77,55,fff,1d428a;Sunderland,77,50,d00,fff',
  ],
  [
    'La Liga',
    'Hiszpania',
    '5,1,1,3,0',
    'Real Madryt,86,210,fff,d4af37;FC Barcelona,85,125,a50044,004d98;Atlético Madryt,83,105,cb3524,fff;Athletic Bilbao,80,38,e00,fff;Real Sociedad,79,36,0067b1,fff;Villarreal,80,36,fe1,005;Real Betis,79,32,00954c,fff;Deportivo A Coruña,74,10,0055a4,fff;Sevilla,76,24,fff,d81022;Valencia,76,20,fff,000;Celta Vigo,76,20,8ac3ee,fff;Osasuna,76,18,d91a21,0a346f;Getafe,74,14,005999,fff;Rayo Vallecano,75,14,fff,e53027;Elche CF,74,9,fff,007a3d;Alavés,74,10,0761af,fff;Levante UD,74,12,003876,a50044;Espanyol,74,12,007fc8,fff;Málaga CF,73,8,0080c8,fff;Racing Santander,73,7,008c45,fff',
  ],
  [
    'Serie A',
    'Włochy',
    '4,1,1,3,0',
    'Inter Mediolan,84,95,010e80,000;AC Milan,82,85,fb090b,000;Juventus,82,90,fff,111;Napoli,83,85,12a0d7,fff;Atalanta,81,40,1e71b8,000;AS Roma,81,38,8e1f2f,f0bc42;Lazio,79,28,87d8f7,fff;Fiorentina,78,34,482e92,fff;Bologna,78,32,1a2f48,a21c26;Torino,76,22,8a1e03,fff;Udinese,75,18,000,fff;Genoa,75,18,ad0c28,002147;Monza,72,12,e4022e,fff;Cagliari,73,12,a4182d,002350;Lecce,72,9,ffed00,d0021b;Parma,74,18,fff,1b4094;Como,77,40,003da5,fff;Venezia,71,8,000,f57c00;Sassuolo,74,15,000,0a0;Frosinone,71,7,fd0,005baa',
  ],
  [
    'Bundesliga',
    'Niemcy',
    '4,1,1,2,1',
    'Bayern Monachium,86,160,dc052d,fff;Bayer Leverkusen,82,85,e32221,000;Borussia Dortmund,82,90,fde100,000;RB Lipsk,81,65,fff,dd0741;VfB Stuttgart,79,38,fff,e32219;Eintracht Frankfurt,79,40,000,e1000f;SC Freiburg,77,28,000,d00;TSG Hoffenheim,76,26,1c63b7,fff;Werder Brema,75,20,1d9053,fff;Borussia Mönchengladbach,76,24,fff,000;Union Berlin,75,20,eb1923,fbe000;1. FSV Mainz 05,76,19,c3141e,fff;FC Augsburg,74,18,ba3733,46714d;Hamburger SV,76,26,005baa,000;1. FC Köln,75,22,d00,fff;Schalke 04,73,14,004d9d,fff;SV Elversberg,69,7,000,fff;SC Paderborn,69,7,005baa,fff',
  ],
  [
    'Ligue 1',
    'Francja',
    '4,1,1,2,1',
    'PSG,86,195,004170,da291c;AS Monaco,80,40,e51b22,fff;Olympique Marsylia,80,40,fff,2faee0;Lille OSC,78,34,e01e13,20325f;Olympique Lyon,78,28,fff,14387f;OGC Nice,77,26,000,d00;RC Lens,77,22,ffd100,e30613;Stade Rennais,77,30,e13327,000;Stade Brestois,74,14,e30613,fff;RC Strasbourg,77,34,009fe3,fff;Toulouse FC,75,18,3e2b66,fff;Auxerre,72,9,fff,0a4c9a;Angers SCO,70,7,000,fff;Le Havre,71,8,79bde8,0a2240;FC Lorient,73,13,f58220,000;Paris FC,76,32,005,fff;ESTAC Troyes,70,10,005baa,fff;Le Mans,68,6,d00,fd0',
  ],
  [
    'Eredivisie',
    'Holandia',
    '3,1,1,2,1',
    'PSV Eindhoven,80,30,e00,fff;Feyenoord,78,25,e00,fff;Ajax Amsterdam,77,30,fff,d2122e;AZ Alkmaar,75,18,d00,fff;FC Twente,74,10,e30613,fff;FC Utrecht,73,8,e00,fff;Go Ahead Eagles,70,4,d00,fd0;Sparta Rotterdam,70,4,e00,fff;NEC Nijmegen,71,5,006b3f,d00;SC Heerenveen,70,4,00f,fff;PEC Zwolle,68,3,005bac,fff;Fortuna Sittard,68,3,fd0,060;Willem II,67,3,d00,005;FC Groningen,70,4,006a34,fff;Excelsior,67,2,d00,000;Telstar,66,2,fff,005;ADO Den Haag,68,3,fd0,060;SC Cambuur,67,2,fd0,005baa',
  ],
  [
    'Liga Portugal',
    'Portugalia',
    '2,1,1,2,1',
    'Sporting CP,80,35,008057,fff;Benfica,80,40,e00,fff;FC Porto,79,35,00428c,fff;SC Braga,76,15,d00,fff;Vitória Guimarães,72,6,fff,000;Moreirense,68,2,060,fff;FC Famalicão,70,4,fff,005;Casa Pia,68,2,000,fff;Gil Vicente,68,2,d00,005;Rio Ave,69,4,060,fff;Estoril Praia,69,3,fd0,00f;FC Arouca,68,2,fd0,005;CD Nacional,66,1,000,fff;Santa Clara,69,2,d00,fff;Estrela Amadora,66,1,d00,060;FC Alverca,67,2,d00,005;Marítimo,68,2,060,d00;Académico Viseu,65,1,000,fff',
  ],
  [
    'Jupiler Pro League',
    'Belgia',
    '2,1,1,2,0',
    'Club Brugge,77,25,0061a8,000;RSC Anderlecht,75,15,4b2682,fff;KRC Genk,75,15,00539f,fff;Union Saint-Gilloise,75,12,fd0,005;KAA Gent,73,8,0055a4,fff;Royal Antwerp,73,8,d00,fff;Cercle Brugge,70,5,060,000;Standard Liège,70,4,e00,fff;KV Mechelen,69,3,fd0,d00;Westerlo,69,3,fd0,005;Sint-Truiden,69,3,fd0,005baa;OH Leuven,68,3,fff,d00;Sporting Charleroi,69,3,000,fff;KV Kortrijk,66,2,d00,fff;SK Beveren,66,2,fd0,005baa;Lommel SK,65,3,060,fff;RAAL La Louvière,66,2,060,fff;Zulte Waregem,66,2,d00,060',
  ],
  [
    'Süper Lig',
    'Turcja',
    '2,1,1,3,0',
    'Galatasaray,81,50,a90432,fdb912;Fenerbahçe,80,45,002d72,ffed00;Beşiktaş,77,25,000,fff;Trabzonspor,75,15,800020,5ac8fa;İstanbul Başakşehir,73,8,f58220,0c2340;Kasımpaşa,69,3,005,fff;Alanyaspor,69,3,f7941d,060;Çaykur Rizespor,69,3,060,00f;Gaziantep FK,69,3,d00,000;Samsunspor,73,7,d00,fff;Konyaspor,69,3,060,fff;Eyüpspor,70,4,80007f,fd0;Göztepe,71,4,fd0,d00;Amedspor,69,5,060,d00;Çorum FK,66,2,d00,000;Erzurumspor,66,2,005baa,fff;Gençlerbirliği,68,3,d00,000;Kocaelispor,69,3,060,000',
  ],
  [
    'Chance Liga',
    'Czechy',
    '2,1,1,1,2',
    'Sparta Praga,73,10,800020,fd0;Slavia Praga,75,12,d00,fff;Viktoria Pilzno,73,8,d00,005baa;Baník Ostrawa,69,3,0055a4,fff;FK Mladá Boleslav,67,2,00428c,fff;1. FC Slovácko,66,1,005,fff;Slovan Liberec,67,2,005baa,fff;Sigma Ołomuniec,67,2,005baa,fff;Hradec Králové,66,1,000,fff;Bohemians 1905,66,1,060,fff;FK Teplice,65,1,fd0,00f;FK Jablonec,67,2,060,fff;Pardubice,64,1,d00,fff;FC Zlín,65,1,fd0,005;Zbrojovka Brno,65,1,d00,fff;Artis Brno,63,1,000,fff',
  ],
  [
    'Scottish Premiership',
    'Szkocja',
    '1,1,1,1,1',
    'Celtic,74,15,018749,fff;Rangers,73,12,1b458f,fff;Heart of Midlothian,68,4,800020,fff;Kilmarnock,63,1,005,fff;St Mirren,63,1,000,fff;Dundee FC,62,1,005,fff;Aberdeen,66,3,e00,fff;Hibernian,66,3,060,fff;Motherwell,63,1,fdb913,800020;St Johnstone,61,1,00f,fff;Dundee United,63,1,f7941d,000;Falkirk,63,1,005,fff',
  ],
  [
    'Admiral Bundesliga',
    'Austria',
    '2,1,1,1,0',
    'RB Salzburg,73,20,d00,fff;Sturm Graz,72,7,000,fff;LASK,69,4,000,fff;Rapid Wiedeń,70,5,060,fff;TSV Hartberg,64,1,005,fff;Wolfsberger AC,66,2,000,fff;Austria Wiedeń,68,3,4b2682,fff;SCR Altach,62,1,fd0,000;WSG Tirol,62,1,060,fff;Grazer AK,62,1,d00,fff;SV Ried,64,1,060,000;Austria Lustenau,62,1,060,fff',
  ],
  [
    'Super League',
    'Szwajcaria',
    '1,1,2,1,1',
    'BSC Young Boys,72,8,fd0,000;FC Lugano,69,4,000,fff;Servette FC,69,4,800020,fff;FC Zürich,68,3,005baa,fff;FC St. Gallen,68,3,060,fff;FC Luzern,67,2,005baa,fff;FC Basel,71,8,d00,005baa;Grasshopper Club Zürich,63,2,005baa,fff;FC Lausanne-Sport,66,3,005baa,fff;FC Sion,65,2,d00,fff;FC Thun,70,3,d00,fff;FC Vaduz,62,1,d00,fff',
  ],
  [
    'Superliga',
    'Dania',
    '1,1,1,2,0',
    'FC Midtjylland,73,10,000,d00;Brøndby IF,70,5,fd0,005baa;FC Kopenhaga,73,15,fff,005baa;FC Nordsjælland,69,5,d00,fd0;Aarhus GF,68,4,fff,005;Silkeborg IF,65,2,d00,fff;Viborg FF,65,2,060,fff;Randers FC,65,2,6cabdd,fff;Lyngby BK,62,1,005,fff;Sønderjyske,62,1,6cabdd,fff;Odense BK,65,2,005baa,fff;AC Horsens,62,1,fd0,000',
  ],
  [
    'PKO BP Ekstraklasa',
    'Polska',
    '1,1,2,3,0',
    'Jagiellonia Białystok,71,6,fd0,d00;Śląsk Wrocław,66,2.2,060,fff;Legia Warszawa,71,8.5,00753a,fff;Pogoń Szczecin,70,5,800020,005;Lech Poznań,72,9,0050a0,fff;Górnik Zabrze,69,3.2,fff,d00;Raków Częstochowa,71,7.5,d00,005baa;Zagłębie Lubin,66,2.5,f7941d,060;Widzew Łódź,68,6.5,d00,fff;Piast Gliwice,66,1.6,005baa,d00;Cracovia,68,3,d00,fff;Korona Kielce,66,1.4,fd0,d00;Radomiak Radom,66,1.1,060,fff;GKS Katowice,66,1.3,fd0,060;Motor Lublin,66,1.2,fd0,005baa;Wisła Kraków,68,3.8,d00,fff;Wisła Płock,66,0.8,005baa,fff;Wieczysta Kraków,67,4,fd0,000',
  ],
];

export const REAL_SQUADS: Record<string, string> = {
  // Complete authentic 2026/27 squads (all 15 European leagues)
  ...PREMIER_LEAGUE_SQUADS,
  ...LA_LIGA_SQUADS,
  ...SERIE_A_SQUADS,
  ...BUNDESLIGA_SQUADS,
  ...LIGUE_1_SQUADS,
  ...EREDIVISIE_SQUADS,
  ...LIGA_PORTUGAL_SQUADS,
  ...JUPILER_PRO_LEAGUE_SQUADS,
  ...SUPER_LIG_SQUADS,
  ...CHANCE_LIGA_SQUADS,
  ...SCOTTISH_PREMIERSHIP_SQUADS,
  ...ADMIRAL_BUNDESLIGA_SQUADS,
  ...SUPER_LEAGUE_SQUADS,
  ...SUPERLIGA_SQUADS,
  ...EKSTRAKLASA_SQUADS,
};

export const LEAGUES: LeagueDef[] = RAW_LEAGUES.map((l, id) => {
  const [a, b, c, d, e] = l[2].split(',').map(Number);
  return {
    id,
    name: l[0],
    country: l[1],
    zones: [a, b, c, d, e],
  };
});

export const CLUBS: Record<string, ClubInfo> = {};
RAW_LEAGUES.forEach((l, li) => {
  l[3].split(';').forEach((r) => {
    const [name, ovr, budget, a, c] = r.split(',');
    const words = name.replace(/^(1\. )?(FC|AS|FK|SC|RC) /, '').split(' ');
    const id = String(Object.keys(CLUBS).length);
    const abbr = (words.length > 1 ? words.map((x) => x[0]).join('') : words[0])
      .slice(0, 3)
      .toUpperCase();
    CLUBS[id] = {
      id,
      name,
      abbr,
      primary: '#' + a,
      secondary: '#' + c,
      stripe: name === 'Legia Warszawa' ? '#d0021b' : '#' + c,
      budget: +budget,
      ovr: +ovr,
      leagueId: li,
    };
  });
});

export const CLUB_IDS = Object.keys(CLUBS);

export const POS_LABEL: Record<Position, string> = {
  B: 'BR',
  O: 'OBR',
  P: 'POM',
  N: 'NAP',
};

export const FORM_ROWS: Record<FormKey, string> = {
  '4-3-3': 'OOOO,PPP,NNN',
  '4-3-3 Ofensywne': 'OOOO,PP,P,NNN',
  '4-3-3 Defensywne': 'OOOO,P,PP,NNN',
  '4-2-3-1': 'OOOO,PP,NPN,N',
  '4-2-3-1 Szerokie': 'OOOO,PP,PPP,N',
  '4-1-2-1-2 Wąskie (Diament)': 'OOOO,P,PP,P,NN',
  '4-4-2': 'OOOO,PPPP,NN',
  '3-5-2': 'OOO,PPPPP,NN',
  '3-4-3': 'OOO,PPPP,NNN',
  '3-4-2-1': 'OOO,PPPP,PP,N',
  '3-3-4': 'OOO,PPP,NNNN',
  '5-3-2': 'OOOOO,PPP,NN',
  '5-2-3': 'OOOOO,PP,NNN',
};

export const DEFAULT_LINE_INSTR: LineInstructions = {
  def: 'stay',
  mid: 'mark',
  att: 'run',
};

export const TACKLE_LABELS: Record<TackleMode, { label: string; desc: string }> = {
  cautious: {
    label: 'Ostrożny',
    desc: 'Mniej fauli i kartek, ale nieco spokojniejszy odbiór.',
  },
  normal: {
    label: 'Normalny',
    desc: 'Zrównoważony odbiór piłki bez nadmiernego ryzyka.',
  },
  aggressive: {
    label: 'Agresywny wślizg',
    desc: 'Więcej przechwytów i kontr, ale wyższe ryzyko żółtych i czerwonych kartek.',
  },
};

export const getSlots = (form: FormKey): Position[] => {
  const pattern = FORM_ROWS[form] || FORM_ROWS['4-3-3'] || 'OOOO,PPP,NNN';
  return ['B', ...(pattern.replace(/,/g, '').split('') as Position[])];
};

export const ROLES: Record<Position, string[]> = {
  B: ['Bramkarz', 'Bramkarz-Libero'],
  O: [
    'Stoper',
    'Stoper wyprowadzający piłkę',
    'Boczny obrońca wahadłowy',
    'Odwrócony boczny obrońca',
  ],
  P: [
    'Box-to-Box',
    'Głęboko cofnięty rozgrywający',
    'Rozgrywający',
    'Defensywny pomocnik',
    'Schodzący napastnik',
  ],
  N: ['Lis pola karnego', 'Schodzący napastnik', 'Fałszywa 9', 'Odgrywający'],
};

export const ROLE_FX: Record<string, [number, number]> = {
  'Bramkarz-Libero': [0.5, 0.5],
  'Stoper wyprowadzający piłkę': [1, 0.8],
  'Boczny obrońca wahadłowy': [2, -1],
  'Odwrócony boczny obrońca': [1.3, 0.4],
  Stoper: [-0.5, 1.2],
  'Głęboko cofnięty rozgrywający': [1.2, 1],
  Rozgrywający: [2, -0.5],
  'Defensywny pomocnik': [-1.5, 2],
  'Schodzący napastnik': [1.7, -0.9],
  'Fałszywa 9': [1.5, 0.2],
  Odgrywający: [1.1, 0.4],
  'Lis pola karnego': [1.8, -0.5],
};

export const ROLE_DESC: Record<string, string> = {
  Bramkarz: 'Klasyczna ochrona bramki i organizacja obrony.',
  'Bramkarz-Libero': 'Wychodzi przed pole karne, przejmuje prostopadłe podania i rozpoczyna kontry.',
  Stoper: 'Większa pewność w defensywie kosztem gry do przodu.',
  'Stoper wyprowadzający piłkę': 'Rozpoczyna ataki celnymi podaniami między linie rywala.',
  'Boczny obrońca wahadłowy': 'Silne wsparcie ataku skrzydłami, nieco więcej miejsca za plecami.',
  'Odwrócony boczny obrońca': 'Schodzi w fazie ataku do środka pola, tworząc przewagę liczebną.',
  'Box-to-Box': 'Gra od pola karnego do pola karnego, zużywa więcej kondycji.',
  'Głęboko cofnięty rozgrywający': 'Dyryguje tempem gry sprzed linii obrony długimi przerzutami.',
  Rozgrywający: 'Kreuje okazje strzeleckie dla ofensywy.',
  'Defensywny pomocnik': 'Kotwica przed obroną, skutecznie przerywa ataki rywali.',
  'Schodzący napastnik': 'Zbiega ze skrzydła lub półprzestrzeni w pole karne i wykańcza akcje.',
  'Lis pola karnego': 'Najwyższa szansa na strzelenie gola z każdej okazji w szesnastce.',
  'Fałszywa 9': 'Cofa się głęboko po piłkę i robi miejsce wbiegającym partnerom.',
  Odgrywający: 'Zastawia piłkę plecami do bramki i rozgrywa akcje na ścianę.',
};

export const PRESETS: Record<PresetStyle, [number, number, number, number]> = {
  Gegenpressing: [4, 5, 4, 3],
  'Tiki-Taka': [4, 4, 1, 2],
  Kontratak: [2, 2, 5, 3],
  'Niski blok': [1, 1, 3, 3],
  'Gra skrzydłami': [3, 3, 4, 5],
  Zrównoważony: [3, 3, 3, 3],
};

export const TRAINING_OPTS: Record<
  TrainingKey,
  { name: string; desc: string; positions: string }
> = {
  atak: {
    name: 'Atak',
    desc: 'Skuteczniejszy rozwój napastników i gry pod bramką.',
    positions: 'NAP',
  },
  obrona: {
    name: 'Obrona',
    desc: 'Szybszy progres obrońców i bramkarzy.',
    positions: 'OBR, BR',
  },
  technika: {
    name: 'Technika',
    desc: 'Rozwija pomocników, podania i kontrolę piłki.',
    positions: 'POM',
  },
  regeneracja: {
    name: 'Regeneracja',
    desc: 'Wyraźnie szybciej odbudowuje kondycję po meczach.',
    positions: 'Cała kadra',
  },
};

export const SET_PIECE_LABELS: Record<SetPieceKey, string> = {
  cap: 'Kapitan',
  pen: 'Rzuty karne',
  fk: 'Rzuty wolne',
  cor: 'Rzuty rożne',
};

export const TACTIC_SLIDERS: Array<[string, string, string]> = [
  ['Linia obrony', 'Głęboka', 'Wysoka'],
  ['Pressing', 'Niski', 'Wysoki'],
  ['Tempo', 'Utrzymanie piłki', 'Szybkie ataki'],
  ['Kierunek ataków', 'Środkiem', 'Skrzydłami'],
];

export const norm = (t: string): string =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o');

export const rnd = (a: number, b: number): number =>
  a + Math.floor(Math.random() * (b - a + 1));

export const pick = <T,>(a: T[]): T => a[rnd(0, a.length - 1)];

let uid = Date.now();
export const nextId = (): number => ++uid;

export const makePlayer = (
  n: string,
  p: Position,
  a: number,
  o: number,
  pot?: number
): Player => ({
  id: nextId(),
  n,
  p,
  a,
  o,
  pot: pot ?? Math.min(94, o + (a < 21 ? rnd(4, 8) : a < 25 ? rnd(2, 5) : rnd(0, 1))),
  f: 100,
  inj: 0,
  num: p === 'B' ? pick([1, 13, 25, 31]) : rnd(2, 30),
  goals: 0,
  assists: 0,
  apps: 0,
});

const LEFT_FOOTED_NAMES = new Set([
  'lionel messi',
  'mohamed salah',
  'lamine yamal',
  'bukayo saka',
  'cole palmer',
  'raphinha',
  'erling haaland',
  'martin odegaard',
  'phil foden',
  'antoine griezmann',
  'angel di maria',
  'ousmane dembele',
  'federico dimarco',
  'alessandro bastoni',
  'alex grimaldo',
  'alphonso davies',
  'marc cucurella',
  'jorrel hato',
  'josko gvardiol',
  'riccardo calafiori',
  'estevao',
  'jakub kiwior',
  'nicola zalewski',
  'pau torres',
  'pedro neto',
  'bernardo silva',
  'eduardo camavinga',
  'arda guler',
  'franco mastantuono',
  'paulo dybala',
  'matias soule',
  'michael olise',
  'florian thauvin',
  'maghnes akliouche',
  'nuno mendes',
  'antony',
  'nico schlotterbeck',
  'gabriel magalhaes',
  'lisandro martinez',
  'micky van de ven',
  'destiny udogie',
  'lewis hall',
  'ferdi kadioglu',
  'savinho',
  'savio',
  'alejandro balde',
  'kendry paez',
  'lukas podolski',
  'kamil grosicki',
  'ali gholizadeh',
  'ivi lopez',
  'ruben vinagre',
  'michal gurgul',
  'patryk walemark',
  'oskar pietuszewski',
  'bartlomiej wdowik',
]);

export function getPreferredFoot(p: Player): 'L' | 'P' {
  if (p.foot === 'L' || p.foot === 'P') return p.foot;
  const normalized = norm(p.n);
  if (LEFT_FOOTED_NAMES.has(normalized)) return 'L';
  if (p.posDetail === 'LO') return 'L';
  if (p.posDetail === 'PO') return 'P';
  // Left wingers / some midfielders are more frequently left-footed
  if (p.posDetail === 'LS') {
    return (Math.abs(p.id) + p.n.length) % 3 === 0 ? 'L' : 'P';
  }
  return p.n.length % 5 === 0 ? 'L' : 'P';
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * Math.max(0, Math.min(1, t));

export function calculateMarketValue(p: Player): number {
  const o = p.o;
  let base: number;
  if (o >= 91) {
    base = lerp(150, 200, (o - 91) / 3);
  } else if (o >= 88) {
    base = lerp(95, 140, (o - 88) / 2);
  } else if (o >= 85) {
    base = lerp(55, 90, (o - 85) / 2);
  } else if (o >= 82) {
    base = lerp(28, 50, (o - 82) / 2);
  } else if (o >= 78) {
    base = lerp(10, 25, (o - 78) / 3);
  } else if (o >= 73) {
    base = lerp(3.5, 9.0, (o - 73) / 4);
  } else if (o >= 68) {
    base = lerp(1.0, 3.2, (o - 68) / 4);
  } else if (o >= 60) {
    base = lerp(0.25, 0.95, (o - 60) / 7);
  } else {
    base = Math.max(0.15, 0.25 * Math.pow(0.85, 60 - o));
  }

  // Age multiplier (Transfermarkt 2026/27 curve)
  let ageMult: number;
  if (p.a <= 20) ageMult = 1.35;
  else if (p.a <= 24) ageMult = 1.2;
  else if (p.a <= 27) ageMult = 1.05;
  else if (p.a <= 29) ageMult = 0.85;
  else if (p.a <= 31) ageMult = 0.6;
  else if (p.a <= 33) ageMult = 0.35;
  else ageMult = 0.15;

  // Position multiplier: attackers/AM/wingers +15%, goalkeepers -20%
  const detail = (p.posDetail || '').toUpperCase();
  const isAttacking =
    p.p === 'N' || detail === 'ŚPO' || detail === 'LS' || detail === 'PS' || detail === 'CAM' || detail === 'LW' || detail === 'RW';
  const posMult = p.p === 'B' ? 0.8 : isAttacking ? 1.15 : 1.0;

  const raw = Math.max(0.15, base * ageMult * posMult);
  return raw >= 10 ? +raw.toFixed(1) : +raw.toFixed(2);
}

export const playerValue = (p: Player): number => calculateMarketValue(p);

export const playerWage = (p: Player): number =>
  Math.round(Math.pow(Math.max(3, p.o - 60), 2) * 0.35);

export const formatMoney = (v: number): string => {
  const abs = Math.abs(v);
  if (abs > 0 && abs < 1) {
    return `${Math.round(v * 1000)} tys. €`;
  }
  return v.toFixed(1).replace('.', ',') + ' mln €';
};

export const formatSeason = (season: number): string =>
  `${2025 + season}/${26 + season}`;

export const shortPlayerName = (fullName: string): string => {
  const trimmed = fullName.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) return trimmed;
  // Keep compound surnames like "de Jong" or "Van Dijk" or "Vinícius Jr"
  const last = parts[parts.length - 1];
  const prev = parts[parts.length - 2];
  if (/^(de|van|di|la|da|el|al)$/i.test(prev) || /^jr\.?$/i.test(last)) {
    return `${prev} ${last}`;
  }
  return last;
};

export const pitchPlayerName = (fullName: string): string => {
  const trimmed = fullName.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) return trimmed;
  const last = parts[parts.length - 1];
  const prev = parts[parts.length - 2];
  // Abbreviate Júnior / Junior neatly while preserving the recognizable name
  if (/^(jr\.?|júnior|junior)$/i.test(last)) {
    return `${prev} Jr`;
  }
  // Keep compact noble prefixes like "de Jong", "Van Dijk"
  if (/^(de|van|di|la|da|el|al)$/i.test(prev)) {
    const joined = `${prev} ${last}`;
    return joined.length <= 13 ? joined : `${prev[0]}. ${last}`;
  }
  // Abbreviate long hyphenated surnames like "Alexander-Arnold" -> "A. Arnold"
  if (last.includes('-') && last.length > 11) {
    const segs = last.split('-').filter(Boolean);
    if (segs.length >= 2) {
      return `${segs[0][0]}. ${segs[segs.length - 1]}`;
    }
  }
  return last;
};

export function ensureUniqueNumbers(squad: Player[]): Player[] {
  const gkPool = [1, 13, 25, 31, 12, 22, 33, 41, 16, 23, 26, 29, 30, 32, 34, 35, 36, 37, 38, 39, 40];
  const outPool = [...Array.from({ length: 98 }, (_, i) => i + 2), 1];
  const assigned = new Array<number>(squad.length);
  const used = new Set<number>();

  // Prioritize higher-OVR players (stars) so they keep their iconic numbers on collisions
  const order = squad
    .map((p, idx) => ({ p, idx }))
    .sort((a, b) => b.p.o - a.p.o || a.idx - b.idx);

  for (const { p, idx } of order) {
    let num = p.num;
    if (Number.isInteger(num) && num >= 1 && num <= 99 && !used.has(num)) {
      assigned[idx] = num;
      used.add(num);
    } else {
      assigned[idx] = -1;
    }
  }

  for (const { p, idx } of order) {
    if (assigned[idx] !== -1) continue;
    const pool = p.p === 'B' ? [...gkPool, ...outPool] : outPool;
    const num = pool.find((n) => !used.has(n)) ?? 99;
    assigned[idx] = num;
    used.add(num);
  }

  return squad.map((p, idx) => (assigned[idx] === p.num ? p : { ...p, num: assigned[idx] }));
}

export function setPlayerNumber(squad: Player[], playerId: number, rawNum: number): Player[] {
  const num = Math.max(1, Math.min(99, Math.round(rawNum)));
  if (!Number.isFinite(num)) return squad;
  const target = squad.find((p) => p.id === playerId);
  if (!target || target.num === num) return squad;

  const owner = squad.find((p) => p.id !== playerId && p.num === num);
  const oldNum = target.num;

  const next = squad.map((p) => {
    if (p.id === playerId) return { ...p, num };
    if (owner && p.id === owner.id) return { ...p, num: oldNum };
    return p;
  });
  return ensureUniqueNumbers(next);
}

