import { makePlayer, pick, rnd } from '../data';
import type { DetailedPosition, Player, Position } from '../types';

const DETAIL_TO_POS: Record<DetailedPosition, Position> = {
  BR: 'B',
  ŚO: 'O',
  PO: 'O',
  LO: 'O',
  ŚPD: 'P',
  ŚP: 'P',
  ŚPO: 'P',
  PS: 'N',
  LS: 'N',
  N: 'N',
};

const VALID_DETAIL = new Set<string>(Object.keys(DETAIL_TO_POS));

export function parseDetailedPos(raw: string): { p: Position; posDetail?: DetailedPosition } {
  const trimmed = raw.trim();
  if (VALID_DETAIL.has(trimmed)) {
    const dp = trimmed as DetailedPosition;
    return { p: DETAIL_TO_POS[dp], posDetail: dp };
  }
  if (trimmed === 'B' || trimmed === 'O' || trimmed === 'P' || trimmed === 'N') {
    return { p: trimmed };
  }
  return { p: 'P' };
}

/**
 * Parses either the 7-field authentic 2026/27 format:
 *   "Name,DetailPos,Age,OVR,Pot,Nat,Num"
 * or legacy 4/5-field format used by smaller leagues:
 *   "Name,Pos,Age,OVR[,Num]"
 */
export function parseRealEntry(raw: string): Player {
  const parts = raw.split(',').map((s) => s.trim());
  if (parts.length >= 6) {
    const [n, dp, a, o, pot, nat, num] = parts;
    const { p, posDetail } = parseDetailedPos(dp);
    const q = makePlayer(n, p, +a, +o, +pot || undefined);
    if (posDetail) q.posDetail = posDetail;
    if (nat) q.nat = nat;
    if (num && Number.isFinite(+num)) q.num = +num;
    return q;
  }
  const [n, pos, a, o, num] = parts;
  const { p, posDetail } = parseDetailedPos(pos);
  const q = makePlayer(n, p, +a, +o);
  if (posDetail) q.posDetail = posDetail;
  if (num && Number.isFinite(+num)) q.num = +num;
  return q;
}

// Real free agents (available at career start)
const REAL_FREE_AGENT_ENTRIES: string[] = [
  'Robert Lewandowski,N,38,84,84,Polska,9',
  'Kacper Kozłowski,ŚPO,23,75,82,Polska,10',
  'Krzysztof Piątek,N,31,74,74,Polska,9',
  'Marcin Kamiński,ŚO,34,70,70,Polska,5',
  'Sergio Ramos,ŚO,40,76,76,Hiszpania,4',
  'James Rodríguez,ŚPO,35,77,77,Kolumbia,10',
  'Memphis Depay,N,32,78,78,Holandia,9',
  'Mats Hummels,ŚO,38,76,76,Niemcy,15',
  'Dele Alli,ŚPO,30,72,73,Anglia,20',
  'Anthony Martial,N,31,74,74,Francja,11',
  'Bartosz Bereszyński,PO,34,71,71,Polska,19',
];

export function getRealFreeAgents(): Player[] {
  return REAL_FREE_AGENT_ENTRIES.map(parseRealEntry);
}

// Authentic real U21/U22 academy & scouting talents across Europe and Poland
const REAL_YOUTH_ENTRIES: string[] = [
  // Bramkarze (BR)
  'Mike Penders,BR,21,69,85,Belgia,39',
  'Dennis Seimen,BR,21,66,85,Niemcy,41',
  'Rome-Jayden Owusu-Oduro,BR,22,71,84,Holandia,1',
  'Tommaso Martinelli,BR,20,64,84,Włochy,30',
  'Sławomir Abramowicz,BR,22,71,81,Polska,50',
  'Kacper Trelowski,BR,23,72,82,Polska,1',
  'Oliwier Zych,BR,22,68,80,Polska,48',
  'Patryk Letkiewicz,BR,21,65,79,Polska,28',
  'Antoni Mikułko,BR,21,64,78,Polska,1',
  'Mateusz Pruchniewski,BR,19,60,78,Polska,33',
  'Miłosz Piekutowski,BR,20,61,79,Polska,66',
  'Diego Callai,BR,22,65,80,Brazylia,41',
  // Obrońcy (ŚO, PO, LO)
  'Josh Acheampong,PO,20,70,86,Anglia,34',
  'Ayden Heaven,ŚO,20,69,85,Anglia,26',
  'Myles Lewis-Skelly,LO,20,80,90,Anglia,49',
  'Jorrel Hato,ŚO,20,79,88,Holandia,4',
  'Dean Huijsen,ŚO,21,82,91,Hiszpania,4',
  'Pau Cubarsí,ŚO,19,84,93,Hiszpania,5',
  'Lucas Beraldo,ŚO,23,78,86,Brazylia,35',
  'Vitor Reis,ŚO,20,73,88,Brazylia,22',
  'Luka Vušković,ŚO,19,73,89,Chorwacja,44',
  'Joane Gadou,ŚO,19,68,86,Francja,23',
  'Matteo Palma,ŚO,18,63,83,Niemcy,32',
  'Finn Jeltsch,ŚO,20,72,86,Niemcy,29',
  'Kosta Nedeljković,PO,21,71,84,Serbia,20',
  'Martim Fernandes,PO,20,73,86,Portugalia,52',
  'Michał Gurgul,LO,20,71,83,Polska,15',
  'Wojciech Mońka,ŚO,19,69,82,Polska,27',
  'Dominik Szala,ŚO,20,64,79,Polska,20',
  'Igor Orlikowski,PO,20,64,78,Polska,31',
  'Filip Luberecki,LO,21,65,78,Polska,47',
  'Mariusz Kutwa,ŚO,22,64,77,Polska,26',
  'Bartłomiej Barański,ŚP,20,63,79,Polska,18',
  'Max Moerstedt,N,20,68,84,Niemcy,33',
  // Pomocnicy (ŚPD, ŚP, ŚPO)
  'Ethan Nwaneri,ŚPO,19,79,91,Anglia,22',
  'Chris Rigg,ŚPO,19,74,87,Anglia,11',
  'Sverre Nypan,ŚP,20,74,89,Norwegia,41',
  'Konstantinos Karetsas,ŚPO,19,73,89,Grecja,20',
  'Franco Mastantuono,ŚPO,19,75,91,Argentyna,30',
  'Claudio Echeverri,ŚPO,20,75,89,Argentyna,19',
  'Assan Ouédraogo,ŚP,20,73,86,Niemcy,20',
  'Paul Wanner,ŚPO,21,74,86,Niemcy,14',
  'Tom Bischof,ŚP,21,76,87,Niemcy,20',
  'Rodrigo Mora,ŚPO,19,76,91,Portugalia,86',
  'Geovany Quenda,PS,19,76,90,Portugalia,57',
  'Lennart Karl,ŚPO,18,69,89,Niemcy,42',
  'Marc Bernal,ŚPD,19,77,89,Hiszpania,22',
  'Mikey Moore,LS,19,72,88,Anglia,47',
  'Jobe Bellingham,ŚP,21,76,86,Anglia,7',
  'Archie Gray,ŚP,20,76,87,Anglia,14',
  'Lewis Miley,ŚP,20,75,86,Anglia,67',
  'Kees Smit,ŚP,20,72,87,Holandia,26',
  'Antoni Kozubal,ŚPD,22,74,85,Polska,43',
  'Kacper Urbański,ŚPO,22,72,83,Polska,53',
  'Maxi Oyedele,ŚPD,21,69,80,Polska,6',
  'Adrian Przyborek,ŚPO,19,68,83,Polska,10',
  'Oskar Pietuszewski,LS,18,65,83,Polska,80',
  'Filip Rózga,ŚPO,20,66,81,Polska,70',
  'Tomasz Pieńko,ŚPO,22,68,81,Polska,21',
  'Mateusz Kowalczyk,ŚP,22,67,79,Polska,77',
  'Kacper Duda,ŚP,22,67,79,Polska,41',
  'Karol Borys,ŚPO,20,65,83,Polska,14',
  'Igor Brzyski,ŚP,19,60,78,Polska,24',
  'Jan Faberski,PS,20,65,82,Polska,17',
  'Kamil Jakubczyk,ŚP,22,62,75,Polska,18',
  'Cyprian Popielec,ŚPO,19,60,79,Polska,25',
  // Napastnicy / skrzydłowi (PS, LS, N)
  'Rio Ngumoha,LS,18,68,88,Anglia,73',
  'Chido Obi,N,19,68,87,Dania,56',
  'Francesco Camarda,N,18,68,89,Włochy,73',
  'Stefanos Tzimas,N,20,74,86,Grecja,9',
  'Eli Junior Kroupi,N,20,74,87,Francja,22',
  'Nelson Weiper,N,21,71,84,Niemcy,44',
  'Paris Brunner,N,20,68,84,Niemcy,19',
  'Karim Konaté,N,22,74,86,Wybrzeże Kości S.,19',
  'Roony Bardghji,PS,21,75,87,Szwecja,19',
  'Estêvão,PS,19,82,92,Brazylia,41',
  'Yan Diomande,LS,20,78,89,Wybrzeże Kości S.,25',
  'Rayan,PS,20,73,86,Brazylia,77',
  'Samu Aghehowa,N,22,80,89,Hiszpania,9',
  'Endrick,N,20,80,91,Brazylia,9',
  'Dário Essugo,ŚPD,21,73,84,Portugalia,14',
  'Kacper Śmiglewski,N,21,62,76,Polska,18',
  'Patryk Paryzek,N,20,64,77,Polska,51',
  'Oskar Tomczyk,N,20,62,77,Polska,27',
  'Kamil Jakóbczyk,N,18,59,78,Polska,54',
  'Mike Huras,N,20,62,76,Polska,19',
  'Adam Pieniądz,N,19,59,76,Polska,29',
  'Wiktor Bogacz,N,22,65,78,Polska,9',
  'Daniel Mikołajewski,N,20,64,79,Polska,11',
];

// Large pool of real footballers from European leagues to populate smaller leagues
// without ever concatenating fictional/random names.
const REAL_FILLER_ENTRIES: string[] = [
  // Bramkarze (B)
  'Walter Benítez,BR,33,78,78,Argentyna,1',
  'Joel Drommel,BR,30,72,74,Holandia,16',
  'Justin Bijlow,BR,28,76,79,Holandia,1',
  'Matheus,BR,34,76,76,Brazylia,1',
  'Lukáš Horníček,BR,24,72,79,Czechy,12',
  'Vítězslav Jaroš,BR,25,73,80,Czechy,1',
  'Remko Pasveer,BR,43,72,72,Holandia,22',
  'Nick Olij,BR,31,74,74,Holandia,1',
  'Lars Unnerstall,BR,36,76,76,Niemcy,1',
  'Vasilis Barkas,BR,32,74,74,Grecja,1',
  'Simon Mignolet,BR,38,76,76,Belgia,22',
  'Colin Coosemans,BR,34,73,73,Belgia,26',
  'Hendrik Van Crombrugge,BR,33,72,72,Belgia,1',
  'Anthony Moris,BR,36,74,74,Luksemburg,49',
  'Davy Roef,BR,32,73,73,Belgia,33',
  'Senne Lammens,BR,24,76,82,Belgia,91',
  'Uğurcan Çakır,BR,30,79,80,Turcja,1',
  'Mert Günok,BR,37,76,76,Turcja,34',
  'Muhammed Şengezer,BR,29,72,73,Turcja,16',
  'İrfan Can Eğribayat,BR,28,73,75,Turcja,70',
  'Peter Vindahl,BR,28,74,76,Dania,1',
  'Jindřich Staněk,BR,30,75,75,Czechy,36',
  'Martin Jedlička,BR,28,73,74,Czechy,16',
  'Jakub Markovič,BR,25,69,76,Czechy,1',
  'Kasper Schmeichel,BR,40,75,75,Dania,1',
  'Jack Butland,BR,33,75,75,Anglia,1',
  'Craig Gordon,BR,44,69,69,Szkocja,1',
  'Dimitar Mitov,BR,29,71,72,Bułgaria,1',
  'Alexander Schlager,BR,30,75,75,Austria,24',
  'Kjell Scherpen,BR,26,74,78,Holandia,1',
  'Niklas Hedl,BR,25,73,78,Austria,45',
  'Tobias Lawal,BR,26,72,77,Austria,1',
  'Samuel Sahin-Radlinger,BR,34,69,69,Austria,1',
  'David von Ballmoos,BR,32,72,72,Szwajcaria,26',
  'Amir Saipi,BR,26,71,77,Szwajcaria,1',
  'Joël Mall,BR,35,70,70,Cypr,1',
  'Yanick Brecher,BR,33,71,71,Szwajcaria,25',
  'Lawrence Ati-Zigi,BR,30,72,73,Ghana,1',
  'Marwin Hitz,BR,39,72,72,Szwajcaria,1',
  'Pascal Loretz,BR,23,71,80,Szwajcaria,1',
  'Jonas Lössl,BR,37,71,71,Dania,1',
  'Elías Rafn Ólafsson,BR,26,72,77,Islandia,16',
  'Patrick Pentz,BR,29,73,74,Austria,1',
  'Diant Ramaj,BR,25,76,82,Niemcy,1',
  'Andreas Hansen,BR,31,70,70,Dania,13',
  'Jesper Hansen,BR,41,68,68,Dania,1',
  'Nicolai Larsen,BR,35,69,69,Dania,1',
  'Vladan Kovačević,BR,28,74,77,Bośnia i Herc.,1',
  'Jakub Słowik,BR,35,69,69,Polska,1',
  'Rafał Gikiewicz,BR,39,68,68,Polska,1',
  'Filip Bednarek,BR,34,67,67,Polska,35',
  'Grzegorz Sandomierski,BR,37,65,65,Polska,1',
  'Zlatan Alomerović,BR,35,67,67,Serbia,1',
  'Kamil Grabara,BR,27,79,82,Polska,1',
  'Łukasz Skorupski,BR,35,79,79,Polska,28',
  'Marcin Bułka,BR,27,80,83,Polska,1',
  'Bartłomiej Drągowski,BR,29,75,77,Polska,69',
  'Radosław Majecki,BR,27,75,78,Polska,1',
  'Kacper Tobiasz,BR,24,69,77,Polska,1',
  'Gabriel Kobylak,BR,24,67,75,Polska,27',
  'Dominik Hładun,BR,31,67,67,Polska,30',
  'Bartosz Mrozek,BR,26,71,76,Polska,41',
  'Mateusz Kochalski,BR,26,71,76,Polska,1',
  'Aleksander Bobek,BR,22,66,78,Polska,1',
  'Marcel Łubik,BR,22,66,77,Polska,1',
  'Maciej Kikolski,BR,22,67,76,Polska,1',
  'Xavier Dziekoński,BR,23,67,76,Polska,1',
  'Sebastian Madejski,BR,30,68,69,Polska,13',
  'Rafał Leszczyński,BR,34,67,67,Polska,12',
  'František Plach,BR,34,68,68,Słowacja,26',

  // Obrońcy (O)
  'Ryan Flamingo,ŚO,24,77,84,Holandia,6',
  'Jerdy Schouten,ŚPD,29,80,80,Holandia,22',
  'Olivier Boscagli,ŚO,29,79,80,Francja,18',
  'Mauro Júnior,LO,27,75,77,Brazylia,17',
  'Sergiño Dest,PO,26,78,81,USA,8',
  'Dávid Hancko,ŚO,29,82,83,Słowacja,33',
  'Gernot Trauner,ŚO,34,76,76,Austria,18',
  'Thomas Beelen,ŚO,25,75,81,Holandia,3',
  'Jordan Lotomba,PO,28,74,76,Szwajcaria,30',
  'Josip Šutalo,ŚO,26,78,83,Chorwacja,37',
  'Youri Baas,ŚO,23,74,82,Holandia,15',
  'Devyne Rensch,PO,23,75,82,Holandia,2',
  'Wouter Goes,ŚO,22,74,83,Holandia,3',
  'Alexandre Penetra,ŚO,25,75,81,Portugalia,5',
  'David Møller Wolfe,LO,24,74,81,Norwegia,18',
  'Meindert van Dijk,ŚO,24,69,75,Holandia,4',
  'Meès Hilgers,ŚO,25,76,82,Indonezja,2',
  'Bart van Rooij,PO,25,73,79,Holandia,28',
  'Nick Viergever,ŚO,37,71,71,Holandia,24',
  'Souffian El Karouani,LO,26,73,78,Maroko,16',
  'Ousmane Diomande,ŚO,23,80,88,Wybrzeże Kości S.,26',
  'Gonçalo Inácio,ŚO,25,81,86,Portugalia,25',
  'Eduardo Quaresma,ŚO,24,76,83,Portugalia,72',
  'Zeno Debast,ŚO,23,77,85,Belgia,6',
  'António Silva,ŚO,23,79,86,Portugalia,4',
  'Tomás Araújo,ŚO,24,79,86,Portugalia,44',
  'Nicolás Otamendi,ŚO,38,79,79,Argentyna,30',
  'Alexander Bah,PO,29,78,79,Dania,6',
  'Nehuén Pérez,ŚO,26,78,82,Argentyna,24',
  'Alan Varela,ŚPD,25,80,85,Argentyna,22',
  'Francisco Moura,LO,27,76,79,Portugalia,74',
  'Sikou Niakaté,ŚO,27,76,80,Mali,4',
  'Paulo Oliveira,ŚO,34,74,74,Portugalia,15',
  'Víctor Gómez,PO,26,75,79,Hiszpania,2',
  'Joel Ordóñez,ŚO,22,77,86,Ekwador,4',
  'Brandon Mechele,ŚO,33,75,75,Belgia,44',
  'Maxim De Cuyper,LO,26,78,83,Belgia,55',
  'Joaquin Seys,PO,21,73,83,Belgia,65',
  'Jan-Carlo Simić,ŚO,21,73,84,Serbia,4',
  'Killian Sardella,PO,24,73,80,Belgia,54',
  'Matte Smets,ŚO,22,74,83,Belgia,6',
  'Mujaid Sadick,ŚO,26,73,77,Hiszpania,3',
  'Koki Machida,ŚO,29,76,78,Japonia,28',
  'Kevin Mac Allister,ŚO,29,75,76,Argentyna,5',
  'Christian Burgess,ŚO,35,73,73,Anglia,16',
  'Tsuyoshi Watanabe,ŚO,29,76,77,Japonia,4',
  'Stefan Mitrović,ŚO,36,71,71,Serbia,13',
  'Toby Alderweireld,ŚO,37,75,75,Belgia,23',
  'Zeno Van Den Bosch,ŚO,23,73,82,Belgia,33',
  'Davinson Sánchez,ŚO,30,80,80,Kolumbia,6',
  'Abdülkerim Bardakcı,ŚO,32,78,78,Turcja,42',
  'Ismail Jakobs,LO,27,76,79,Senegal,4',
  'Kaan Ayhan,ŚO,32,75,75,Turcja,23',
  'Alexander Djiku,ŚO,32,78,78,Ghana,6',
  'Çağlar Söyüncü,ŚO,30,77,78,Turcja,4',
  'Jayden Oosterwolde,LO,25,77,83,Holandia,24',
  'Bright Osayi-Samuel,PO,29,76,77,Nigeria,21',
  'Gabriel Paulista,ŚO,36,75,75,Brazylia,3',
  'Felix Uduokhai,ŚO,29,76,78,Niemcy,14',
  'Arthur Masuaku,LO,33,74,74,DR Konga,26',
  'Jonas Svensson,PO,33,74,74,Norwegia,2',
  'Stefan Savić,ŚO,35,76,76,Czarnogóra,15',
  'Arseniy Batagov,ŚO,24,73,80,Ukraina,44',
  'Filip Panák,ŚO,31,74,74,Czechy,27',
  'Martin Vitík,ŚO,23,76,84,Czechy,41',
  'Asger Sørensen,ŚO,30,73,73,Dania,25',
  'Tomáš Holeš,ŚO,33,76,76,Czechy,3',
  'David Zima,ŚO,26,74,79,Czechy,4',
  'Igoh Ogbu,ŚO,26,75,80,Nigeria,5',
  'Robin Hranáč,ŚO,26,74,79,Czechy,3',
  'Sampson Dweh,ŚO,25,73,79,Liberia,40',
  'Cameron Carter-Vickers,ŚO,29,77,78,USA,20',
  'Auston Trusty,ŚO,28,74,76,USA,6',
  'Alistair Johnston,PO,28,76,77,Kanada,2',
  'Greg Taylor,LO,29,74,74,Szkocja,3',
  'John Souttar,ŚO,30,73,73,Szkocja,5',
  'James Tavernier,PO,35,74,74,Anglia,2',
  'Ridvan Yilmaz,LO,25,73,79,Turcja,3',
  'Kye Rowles,ŚO,28,69,71,Australia,15',
  'Slobodan Rubežić,ŚO,26,69,74,Czarnogóra,5',
  'Amar Dedić,PO,24,77,85,Bośnia i Herc.,70',
  'Samson Baidoo,ŚO,22,74,84,Austria,6',
  'Aleksa Terzić,LO,27,73,77,Serbia,3',
  'Gregory Wüthrich,ŚO,32,73,73,Szwajcaria,5',
  'Niklas Geyrhofer,ŚO,26,69,74,Austria,35',
  'Nenad Cvetković,ŚO,30,71,71,Serbia,55',
  'Serge-Philippe Raux-Yao,ŚO,27,73,77,Francja,6',
  'Philipp Ziereis,ŚO,33,70,70,Niemcy,5',
  'Mohamed Camara,ŚO,29,72,73,Gwinea,4',
  'Loris Benito,ŚO,34,71,71,Szwajcaria,23',
  'Lewin Blum,PO,25,70,76,Szwajcaria,27',
  'Jaouen Hadjam,LO,23,72,80,Algieria,3',
  'Albion Hajdari,ŚO,23,73,82,Szwajcaria,5',
  'Mattia Zanotti,PO,23,73,82,Włochy,46',
  'Yoan Severin,ŚO,29,71,72,Francja,19',
  'Keigo Tsunemoto,PO,28,72,74,Japonia,3',
  'Mariano Gómez,ŚO,27,69,72,Argentyna,2',
  'Nikola Katić,ŚO,30,71,71,Bośnia i Herc.,24',
  'Joakim Mæhle,PO,29,78,79,Dania,3',
  'Ousmane Diao,ŚO,22,72,82,Senegal,4',
  'Mads Bech Sørensen,ŚO,27,72,75,Dania,22',
  'Rasmus Lauritsen,ŚO,30,71,71,Dania,4',
  'Daniel Wass,PO,37,72,72,Dania,10',
  'Kevin Diks,ŚO,30,76,76,Indonezja,2',
  'Denis Vavro,ŚO,30,76,77,Słowacja,3',
  'Gabriel Pereira,ŚO,26,74,80,Brazylia,5',
  'Jan Bednarek,ŚO,30,77,78,Polska,35',
  'Jakub Kiwior,ŚO,26,79,84,Polska,15',
  'Tymoteusz Puchacz,LO,27,71,74,Polska,27',
  'Przemysław Frankowski,PO,31,77,77,Polska,29',
  'Paweł Dawidowicz,ŚO,31,73,73,Polska,27',
  'Sebastian Walukiewicz,ŚO,26,75,80,Polska,4',
  'Mateusz Wieteska,ŚO,29,72,74,Polska,23',
  'Bartosz Salamon,ŚO,35,69,69,Polska,18',
  'Michał Helik,ŚO,31,73,73,Polska,5',
  'Arkadiusz Pyrka,PO,24,68,76,Polska,77',
  'Patryk Peda,ŚO,24,68,75,Polska,4',
  'Kamil Pestka,LO,28,65,68,Polska,2',
  'Rafał Janicki,ŚO,34,67,67,Polska,26',
  'Alex Ławniczak,ŚO,27,67,71,Polska,5',

  // Pomocnicy (P)
  'Joey Veerman,ŚP,28,81,82,Holandia,23',
  'Ismael Saibari,ŚP,25,79,85,Maroko,34',
  'Malik Tillman,ŚPO,24,79,85,USA,7',
  'Guus Til,ŚPO,29,77,77,Holandia,20',
  'Quinten Timber,ŚP,25,80,85,Holandia,8',
  'Hwang In-beom,ŚP,30,78,79,Korea Płd.,4',
  'Antoni Milambo,ŚPO,21,75,86,Holandia,27',
  'Kenneth Taylor,ŚP,24,77,83,Holandia,8',
  'Jordan Henderson,ŚPD,36,76,76,Anglia,6',
  'Kian Fitz-Jim,ŚP,23,73,82,Holandia,28',
  'Davy Klaassen,ŚP,33,76,76,Holandia,18',
  'Jordy Clasie,ŚPD,35,75,75,Holandia,8',
  'Peer Koopmeiners,ŚPD,26,73,78,Holandia,6',
  'Sem Steijn,ŚPO,25,78,83,Holandia,14',
  'Michal Sadílek,ŚP,27,75,78,Czechy,18',
  'Michel Vlap,ŚPO,29,74,75,Holandia,18',
  'Paxten Aaronson,ŚPO,23,74,82,USA,22',
  'Jens Toornstra,ŚP,37,71,71,Holandia,28',
  'Morten Hjulmand,ŚPD,27,82,85,Dania,42',
  'Hidemasa Morita,ŚP,31,79,79,Japonia,5',
  'Daniel Bragança,ŚP,27,78,82,Portugalia,23',
  'Pedro Gonçalves,ŚPO,28,83,84,Portugalia,8',
  'Orkun Kökçü,ŚP,26,81,84,Turcja,10',
  'Florentino Luís,ŚPD,27,80,83,Portugalia,61',
  'Fredrik Aursnes,ŚP,31,80,80,Norwegia,8',
  'Nico González,ŚP,24,80,85,Hiszpania,16',
  'Stephen Eustáquio,ŚPD,30,78,78,Kanada,6',
  'Fábio Vieira,ŚPO,26,78,83,Portugalia,10',
  'Rodrigo Zalazar,ŚP,27,78,82,Urugwaj,16',
  'Ricardo Horta,ŚPO,32,80,80,Portugalia,21',
  'Vitor Carvalho,ŚPD,29,75,76,Brazylia,6',
  'Tiago Silva,ŚP,33,74,74,Portugalia,10',
  'Tomás Händel,ŚPD,26,76,81,Portugalia,8',
  'Hans Vanaken,ŚPO,34,80,80,Belgia,20',
  'Ardon Jashari,ŚPD,24,78,85,Szwajcaria,30',
  'Raphael Onyedika,ŚPD,25,77,83,Nigeria,15',
  'Mario Stroeykens,ŚPO,22,74,84,Belgia,29',
  'Yari Verschaeren,ŚPO,25,73,78,Belgia,10',
  'Mats Rits,ŚP,33,73,73,Belgia,23',
  'Bryan Heynen,ŚP,29,77,78,Belgia,8',
  'Patrik Hrošovský,ŚP,34,74,74,Słowacja,17',
  'Jarne Steuckers,ŚPO,24,74,81,Belgia,7',
  'Cameron Puertas,ŚPO,28,77,79,Hiszpania,23',
  'Charles Vanhoutte,ŚPD,28,74,76,Belgia,24',
  'Sven Kums,ŚP,38,73,73,Belgia,24',
  'Omri Gandelman,ŚP,26,74,79,Izrael,16',
  'Lucas Torreira,ŚPD,30,82,82,Urugwaj,34',
  'Gabriel Sara,ŚP,27,80,83,Brazylia,20',
  'Kerem Demirbay,ŚP,33,76,76,Niemcy,8',
  'Fred,ŚP,33,80,80,Brazylia,35',
  'Sebastian Szymański,ŚPO,27,81,84,Polska,53',
  'İsmail Yüksek,ŚPD,27,78,81,Turcja,5',
  'Gedson Fernandes,ŚP,27,79,82,Portugalia,83',
  'Rafa Silva,ŚPO,33,81,81,Portugalia,27',
  'Al-Musrati,ŚPD,30,77,77,Libia,28',
  'Okay Yokuşlu,ŚPD,32,76,76,Turcja,5',
  'Ozan Tufan,ŚP,31,74,74,Turcja,11',
  'Olivier Kemen,ŚP,30,73,73,Kamerun,5',
  'Lukáš Haraslín,LS,30,77,77,Słowacja,22',
  'Kaan Kairinen,ŚP,28,75,78,Finlandia,6',
  'Qazim Laçi,ŚP,30,74,74,Albania,20',
  'Oscar Dorley,ŚPD,28,76,78,Liberia,19',
  'Lukáš Provod,ŚPO,30,76,77,Czechy,17',
  'Christos Zafeiris,ŚP,23,75,84,Grecja,10',
  'Pavel Šulc,ŚPO,26,78,83,Czechy,31',
  'Lukáš Červ,ŚP,25,75,81,Czechy,6',
  'Lukáš Kalvach,ŚPD,31,75,75,Czechy,23',
  'Callum McGregor,ŚPD,33,77,77,Szkocja,42',
  'Reo Hatate,ŚP,29,77,79,Japonia,41',
  'Arne Engels,ŚP,23,76,84,Belgia,27',
  'Paulo Bernardo,ŚP,24,73,80,Portugalia,28',
  'Mohamed Diomande,ŚP,25,75,82,Wybrzeże Kości S.,42',
  'Nicolas Raskin,ŚP,25,75,81,Belgia,43',
  'Maurits Kjærgaard,ŚP,23,75,84,Dania,14',
  'Mads Bidstrup,ŚPD,25,75,81,Dania,18',
  'Lucas Gourna-Douath,ŚPD,23,74,82,Francja,27',
  'Otar Kiteishvili,ŚPO,30,76,76,Gruzja,10',
  'Tomi Horvat,ŚP,27,73,77,Słowenia,19',
  'Jon Gorenc Stanković,ŚPD,30,74,74,Słowenia,4',
  'Matthias Seidl,ŚPO,25,74,80,Austria,18',
  'Lukas Grgić,ŚPD,31,72,72,Austria,8',
  'Robert Žulj,ŚPO,34,74,74,Austria,10',
  'Sascha Horvath,ŚP,30,72,72,Austria,30',
  'Dominik Fitz,ŚPO,27,73,76,Austria,36',
  'Filip Ugrinic,ŚP,27,76,79,Szwajcaria,7',
  'Sandro Lauper,ŚPD,30,71,71,Szwajcaria,30',
  'Darian Maleš,ŚPO,25,71,78,Szwajcaria,39',
  'Uran Bislimi,ŚP,27,72,76,Szwajcaria,25',
  'Anto Grgić,ŚPD,30,72,72,Szwajcaria,8',
  'Dereck Kutesa,ŚPO,29,74,75,Szwajcaria,17',
  'Timothé Cognat,ŚP,28,72,75,Francja,8',
  'Jordi Quintillà,ŚPD,33,71,71,Hiszpania,8',
  'Christian Witzig,ŚPO,25,71,78,Szwajcaria,7',
  'Leon Avdullahu,ŚPD,22,72,83,Szwajcaria,37',
  'Bledian Krasniqi,ŚP,25,71,78,Szwajcaria,7',
  'Emiliano Martínez,ŚPD,27,74,78,Urugwaj,5',
  'Oliver Sørensen,ŚP,24,74,82,Dania,24',
  'Dario Osorio,ŚPO,22,76,86,Chile,11',
  'Nicolai Vallys,ŚPO,30,74,74,Dania,7',
  'Daniel Wass,ŚP,37,71,71,Dania,10',
  'Lukas Lerager,ŚP,33,74,74,Dania,12',
  'Thomas Delaney,ŚPD,35,74,74,Dania,27',
  'Magnus Mattsson,ŚPO,27,74,78,Dania,8',
  'Mario Dorgeles,ŚP,22,72,83,Wybrzeże Kości S.,18',
  'Piotr Zieliński,ŚP,32,82,82,Polska,7',
  'Jakub Moder,ŚP,27,76,80,Polska,15',
  'Jakub Piotrowski,ŚP,29,75,77,Polska,6',
  'Mateusz Bogusz,ŚPO,25,76,82,Polska,19',
  'Bartosz Slisz,ŚPD,27,74,77,Polska,99',
  'Damian Szymański,ŚPD,31,75,75,Polska,4',
  'Karol Linetty,ŚP,31,74,74,Polska,77',
  'Jacek Góralski,ŚPD,34,66,66,Polska,6',
  'Patryk Dziczek,ŚPD,28,68,71,Polska,16',
  'Filip Jagiełło,ŚP,29,70,71,Polska,24',
  'Mateusz Łęgowski,ŚP,23,68,78,Polska,8',
  'Jakub Kałuziński,ŚPD,24,70,78,Polska,6',

  // Napastnicy / skrzydłowi (N)
  'Luuk de Jong,N,36,78,78,Holandia,9',
  'Ricardo Pepi,N,23,77,85,USA,14',
  'Johan Bakayoko,PS,23,79,86,Belgia,11',
  'Noa Lang,LS,27,80,82,Holandia,10',
  'Ivan Perišić,LS,37,79,79,Chorwacja,5',
  'Santiago Giménez,N,25,80,86,Meksyk,29',
  'Igor Paixão,LS,26,79,83,Brazylia,14',
  'Anis Hadj Moussa,PS,24,75,83,Algieria,23',
  'Ayase Ueda,N,28,75,78,Japonia,9',
  'Brian Brobbey,N,24,78,84,Holandia,9',
  'Mika Godts,LS,21,74,85,Belgia,39',
  'Wout Weghorst,N,34,76,76,Holandia,25',
  'Troy Parrott,N,24,76,82,Irlandia,9',
  'Ruben van Bommel,LS,22,74,84,Holandia,7',
  'Ibrahim Sadiq,PS,26,74,78,Ghana,11',
  'Ricky van Wolfswinkel,N,37,72,72,Holandia,13',
  'Sam Lammers,N,29,74,75,Holandia,10',
  'Viktor Gyökeres,N,28,86,87,Szwecja,9',
  'Francisco Trincão,PS,27,82,84,Portugalia,17',
  'Conrad Harder,N,21,74,85,Dania,19',
  'Vangelis Pavlidis,N,28,82,83,Grecja,14',
  'Kerem Aktürkoğlu,LS,28,80,81,Turcja,17',
  'Ángel Di María,PS,38,79,79,Argentyna,11',
  'Arthur Cabral,N,28,76,78,Brazylia,9',
  'Galeno,LS,29,80,81,Brazylia,13',
  'Pepê,PS,29,79,80,Brazylia,11',
  'Danny Namaso,N,26,74,78,Kamerun,19',
  'Simon Banza,N,30,78,78,DR Konga,17',
  'Amine El Ouazzani,N,25,73,80,Maroko,9',
  'Christos Tzolis,LS,24,79,85,Grecja,8',
  'Andreas Skov Olsen,PS,27,79,81,Dania,7',
  'Gustaf Nilsson,N,29,74,75,Szwecja,19',
  'Kasper Dolberg,N,29,77,78,Dania,12',
  'Anders Dreyer,PS,28,76,77,Dania,36',
  'Tolu Arokodare,N,26,77,82,Nigeria,99',
  'Oh Hyeon-gyu,N,25,73,80,Korea Płd.,9',
  'Mohammed Fuseini,N,24,73,81,Ghana,7',
  'Franjo Ivanović,N,23,75,84,Chorwacja,9',
  'Vincent Janssen,N,32,75,75,Holandia,18',
  'Gyrano Kerk,PS,31,73,73,Surinam,7',
  'Victor Osimhen,N,28,88,89,Nigeria,45',
  'Mauro Icardi,N,33,81,81,Argentyna,9',
  'Barış Alper Yılmaz,PS,26,80,84,Turcja,53',
  'Yunus Akgün,PS,26,77,81,Turcja,11',
  'Youssef En-Nesyri,N,29,81,82,Maroko,19',
  'Edin Džeko,N,40,76,76,Bośnia i Herc.,9',
  'Dušan Tadić,LS,38,78,78,Serbia,10',
  'Allan Saint-Maximin,LS,29,79,80,Francja,97',
  'Ciro Immobile,N,36,78,78,Włochy,17',
  'Semih Kılıçsoy,N,21,75,85,Turcja,9',
  'Ernest Muçi,ŚPO,25,76,82,Albania,23',
  'Denis Drăguș,N,27,75,78,Rumunia,70',
  'Anthony Nwakaeme,LS,37,72,72,Nigeria,9',
  'Krzysztof Piątek,N,31,76,76,Polska,9',
  'Albion Rrahmani,N,26,74,79,Kosowo,11',
  'Veljko Birmančević,PS,28,77,78,Serbia,14',
  'Jan Kuchta,N,29,73,74,Czechy,9',
  'Tomáš Chorý,N,31,75,75,Czechy,25',
  'Mojmír Chytil,N,27,75,78,Czechy,13',
  'Matěj Jurásek,PS,23,73,83,Czechy,33',
  'Prince Adu,N,23,72,81,Ghana,80',
  'Matej Vydra,N,34,73,73,Czechy,11',
  'Kyogo Furuhashi,N,31,77,77,Japonia,8',
  'Daizen Maeda,LS,29,76,77,Japonia,38',
  'Nicolas Kühn,PS,26,76,81,Niemcy,10',
  'Adam Idah,N,25,74,80,Irlandia,9',
  'Cyriel Dessers,N,32,74,74,Nigeria,9',
  'Václav Černý,PS,29,76,77,Czechy,18',
  'Hamza Igamane,N,24,74,82,Maroko,29',
  'Lawrence Shankland,N,31,74,74,Szkocja,9',
  'Bojan Miovski,N,27,75,79,Macedonia Płn.,9',
  'Oscar Gloukh,ŚPO,22,78,88,Izrael,30',
  'Dorgeles Nene,LS,24,75,83,Mali,45',
  'Petar Ratkov,N,23,72,82,Serbia,21',
  'Mika Biereth,N,23,76,84,Dania,18',
  'Seedy Jatta,N,23,71,80,Norwegia,20',
  'Guido Burgstaller,N,37,71,71,Austria,9',
  'Dion Beljo,N,24,74,82,Chorwacja,7',
  'Marin Ljubičić,N,24,73,81,Chorwacja,9',
  'Maximilian Entrup,N,29,72,73,Austria,19',
  'Cédric Itten,N,30,72,72,Szwajcaria,9',
  'Silvère Ganvoula,N,30,71,71,Kongo,35',
  'Joël Monteiro,LS,27,74,77,Szwajcaria,77',
  'Shkelqim Vladi,N,26,71,76,Kosowo,9',
  'Renato Steffen,PS,35,73,73,Szwajcaria,11',
  'Xherdan Shaqiri,PS,35,76,76,Szwajcaria,10',
  'Albian Ajeti,N,29,72,73,Szwajcaria,23',
  'Willem Geubbels,N,25,73,80,Francja,9',
  'Franculino Djú,N,22,74,85,Gwinea Bissau,7',
  'Aral Şimşir,LS,24,74,82,Turcja,58',
  'Adam Buksa,N,30,76,76,Polska,11',
  'Yuito Suzuki,ŚPO,25,76,82,Japonia,28',
  'Mathias Kvistgaarden,N,24,75,83,Dania,36',
  'Mohamed Elyounoussi,LS,32,76,76,Norwegia,10',
  'Jordan Larsson,PS,29,73,74,Szwecja,11',
  'Orri Óskarsson,N,22,76,85,Islandia,9',
  'Karol Świderski,N,29,75,75,Polska,16',
  'Dawid Kownacki,N,29,74,75,Polska,9',
  'Jakub Kamiński,LS,24,75,81,Polska,16',
  'Nicola Zalewski,LS,24,78,84,Polska,59',
  'Michael Ameyaw,PS,26,71,76,Polska,19',
  'Mikael Ishak,N,33,75,75,Szwecja,9',
  'Afimico Pululu,N,27,73,76,DR Konga,10',
  'Kamil Grosicki,LS,38,72,72,Polska,11',
  'Efthymios Koulouris,N,30,73,73,Grecja,9',
  'Ángel Rodado,N,29,71,72,Hiszpania,9',
];

export function pickRealFiller(
  pos: Position,
  existingNames: Set<string>,
  targetOvr: number
): Player | null {
  const candidates = REAL_FILLER_ENTRIES.map((raw) => ({
    raw,
    parts: raw.split(','),
  }))
    .filter(({ parts }) => {
      const name = parts[0].trim();
      const p = parseDetailedPos(parts[1]).p;
      return p === pos && !existingNames.has(name);
    })
    .map(({ raw, parts }) => ({
      raw,
      ovr: +parts[3],
    }));

  if (!candidates.length) return null;

  // Prefer players close to the club's OVR level
  candidates.sort((a, b) => Math.abs(a.ovr - targetOvr) - Math.abs(b.ovr - targetOvr));
  const pool = candidates.slice(0, Math.min(8, candidates.length));
  const chosen = pick(pool);
  return parseRealEntry(chosen.raw);
}

export function pickRealYouth(
  existingNames: Set<string>,
  minAge = 15,
  maxAge = 23,
  minPot = 0
): Player | null {
  const parsed = REAL_YOUTH_ENTRIES.map((raw) => parseRealEntry(raw)).filter(
    (p) => !existingNames.has(p.n)
  );
  if (!parsed.length) return null;

  const filtered = parsed.filter(
    (p) => p.a >= minAge && p.a <= maxAge && p.pot >= minPot
  );
  if (filtered.length) return pick(filtered);

  const byPot = parsed.filter((p) => p.pot >= minPot);
  if (byPot.length) return pick(byPot);

  return pick(parsed);
}

export function collectAllUsedNames(
  squads: Record<string, Player[]>,
  youth: Player[] = [],
  free: Player[] = []
): Set<string> {
  const used = new Set<string>();
  Object.values(squads).forEach((sq) => sq.forEach((p) => used.add(p.n)));
  youth.forEach((p) => used.add(p.n));
  free.forEach((p) => used.add(p.n));
  return used;
}

export function makeUniqueNumbered(squad: Player[]): Player[] {
  const used = new Set<number>();
  const out: Player[] = [];
  for (const p of squad) {
    let n = p.num;
    if (!Number.isInteger(n) || n < 1 || n > 99 || used.has(n)) {
      n = p.p === 'B' ? 13 : rnd(2, 45);
      while (used.has(n)) n = (n % 98) + 1;
    }
    used.add(n);
    out.push(n === p.num ? p : { ...p, num: n });
  }
  return out;
}
