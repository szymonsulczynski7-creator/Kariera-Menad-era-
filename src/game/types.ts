export type Position = 'B' | 'O' | 'P' | 'N';

export type DetailedPosition =
  | 'BR'
  | 'ŚO'
  | 'PO'
  | 'LO'
  | 'ŚPD'
  | 'ŚP'
  | 'ŚPO'
  | 'PS'
  | 'LS'
  | 'N';

export type FormKey =
  | '4-3-3'
  | '4-3-3 Ofensywne'
  | '4-3-3 Defensywne'
  | '4-2-3-1'
  | '4-2-3-1 Szerokie'
  | '4-1-2-1-2 Wąskie (Diament)'
  | '4-4-2'
  | '3-5-2'
  | '3-4-3'
  | '3-4-2-1'
  | '3-3-4'
  | '5-3-2'
  | '5-2-3';

export type TackleMode = 'cautious' | 'normal' | 'aggressive';

export type InPossessionTactic = 'wide' | 'wall' | 'behind' | 'patient';
export type OutOfPossessionTactic = 'gegenpress' | 'midblock' | 'lowblock' | 'wingtrap';

export interface LineInstructions {
  def: 'stay' | 'join';
  mid: 'mark' | 'free';
  att: 'run' | 'drop';
}

export type SocialAuthorType = 'insider' | 'fan' | 'club' | 'journalist';

export interface SocialPost {
  id: number;
  author: string;
  handle: string;
  type: SocialAuthorType;
  clubId?: string;
  text: string;
  tag: string;
  likes: number;
  comments: number;
  liked?: boolean;
  roundLabel: string;
}

export type PresetStyle =
  | 'Gegenpressing'
  | 'Tiki-Taka'
  | 'Kontratak'
  | 'Niski blok'
  | 'Gra skrzydłami'
  | 'Zrównoważony';

export type TrainingKey = 'atak' | 'obrona' | 'technika' | 'regeneracja';

export type SetPieceKey = 'cap' | 'pen' | 'fk' | 'cor';

export type CommandKey = 'bus' | 'all' | 'time' | 'press';

export type SquadRole = 'key' | 'starter' | 'rotation' | 'prospect';

export type TeamTalkKey = 'praise' | 'motivate' | 'criticize' | 'calm';

export type MatchViewMode = 'text' | '2d' | '3d' | '4d';

export type MatchWeather = 'clear' | 'rain' | 'snow' | 'sun';

export interface Player {
  id: number;
  n: string;
  p: Position;
  posDetail?: DetailedPosition;
  nat?: string;
  a: number;
  o: number;
  pot: number;
  f: number;
  inj: number;
  num: number;
  goals?: number;
  assists?: number;
  apps?: number;
  cleanSheets?: number;
  foot?: 'L' | 'P';
  formMod?: number; // dynamic OVR form modifier (-5..+5)
  lastRating?: number; // last match rating (5.0..9.9)
  benchStreak?: number; // consecutive matches spent unused on bench
  yellows?: number;
  susp?: number; // matches remaining suspended (red card or 4 yellows)
  yearsAtClub?: number; // seasons in current club/country for naturalization
  dualNat?: string; // optional dual citizenship nation code
  cappedFor?: string | null; // nation code if already capped at senior level
  snubbedByOrigin?: boolean; // frustrated star overlooked by powerhouse NT
  wage?: number;
  contractYears?: number;
  squadRole?: SquadRole;
  releaseClause?: number | null;
  transferListed?: boolean;
  loanListed?: boolean;
  loanFrom?: string | null;
  loanBuyOption?: number | null;
  loanSeasonsLeft?: number;
  loanBackTo?: string | null; // bought player loaned back to former club until end of season
  leavingTo?: string | null; // sold player staying with us on loan until end of season
  marketValue?: number; // cached Transfermarkt 2026/27 valuation in mln €
  altPositions?: DetailedPosition[]; // naturally known or trained alternative positions
  posTraining?: {
    target: DetailedPosition;
    progress: number;
    total: number;
  } | null;
}

export type KitPattern = 'solid' | 'stripes' | 'hoops' | 'halves';

export interface KitConfig {
  pattern: KitPattern;
  primary: string;
  secondary: string;
  shorts: string;
}

export interface ClubKits {
  home: KitConfig;
  away: KitConfig;
  third: KitConfig;
}

export interface DeadlineDeal {
  id: number;
  player: Player;
  sellerClubId: string;
  askPrice: number;
  discountPrice: number;
  discountPct: number;
  expiresHour: number; // 9..24 (08:00..00:00)
  claimed?: boolean;
  expired?: boolean;
}

export interface DeadlineIncomingOffer {
  id: number;
  playerId: number;
  playerName: string;
  buyerClubId: string;
  fee: number;
  hour: number;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
}

export interface DeadlineNewsItem {
  id: number;
  hour: string;
  text: string;
  hot?: boolean;
}

export interface DeadlineDayState {
  window: 'summer' | 'winter';
  round: number;
  hour: number; // 8..24 (where 24 = 00:00)
  news: DeadlineNewsItem[];
  deals: DeadlineDeal[];
  incoming: DeadlineIncomingOffer[];
  done?: boolean;
}

export type CareerMode = 'club' | 'national';

export interface NationalTeamDef {
  code: string;
  name: string;
  federation: string;
  confed: 'UEFA' | 'CONMEBOL' | 'CONCACAF' | 'AFC' | 'CAF' | 'OFC';
  flag: string;
  color1: string;
  color2: string;
  shorts: string;
  reputation: number; // 65..95
  natKeys: string[]; // matching Player.nat values
  leagueCountries: string[]; // matching LEAGUES[i].country for 3-season residency naturalization
}

export type IntlStage =
  | 'friendly'
  | 'nations_group'
  | 'nl_sf'
  | 'nl_final'
  | 'qualifiers'
  | 'wc_qual'
  | 'group'
  | 'r16'
  | 'qf'
  | 'sf'
  | 'final'
  | 'done';

export type NationsLeagueDiv = 'A' | 'B' | 'C' | 'D';

export type IntlCycleYear = 1 | 2 | 3 | 4;

export interface IntlFriendlyPlan {
  oppCode: string;
  venue: 'home' | 'away';
  tier: 'top' | 'mid' | 'low';
}

export interface IntlBracketSlot {
  stage: 'r16' | 'qf' | 'sf' | 'final';
  oppCode: string;
  played?: boolean;
  won?: boolean;
  score?: string;
}

export interface IntlMedalCeremony {
  tournamentName: string;
  year: number;
  medal: 'gold' | 'silver' | 'bronze' | 'none';
  championCode: string;
  runnerUpCode: string;
  thirdCode: string;
  topScorerName?: string;
  topScorerGoals?: number;
  summary: string;
}

export interface IntlGroupRow {
  code: string;
  name: string;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}

export interface SuperstarOfferTerms {
  promisedRole: 'key' | 'rotation';
  guaranteedXI: boolean;
  captaincyAndNo10: boolean;
  useManagerRep: boolean;
}

export interface IntlScoutLead {
  playerId: number;
  clubId: string;
  originCode: string;
  reasonLabel: string;
  rootsDetail: string;
  urgencyWindowsLeft: number;
  snubbed: boolean;
  claimed?: boolean;
  lostToOrigin?: boolean;
}

export interface CenturyTransferBanner {
  playerName: string;
  ovr: number;
  originName: string;
  flag: string;
  clubName: string;
}

export interface IntlState {
  nationCode: string;
  squadIds: number[]; // 23-26 selected player IDs
  naturalizedThisSeason: number; // max 2 per season
  naturalizedIds: number[];
  fanSupport: number; // 0..100
  fedTrust: number; // 0..100
  chemistry?: number; // 0..100 zgranie zespołu
  wins?: number; // international wins for manager reputation
  stage: IntlStage;
  tournamentName: string;
  cycleYear?: IntlCycleYear; // 1: LN, 2: EURO/Copa, 3: LN + el. MŚ, 4: el. MŚ + Mundial
  subPhase?: 'nations' | 'wc_qual' | 'euro' | 'mundial'; // helps Year 3 & 4 transitions
  nlDivision?: NationsLeagueDiv;
  nationsLeagueDivisions?: Record<string, NationsLeagueDiv>;
  nlResult?: 'promoted' | 'stayed' | 'relegated' | 'final_four' | null;
  pots?: string[][]; // 4 draw pots
  qualRound?: number;
  qualWins?: number;
  groupTable: IntlGroupRow[];
  groupOpponents: string[]; // 3 rival nation codes
  groupRound: number; // 0, 1, 2
  knockoutOpponents: Partial<Record<'r16' | 'qf' | 'sf' | 'final', string>>;
  bracketHistory?: IntlBracketSlot[];
  bracketTree?: TournamentBracket | null;
  callupConfirmed?: boolean; // must confirm 23-26 before each window
  callupWindowLabel?: string;
  callupPendingBreak?: boolean; // stops club progression until confirmed
  lastBreakRound?: number; // avoids repeating same break round
  scheduledFriendly?: IntlFriendlyPlan | null;
  returnStageAfterFriendly?: IntlStage | null;
  friendlyCount?: number;
  ceremony?: IntlMedalCeremony | null;
  trophies: string[];
  lastSummary?: string;
  tourneyGoals?: Record<number, { name: string; goals: number }>;
  scoutTargets?: IntlScoutLead[];
  scoutWindowKey?: string;
  centuryTransferBanner?: CenturyTransferBanner | null;
}

export interface PenaltyShootoutResult {
  home: number;
  away: number;
  winner: string;
  log: string[];
}

export interface ClubInfo {
  id: string;
  name: string;
  abbr: string;
  primary: string;
  secondary: string;
  stripe: string;
  budget: number;
  ovr: number;
  leagueId: number;
}

export interface LeagueDef {
  id: number;
  name: string;
  country: string;
  zones: [number, number, number, number, number];
}

export type TableRow = [number, number, number, number, number, number, number];

export type ShotOutcomeType =
  | 'top_corner'
  | 'finesse'
  | 'woodwork'
  | 'parried_corner'
  | 'rebound_goal'
  | 'saved'
  | 'wide';

export interface MatchEvent {
  m: number;
  t: string;
  k: 'g' | 's' | 'o' | 'y' | 'r' | 'i' | 'i2' | 'z';
  txt: string;
  pid?: number;
  apid?: number;
  shotType?: ShotOutcomeType;
  curved?: boolean;
}

export interface MatchTeamStats {
  s: number;
  c: number;
  sp: number;
  r: number;
  y: number;
}

export interface MatchState {
  teams: [string, string];
  opp: string;
  oppStyle: PresetStyle;
  min: number;
  resumed?: boolean;
  talkDone?: boolean;
  talkChoice?: TeamTalkKey | null;
  talkAttBonus?: number;
  talkDefBonus?: number;
  talkMsg?: string;
  ev: MatchEvent[];
  on: Record<string, Array<number | null>>;
  sta: Record<number, number>;
  off: number[];
  subs: number;
  yel: Record<number, number>;
  cmd: CommandKey | null;
  st: Record<string, MatchTeamStats>;
  homeKit?: KitConfig;
  awayKit?: KitConfig;
  isIntl?: boolean;
  isCup?: boolean;
  cupStage?: BracketStageKey;
  isKnockout?: boolean;
  matchLabel?: string;
  extraTime?: boolean;
  penalties?: PenaltyShootoutResult | null;
  homeName?: string;
  awayName?: string;
  homeAbbr?: string;
  awayAbbr?: string;
  weather?: MatchWeather;
}

export interface MatchRecord {
  season: number;
  round: number;
  home: string;
  away: string;
  hg: number;
  ag: number;
  outcome: 'W' | 'R' | 'P';
}

export interface InstallmentObligation {
  id: number;
  playerName: string;
  amountPerSeason: number;
  seasonsLeft: number;
  direction: 'pay' | 'receive';
}

export interface BonusClause {
  id: number;
  playerId: number;
  playerName: string;
  clubId: string;
  type: 'apps20' | 'goals15';
  amount: number;
  direction: 'pay' | 'receive';
  triggered?: boolean;
}

export interface BuybackClause {
  id: number;
  playerId: number;
  playerName: string;
  buyerClubId: string;
  price: number;
  expiresSeason: number;
}

export interface SellOnClause {
  playerId: number;
  playerName: string;
  pct: number;
  direction: 'pay' | 'receive';
}

export interface TransferOffer {
  dealType: 'permanent' | 'loan';
  upfront: number;
  installments: number; // total over 2 next seasons
  swapPlayerId: number | null;
  bonusType: 'none' | 'apps20' | 'goals15';
  bonusAmount: number;
  sellOnPct: number; // 0, 10, 15, 20, 25
  loanBuyOption: number;
  loanBack?: boolean;
}

export interface SellDemand {
  price: number;
  buybackEnabled: boolean;
  buybackPrice: number;
  sellOnPct: number; // 0, 10, 15, 20, 25
  bonusAppsAmount: number;
  loanBack?: boolean;
}

export interface ContractOffer {
  wage: number; // tys. € weekly
  years: number; // 1-5
  role: SquadRole;
  releaseClause: number | null; // mln €
}

export interface IncomingClubOffer {
  id: number;
  playerId: number;
  playerName: string;
  buyerClubId: string;
  dealType: 'transfer' | 'loan';
  fee: number;
  loanBuyOption?: number | null;
  expiresRound: number;
}

export interface ShortlistAlert {
  id: number;
  playerId: number;
  playerName: string;
  sellerClubId: string;
  rivalClubId: string;
  rivalBid: number;
}

export type SponsorType = 'safe' | 'bonus' | 'youth';

export interface SponsorOffer {
  id: string;
  name: string;
  tagline: string;
  type: SponsorType;
  upfront: number;
  winBonus: number;
  youthAppBonus: number;
  titleBonus: number;
}

export interface ActiveSponsor {
  name: string;
  type: SponsorType;
  upfrontPaid: number;
  winBonus: number;
  youthAppBonus: number;
  titleBonus: number;
  earnedTotal: number;
}

export interface FacilitiesState {
  stadium: number; // 1..5
  training: number; // 1..5
  academy?: number; // 1..5
  medical?: number; // 1..5
  scouting?: number; // 1..5
}

export type FacilityKind = 'stadium' | 'training' | 'academy' | 'medical' | 'scouting';

export type BracketStageKey = 'r16' | 'qf' | 'sf' | 'final';

export interface BracketMatch {
  id: string;
  stage: BracketStageKey;
  homeId: string | null;
  awayId: string | null;
  homeScore?: number;
  awayScore?: number;
  leg1HomeScore?: number;
  leg1AwayScore?: number;
  leg2HomeScore?: number;
  leg2AwayScore?: number;
  penHome?: number;
  penAway?: number;
  winnerId?: string | null;
  played: boolean;
}

export interface BracketRound {
  stage: BracketStageKey;
  label: string;
  isTwoLegged?: boolean;
  matches: BracketMatch[];
}

export interface TournamentBracket {
  title: string;
  kind: 'club_cup' | 'intl';
  rounds: BracketRound[];
  championId?: string | null;
}

export interface DomesticCupState {
  name: string;
  season: number;
  bracket: TournamentBracket;
  currentStage: BracketStageKey | 'done';
  userEliminated: boolean;
  scheduledRounds: Record<BracketStageKey, number>;
  playedStages: BracketStageKey[];
}

export interface BoardGoal {
  season: number;
  title: string;
  description: string;
  targetPlace: number;
  minSafePlace: number;
  cupBonusTarget?: string;
}

export interface ManagerOffer {
  id: string;
  kind: 'club' | 'national';
  clubId?: string;
  nationCode?: string;
  name: string;
  leagueName: string;
  ovrOrRep: number;
  budget?: number;
  pitch: string;
  goalLabel: string;
}

export interface CareerTrophyEntry {
  id: string;
  season: number;
  category: 'league' | 'cup' | 'intl' | 'ballon_dor' | 'top_scorer';
  title: string;
  subtitle: string;
  clubOrNationId?: string;
  playerName?: string;
}

export interface SeasonAwardPlayer {
  player: Player;
  clubId: string;
  value: number;
  score?: number;
}

export interface SeasonSummaryData {
  season: number;
  clubId: string;
  leagueName: string;
  place: number;
  totalTeams: number;
  points: number;
  goal: BoardGoal;
  goalAchieved: boolean;
  goalPartial: boolean;
  sacked: boolean;
  sackReason?: string;
  cupChampionId?: string | null;
  cupName?: string;
  topScorer: SeasonAwardPlayer | null;
  topAssister: SeasonAwardPlayer | null;
  ballonDorTop3: SeasonAwardPlayer[];
  ballonDorUserWon: boolean;
  topScorerUserWon: boolean;
  newTrophies: CareerTrophyEntry[];
  offers: ManagerOffer[];
}

export interface StaffState {
  assistant: boolean;
  gkCoach: boolean;
  doctor: boolean;
}

export interface PressOption {
  id: string;
  label: string;
  moraleDelta: number;
  trustDelta: number;
  headline: string;
  quote: string;
}

export interface PressConference {
  id: number;
  round: number;
  reporter: string;
  outlet: string;
  question: string;
  options: [PressOption, PressOption, PressOption];
}

export interface PitchCoord {
  x: number;
  y: number;
}

export interface CustomTacticPreset {
  id: string;
  name: string;
  formName: string;
  coords: Record<number, PitchCoord>;
  xi?: Array<number | null>;
}

export type TacticMode = 'fixed' | 'freeform';

export type PlayerInstructionGroup = 'DEF' | 'MID' | 'ATT';

export type PlayerInstructionId =
  | 'stay_back'
  | 'overlap'
  | 'box_setpieces'
  | 'dl_playmaker'
  | 'box_to_box'
  | 'free_roam'
  | 'hold_center'
  | 'cut_inside'
  | 'stay_wide'
  | 'get_in_behind'
  | 'false_nine';

export type PassingStyle = 'short' | 'balanced' | 'long' | 'counter';
export type AttackFocus = 'center' | 'left' | 'right' | 'wings';
export type DefLineLevel = 'low' | 'mid' | 'high';
export type PressLevel = 'save' | 'balanced' | 'gegenpress';

export interface SavedLineupSnapshot {
  xi: Array<number | null>;
  bench?: number[];
  form: FormKey;
  style: PresetStyle | 'Własny';
  ins: [number, number, number, number];
  tacticMode?: TacticMode;
  customCoords?: Record<number, PitchCoord>;
  roles: Record<number, string>;
}

export interface SavedLineupPreset extends SavedLineupSnapshot {
  id: string;
  name: string;
}

export interface CareerState {
  club: string;
  league: number;
  crest: string | null;
  season: number;
  round: number;
  squads: Record<string, Player[]>;
  xi: Array<number | null>;
  bench?: number[];
  preMatchBackup?: SavedLineupSnapshot | null;
  lineupPresets?: SavedLineupPreset[];
  form: FormKey;
  style: PresetStyle | 'Własny';
  ins: [number, number, number, number];
  inPossession?: InPossessionTactic;
  outOfPossession?: OutOfPossessionTactic;
  lineInstr?: LineInstructions;
  tackle?: TackleMode;
  offsideTrap?: boolean;
  tacticMode?: TacticMode;
  customCoords?: Record<number, PitchCoord>;
  customPresets?: CustomTacticPreset[];
  playerInstructions?: Record<number, PlayerInstructionId[]>;
  passingStyle?: PassingStyle;
  attackFocus?: AttackFocus;
  defLineLevel?: DefLineLevel;
  pressLevel?: PressLevel;
  roles: Record<number, string>;
  sp: Partial<Record<SetPieceKey, number>>;
  table: Record<string, TableRow>;
  budget: number;
  wageCap: number;
  trust: number;
  morale: number;
  trophies: string[];
  careerHistory?: CareerTrophyEntry[];
  training: TrainingKey;
  youth: Player[];
  scout: number | null;
  news: string;
  tries: Record<number, number>;
  free: Player[];
  history?: MatchRecord[];
  installments?: InstallmentObligation[];
  bonuses?: BonusClause[];
  buybacks?: BuybackClause[];
  sellOns?: SellOnClause[];
  socialFeed?: SocialPost[];
  kits?: ClubKits;
  deadline?: DeadlineDayState | null;
  mode?: CareerMode;
  intl?: IntlState | null;
  intlOffer?: string | null; // nation code offered to high-rep club manager
  clubForm?: Record<string, Array<'W' | 'D' | 'L'>>; // last 5 results per club
  clubMomentum?: Record<string, 'hot' | 'crisis' | null>;
  shortlistIds?: number[];
  shortlistAlerts?: ShortlistAlert[];
  incomingOffers?: IncomingClubOffer[];
  sponsor?: ActiveSponsor | null;
  sponsorOffers?: SponsorOffer[] | null;
  facilities?: FacilitiesState;
  staff?: StaffState;
  pressPending?: PressConference | null;
  cup?: DomesticCupState | null;
  boardGoal?: BoardGoal | null;
  isSacked?: boolean;
  pendingJobOffers?: ManagerOffer[] | null;
  seasonFinance?: {
    stadiumIncome: number;
    transferSales: number;
    prizeOtherIncome: number;
    wagesPaid: number;
    transferBuys: number;
    clubUpgradeOther: number;
  };
}
