import { CLUBS, LEAGUES, formatMoney, formatSeason, nextId, pick, rnd } from './data';
import type { CareerState, MatchEvent, Player, SocialPost } from './types';

function makeHandle(name: string): string {
  return (
    '@' +
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ł/g, 'l')
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 16)
  );
}

const FAN_PROFILES = [
  ['Kamil Nowak', '@kamil_kibic'],
  ['Tomasz Zieliński', '@tomek_z_trybuny'],
  ['Michał Wójcik', '@michal_meczowy'],
  ['Marta Kowalczyk', '@marta_futbol'],
  ['Piotr Kaczmarek', '@piotr_ultras'],
  ['Ola Wiśniewska', '@ola_stadion'],
];

const INSIDERS = [
  ['Fabrizio Insider', '@FabrizioInsider'],
  ['Tomasz Włodar-Info', '@WlodarTransfery'],
  ['David Orn-Info', '@TransferRadar'],
];

const JOURNALISTS = [
  ['Krzysztof Prasa', '@KrzysztofFutbol'],
  ['Mateusz Borek-Feed', '@KomentatorPL'],
  ['Łukasz Wiśniowski-TV', '@StudioMeczowe'],
];

export function createInitialSocialPosts(state: CareerState): SocialPost[] {
  const club = CLUBS[state.club];
  const league = LEAGUES[state.league];
  const roundLabel = `Sezon ${formatSeason(state.season)} · Start`;

  return [
    {
      id: nextId(),
      author: club.name,
      handle: makeHandle(club.name),
      type: 'club',
      clubId: state.club,
      text: `Nowy rozdział w historii ${club.name}! Zaczynamy sezon ${formatSeason(state.season)} w ${league.name} z nowym menedżerem na ławce. Pierwszy trening już dziś.`,
      tag: 'Oficjalnie',
      likes: rnd(1400, 12500),
      comments: rnd(180, 1100),
      roundLabel,
    },
    {
      id: nextId(),
      author: INSIDERS[0][0],
      handle: INSIDERS[0][1],
      type: 'insider',
      text: `${club.name} ma do dyspozycji ${formatMoney(state.budget)} na wzmocnienia w tym oknie transferowym. Klub już rozmawia z agentami w sprawie pierwszych celów. Czekamy na pierwsze „Here we go!”`,
      tag: 'Transfery',
      likes: rnd(4200, 38000),
      comments: rnd(320, 2900),
      roundLabel,
    },
    {
      id: nextId(),
      author: FAN_PROFILES[0][0],
      handle: FAN_PROFILES[0][1],
      type: 'fan',
      clubId: state.club,
      text: `Oby w tym sezonie było więcej odwagi w taktyce! Nasz cel to walka o najwyższe miejsca w ${league.name}. Trzymam kciuki za nowego trenera!`,
      tag: 'Kibice',
      likes: rnd(120, 890),
      comments: rnd(14, 130),
      roundLabel,
    },
  ];
}

export function generateMatchSocialPosts(
  state: CareerState,
  home: string,
  away: string,
  hg: number,
  ag: number,
  ev: MatchEvent[]
): SocialPost[] {
  const me = state.club;
  const opp = home === me ? away : home;
  const myClub = CLUBS[me];
  const oppClub = CLUBS[opp];
  const gf = home === me ? hg : ag;
  const ga = home === me ? ag : hg;
  const win = gf > ga;
  const draw = gf === ga;
  const bigWin = gf - ga >= 3;
  const bigLoss = ga - gf >= 3;
  const isCloseGame = Math.abs(CLUBS[me].ovr - CLUBS[opp].ovr) <= 3;
  const roundLabel = `Sezon ${formatSeason(state.season)} · Kol. ${state.round}`;

  const posts: SocialPost[] = [];

  // Official club post
  posts.push({
    id: nextId(),
    author: myClub.name,
    handle: makeHandle(myClub.name),
    type: 'club',
    clubId: me,
    text: win
      ? `Koniec meczu! Wygrywamy z ${oppClub.name} ${hg}:${ag}! Dziękujemy za wsparcie z trybun — kolejne trzy punkty zostają u nas.`
      : draw
        ? `Podział punktów po zaciętym spotkaniu z ${oppClub.name} (${hg}:${ag}). Walczymy dalej w następnej kolejce.`
        : `Niestety przegrywamy z ${oppClub.name} ${hg}:${ag}. Wyciągamy wnioski i wracamy silniejsi.`,
    tag: isCloseGame ? 'Mecz kolejki' : 'Wynik meczu',
    likes: win ? rnd(3500, 29000) : draw ? rnd(1200, 8500) : rnd(900, 6200),
    comments: win ? rnd(280, 1900) : rnd(410, 2400),
    roundLabel,
  });

  // Goal scorer praise or red card drama
  const myGoals = ev.filter((e) => e.t === me && e.k === 'g');
  const myReds = ev.filter((e) => e.t === me && e.k === 'r');
  const myInjs = ev.filter((e) => e.t === me && e.k === 'i');
  const fan = pick(FAN_PROFILES);

  if (myGoals.length > 0 && win) {
    const goalEv = myGoals[myGoals.length - 1];
    const pl = (state.squads[me] || []).find((p) => p.id === goalEv.pid);
    posts.push({
      id: nextId(),
      author: fan[0],
      handle: fan[1],
      type: 'fan',
      clubId: me,
      text: bigWin
        ? `Co za koncert ${myClub.name} (${hg}:${ag})! ${pl ? `${pl.n} gra dziś jak z innej planety.` : 'Cały zespół zasłużył na owację na stojąco!'}`
        : `Ważne zwycięstwo ${hg}:${ag}! ${pl ? `${pl.n} robi różnicę wtedy, kiedy najbardziej tego potrzebujemy.` : 'Taką walkę chce się oglądać co kolejkę.'}`,
      tag: 'Kibice',
      likes: rnd(340, 2800),
      comments: rnd(32, 290),
      roundLabel,
    });
  } else if (!win) {
    posts.push({
      id: nextId(),
      author: fan[0],
      handle: fan[1],
      type: 'fan',
      clubId: me,
      text: bigLoss
        ? `Bolesna porażka ${hg}:${ag} z ${oppClub.name}. Taktyka zupełnie nie wypaliła, czas na zmiany w składzie przed kolejnym meczem.`
        : draw
          ? `Remis ${hg}:${ag} z ${oppClub.name} — niedosyt jest duży, bo trzy punkty były dziś w zasięgu.`
          : `Przegrać z ${oppClub.name} ${hg}:${ag} boli podwójnie. Może czas dać szansę komuś z ławki?`,
      tag: 'Kibice',
      likes: rnd(210, 1900),
      comments: rnd(55, 420),
      roundLabel,
    });
  }

  // Journalist reaction for derbies / red cards / injuries
  if (myReds.length > 0) {
    const journo = pick(JOURNALISTS);
    posts.push({
      id: nextId(),
      author: journo[0],
      handle: journo[1],
      type: 'journalist',
      text: `Czerwona kartka dla zawodnika ${myClub.name} mocno ustawiła mecz z ${oppClub.name}. Czy agresywny odbiór był wart takiego ryzyka?`,
      tag: 'Analiza',
      likes: rnd(820, 6400),
      comments: rnd(140, 890),
      roundLabel,
    });
  } else if (myInjs.length > 0) {
    const journo = pick(JOURNALISTS);
    const injPl = (state.squads[me] || []).find((p) => p.id === myInjs[0].pid);
    posts.push({
      id: nextId(),
      author: journo[0],
      handle: journo[1],
      type: 'journalist',
      text: `Złe wiadomości dla ${myClub.name}: ${injPl ? injPl.n : 'podstawowy piłkarz'} opuścił murawę z urazem po starciu z ${oppClub.name}. Klub sprawdza, jak długo potrwa przerwa.`,
      tag: 'Raport medyczny',
      likes: rnd(650, 4800),
      comments: rnd(90, 560),
      roundLabel,
    });
  } else if (isCloseGame || bigWin) {
    const journo = pick(JOURNALISTS);
    posts.push({
      id: nextId(),
      author: journo[0],
      handle: journo[1],
      type: 'journalist',
      text: `Świetne widowisko w ${LEAGUES[state.league].name}: ${CLUBS[home].name} – ${CLUBS[away].name} (${hg}:${ag}). Ten mecz pokazał, dlaczego taktyczne detale decydują o punktach.`,
      tag: 'Komentarz',
      likes: rnd(1100, 9200),
      comments: rnd(130, 740),
      roundLabel,
    });
  }

  return posts;
}

export function generateTransferSocialPosts(
  state: CareerState,
  player: Player,
  kind: 'buy' | 'loan' | 'free' | 'sell' | 'buyback' | 'promote',
  fee: number,
  otherClubId?: string
): SocialPost[] {
  const club = CLUBS[state.club];
  const otherClub = otherClubId ? CLUBS[otherClubId] : undefined;
  const roundLabel = `Sezon ${formatSeason(state.season)} · Kol. ${state.round + 1}`;
  const isStar = player.o >= 78 || fee >= 15;
  const posts: SocialPost[] = [];

  if (kind === 'buy' || kind === 'loan' || kind === 'free' || kind === 'buyback') {
    const insider = pick(INSIDERS);
    const headline =
      kind === 'loan'
        ? `${player.n} dołącza do ${club.name} na wypożyczenie${otherClub ? ` z ${otherClub.name}` : ''}! Dokumenty podpisane.`
        : kind === 'free'
          ? `${player.n} wolnym transferem w ${club.name}! Piłkarz przeszedł testy medyczne i podpisał kontrakt.`
          : kind === 'buyback'
            ? `${club.name} uruchamia klauzulę pierwokupu! ${player.n} wraca za ${formatMoney(fee)}.`
            : `${isStar ? 'HERE WE GO! ' : ''}${player.n} nowym zawodnikiem ${club.name}! Umowa${otherClub ? ` z ${otherClub.name}` : ''} domknięta, opłata na start: ${formatMoney(fee)}.`;

    posts.push({
      id: nextId(),
      author: insider[0],
      handle: insider[1],
      type: 'insider',
      text: headline,
      tag: isStar ? 'Here we go!' : 'Transfer',
      likes: isStar ? rnd(28000, 140000) : rnd(3200, 19000),
      comments: isStar ? rnd(1900, 9500) : rnd(210, 1400),
      roundLabel,
    });

    const fan = pick(FAN_PROFILES);
    posts.push({
      id: nextId(),
      author: fan[0],
      handle: fan[1],
      type: 'fan',
      clubId: state.club,
      text:
        isStar
          ? `Nie wierzę! ${player.n} (OVR ${player.o}) w koszulce ${club.name}! Zarząd wreszcie posłuchał kibiców.`
          : `Dobry ruch kadrowy: ${player.n} zwiększy rywalizację w zespole. Powodzenia!`,
      tag: 'Kibice',
      likes: rnd(300, 2900),
      comments: rnd(25, 210),
      roundLabel,
    });
  } else if (kind === 'sell') {
    const insider = pick(INSIDERS);
    posts.push({
      id: nextId(),
      author: insider[0],
      handle: insider[1],
      type: 'insider',
      text: `${isStar ? 'Here we go! ' : ''}${player.n} opuszcza ${club.name}${otherClub ? ` i przenosi się do ${otherClub.name}` : ''} za ${formatMoney(fee)}. Szczegóły klauzul zostały uzgodnione.`,
      tag: 'Transfer wychodzący',
      likes: isStar ? rnd(18000, 82000) : rnd(2400, 14000),
      comments: rnd(480, 3200),
      roundLabel,
    });

    if (player.o >= club.ovr - 1) {
      const fan = pick(FAN_PROFILES);
      posts.push({
        id: nextId(),
        author: fan[0],
        handle: fan[1],
        type: 'fan',
        clubId: state.club,
        text: `Oddać ${player.n} w takim momencie?! Oby trener miał już w głowie godnego następcę, bo inaczej będzie gorąco.`,
        tag: 'Dyskusja',
        likes: rnd(620, 4100),
        comments: rnd(140, 820),
        roundLabel,
      });
    }
  } else if (kind === 'promote') {
    posts.push({
      id: nextId(),
      author: club.name,
      handle: makeHandle(club.name),
      type: 'club',
      clubId: state.club,
      text: `Z akademii prosto do pierwszego zespołu! ${player.n} (${player.a} l., potencjał ${player.pot}) oficjalnie dołącza do kadry seniorów.`,
      tag: 'Akademia',
      likes: rnd(1800, 11000),
      comments: rnd(120, 740),
      roundLabel,
    });
  }

  return posts;
}

export function generateSeasonSocialPost(
  state: CareerState,
  place: number,
  wonTitle: boolean
): SocialPost {
  const club = CLUBS[state.club];
  const league = LEAGUES[state.league];
  return {
    id: nextId(),
    author: wonTitle ? club.name : JOURNALISTS[0][0],
    handle: wonTitle ? makeHandle(club.name) : JOURNALISTS[0][1],
    type: wonTitle ? 'club' : 'journalist',
    clubId: wonTitle ? state.club : undefined,
    text: wonTitle
      ? `MISTRZOWIE! ${club.name} kończy sezon ${formatSeason(state.season)} na 1. miejscu w ${league.name}! Trofeum trafia do gabloty.`
      : `${club.name} zakończył sezon ${formatSeason(state.season)} na ${place}. miejscu w ${league.name}. Czas na podsumowania i letnie okno transferowe.`,
    tag: wonTitle ? 'Mistrzostwo' : 'Podsumowanie',
    likes: wonTitle ? rnd(65000, 210000) : rnd(1800, 12000),
    comments: wonTitle ? rnd(4800, 18000) : rnd(190, 960),
    roundLabel: `Koniec sezonu ${formatSeason(state.season)}`,
  };
}
