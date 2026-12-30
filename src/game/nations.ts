import {
  CLUBS,
  DEFAULT_LINE_INSTR,
  LEAGUES,
  PRESETS,
  REAL_SQUADS,
  ROLES,
  SET_PIECE_LABELS,
  ensureUniqueNumbers,
  nextId,
  norm,
  pick,
  rnd,
} from './data';
import {
  getRealFreeAgents,
  parseRealEntry,
} from './squads/real_pool';
import { getSupplementalNationPlayers } from './squads/real_nations';
import { getEffectiveOvr, seedInitialPlayerForm } from './form';
import {
  buildFourPots,
  cycleYearOf,
  drawGroupFromPots,
  getCycleTournamentTitle,
  getFriendlyTier,
  getWindowLabelForIntl,
  initNationsLeagueDivisions,
  makeCallupSocialPosts,
  makeEmptyGroupTable,
  promoteDivision,
  relegateDivision,
} from './intl_cycle';
import type {
  CareerState,
  CenturyTransferBanner,
  IntlBracketSlot,
  IntlCycleYear,
  IntlFriendlyPlan,
  IntlMedalCeremony,
  IntlScoutLead,
  IntlState,
  KitConfig,
  MatchState,
  NationalTeamDef,
  NationsLeagueDiv,
  PenaltyShootoutResult,
  Player,
  PresetStyle,
  SetPieceKey,
  SocialPost,
  SuperstarOfferTerms,
} from './types';

export const NATIONAL_TEAMS: NationalTeamDef[] = [
  // UEFA (55)
  { code: 'PL', name: 'Polska', federation: 'PZPN', confed: 'UEFA', flag: '🇵🇱', color1: '#ffffff', color2: '#dc143c', shorts: '#dc143c', reputation: 76, natKeys: ['Polska'], leagueCountries: ['Polska'] },
  { code: 'DE', name: 'Niemcy', federation: 'DFB', confed: 'UEFA', flag: '🇩🇪', color1: '#ffffff', color2: '#111827', shorts: '#111827', reputation: 90, natKeys: ['Niemcy'], leagueCountries: ['Niemcy'] },
  { code: 'ES', name: 'Hiszpania', federation: 'RFEF', confed: 'UEFA', flag: '🇪🇸', color1: '#dc2626', color2: '#facc15', shorts: '#1e3a8a', reputation: 93, natKeys: ['Hiszpania'], leagueCountries: ['Hiszpania'] },
  { code: 'FR', name: 'Francja', federation: 'FFF', confed: 'UEFA', flag: '🇫🇷', color1: '#1d4ed8', color2: '#ffffff', shorts: '#ffffff', reputation: 94, natKeys: ['Francja'], leagueCountries: ['Francja'] },
  { code: 'EN', name: 'Anglia', federation: 'The FA', confed: 'UEFA', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', color1: '#ffffff', color2: '#1e3a8a', shorts: '#1e3a8a', reputation: 92, natKeys: ['Anglia'], leagueCountries: ['Anglia'] },
  { code: 'IT', name: 'Włochy', federation: 'FIGC', confed: 'UEFA', flag: '🇮🇹', color1: '#0284c7', color2: '#ffffff', shorts: '#ffffff', reputation: 86, natKeys: ['Włochy'], leagueCountries: ['Włochy'] },
  { code: 'PT', name: 'Portugalia', federation: 'FPF', confed: 'UEFA', flag: '🇵🇹', color1: '#b91c1c', color2: '#15803d', shorts: '#15803d', reputation: 89, natKeys: ['Portugalia'], leagueCountries: ['Portugalia'] },
  { code: 'NL', name: 'Holandia', federation: 'KNVB', confed: 'UEFA', flag: '🇳🇱', color1: '#f97316', color2: '#111827', shorts: '#f97316', reputation: 88, natKeys: ['Holandia'], leagueCountries: ['Holandia'] },
  { code: 'BE', name: 'Belgia', federation: 'RBFA', confed: 'UEFA', flag: '🇧🇪', color1: '#991b1b', color2: '#facc15', shorts: '#991b1b', reputation: 83, natKeys: ['Belgia'], leagueCountries: ['Belgia'] },
  { code: 'HR', name: 'Chorwacja', federation: 'HNS', confed: 'UEFA', flag: '🇭🇷', color1: '#dc2626', color2: '#ffffff', shorts: '#ffffff', reputation: 82, natKeys: ['Chorwacja'], leagueCountries: [] },
  { code: 'CZ', name: 'Czechy', federation: 'FAČR', confed: 'UEFA', flag: '🇨🇿', color1: '#dc2626', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 77, natKeys: ['Czechy'], leagueCountries: ['Czechy'] },
  { code: 'DK', name: 'Dania', federation: 'DBU', confed: 'UEFA', flag: '🇩🇰', color1: '#dc2626', color2: '#ffffff', shorts: '#ffffff', reputation: 81, natKeys: ['Dania'], leagueCountries: ['Dania'] },
  { code: 'CH', name: 'Szwajcaria', federation: 'SFV', confed: 'UEFA', flag: '🇨🇭', color1: '#dc2626', color2: '#ffffff', shorts: '#ffffff', reputation: 80, natKeys: ['Szwajcaria'], leagueCountries: ['Szwajcaria'] },
  { code: 'AT', name: 'Austria', federation: 'ÖFB', confed: 'UEFA', flag: '🇦🇹', color1: '#dc2626', color2: '#ffffff', shorts: '#111827', reputation: 79, natKeys: ['Austria'], leagueCountries: ['Austria'] },
  { code: 'TR', name: 'Turcja', federation: 'TFF', confed: 'UEFA', flag: '🇹🇷', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 79, natKeys: ['Turcja'], leagueCountries: ['Turcja'] },
  { code: 'SC', name: 'Szkocja', federation: 'SFA', confed: 'UEFA', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', color1: '#1e3a8a', color2: '#ffffff', shorts: '#ffffff', reputation: 75, natKeys: ['Szkocja'], leagueCountries: ['Szkocja'] },
  { code: 'SE', name: 'Szwecja', federation: 'SvFF', confed: 'UEFA', flag: '🇸🇪', color1: '#facc15', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 78, natKeys: ['Szwecja'], leagueCountries: [] },
  { code: 'NO', name: 'Norwegia', federation: 'NFF', confed: 'UEFA', flag: '🇳🇴', color1: '#dc2626', color2: '#1e3a8a', shorts: '#1e3a8a', reputation: 80, natKeys: ['Norwegia'], leagueCountries: [] },
  { code: 'RS', name: 'Serbia', federation: 'FSS', confed: 'UEFA', flag: '🇷🇸', color1: '#dc2626', color2: '#facc15', shorts: '#dc2626', reputation: 79, natKeys: ['Serbia'], leagueCountries: [] },
  { code: 'SK', name: 'Słowacja', federation: 'SFZ', confed: 'UEFA', flag: '🇸🇰', color1: '#1d4ed8', color2: '#ffffff', shorts: '#ffffff', reputation: 75, natKeys: ['Słowacja'], leagueCountries: [] },
  { code: 'GR', name: 'Grecja', federation: 'EPO', confed: 'UEFA', flag: '🇬🇷', color1: '#0284c7', color2: '#ffffff', shorts: '#0284c7', reputation: 77, natKeys: ['Grecja'], leagueCountries: [] },
  { code: 'BA', name: 'Bośnia i Herc.', federation: 'NFSBiH', confed: 'UEFA', flag: '🇧🇦', color1: '#1d4ed8', color2: '#facc15', shorts: '#1d4ed8', reputation: 74, natKeys: ['Bośnia i Herc.', 'Bośnia i Hercegowina'], leagueCountries: [] },
  { code: 'IE', name: 'Irlandia', federation: 'FAI', confed: 'UEFA', flag: '🇮🇪', color1: '#15803d', color2: '#ffffff', shorts: '#ffffff', reputation: 73, natKeys: ['Irlandia'], leagueCountries: [] },
  { code: 'SI', name: 'Słowenia', federation: 'NZS', confed: 'UEFA', flag: '🇸🇮', color1: '#ffffff', color2: '#0284c7', shorts: '#0284c7', reputation: 76, natKeys: ['Słowenia'], leagueCountries: [] },
  { code: 'UA', name: 'Ukraina', federation: 'UAF', confed: 'UEFA', flag: '🇺🇦', color1: '#facc15', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 79, natKeys: ['Ukraina'], leagueCountries: [] },
  { code: 'IS', name: 'Islandia', federation: 'KSÍ', confed: 'UEFA', flag: '🇮🇸', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 72, natKeys: ['Islandia'], leagueCountries: [] },
  { code: 'XK', name: 'Kosowo', federation: 'FFK', confed: 'UEFA', flag: '🇽🇰', color1: '#1e3a8a', color2: '#facc15', shorts: '#1e3a8a', reputation: 71, natKeys: ['Kosowo'], leagueCountries: [] },
  { code: 'HU', name: 'Węgry', federation: 'MLSZ', confed: 'UEFA', flag: '🇭🇺', color1: '#dc2626', color2: '#15803d', shorts: '#ffffff', reputation: 78, natKeys: ['Węgry'], leagueCountries: [] },
  { code: 'WA', name: 'Walia', federation: 'FAW', confed: 'UEFA', flag: '🏴󠁧󠁢󠁷󠁬󠁳󠁿', color1: '#dc2626', color2: '#facc15', shorts: '#dc2626', reputation: 76, natKeys: ['Walia'], leagueCountries: [] },
  { code: 'RO', name: 'Rumunia', federation: 'FRF', confed: 'UEFA', flag: '🇷🇴', color1: '#facc15', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 76, natKeys: ['Rumunia'], leagueCountries: [] },
  { code: 'AL', name: 'Albania', federation: 'FSHF', confed: 'UEFA', flag: '🇦🇱', color1: '#dc2626', color2: '#111827', shorts: '#111827', reputation: 74, natKeys: ['Albania'], leagueCountries: [] },
  { code: 'GE', name: 'Gruzja', federation: 'GFF', confed: 'UEFA', flag: '🇬🇪', color1: '#ffffff', color2: '#dc2626', shorts: '#ffffff', reputation: 75, natKeys: ['Gruzja'], leagueCountries: [] },
  { code: 'FI', name: 'Finlandia', federation: 'SPL', confed: 'UEFA', flag: '🇫🇮', color1: '#ffffff', color2: '#1e3a8a', shorts: '#1e3a8a', reputation: 73, natKeys: ['Finlandia'], leagueCountries: [] },
  { code: 'NI', name: 'Irlandia Płn.', federation: 'IFA', confed: 'UEFA', flag: '🇬🇧', color1: '#15803d', color2: '#ffffff', shorts: '#ffffff', reputation: 72, natKeys: ['Irlandia Płn.', 'Irlandia Północna'], leagueCountries: [] },
  { code: 'RU', name: 'Rosja', federation: 'RFU', confed: 'UEFA', flag: '🇷🇺', color1: '#dc2626', color2: '#1d4ed8', shorts: '#ffffff', reputation: 76, natKeys: ['Rosja'], leagueCountries: [] },
  { code: 'BG', name: 'Bułgaria', federation: 'BFU', confed: 'UEFA', flag: '🇧🇬', color1: '#ffffff', color2: '#15803d', shorts: '#15803d', reputation: 68, natKeys: ['Bułgaria'], leagueCountries: [] },
  { code: 'ME', name: 'Czarnogóra', federation: 'FSCG', confed: 'UEFA', flag: '🇲🇪', color1: '#dc2626', color2: '#facc15', shorts: '#dc2626', reputation: 69, natKeys: ['Czarnogóra'], leagueCountries: [] },
  { code: 'MK', name: 'Macedonia Płn.', federation: 'FFM', confed: 'UEFA', flag: '🇲🇰', color1: '#dc2626', color2: '#facc15', shorts: '#dc2626', reputation: 70, natKeys: ['Macedonia Płn.', 'Macedonia Północna'], leagueCountries: [] },
  { code: 'BY', name: 'Białoruś', federation: 'ABFF', confed: 'UEFA', flag: '🇧🇾', color1: '#dc2626', color2: '#15803d', shorts: '#15803d', reputation: 64, natKeys: ['Białoruś'], leagueCountries: [] },
  { code: 'IL', name: 'Izrael', federation: 'IFA', confed: 'UEFA', flag: '🇮🇱', color1: '#1d4ed8', color2: '#ffffff', shorts: '#ffffff', reputation: 70, natKeys: ['Izrael'], leagueCountries: [] },
  { code: 'AM', name: 'Armenia', federation: 'FFA', confed: 'UEFA', flag: '🇦🇲', color1: '#dc2626', color2: '#1d4ed8', shorts: '#dc2626', reputation: 64, natKeys: ['Armenia'], leagueCountries: [] },
  { code: 'AZ', name: 'Azerbejdżan', federation: 'AFFA', confed: 'UEFA', flag: '🇦🇿', color1: '#0284c7', color2: '#dc2626', shorts: '#0284c7', reputation: 63, natKeys: ['Azerbejdżan'], leagueCountries: [] },
  { code: 'KZ', name: 'Kazachstan', federation: 'KFF', confed: 'UEFA', flag: '🇰🇿', color1: '#0284c7', color2: '#facc15', shorts: '#0284c7', reputation: 65, natKeys: ['Kazachstan'], leagueCountries: [] },
  { code: 'CY', name: 'Cypr', federation: 'CFA', confed: 'UEFA', flag: '🇨🇾', color1: '#ffffff', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 62, natKeys: ['Cypr'], leagueCountries: [] },
  { code: 'LU', name: 'Luksemburg', federation: 'FLF', confed: 'UEFA', flag: '🇱🇺', color1: '#dc2626', color2: '#0284c7', shorts: '#dc2626', reputation: 67, natKeys: ['Luksemburg'], leagueCountries: [] },
  { code: 'EE', name: 'Estonia', federation: 'EJL', confed: 'UEFA', flag: '🇪🇪', color1: '#1d4ed8', color2: '#111827', shorts: '#111827', reputation: 61, natKeys: ['Estonia'], leagueCountries: [] },
  { code: 'LV', name: 'Łotwa', federation: 'LFF', confed: 'UEFA', flag: '🇱🇻', color1: '#7f1d1d', color2: '#ffffff', shorts: '#7f1d1d', reputation: 59, natKeys: ['Łotwa'], leagueCountries: [] },
  { code: 'LT', name: 'Litwa', federation: 'LFF', confed: 'UEFA', flag: '🇱🇹', color1: '#facc15', color2: '#15803d', shorts: '#15803d', reputation: 60, natKeys: ['Litwa'], leagueCountries: [] },
  { code: 'MD', name: 'Mołdawia', federation: 'FMF', confed: 'UEFA', flag: '🇲🇩', color1: '#1d4ed8', color2: '#facc15', shorts: '#1d4ed8', reputation: 58, natKeys: ['Mołdawia'], leagueCountries: [] },
  { code: 'MT', name: 'Malta', federation: 'MFA', confed: 'UEFA', flag: '🇲🇹', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 53, natKeys: ['Malta'], leagueCountries: [] },
  { code: 'FO', name: 'Wyspy Owcze', federation: 'FSF', confed: 'UEFA', flag: '🇫🇴', color1: '#ffffff', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 60, natKeys: ['Wyspy Owcze'], leagueCountries: [] },
  { code: 'AD', name: 'Andora', federation: 'FAF', confed: 'UEFA', flag: '🇦🇩', color1: '#dc2626', color2: '#facc15', shorts: '#1d4ed8', reputation: 50, natKeys: ['Andora'], leagueCountries: [] },
  { code: 'LI', name: 'Liechtenstein', federation: 'LFV', confed: 'UEFA', flag: '🇱🇮', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 48, natKeys: ['Liechtenstein'], leagueCountries: [] },
  { code: 'GI', name: 'Gibraltar', federation: 'GFA', confed: 'UEFA', flag: '🇬🇮', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 47, natKeys: ['Gibraltar'], leagueCountries: [] },
  { code: 'SM', name: 'San Marino', federation: 'FSGC', confed: 'UEFA', flag: '🇸🇲', color1: '#0284c7', color2: '#ffffff', shorts: '#0284c7', reputation: 44, natKeys: ['San Marino'], leagueCountries: [] },
  // CONMEBOL (10)
  { code: 'BR', name: 'Brazylia', federation: 'CBF', confed: 'CONMEBOL', flag: '🇧🇷', color1: '#facc15', color2: '#15803d', shorts: '#1d4ed8', reputation: 92, natKeys: ['Brazylia'], leagueCountries: [] },
  { code: 'AR', name: 'Argentyna', federation: 'AFA', confed: 'CONMEBOL', flag: '🇦🇷', color1: '#38bdf8', color2: '#ffffff', shorts: '#111827', reputation: 95, natKeys: ['Argentyna'], leagueCountries: [] },
  { code: 'UY', name: 'Urugwaj', federation: 'AUF', confed: 'CONMEBOL', flag: '🇺🇾', color1: '#38bdf8', color2: '#111827', shorts: '#111827', reputation: 84, natKeys: ['Urugwaj'], leagueCountries: [] },
  { code: 'CO', name: 'Kolumbia', federation: 'FCF', confed: 'CONMEBOL', flag: '🇨🇴', color1: '#facc15', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 82, natKeys: ['Kolumbia'], leagueCountries: [] },
  { code: 'EC', name: 'Ekwador', federation: 'FEF', confed: 'CONMEBOL', flag: '🇪🇨', color1: '#facc15', color2: '#1e3a8a', shorts: '#1e3a8a', reputation: 79, natKeys: ['Ekwador'], leagueCountries: [] },
  { code: 'CL', name: 'Chile', federation: 'ANFP', confed: 'CONMEBOL', flag: '🇨🇱', color1: '#dc2626', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 77, natKeys: ['Chile'], leagueCountries: [] },
  { code: 'PY', name: 'Paragwaj', federation: 'APF', confed: 'CONMEBOL', flag: '🇵🇾', color1: '#dc2626', color2: '#ffffff', shorts: '#1d4ed8', reputation: 74, natKeys: ['Paragwaj'], leagueCountries: [] },
  { code: 'PE', name: 'Peru', federation: 'FPF', confed: 'CONMEBOL', flag: '🇵🇪', color1: '#ffffff', color2: '#dc2626', shorts: '#ffffff', reputation: 73, natKeys: ['Peru'], leagueCountries: [] },
  { code: 'VE', name: 'Wenezuela', federation: 'FVF', confed: 'CONMEBOL', flag: '🇻🇪', color1: '#7f1d1d', color2: '#facc15', shorts: '#7f1d1d', reputation: 73, natKeys: ['Wenezuela'], leagueCountries: [] },
  { code: 'BO', name: 'Boliwia', federation: 'FBF', confed: 'CONMEBOL', flag: '🇧🇴', color1: '#15803d', color2: '#facc15', shorts: '#ffffff', reputation: 66, natKeys: ['Boliwia'], leagueCountries: [] },
  // CONCACAF (33)
  { code: 'US', name: 'USA', federation: 'US Soccer', confed: 'CONCACAF', flag: '🇺🇸', color1: '#ffffff', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 78, natKeys: ['USA'], leagueCountries: [] },
  { code: 'CA', name: 'Kanada', federation: 'Canada Soccer', confed: 'CONCACAF', flag: '🇨🇦', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 77, natKeys: ['Kanada'], leagueCountries: [] },
  { code: 'MX', name: 'Meksyk', federation: 'FMF', confed: 'CONCACAF', flag: '🇲🇽', color1: '#15803d', color2: '#dc2626', shorts: '#ffffff', reputation: 80, natKeys: ['Meksyk'], leagueCountries: [] },
  { code: 'CR', name: 'Kostaryka', federation: 'FCRF', confed: 'CONCACAF', flag: '🇨🇷', color1: '#dc2626', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 72, natKeys: ['Kostaryka'], leagueCountries: [] },
  { code: 'PA', name: 'Panama', federation: 'FEPAFUT', confed: 'CONCACAF', flag: '🇵🇦', color1: '#dc2626', color2: '#1d4ed8', shorts: '#dc2626', reputation: 73, natKeys: ['Panama'], leagueCountries: [] },
  { code: 'JM', name: 'Jamajka', federation: 'JFF', confed: 'CONCACAF', flag: '🇯🇲', color1: '#facc15', color2: '#15803d', shorts: '#111827', reputation: 71, natKeys: ['Jamajka'], leagueCountries: [] },
  { code: 'HN', name: 'Honduras', federation: 'FENAFUTH', confed: 'CONCACAF', flag: '🇭🇳', color1: '#ffffff', color2: '#0284c7', shorts: '#ffffff', reputation: 68, natKeys: ['Honduras'], leagueCountries: [] },
  { code: 'SV', name: 'Salwador', federation: 'FESFUT', confed: 'CONCACAF', flag: '🇸🇻', color1: '#1d4ed8', color2: '#ffffff', shorts: '#1d4ed8', reputation: 64, natKeys: ['Salwador'], leagueCountries: [] },
  { code: 'GT', name: 'Gwatemala', federation: 'FEDEFUT', confed: 'CONCACAF', flag: '🇬🇹', color1: '#ffffff', color2: '#0284c7', shorts: '#ffffff', reputation: 63, natKeys: ['Gwatemala'], leagueCountries: [] },
  { code: 'NIC', name: 'Nikaragua', federation: 'FENIFUT', confed: 'CONCACAF', flag: '🇳🇮', color1: '#1d4ed8', color2: '#ffffff', shorts: '#1d4ed8', reputation: 60, natKeys: ['Nikaragua'], leagueCountries: [] },
  { code: 'TT', name: 'Trynidad i Tobago', federation: 'TTFA', confed: 'CONCACAF', flag: '🇹🇹', color1: '#dc2626', color2: '#111827', shorts: '#111827', reputation: 63, natKeys: ['Trynidad i Tobago'], leagueCountries: [] },
  { code: 'HT', name: 'Haiti', federation: 'FHF', confed: 'CONCACAF', flag: '🇭🇹', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 64, natKeys: ['Haiti'], leagueCountries: [] },
  { code: 'CU', name: 'Kuba', federation: 'AFC', confed: 'CONCACAF', flag: '🇨🇺', color1: '#dc2626', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 58, natKeys: ['Kuba'], leagueCountries: [] },
  { code: 'CW', name: 'Curaçao', federation: 'FFK', confed: 'CONCACAF', flag: '🇨🇼', color1: '#1d4ed8', color2: '#facc15', shorts: '#1d4ed8', reputation: 65, natKeys: ['Curaçao', 'Curacao'], leagueCountries: [] },
  { code: 'SR', name: 'Surinam', federation: 'SVB', confed: 'CONCACAF', flag: '🇸🇷', color1: '#15803d', color2: '#dc2626', shorts: '#ffffff', reputation: 64, natKeys: ['Surinam'], leagueCountries: [] },
  { code: 'DO', name: 'Dominikana', federation: 'FEDOFUTBOL', confed: 'CONCACAF', flag: '🇩🇴', color1: '#1d4ed8', color2: '#dc2626', shorts: '#ffffff', reputation: 59, natKeys: ['Dominikana'], leagueCountries: [] },
  { code: 'BZ', name: 'Belize', federation: 'FFB', confed: 'CONCACAF', flag: '🇧🇿', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 50, natKeys: ['Belize'], leagueCountries: [] },
  { code: 'GY', name: 'Gujana', federation: 'GFF', confed: 'CONCACAF', flag: '🇬🇾', color1: '#facc15', color2: '#15803d', shorts: '#15803d', reputation: 56, natKeys: ['Gujana'], leagueCountries: [] },
  { code: 'BB', name: 'Barbados', federation: 'BFA', confed: 'CONCACAF', flag: '🇧🇧', color1: '#1d4ed8', color2: '#facc15', shorts: '#1d4ed8', reputation: 51, natKeys: ['Barbados'], leagueCountries: [] },
  { code: 'GD', name: 'Grenada', federation: 'GFA', confed: 'CONCACAF', flag: '🇬🇩', color1: '#15803d', color2: '#facc15', shorts: '#dc2626', reputation: 52, natKeys: ['Grenada'], leagueCountries: [] },
  { code: 'AG', name: 'Antigua i Barbuda', federation: 'ABFA', confed: 'CONCACAF', flag: '🇦🇬', color1: '#dc2626', color2: '#111827', shorts: '#111827', reputation: 53, natKeys: ['Antigua i Barbuda'], leagueCountries: [] },
  { code: 'KN', name: 'Saint Kitts i Nevis', federation: 'SKNFA', confed: 'CONCACAF', flag: '🇰🇳', color1: '#15803d', color2: '#facc15', shorts: '#dc2626', reputation: 54, natKeys: ['Saint Kitts i Nevis'], leagueCountries: [] },
  { code: 'LC', name: 'Saint Lucia', federation: 'SLFA', confed: 'CONCACAF', flag: '🇱🇨', color1: '#0284c7', color2: '#facc15', shorts: '#0284c7', reputation: 51, natKeys: ['Saint Lucia'], leagueCountries: [] },
  { code: 'VC', name: 'Saint Vincent', federation: 'SVGFF', confed: 'CONCACAF', flag: '🇻🇨', color1: '#facc15', color2: '#15803d', shorts: '#1d4ed8', reputation: 51, natKeys: ['Saint Vincent'], leagueCountries: [] },
  { code: 'DM', name: 'Dominika', federation: 'DFA', confed: 'CONCACAF', flag: '🇩🇲', color1: '#15803d', color2: '#facc15', shorts: '#15803d', reputation: 49, natKeys: ['Dominika'], leagueCountries: [] },
  { code: 'BM', name: 'Bermudy', federation: 'BFA', confed: 'CONCACAF', flag: '🇧🇲', color1: '#dc2626', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 54, natKeys: ['Bermudy'], leagueCountries: [] },
  { code: 'PR', name: 'Portoryko', federation: 'FPF', confed: 'CONCACAF', flag: '🇵🇷', color1: '#1d4ed8', color2: '#dc2626', shorts: '#ffffff', reputation: 53, natKeys: ['Portoryko'], leagueCountries: [] },
  { code: 'AW', name: 'Aruba', federation: 'AVB', confed: 'CONCACAF', flag: '🇦🇼', color1: '#0284c7', color2: '#facc15', shorts: '#0284c7', reputation: 47, natKeys: ['Aruba'], leagueCountries: [] },
  { code: 'KY', name: 'Kajmany', federation: 'CIFA', confed: 'CONCACAF', flag: '🇰🇾', color1: '#1d4ed8', color2: '#dc2626', shorts: '#ffffff', reputation: 46, natKeys: ['Kajmany'], leagueCountries: [] },
  { code: 'BS', name: 'Bahamy', federation: 'BFA', confed: 'CONCACAF', flag: '🇧🇸', color1: '#0284c7', color2: '#facc15', shorts: '#111827', reputation: 45, natKeys: ['Bahamy'], leagueCountries: [] },
  { code: 'MS', name: 'Montserrat', federation: 'MFA', confed: 'CONCACAF', flag: '🇲🇸', color1: '#15803d', color2: '#1d4ed8', shorts: '#ffffff', reputation: 48, natKeys: ['Montserrat'], leagueCountries: [] },
  { code: 'TC', name: 'Turks i Caicos', federation: 'TCIFA', confed: 'CONCACAF', flag: '🇹🇨', color1: '#1d4ed8', color2: '#0284c7', shorts: '#1d4ed8', reputation: 43, natKeys: ['Turks i Caicos'], leagueCountries: [] },
  { code: 'VI', name: 'Wyspy Dziewicze USA', federation: 'USVISA', confed: 'CONCACAF', flag: '🇻🇮', color1: '#ffffff', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 42, natKeys: ['Wyspy Dziewicze USA'], leagueCountries: [] },
  // CAF (54)
  { code: 'MA', name: 'Maroko', federation: 'FRMF', confed: 'CAF', flag: '🇲🇦', color1: '#b91c1c', color2: '#15803d', shorts: '#15803d', reputation: 83, natKeys: ['Maroko'], leagueCountries: [] },
  { code: 'SN', name: 'Senegal', federation: 'FSF', confed: 'CAF', flag: '🇸🇳', color1: '#ffffff', color2: '#15803d', shorts: '#15803d', reputation: 81, natKeys: ['Senegal'], leagueCountries: [] },
  { code: 'GH', name: 'Ghana', federation: 'GFA', confed: 'CAF', flag: '🇬🇭', color1: '#ffffff', color2: '#111827', shorts: '#ffffff', reputation: 76, natKeys: ['Ghana'], leagueCountries: [] },
  { code: 'CI', name: 'Wybrzeże Kości S.', federation: 'FIF', confed: 'CAF', flag: '🇨🇮', color1: '#f97316', color2: '#15803d', shorts: '#f97316', reputation: 79, natKeys: ['Wybrzeże Kości S.', 'Wybrzeże Kości Słoniowej'], leagueCountries: [] },
  { code: 'NG', name: 'Nigeria', federation: 'NFF', confed: 'CAF', flag: '🇳🇬', color1: '#15803d', color2: '#ffffff', shorts: '#15803d', reputation: 79, natKeys: ['Nigeria'], leagueCountries: [] },
  { code: 'DZ', name: 'Algieria', federation: 'FAF', confed: 'CAF', flag: '🇩🇿', color1: '#ffffff', color2: '#15803d', shorts: '#ffffff', reputation: 77, natKeys: ['Algieria'], leagueCountries: [] },
  { code: 'CM', name: 'Kamerun', federation: 'FECAFOOT', confed: 'CAF', flag: '🇨🇲', color1: '#15803d', color2: '#dc2626', shorts: '#dc2626', reputation: 77, natKeys: ['Kamerun'], leagueCountries: [] },
  { code: 'CD', name: 'DR Konga', federation: 'FECOFA', confed: 'CAF', flag: '🇨🇩', color1: '#0284c7', color2: '#dc2626', shorts: '#0284c7', reputation: 75, natKeys: ['DR Konga'], leagueCountries: [] },
  { code: 'ML', name: 'Mali', federation: 'FEMAFOOT', confed: 'CAF', flag: '🇲🇱', color1: '#facc15', color2: '#15803d', shorts: '#facc15', reputation: 74, natKeys: ['Mali'], leagueCountries: [] },
  { code: 'EG', name: 'Egipt', federation: 'EFA', confed: 'CAF', flag: '🇪🇬', color1: '#dc2626', color2: '#111827', shorts: '#ffffff', reputation: 79, natKeys: ['Egipt'], leagueCountries: [] },
  { code: 'TN', name: 'Tunezja', federation: 'FTF', confed: 'CAF', flag: '🇹🇳', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 75, natKeys: ['Tunezja'], leagueCountries: [] },
  { code: 'ZA', name: 'RPA', federation: 'SAFA', confed: 'CAF', flag: '🇿🇦', color1: '#facc15', color2: '#15803d', shorts: '#15803d', reputation: 72, natKeys: ['RPA'], leagueCountries: [] },
  { code: 'BF', name: 'Burkina Faso', federation: 'FBF', confed: 'CAF', flag: '🇧🇫', color1: '#dc2626', color2: '#15803d', shorts: '#15803d', reputation: 72, natKeys: ['Burkina Faso'], leagueCountries: [] },
  { code: 'GN', name: 'Gwinea', federation: 'FGF', confed: 'CAF', flag: '🇬🇳', color1: '#dc2626', color2: '#facc15', shorts: '#15803d', reputation: 70, natKeys: ['Gwinea'], leagueCountries: [] },
  { code: 'CV', name: 'Rep. Zielonego Przyl.', federation: 'FCF', confed: 'CAF', flag: '🇨🇻', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 71, natKeys: ['Rep. Zielonego Przyl.', 'Republika Zielonego Przylądka'], leagueCountries: [] },
  { code: 'GA', name: 'Gabon', federation: 'FEGAFOOT', confed: 'CAF', flag: '🇬🇦', color1: '#facc15', color2: '#15803d', shorts: '#1d4ed8', reputation: 68, natKeys: ['Gabon'], leagueCountries: [] },
  { code: 'ZM', name: 'Zambia', federation: 'FAZ', confed: 'CAF', flag: '🇿🇲', color1: '#f97316', color2: '#15803d', shorts: '#15803d', reputation: 67, natKeys: ['Zambia'], leagueCountries: [] },
  { code: 'AO', name: 'Angola', federation: 'FAF', confed: 'CAF', flag: '🇦🇴', color1: '#dc2626', color2: '#111827', shorts: '#111827', reputation: 68, natKeys: ['Angola'], leagueCountries: [] },
  { code: 'GQ', name: 'Gwinea Równikowa', federation: 'FEGUIFUT', confed: 'CAF', flag: '🇬🇶', color1: '#dc2626', color2: '#ffffff', shorts: '#15803d', reputation: 66, natKeys: ['Gwinea Równikowa'], leagueCountries: [] },
  { code: 'UG', name: 'Uganda', federation: 'FUFA', confed: 'CAF', flag: '🇺🇬', color1: '#dc2626', color2: '#facc15', shorts: '#111827', reputation: 65, natKeys: ['Uganda'], leagueCountries: [] },
  { code: 'KE', name: 'Kenia', federation: 'FKF', confed: 'CAF', flag: '🇰🇪', color1: '#dc2626', color2: '#15803d', shorts: '#111827', reputation: 64, natKeys: ['Kenia'], leagueCountries: [] },
  { code: 'TZ', name: 'Tanzania', federation: 'TFF', confed: 'CAF', flag: '🇹🇿', color1: '#0284c7', color2: '#facc15', shorts: '#15803d', reputation: 63, natKeys: ['Tanzania'], leagueCountries: [] },
  { code: 'BJ', name: 'Benin', federation: 'FBF', confed: 'CAF', flag: '🇧🇯', color1: '#facc15', color2: '#15803d', shorts: '#dc2626', reputation: 64, natKeys: ['Benin'], leagueCountries: [] },
  { code: 'TG', name: 'Togo', federation: 'FTF', confed: 'CAF', flag: '🇹🇬', color1: '#facc15', color2: '#15803d', shorts: '#15803d', reputation: 62, natKeys: ['Togo'], leagueCountries: [] },
  { code: 'MR', name: 'Mauretania', federation: 'FFRIM', confed: 'CAF', flag: '🇲🇷', color1: '#15803d', color2: '#facc15', shorts: '#15803d', reputation: 63, natKeys: ['Mauretania'], leagueCountries: [] },
  { code: 'MZ', name: 'Mozambik', federation: 'FMF', confed: 'CAF', flag: '🇲🇿', color1: '#dc2626', color2: '#facc15', shorts: '#111827', reputation: 63, natKeys: ['Mozambik'], leagueCountries: [] },
  { code: 'GW', name: 'Gwinea Bissau', federation: 'FFGB', confed: 'CAF', flag: '🇬🇼', color1: '#dc2626', color2: '#facc15', shorts: '#15803d', reputation: 63, natKeys: ['Gwinea Bissau'], leagueCountries: [] },
  { code: 'MG', name: 'Madagaskar', federation: 'FMF', confed: 'CAF', flag: '🇲🇬', color1: '#dc2626', color2: '#15803d', shorts: '#ffffff', reputation: 62, natKeys: ['Madagaskar'], leagueCountries: [] },
  { code: 'ZW', name: 'Zimbabwe', federation: 'ZIFA', confed: 'CAF', flag: '🇿🇼', color1: '#facc15', color2: '#15803d', shorts: '#111827', reputation: 62, natKeys: ['Zimbabwe'], leagueCountries: [] },
  { code: 'NA', name: 'Namibia', federation: 'NFA', confed: 'CAF', flag: '🇳🇦', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 62, natKeys: ['Namibia'], leagueCountries: [] },
  { code: 'LY', name: 'Libia', federation: 'LFF', confed: 'CAF', flag: '🇱🇾', color1: '#dc2626', color2: '#111827', shorts: '#111827', reputation: 62, natKeys: ['Libia'], leagueCountries: [] },
  { code: 'SD', name: 'Sudan', federation: 'SFA', confed: 'CAF', flag: '🇸🇩', color1: '#dc2626', color2: '#15803d', shorts: '#ffffff', reputation: 60, natKeys: ['Sudan'], leagueCountries: [] },
  { code: 'MW', name: 'Malawi', federation: 'FAM', confed: 'CAF', flag: '🇲🇼', color1: '#dc2626', color2: '#111827', shorts: '#15803d', reputation: 59, natKeys: ['Malawi'], leagueCountries: [] },
  { code: 'RW', name: 'Rwanda', federation: 'FERWAFA', confed: 'CAF', flag: '🇷🇼', color1: '#facc15', color2: '#0284c7', shorts: '#15803d', reputation: 58, natKeys: ['Rwanda'], leagueCountries: [] },
  { code: 'BI', name: 'Burundi', federation: 'FFB', confed: 'CAF', flag: '🇧🇮', color1: '#15803d', color2: '#dc2626', shorts: '#15803d', reputation: 57, natKeys: ['Burundi'], leagueCountries: [] },
  { code: 'ET', name: 'Etiopia', federation: 'EFF', confed: 'CAF', flag: '🇪🇹', color1: '#15803d', color2: '#facc15', shorts: '#dc2626', reputation: 57, natKeys: ['Etiopia'], leagueCountries: [] },
  { code: 'CG', name: 'Kongo', federation: 'FECOFOOT', confed: 'CAF', flag: '🇨🇬', color1: '#dc2626', color2: '#facc15', shorts: '#15803d', reputation: 61, natKeys: ['Kongo'], leagueCountries: [] },
  { code: 'CF', name: 'Rep. Środkowoafryk.', federation: 'FCF', confed: 'CAF', flag: '🇨🇫', color1: '#1d4ed8', color2: '#facc15', shorts: '#15803d', reputation: 58, natKeys: ['Rep. Środkowoafryk.'], leagueCountries: [] },
  { code: 'TD', name: 'Czad', federation: 'FTFA', confed: 'CAF', flag: '🇹🇩', color1: '#1d4ed8', color2: '#facc15', shorts: '#dc2626', reputation: 51, natKeys: ['Czad'], leagueCountries: [] },
  { code: 'NE', name: 'Niger', federation: 'FENIFOOT', confed: 'CAF', flag: '🇳🇪', color1: '#f97316', color2: '#15803d', shorts: '#ffffff', reputation: 58, natKeys: ['Niger'], leagueCountries: [] },
  { code: 'SL', name: 'Sierra Leone', federation: 'SLFA', confed: 'CAF', flag: '🇸🇱', color1: '#15803d', color2: '#0284c7', shorts: '#ffffff', reputation: 58, natKeys: ['Sierra Leone'], leagueCountries: [] },
  { code: 'LR', name: 'Liberia', federation: 'LFA', confed: 'CAF', flag: '🇱🇷', color1: '#dc2626', color2: '#1d4ed8', shorts: '#1d4ed8', reputation: 56, natKeys: ['Liberia'], leagueCountries: [] },
  { code: 'GM', name: 'Gambia', federation: 'GFF', confed: 'CAF', flag: '🇬🇲', color1: '#dc2626', color2: '#1d4ed8', shorts: '#15803d', reputation: 62, natKeys: ['Gambia'], leagueCountries: [] },
  { code: 'KM', name: 'Komory', federation: 'FFC', confed: 'CAF', flag: '🇰🇲', color1: '#15803d', color2: '#facc15', shorts: '#15803d', reputation: 61, natKeys: ['Komory'], leagueCountries: [] },
  { code: 'BW', name: 'Botswana', federation: 'BFA', confed: 'CAF', flag: '🇧🇼', color1: '#0284c7', color2: '#111827', shorts: '#ffffff', reputation: 58, natKeys: ['Botswana'], leagueCountries: [] },
  { code: 'SZ', name: 'Eswatini', federation: 'EFA', confed: 'CAF', flag: '🇸🇿', color1: '#1d4ed8', color2: '#facc15', shorts: '#dc2626', reputation: 52, natKeys: ['Eswatini'], leagueCountries: [] },
  { code: 'LS', name: 'Lesotho', federation: 'LEFA', confed: 'CAF', flag: '🇱🇸', color1: '#1d4ed8', color2: '#15803d', shorts: '#ffffff', reputation: 52, natKeys: ['Lesotho'], leagueCountries: [] },
  { code: 'MU', name: 'Mauritius', federation: 'MFA', confed: 'CAF', flag: '🇲🇺', color1: '#dc2626', color2: '#1d4ed8', shorts: '#facc15', reputation: 50, natKeys: ['Mauritius'], leagueCountries: [] },
  { code: 'SYC', name: 'Seszele', federation: 'SFF', confed: 'CAF', flag: '🇸🇨', color1: '#1d4ed8', color2: '#facc15', shorts: '#dc2626', reputation: 45, natKeys: ['Seszele'], leagueCountries: [] },
  { code: 'DJ', name: 'Dżibuti', federation: 'FDF', confed: 'CAF', flag: '🇩🇯', color1: '#0284c7', color2: '#15803d', shorts: '#ffffff', reputation: 46, natKeys: ['Dżibuti'], leagueCountries: [] },
  { code: 'SO', name: 'Somalia', federation: 'SFF', confed: 'CAF', flag: '🇸🇴', color1: '#0284c7', color2: '#ffffff', shorts: '#0284c7', reputation: 45, natKeys: ['Somalia'], leagueCountries: [] },
  { code: 'SS', name: 'Sudan Południowy', federation: 'SSFA', confed: 'CAF', flag: '🇸🇸', color1: '#111827', color2: '#dc2626', shorts: '#15803d', reputation: 51, natKeys: ['Sudan Południowy'], leagueCountries: [] },
  { code: 'ER', name: 'Erytrea', federation: 'ENFF', confed: 'CAF', flag: '🇪🇷', color1: '#dc2626', color2: '#0284c7', shorts: '#15803d', reputation: 46, natKeys: ['Erytrea'], leagueCountries: [] },
  { code: 'ST', name: 'Wyspy Św. Tomasza', federation: 'FSF', confed: 'CAF', flag: '🇸🇹', color1: '#15803d', color2: '#facc15', shorts: '#111827', reputation: 47, natKeys: ['Wyspy Św. Tomasza'], leagueCountries: [] },
  // AFC (39)
  { code: 'JP', name: 'Japonia', federation: 'JFA', confed: 'AFC', flag: '🇯🇵', color1: '#1d4ed8', color2: '#ffffff', shorts: '#1d4ed8', reputation: 80, natKeys: ['Japonia'], leagueCountries: [] },
  { code: 'KR', name: 'Korea Płd.', federation: 'KFA', confed: 'AFC', flag: '🇰🇷', color1: '#dc2626', color2: '#111827', shorts: '#111827', reputation: 78, natKeys: ['Korea Płd.', 'Korea Południowa'], leagueCountries: [] },
  { code: 'AU', name: 'Australia', federation: 'FA', confed: 'AFC', flag: '🇦🇺', color1: '#facc15', color2: '#15803d', shorts: '#15803d', reputation: 75, natKeys: ['Australia'], leagueCountries: [] },
  { code: 'IR', name: 'Iran', federation: 'FFIRI', confed: 'AFC', flag: '🇮🇷', color1: '#ffffff', color2: '#dc2626', shorts: '#ffffff', reputation: 77, natKeys: ['Iran'], leagueCountries: [] },
  { code: 'SA', name: 'Arabia Saudyjska', federation: 'SAFF', confed: 'AFC', flag: '🇸🇦', color1: '#15803d', color2: '#ffffff', shorts: '#15803d', reputation: 73, natKeys: ['Arabia Saudyjska'], leagueCountries: [] },
  { code: 'QA', name: 'Katar', federation: 'QFA', confed: 'AFC', flag: '🇶🇦', color1: '#7f1d1d', color2: '#ffffff', shorts: '#7f1d1d', reputation: 72, natKeys: ['Katar'], leagueCountries: [] },
  { code: 'IQ', name: 'Irak', federation: 'IFA', confed: 'AFC', flag: '🇮🇶', color1: '#15803d', color2: '#ffffff', shorts: '#ffffff', reputation: 70, natKeys: ['Irak'], leagueCountries: [] },
  { code: 'UZ', name: 'Uzbekistan', federation: 'UFA', confed: 'AFC', flag: '🇺🇿', color1: '#0284c7', color2: '#15803d', shorts: '#ffffff', reputation: 71, natKeys: ['Uzbekistan'], leagueCountries: [] },
  { code: 'AE', name: 'ZEA', federation: 'UAEFA', confed: 'AFC', flag: '🇦🇪', color1: '#ffffff', color2: '#dc2626', shorts: '#15803d', reputation: 69, natKeys: ['ZEA'], leagueCountries: [] },
  { code: 'JO', name: 'Jordania', federation: 'JFA', confed: 'AFC', flag: '🇯🇴', color1: '#ffffff', color2: '#dc2626', shorts: '#111827', reputation: 68, natKeys: ['Jordania'], leagueCountries: [] },
  { code: 'OM', name: 'Oman', federation: 'OFA', confed: 'AFC', flag: '🇴🇲', color1: '#dc2626', color2: '#15803d', shorts: '#dc2626', reputation: 67, natKeys: ['Oman'], leagueCountries: [] },
  { code: 'BH', name: 'Bahrajn', federation: 'BFA', confed: 'AFC', flag: '🇧🇭', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 66, natKeys: ['Bahrajn'], leagueCountries: [] },
  { code: 'CN', name: 'Chiny', federation: 'CFA', confed: 'AFC', flag: '🇨🇳', color1: '#dc2626', color2: '#facc15', shorts: '#dc2626', reputation: 66, natKeys: ['Chiny'], leagueCountries: [] },
  { code: 'SY', name: 'Syria', federation: 'SFA', confed: 'AFC', flag: '🇸🇾', color1: '#dc2626', color2: '#111827', shorts: '#dc2626', reputation: 64, natKeys: ['Syria'], leagueCountries: [] },
  { code: 'PS', name: 'Palestyna', federation: 'PFA', confed: 'AFC', flag: '🇵🇸', color1: '#15803d', color2: '#dc2626', shorts: '#111827', reputation: 64, natKeys: ['Palestyna'], leagueCountries: [] },
  { code: 'LB', name: 'Liban', federation: 'LFA', confed: 'AFC', flag: '🇱🇧', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 61, natKeys: ['Liban'], leagueCountries: [] },
  { code: 'TH', name: 'Tajlandia', federation: 'FAT', confed: 'AFC', flag: '🇹🇭', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 63, natKeys: ['Tajlandia'], leagueCountries: [] },
  { code: 'VN', name: 'Wietnam', federation: 'VFF', confed: 'AFC', flag: '🇻🇳', color1: '#dc2626', color2: '#facc15', shorts: '#dc2626', reputation: 62, natKeys: ['Wietnam'], leagueCountries: [] },
  { code: 'ID', name: 'Indonezja', federation: 'PSSI', confed: 'AFC', flag: '🇮🇩', color1: '#dc2626', color2: '#ffffff', shorts: '#ffffff', reputation: 62, natKeys: ['Indonezja'], leagueCountries: [] },
  { code: 'MY', name: 'Malezja', federation: 'FAM', confed: 'AFC', flag: '🇲🇾', color1: '#facc15', color2: '#111827', shorts: '#111827', reputation: 60, natKeys: ['Malezja'], leagueCountries: [] },
  { code: 'PH', name: 'Filipiny', federation: 'PFF', confed: 'AFC', flag: '🇵🇭', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 57, natKeys: ['Filipiny'], leagueCountries: [] },
  { code: 'IN', name: 'Indie', federation: 'AIFF', confed: 'AFC', flag: '🇮🇳', color1: '#0284c7', color2: '#f97316', shorts: '#0284c7', reputation: 60, natKeys: ['Indie'], leagueCountries: [] },
  { code: 'KW', name: 'Kuwejt', federation: 'KFA', confed: 'AFC', flag: '🇰🇼', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 58, natKeys: ['Kuwejt'], leagueCountries: [] },
  { code: 'TJ', name: 'Tadżykistan', federation: 'FFT', confed: 'AFC', flag: '🇹🇯', color1: '#dc2626', color2: '#15803d', shorts: '#ffffff', reputation: 63, natKeys: ['Tadżykistan'], leagueCountries: [] },
  { code: 'KG', name: 'Kirgistan', federation: 'KFU', confed: 'AFC', flag: '🇰🇬', color1: '#dc2626', color2: '#facc15', shorts: '#dc2626', reputation: 61, natKeys: ['Kirgistan'], leagueCountries: [] },
  { code: 'TM', name: 'Turkmenistan', federation: 'TFF', confed: 'AFC', flag: '🇹🇲', color1: '#15803d', color2: '#dc2626', shorts: '#15803d', reputation: 55, natKeys: ['Turkmenistan'], leagueCountries: [] },
  { code: 'KP', name: 'Korea Płn.', federation: 'DPRKFA', confed: 'AFC', flag: '🇰🇵', color1: '#dc2626', color2: '#1d4ed8', shorts: '#dc2626', reputation: 61, natKeys: ['Korea Płn.', 'Korea Północna'], leagueCountries: [] },
  { code: 'YE', name: 'Jemen', federation: 'YFA', confed: 'AFC', flag: '🇾🇪', color1: '#dc2626', color2: '#111827', shorts: '#ffffff', reputation: 52, natKeys: ['Jemen'], leagueCountries: [] },
  { code: 'SG', name: 'Singapur', federation: 'FAS', confed: 'AFC', flag: '🇸🇬', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 53, natKeys: ['Singapur'], leagueCountries: [] },
  { code: 'HK', name: 'Hongkong', federation: 'HKFA', confed: 'AFC', flag: '🇭🇰', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 54, natKeys: ['Hongkong'], leagueCountries: [] },
  { code: 'TW', name: 'Tajwan', federation: 'CTFA', confed: 'AFC', flag: '🇹🇼', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 51, natKeys: ['Tajwan'], leagueCountries: [] },
  { code: 'MM', name: 'Mjanma', federation: 'MFF', confed: 'AFC', flag: '🇲🇲', color1: '#dc2626', color2: '#facc15', shorts: '#15803d', reputation: 50, natKeys: ['Mjanma'], leagueCountries: [] },
  { code: 'KH', name: 'Kambodża', federation: 'FFC', confed: 'AFC', flag: '🇰🇭', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 49, natKeys: ['Kambodża'], leagueCountries: [] },
  { code: 'LA', name: 'Laos', federation: 'LFF', confed: 'AFC', flag: '🇱🇦', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 46, natKeys: ['Laos'], leagueCountries: [] },
  { code: 'NP', name: 'Nepal', federation: 'ANFA', confed: 'AFC', flag: '🇳🇵', color1: '#dc2626', color2: '#1d4ed8', shorts: '#dc2626', reputation: 48, natKeys: ['Nepal'], leagueCountries: [] },
  { code: 'BD', name: 'Bangladesz', federation: 'BFF', confed: 'AFC', flag: '🇧🇩', color1: '#15803d', color2: '#dc2626', shorts: '#15803d', reputation: 47, natKeys: ['Bangladesz'], leagueCountries: [] },
  { code: 'AF', name: 'Afganistan', federation: 'AFF', confed: 'AFC', flag: '🇦🇫', color1: '#dc2626', color2: '#111827', shorts: '#15803d', reputation: 51, natKeys: ['Afganistan'], leagueCountries: [] },
  { code: 'MV', name: 'Malediwy', federation: 'FAM', confed: 'AFC', flag: '🇲🇻', color1: '#dc2626', color2: '#15803d', shorts: '#dc2626', reputation: 48, natKeys: ['Malediwy'], leagueCountries: [] },
  { code: 'MN', name: 'Mongolia', federation: 'MFF', confed: 'AFC', flag: '🇲🇳', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 45, natKeys: ['Mongolia'], leagueCountries: [] },
  // OFC (9)
  { code: 'NZ', name: 'Nowa Zelandia', federation: 'NZF', confed: 'OFC', flag: '🇳🇿', color1: '#ffffff', color2: '#111827', shorts: '#111827', reputation: 68, natKeys: ['Nowa Zelandia'], leagueCountries: [] },
  { code: 'FJ', name: 'Fidżi', federation: 'FFA', confed: 'OFC', flag: '🇫🇯', color1: '#ffffff', color2: '#0284c7', shorts: '#111827', reputation: 52, natKeys: ['Fidżi'], leagueCountries: [] },
  { code: 'PG', name: 'Papua-Nowa Gwinea', federation: 'PNGFA', confed: 'OFC', flag: '🇵🇬', color1: '#dc2626', color2: '#111827', shorts: '#111827', reputation: 50, natKeys: ['Papua-Nowa Gwinea'], leagueCountries: [] },
  { code: 'SB', name: 'Wyspy Salomona', federation: 'SIFF', confed: 'OFC', flag: '🇸🇧', color1: '#facc15', color2: '#15803d', shorts: '#1d4ed8', reputation: 51, natKeys: ['Wyspy Salomona'], leagueCountries: [] },
  { code: 'VU', name: 'Vanuatu', federation: 'VFF', confed: 'OFC', flag: '🇻🇺', color1: '#facc15', color2: '#15803d', shorts: '#111827', reputation: 49, natKeys: ['Vanuatu'], leagueCountries: [] },
  { code: 'NC', name: 'Nowa Kaledonia', federation: 'FCF', confed: 'OFC', flag: '🇳🇨', color1: '#111827', color2: '#dc2626', shorts: '#111827', reputation: 50, natKeys: ['Nowa Kaledonia'], leagueCountries: [] },
  { code: 'PF', name: 'Tahiti', federation: 'FTF', confed: 'OFC', flag: '🇵🇫', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 51, natKeys: ['Tahiti', 'Polinezja Francuska'], leagueCountries: [] },
  { code: 'WS', name: 'Samoa', federation: 'FFS', confed: 'OFC', flag: '🇼🇸', color1: '#1d4ed8', color2: '#dc2626', shorts: '#1d4ed8', reputation: 44, natKeys: ['Samoa'], leagueCountries: [] },
  { code: 'TO', name: 'Tonga', federation: 'TFA', confed: 'OFC', flag: '🇹🇴', color1: '#dc2626', color2: '#ffffff', shorts: '#dc2626', reputation: 43, natKeys: ['Tonga'], leagueCountries: [] },
];

export const NATION_MAP: Record<string, NationalTeamDef> = Object.fromEntries(
  NATIONAL_TEAMS.map((n) => [n.code, n])
);

export const getNation = (code: string): NationalTeamDef =>
  NATION_MAP[code] || NATIONAL_TEAMS[0];

export const isNationId = (id: string): boolean => id.startsWith('NAT:');
export const nationCodeOf = (id: string): string => id.replace(/^NAT:/, '');

export function playerMatchesNation(p: Player, nationCode: string): boolean {
  const def = NATION_MAP[nationCode];
  if (!def || !p.nat) return false;
  return def.natKeys.some((k) => k.toLowerCase() === p.nat!.toLowerCase());
}

/** Collects all unique players across all 15 leagues + free agents. */
export function getAllWorldPlayers(state: CareerState): Array<{ player: Player; clubId: string }> {
  const out: Array<{ player: Player; clubId: string }> = [];
  const seen = new Set<number>();
  Object.entries(state.squads).forEach(([cid, sq]) => {
    if (isNationId(cid)) return;
    sq.forEach((p) => {
      if (seen.has(p.id)) return;
      seen.add(p.id);
      out.push({ player: p, clubId: cid });
    });
  });
  (state.free || []).forEach((p) => {
    if (seen.has(p.id)) return;
    seen.add(p.id);
    out.push({ player: p, clubId: 'FREE' });
  });
  return out;
}

const CONFED_NAME_POOLS: Record<
  NationalTeamDef['confed'],
  { first: string[]; last: string[] }
> = {
  UEFA: {
    first: [
      'Luka', 'Marko', 'Aleksandar', 'Nikola', 'Stefan', 'Dario', 'Marek', 'Tomas',
      'Viktor', 'Artur', 'Andrei', 'Vlad', 'Ion', 'Petar', 'Risto', 'Kristian',
      'Henrik', 'Daniel', 'Martin', 'Alex', 'David', 'Marco', 'Filip', 'Kevin',
      'Georgi', 'Dimitar', 'Igor', 'Radoslav', 'Bozhidar', 'Sven',
    ],
    last: [
      'Novak', 'Kovac', 'Popov', 'Ivanov', 'Petrov', 'Markovic', 'Georgiev', 'Rusu',
      'Munteanu', 'Sokolov', 'Kuznetsov', 'Varga', 'Toth', 'Bauer', 'Keller', 'Camilleri',
      'Borg', 'Vella', 'Zammit', 'Kull', 'Tamm', 'Berzins', 'Ozols', 'Kazlauskas',
      'Hoxha', 'Krasniqi', 'Jansen', 'De Vries', 'Rossi', 'Silva',
    ],
  },
  CONMEBOL: {
    first: [
      'Mateo', 'Santiago', 'Diego', 'Carlos', 'Luis', 'Andres', 'Gabriel', 'Lucas',
      'Fernando', 'Juan', 'Jose', 'Miguel', 'Rafael', 'Tomas', 'Joaquin', 'Nicolas',
      'Agustin', 'Cristian', 'Fabian', 'Pedro', 'Hector', 'Oscar', 'Ramiro', 'Bruno',
    ],
    last: [
      'Gonzalez', 'Rodriguez', 'Gomez', 'Fernandez', 'Lopez', 'Diaz', 'Martinez', 'Perez',
      'Sanchez', 'Romero', 'Torres', 'Flores', 'Benitez', 'Rojas', 'Acosta', 'Herrera',
      'Vargas', 'Castillo', 'Mendoza', 'Salazar', 'Chavez', 'Quispe', 'Moreno', 'Cardenas',
    ],
  },
  CONCACAF: {
    first: [
      'Devon', 'Andre', 'Kemar', 'Shamar', 'Jermaine', 'Ricardo', 'Carlos', 'Marvin',
      'Luis', 'Jose', 'Kevin', 'Bryan', 'Anthony', 'Marcus', 'Tyrone', 'Rohan',
      'Darius', 'Jamal', 'Kieran', 'Brandon', 'Michael', 'Daniel', 'Omar', 'Rafael',
    ],
    last: [
      'Williams', 'Brown', 'Smith', 'Johnson', 'Thomas', 'Campbell', 'Clarke', 'Henry',
      'Grant', 'Reid', 'Gordon', 'Francis', 'Baptiste', 'Joseph', 'Pierre', 'Charles',
      'Ramirez', 'Hernandez', 'Castillo', 'Morales', 'Mejia', 'Rivera', 'Reyes', 'Cruz',
    ],
  },
  CAF: {
    first: [
      'Moussa', 'Ibrahim', 'Amadou', 'Youssef', 'Mohamed', 'Samuel', 'Emmanuel', 'Kwame',
      'Kofi', 'Sadio', 'Ismail', 'Abdou', 'Karim', 'Oumar', 'Bamba', 'Tarik',
      'Tendai', 'Kudzai', 'Patrick', 'Joseph', 'Daniel', 'Victor', 'Denis', 'Caleb',
    ],
    last: [
      'Diallo', 'Traore', 'Konate', 'Coulibaly', 'Camara', 'Toure', 'Diop', 'Ndiaye',
      'Mensah', 'Boateng', 'Osei', 'Appiah', 'Mendy', 'Keita', 'Sylla', 'Cisse',
      'Banda', 'Phiri', 'Moyo', 'Nkosi', 'Dlamini', 'Kamara', 'Sesay', 'Hassan',
    ],
  },
  AFC: {
    first: [
      'Ali', 'Hassan', 'Omar', 'Ahmed', 'Tariq', 'Yousef', 'Khalid', 'Fahad',
      'Saeed', 'Nasser', 'Hiroshi', 'Kenji', 'Min-jun', 'Wei', 'Jun', 'Arif',
      'Rizky', 'Budi', 'Nguyen', 'Chan', 'Aung', 'Sunil', 'Rohan', 'Bilal',
    ],
    last: [
      'Al-Mansoor', 'Al-Harbi', 'Al-Qarni', 'Al-Shehri', 'Hassan', 'Hussain', 'Karimov', 'Akhmedov',
      'Tanaka', 'Sato', 'Kim', 'Park', 'Wang', 'Li', 'Zhang', 'Pratama',
      'Santos', 'Reyes', 'Singh', 'Sharma', 'Rahman', 'Hossain', 'Tran', 'Le',
    ],
  },
  OFC: {
    first: [
      'Liam', 'Noah', 'Callum', 'Ethan', 'Jack', 'Sam', 'Roy', 'Krishna',
      'Micah', 'Joses', 'Brian', 'Tommy', 'Kori', 'Gagame', 'Ratu', 'Tevita',
      'Sione', 'Viliami', 'Manoa', 'Peter', 'David', 'Ben', 'Toby', 'Mark',
    ],
    last: [
      'Wood', 'Smith', 'Brown', 'Taylor', 'Wilson', 'Raju', 'Naidu', 'Singh',
      'Krishna', 'Kaltack', 'Tangis', 'Lea’alafa', 'Feni', 'Totori', 'Kauka', 'Wai',
      'Tupou', 'Fale', 'Moli', 'Niko', 'Keli', 'Tama', 'Roa', 'Pita',
    ],
  },
};

function hashNationCode(code: string): number {
  let h = 2166136261;
  for (let i = 0; i < code.length; i++) {
    h ^= code.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 9000);
}

function buildFallbackNationPlayers(
  def: NationalTeamDef,
  existing: Array<{ player: Player; clubId: string }>,
  seenNames: Set<string>
): Array<{ player: Player; clubId: string }> {
  const pool = CONFED_NAME_POOLS[def.confed] || CONFED_NAME_POOLS.UEFA;
  const seed = hashNationCode(def.code);
  const targets: Array<{ p: Player['p']; need: number }> = [
    { p: 'B', need: 3 },
    { p: 'O', need: 7 },
    { p: 'P', need: 8 },
    { p: 'N', need: 6 },
  ];
  const counts: Record<Player['p'], number> = { B: 0, O: 0, P: 0, N: 0 };
  existing.forEach(({ player }) => {
    counts[player.p] = (counts[player.p] || 0) + 1;
  });

  const posDetails: Record<Player['p'], Player['posDetail'][]> = {
    B: ['BR'],
    O: ['ŚO', 'LO', 'PO'],
    P: ['ŚP', 'ŚPD', 'ŚPO'],
    N: ['N', 'LS', 'PS'],
  };

  const extras: Array<{ player: Player; clubId: string }> = [];
  let cursor = 0;
  let totalNow = existing.length;

  for (const { p, need } of targets) {
    while (counts[p] < need || (totalNow < 24 && p === 'P' && counts[p] < 10)) {
      const fIdx = (seed + cursor * 7 + p.charCodeAt(0)) % pool.first.length;
      const lIdx = (seed + cursor * 13 + p.charCodeAt(0) * 3) % pool.last.length;
      let fullName = `${pool.first[fIdx]} ${pool.last[lIdx]}`;
      if (seenNames.has(norm(fullName))) {
        fullName = `${pool.first[(fIdx + 1) % pool.first.length]} ${pool.last[(lIdx + cursor + 1) % pool.last.length]}`;
      }
      const key = norm(fullName);
      if (seenNames.has(key)) {
        cursor++;
        continue;
      }
      seenNames.add(key);

      const ovrOffset = ((seed + cursor * 5) % 9) - 4; // -4..+4
      const ovr = Math.max(44, Math.min(86, def.reputation + ovrOffset));
      const age = 19 + ((seed + cursor * 3) % 14); // 19..32
      const pot = Math.min(89, ovr + (age <= 23 ? 5 : age <= 26 ? 2 : 0));
      const details = posDetails[p];
      const posDetail = details[cursor % details.length];
      const id = 8_000_000 + seed * 100 + cursor;

      extras.push({
        clubId: 'EXT',
        player: {
          id,
          n: fullName,
          p,
          posDetail,
          nat: def.natKeys[0] || def.name,
          a: age,
          o: ovr,
          pot,
          f: 100,
          inj: 0,
          num: 1 + (cursor % 25),
        },
      });
      counts[p]++;
      totalNow++;
      cursor++;
      if (totalNow >= 25) break;
    }
    if (totalNow >= 25) break;
  }

  return extras;
}

export function getEligibleNationPlayers(
  state: CareerState,
  nationCode: string
): Array<{ player: Player; clubId: string }> {
  const def = getNation(nationCode);
  const seenNames = new Set<string>();
  const out: Array<{ player: Player; clubId: string }> = [];

  getAllWorldPlayers(state).forEach((entry) => {
    if (!playerMatchesNation(entry.player, nationCode)) return;
    const key = norm(entry.player.n);
    if (seenNames.has(key)) return;
    seenNames.add(key);
    out.push(entry);
  });

  // Merge verified real international players playing outside the 15 base leagues
  getSupplementalNationPlayers(nationCode, def.natKeys[0]).forEach((player) => {
    const key = norm(player.n);
    if (seenNames.has(key)) return;
    seenNames.add(key);
    out.push({ player, clubId: 'EXT' });
  });

  // Only fill smaller nations that lack a full 23-player real pool
  if (out.length < 23) {
    out.push(...buildFallbackNationPlayers(def, out, seenNames));
  }

  return out.sort((a, b) => b.player.o - a.player.o);
}

export const POWERHOUSE_NATIONS = ['FR', 'BR', 'EN', 'ES', 'DE', 'AR', 'PT', 'NL', 'IT'] as const;

export interface NaturalizableCandidate {
  player: Player;
  clubId: string;
  reason: 'residency' | 'dual' | 'snubbed';
  yearsInLeague: number;
  snubbed?: boolean;
  originCode?: string;
  isScoutLead?: boolean;
  rootsDetail?: string;
  urgencyWindowsLeft?: number;
}

export interface ManagerRepStats {
  repScore: number;
  repLabel: string;
  chanceBonusPct: number;
  winsCount: number;
  trophiesCount: number;
}

export function getManagerReputationStats(state: CareerState): ManagerRepStats {
  const clubWins = (state.history || []).filter((r) => r.outcome === 'W').length;
  const intlWins = state.intl?.wins || 0;
  const winsCount = clubWins + intlWins;
  const trophiesCount = (state.trophies?.length || 0) + (state.intl?.trophies?.length || 0);
  const trustFactor = ((state.intl?.fedTrust ?? state.trust ?? 72) - 65) * 0.25;
  const repScore = Math.max(
    45,
    Math.min(100, Math.round(52 + winsCount * 1.4 + trophiesCount * 9 + trustFactor))
  );
  const chanceBonusPct = Math.max(8, Math.min(24, Math.round(8 + winsCount * 0.45 + trophiesCount * 3.5)));
  const repLabel =
    repScore >= 88
      ? 'Ikona trenerki'
      : repScore >= 76
        ? 'Ceniony selekcjoner'
        : repScore >= 64
          ? 'Rosnąca marka'
          : 'Ambitny projekt';
  return { repScore, repLabel, chanceBonusPct, winsCount, trophiesCount };
}

export function getIntlWindowKey(state: CareerState, intl: IntlState): string {
  return `${state.season}-${intl.cycleYear || 1}-${intl.stage}-${intl.groupRound}-${intl.qualRound || 0}-${intl.friendlyCount || 0}-${intl.lastBreakRound ?? -1}`;
}

function findSnubbedPlayerIds(state: CareerState, excludeNationCode: string): Map<number, string> {
  const world = getAllWorldPlayers(state);
  const snubbedMap = new Map<number, string>();

  POWERHOUSE_NATIONS.forEach((pCode) => {
    if (pCode === excludeNationCode) return;
    const natPlayers = world
      .filter(({ player, clubId }) => clubId !== 'FREE' && playerMatchesNation(player, pCode))
      .sort((a, b) => b.player.o - a.player.o);

    // Top 11 are entrenched starters; stars 82-90 OVR outside the main core feel overlooked/frustrated
    natPlayers.forEach(({ player }, idx) => {
      if (player.o >= 82 && player.o <= 90 && (idx >= 11 || player.snubbedByOrigin)) {
        snubbedMap.set(player.id, pCode);
      }
    });
  });

  return snubbedMap;
}

export function refreshIntlScoutReport(state: CareerState): void {
  const intl = state.intl;
  if (!intl) return;
  const winKey = getIntlWindowKey(state, intl);
  if (intl.scoutWindowKey === winKey && intl.scoutTargets && intl.scoutTargets.length > 0) {
    return;
  }

  const def = getNation(intl.nationCode);
  const snubbedMap = findSnubbedPlayerIds(state, intl.nationCode);
  const prevTargets = intl.scoutTargets || [];

  // Advance race urgency for previous un-claimed scout leads
  const carried: IntlScoutLead[] = [];
  prevTargets.forEach((lead) => {
    if (lead.claimed || lead.lostToOrigin) return;
    const nextUrgency = lead.urgencyWindowsLeft - 1;
    if (nextUrgency <= 0) {
      carried.push({ ...lead, urgencyWindowsLeft: 0, lostToOrigin: true });
    } else {
      carried.push({ ...lead, urgencyWindowsLeft: nextUrgency });
    }
  });

  const existingIds = new Set(carried.map((x) => x.playerId));
  const activeCount = carried.filter((x) => !x.lostToOrigin).length;
  const targetCount = 4; // 3–5 top-league leads per window

  if (activeCount < targetCount) {
    const world = getAllWorldPlayers(state);
    const rootsHints = [
      `Dziadkowie z kraju ${def.name}`,
      `Podwójne obywatelstwo (${def.name})`,
      `Rodzina ze strony matki w ${def.name}`,
      `Młodzieżowy paszport ${def.name}`,
    ];
    const pool = world
      .filter(({ player, clubId }) => {
        if (existingIds.has(player.id)) return false;
        if (playerMatchesNation(player, intl.nationCode)) return false;
        if (intl.naturalizedIds.includes(player.id)) return false;
        if (player.o < 82 || player.o > 89) return false;
        const club = CLUBS[clubId];
        if (!club || club.leagueId > 6) return false; // top leagues
        const isSnubbed = snubbedMap.has(player.id);
        const isDual = player.dualNat === intl.nationCode;
        return isSnubbed || isDual || player.a <= 27;
      })
      .sort((a, b) => {
        const aSnub = snubbedMap.has(a.player.id) ? 1 : 0;
        const bSnub = snubbedMap.has(b.player.id) ? 1 : 0;
        return bSnub - aSnub || b.player.o - a.player.o;
      });

    // Mix top snubbed stars cleanly so list feels fresh each window
    const topSlice = pool.slice(0, 18).sort(() => Math.random() - 0.5);
    for (const entry of topSlice) {
      if (carried.filter((x) => !x.lostToOrigin).length >= targetCount) break;
      const originNat = NATIONAL_TEAMS.find((n) => playerMatchesNation(entry.player, n.code));
      const isSnub = snubbedMap.has(entry.player.id);
      const originCode = originNat?.code || 'FR';
      carried.push({
        playerId: entry.player.id,
        clubId: entry.clubId,
        originCode,
        reasonLabel: isSnub
          ? `Pominięty w ${getNation(originCode).name} (${entry.player.o} OVR)`
          : `Podwójne obywatelstwo / korzenie`,
        rootsDetail: isSnub
          ? `Sfrustrowany brakiem powołań do ${getNation(originCode).name}`
          : rootsHints[entry.player.id % rootsHints.length],
        urgencyWindowsLeft: rnd(1, 2),
        snubbed: isSnub,
      });
      existingIds.add(entry.player.id);
    }
  }

  intl.scoutTargets = carried.slice(0, 5);
  intl.scoutWindowKey = winKey;
}

export function getNaturalizablePlayers(
  state: CareerState,
  nationCode: string
): NaturalizableCandidate[] {
  const def = getNation(nationCode);
  const leagueIds = new Set(
    LEAGUES.filter((l) => def.leagueCountries.includes(l.country)).map((l) => l.id)
  );
  const snubbedMap = findSnubbedPlayerIds(state, nationCode);
  const scoutLeads = new Map<number, IntlScoutLead>();
  (state.intl?.scoutTargets || []).forEach((lead) => {
    if (!lead.claimed && !lead.lostToOrigin) {
      scoutLeads.set(lead.playerId, lead);
    }
  });

  const result: NaturalizableCandidate[] = [];

  getAllWorldPlayers(state).forEach(({ player, clubId }) => {
    if (clubId === 'FREE') return;
    // Already plays for this nation
    if (playerMatchesNation(player, nationCode)) return;

    const club = CLUBS[clubId];
    const years = player.yearsAtClub ?? 1;
    const isSnubbed = snubbedMap.has(player.id) || Boolean(player.snubbedByOrigin);
    const scoutLead = scoutLeads.get(player.id);
    const isDualMatch = player.dualNat === nationCode && player.a <= 27;
    const isResidency = Boolean(club && leagueIds.has(club.leagueId) && years >= 3);

    // Non-snubbed, non-scouted players who are locked into senior caps cannot switch
    if (player.cappedFor && player.cappedFor !== nationCode && !isSnubbed && !scoutLead) {
      return;
    }

    if (isSnubbed || scoutLead || isDualMatch || isResidency) {
      const originNat = NATIONAL_TEAMS.find((n) => playerMatchesNation(player, n.code));
      const reason: NaturalizableCandidate['reason'] = isSnubbed
        ? 'snubbed'
        : isDualMatch || scoutLead
          ? 'dual'
          : 'residency';

      result.push({
        player: isSnubbed ? { ...player, snubbedByOrigin: true } : player,
        clubId,
        reason,
        yearsInLeague: years,
        snubbed: isSnubbed,
        originCode: scoutLead?.originCode || originNat?.code,
        isScoutLead: Boolean(scoutLead),
        rootsDetail: scoutLead?.rootsDetail,
        urgencyWindowsLeft: scoutLead?.urgencyWindowsLeft,
      });
    }
  });

  return result
    .sort((a, b) => {
      const aScout = a.isScoutLead ? 1 : 0;
      const bScout = b.isScoutLead ? 1 : 0;
      if (bScout !== aScout) return bScout - aScout;
      const aSnub = a.snubbed ? 1 : 0;
      const bSnub = b.snubbed ? 1 : 0;
      if (bSnub !== aSnub) return bSnub - aSnub;
      return b.player.o - a.player.o;
    })
    .slice(0, 60);
}

export function pickTournamentName(nation: NationalTeamDef, season: number): string {
  const yr = cycleYearOf(season);
  return getCycleTournamentTitle(nation, yr, 'A');
}

export function buildNationSquad(
  state: CareerState,
  nationCode: string
): Player[] {
  const eligible = getEligibleNationPlayers(state, nationCode).map((x) => x.player);
  const chosen: Player[] = [];
  const used = new Set<string>();

  // Build balanced 23–26 player squad strictly from REAL players of this nationality
  const addByPos = (pos: Player['p'], target: number) => {
    for (const p of eligible) {
      if (chosen.filter((x) => x.p === pos).length >= target) break;
      const key = norm(p.n);
      if (p.p === pos && !used.has(key) && chosen.length < 26) {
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

  return ensureUniqueNumbers(chosen);
}

function setupStageForCycleYear(
  nationCode: string,
  cycleYear: IntlCycleYear,
  divisions: Record<string, NationsLeagueDiv>
): Pick<
  IntlState,
  | 'stage'
  | 'subPhase'
  | 'tournamentName'
  | 'nlDivision'
  | 'pots'
  | 'groupTable'
  | 'groupOpponents'
  | 'groupRound'
  | 'qualRound'
  | 'qualWins'
  | 'knockoutOpponents'
  | 'bracketHistory'
> {
  const def = getNation(nationCode);
  const div = divisions[nationCode] || 'B';
  const tournamentName = getCycleTournamentTitle(def, cycleYear, div);

  if (cycleYear === 1 || cycleYear === 3) {
    // Nations League group within the same division (or closest pool if <4)
    const sameDiv = NATIONAL_TEAMS.filter((n) => n.code !== nationCode && (divisions[n.code] || 'C') === div);
    const pool = sameDiv.length >= 3 ? sameDiv : NATIONAL_TEAMS.filter((n) => n.code !== nationCode);
    const opps = [...pool].sort(() => Math.random() - 0.5).slice(0, 3).map((n) => n.code);
    const others = NATIONAL_TEAMS.filter((n) => n.code !== nationCode && !opps.includes(n.code) && (divisions[n.code] || 'C') === 'A')
      .sort(() => Math.random() - 0.5)
      .map((n) => n.code);

    return {
      stage: 'nations_group',
      subPhase: 'nations',
      tournamentName,
      nlDivision: div,
      pots: buildFourPots(),
      groupTable: makeEmptyGroupTable(nationCode, opps),
      groupOpponents: opps,
      groupRound: 0,
      qualRound: 0,
      qualWins: 0,
      knockoutOpponents: {
        sf: others[0] || 'FR',
        final: others[1] || 'ES',
      },
      bracketHistory: [],
    };
  }

  // Year 2 (EURO / Copa) & Year 4 (Mundial): 4-pot draw + Qualifiers + Group + R16 -> Final
  const confedPool =
    cycleYear === 2
      ? NATIONAL_TEAMS.filter((n) => n.confed === def.confed)
      : NATIONAL_TEAMS;
  const effectivePool = confedPool.length >= 16 ? confedPool : NATIONAL_TEAMS;
  const pots = buildFourPots(effectivePool);
  const opps = drawGroupFromPots(nationCode, pots);
  const koPool = effectivePool
    .map((n) => n.code)
    .filter((c) => c !== nationCode && !opps.includes(c))
    .sort(() => Math.random() - 0.5);

  return {
    stage: cycleYear === 2 ? 'qualifiers' : 'wc_qual',
    subPhase: cycleYear === 2 ? 'euro' : 'mundial',
    tournamentName,
    nlDivision: div,
    pots,
    groupTable: makeEmptyGroupTable(nationCode, opps),
    groupOpponents: opps,
    groupRound: 0,
    qualRound: 0,
    qualWins: 0,
    knockoutOpponents: {
      r16: koPool[0] || 'HR',
      qf: koPool[1] || 'NL',
      sf: koPool[2] || 'FR',
      final: koPool[3] || 'AR',
    },
    bracketHistory: [],
  };
}

export function initIntlState(
  state: CareerState,
  nationCode: string,
  overrideCycleYear?: IntlCycleYear,
  existingDivisions?: Record<string, NationsLeagueDiv>
): IntlState {
  const squad = buildNationSquad(state, nationCode);
  const divisions = existingDivisions || initNationsLeagueDivisions();
  const cycleYear = overrideCycleYear || cycleYearOf(state.season);
  const setup = setupStageForCycleYear(nationCode, cycleYear, divisions);

  const intl: IntlState = {
    nationCode,
    squadIds: squad.map((p) => p.id),
    naturalizedThisSeason: 0,
    naturalizedIds: [],
    fanSupport: 72,
    fedTrust: 75,
    chemistry: 68,
    wins: 0,
    cycleYear,
    nationsLeagueDivisions: divisions,
    nlResult: null,
    callupConfirmed: false,
    callupWindowLabel: '',
    callupPendingBreak: false,
    lastBreakRound: -1,
    scheduledFriendly: null,
    returnStageAfterFriendly: null,
    friendlyCount: 0,
    ceremony: null,
    trophies: [],
    tourneyGoals: {},
    scoutTargets: [],
    centuryTransferBanner: null,
    ...setup,
  };
  intl.callupWindowLabel = getWindowLabelForIntl(intl);
  const tempState = { ...state, intl };
  refreshIntlScoutReport(tempState);
  intl.scoutTargets = tempState.intl!.scoutTargets;
  intl.scoutWindowKey = tempState.intl!.scoutWindowKey;
  return intl;
}

/** Upgrades older saved IntlState records safely with 4-year cycle defaults. */
export function upgradeIntlState(state: CareerState): void {
  const intl = state.intl;
  if (!intl) return;
  if (!intl.nationsLeagueDivisions) {
    intl.nationsLeagueDivisions = initNationsLeagueDivisions();
  }
  if (!intl.nlDivision) {
    intl.nlDivision = intl.nationsLeagueDivisions[intl.nationCode] || 'B';
  }
  if (!intl.cycleYear) {
    intl.cycleYear = cycleYearOf(state.season);
  }
  if (intl.chemistry === undefined) intl.chemistry = 68;
  if (intl.wins === undefined) intl.wins = 0;
  if (!intl.pots) {
    intl.pots = buildFourPots();
  }
  if (!intl.bracketHistory) intl.bracketHistory = [];
  if (!intl.tourneyGoals) intl.tourneyGoals = {};
  if (intl.callupConfirmed === undefined) intl.callupConfirmed = true;
  if (!intl.callupWindowLabel) intl.callupWindowLabel = getWindowLabelForIntl(intl);
  refreshIntlScoutReport(state);
}

/** Seeds realistic residency (yearsAtClub), dual nationality & overlooked powerhouse status across world players. */
export function seedEligibilityMetadata(squads: Record<string, Player[]>): void {
  const powerhouseRanks = new Map<number, boolean>();
  POWERHOUSE_NATIONS.forEach((code) => {
    const matching: Player[] = [];
    Object.entries(squads).forEach(([cid, sq]) => {
      if (isNationId(cid)) return;
      sq.forEach((p) => {
        if (playerMatchesNation(p, code)) matching.push(p);
      });
    });
    matching.sort((a, b) => b.o - a.o);
    matching.forEach((p, idx) => {
      if (p.o >= 82 && p.o <= 90 && idx >= 11) {
        powerhouseRanks.set(p.id, true);
      }
    });
  });

  Object.entries(squads).forEach(([cid, sq]) => {
    const club = CLUBS[cid];
    if (!club) return;
    const country = LEAGUES[club.leagueId]?.country;
    const nationMatch = NATIONAL_TEAMS.find((n) => n.leagueCountries.includes(country));

    sq.forEach((p, idx) => {
      if (p.yearsAtClub === undefined) {
        const isForeign = nationMatch ? !playerMatchesNation(p, nationMatch.code) : false;
        // ~40% of older foreign players already have 3+ seasons in the league so naturalization is immediately playable
        if (isForeign && p.a >= 24 && (p.id + idx) % 5 < 2) {
          p.yearsAtClub = rnd(3, 6);
        } else {
          p.yearsAtClub = rnd(1, 2);
        }
      }
      const isPowerhouseSnub = powerhouseRanks.has(p.id);
      if (isPowerhouseSnub) {
        p.snubbedByOrigin = true;
        p.cappedFor = null;
      } else if (p.cappedFor === undefined) {
        if (p.o >= 81 && p.a >= 24) {
          const homeNat = NATIONAL_TEAMS.find((n) => playerMatchesNation(p, n.code));
          p.cappedFor = homeNat?.code || 'OTHER';
        } else {
          p.cappedFor = null;
        }
      }
      if (p.dualNat === undefined && p.a <= 25 && nationMatch && !playerMatchesNation(p, nationMatch.code)) {
        if ((p.id + idx) % 6 === 0) {
          p.dualNat = nationMatch.code;
        }
      }
    });
  });
}

export function createNationalCareer(nationCode: string): CareerState {
  const def = getNation(nationCode);
  const squads: Record<string, Player[]> = {};
  Object.keys(CLUBS).forEach((cid) => {
    const club = CLUBS[cid];
    const raw = REAL_SQUADS[club.name];
    if (!raw) return;
    squads[cid] = ensureUniqueNumbers(
      raw
        .split(';')
        .map((r) => r.trim())
        .filter(Boolean)
        .map(parseRealEntry)
    );
  });
  seedEligibilityMetadata(squads);
  seedInitialPlayerForm(squads);

  const dummyState: CareerState = {
    club: `NAT:${nationCode}`,
    league: 0,
    crest: null,
    season: 1,
    round: 0,
    squads,
    xi: [],
    bench: [],
    form: '4-3-3',
    style: 'Zrównoważony',
    ins: [...PRESETS['Zrównoważony']],
    lineInstr: { ...DEFAULT_LINE_INSTR },
    tackle: 'normal',
    offsideTrap: false,
    roles: {},
    sp: {},
    table: {},
    budget: 0,
    wageCap: 0,
    trust: 75,
    morale: 72,
    trophies: [],
    training: 'technika',
    youth: [],
    scout: null,
    news: `${def.federation} wita nowego selekcjonera reprezentacji ${def.name}!`,
    tries: {},
    free: getRealFreeAgents(),
    mode: 'national',
    intl: null,
    socialFeed: [],
  };

  const intl = initIntlState(dummyState, nationCode);
  const ntSquad = buildNationSquad(dummyState, nationCode);
  dummyState.squads[dummyState.club] = ntSquad;
  intl.squadIds = ntSquad.map((p) => p.id);

  // Pick initial best XI
  const left = [...ntSquad].sort((a, b) => b.o - a.o);
  const slots = ['B', 'O', 'O', 'O', 'O', 'P', 'P', 'P', 'N', 'N', 'N'] as const;
  dummyState.xi = slots.map((pos) => {
    const k = left.findIndex((p) => p.p === pos);
    return k >= 0 ? left.splice(k, 1)[0].id : left.shift()?.id ?? null;
  });
  dummyState.bench = ntSquad
    .filter((p) => !dummyState.xi.includes(p.id))
    .slice(0, 9)
    .map((p) => p.id);

  const ntSetPieceSkill = (p: Player, k: SetPieceKey): number => {
    if (k === 'pen') return Math.round(58 + (p.o - 60) * 0.8 + (p.p === 'N' ? 5 : 0));
    if (k === 'fk') return Math.round(3 + (p.o - 60) * 0.3 + (p.p === 'P' ? 4 : p.id % 4));
    if (k === 'cor') return Math.round(20 + (p.o - 60) * 0.7 + (p.p === 'P' ? 8 : p.id % 6));
    return Math.round(Math.min(99, p.a * 2 + (p.o - 60)));
  };

  const onPlayers = ntSquad.filter((p) => dummyState.xi.includes(p.id) && p.p !== 'B');
  const sp: Partial<Record<SetPieceKey, number>> = {};
  (Object.keys(SET_PIECE_LABELS) as SetPieceKey[]).forEach((k) => {
    sp[k] = [...onPlayers].sort((a, b) => ntSetPieceSkill(b, k) - ntSetPieceSkill(a, k))[0]?.id;
  });
  dummyState.sp = sp;
  dummyState.intl = intl;
  dummyState.socialFeed = [
    {
      id: nextId(),
      author: `${def.federation} Oficjalnie`,
      handle: `@${def.federation.replace(/\s+/g, '')}`,
      type: 'club',
      text: `${def.flag} Oficjalnie! Nowy selekcjoner obejmuje reprezentację ${def.name}. Przed nami mecze towarzyskie, eliminacje i ${intl.tournamentName}!`,
      tag: 'Reprezentacja',
      likes: rnd(14000, 68000),
      comments: rnd(1200, 6400),
      roundLabel: 'Start kadencji',
    },
  ];
  return dummyState;
}

export function scheduleIntlFriendly(
  state: CareerState,
  oppCode: string,
  venue: 'home' | 'away'
): CareerState {
  if (!state.intl) return state;
  const next = structuredClone(state);
  const intl = next.intl!;
  const tier = getFriendlyTier(oppCode);
  const plan: IntlFriendlyPlan = { oppCode, venue, tier };

  if (intl.stage !== 'friendly') {
    intl.returnStageAfterFriendly = intl.stage;
  }
  intl.scheduledFriendly = plan;
  intl.stage = 'friendly';
  intl.callupWindowLabel = `Sparing vs ${getNation(oppCode).name}`;
  const opp = getNation(oppCode);
  next.news = `Umówiono mecz towarzyski: ${getNation(intl.nationCode).flag} ${getNation(intl.nationCode).name} vs ${opp.flag} ${opp.name} (${venue === 'home' ? 'Dom' : 'Wyjazd'}).`;
  return next;
}

export function confirmIntlCallup(
  state: CareerState,
  selectedPlayers: Player[]
): CareerState {
  if (!state.intl) return state;
  const next = structuredClone(state);
  const intl = next.intl!;
  intl.squadIds = selectedPlayers.map((p) => p.id);
  intl.callupConfirmed = true;
  intl.callupPendingBreak = false;
  if (next.mode !== 'national') {
    intl.lastBreakRound = next.round;
  }

  // Synchronize NT squad copy
  const myId = `NAT:${intl.nationCode}`;
  const freshSquad = ensureUniqueNumbers(selectedPlayers.map((p) => ({ ...p })));
  next.squads[myId] = freshSquad;

  if (next.mode === 'national') {
    next.squads[next.club] = freshSquad;
    // Ensure XI & bench contain valid called-up healthy players
    const validIds = new Set(freshSquad.map((p) => p.id));
    const slots = ['B', 'O', 'O', 'O', 'O', 'P', 'P', 'P', 'N', 'N', 'N'] as const;
    const kept = next.xi.map((id) => (id !== null && validIds.has(id) ? id : null));
    const used = new Set(kept.filter((x): x is number => x !== null));
    const avail = [...freshSquad]
      .filter((p) => !p.inj && !p.susp && !used.has(p.id))
      .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a));
    next.xi = kept.map((id, idx) => {
      if (id !== null) return id;
      const k = avail.findIndex((p) => p.p === slots[idx]);
      const chosen = k >= 0 ? avail.splice(k, 1)[0] : avail.shift();
      if (chosen) used.add(chosen.id);
      return chosen?.id ?? null;
    });
    next.bench = freshSquad
      .filter((p) => !next.xi.includes(p.id) && !p.inj && !p.susp)
      .slice(0, 9)
      .map((p) => p.id);
  }

  const posts = makeCallupSocialPosts(next, intl, freshSquad);
  next.socialFeed = [...posts, ...(next.socialFeed || [])].slice(0, 60);
  next.news = `Kadra ${getNation(intl.nationCode).name} (${freshSquad.length} zawodników) zatwierdzona na ${intl.callupWindowLabel || intl.tournamentName}.`;
  return next;
}

export function getNextIntlOpponent(intl: IntlState): {
  code: string;
  label: string;
  isKnockout: boolean;
  isHome: boolean;
} {
  if (intl.stage === 'friendly' && intl.scheduledFriendly) {
    return {
      code: intl.scheduledFriendly.oppCode,
      label: `Mecz towarzyski (${intl.scheduledFriendly.venue === 'home' ? 'Dom' : 'Wyjazd'})`,
      isKnockout: false,
      isHome: intl.scheduledFriendly.venue === 'home',
    };
  }
  if (intl.stage === 'friendly') {
    const opp =
      NATIONAL_TEAMS.filter((n) => n.code !== intl.nationCode)[
        ((intl.friendlyCount || 0) + 3) % (NATIONAL_TEAMS.length - 1)
      ]?.code || 'DE';
    return { code: opp, label: 'Mecz towarzyski (Dom)', isKnockout: false, isHome: true };
  }
  if (intl.stage === 'nations_group') {
    const opp = intl.groupOpponents[intl.groupRound] || intl.groupOpponents[0] || 'DE';
    return {
      code: opp,
      label: `${intl.tournamentName} · Kolejka ${intl.groupRound + 1}/3`,
      isKnockout: false,
      isHome: intl.groupRound % 2 === 0,
    };
  }
  if (intl.stage === 'nl_sf') {
    return {
      code: intl.knockoutOpponents.sf || 'FR',
      label: `Final Four Ligi Narodów · Półfinał`,
      isKnockout: true,
      isHome: true,
    };
  }
  if (intl.stage === 'nl_final') {
    return {
      code: intl.knockoutOpponents.final || 'ES',
      label: `Final Four Ligi Narodów · FINAŁ`,
      isKnockout: true,
      isHome: true,
    };
  }
  if (intl.stage === 'qualifiers') {
    const idx = ((intl.qualRound || 0) * 5 + 7) % (NATIONAL_TEAMS.length - 1);
    const opp =
      NATIONAL_TEAMS.filter((n) => n.code !== intl.nationCode)[idx]?.code || 'CZ';
    return {
      code: opp,
      label: `Eliminacje ${intl.tournamentName} (${(intl.qualRound || 0) + 1}/2)`,
      isKnockout: false,
      isHome: (intl.qualRound || 0) % 2 === 0,
    };
  }
  if (intl.stage === 'wc_qual') {
    const idx = ((intl.qualRound || 0) * 6 + 11) % (NATIONAL_TEAMS.length - 1);
    const opp =
      NATIONAL_TEAMS.filter((n) => n.code !== intl.nationCode)[idx]?.code || 'HR';
    const labelPrefix = intl.cycleYear === 3 ? 'Start Eliminacji MŚ' : 'Finał Eliminacji MŚ';
    return {
      code: opp,
      label: `${labelPrefix} (${(intl.qualRound || 0) + 1}/2)`,
      isKnockout: false,
      isHome: (intl.qualRound || 0) % 2 === 0,
    };
  }
  if (intl.stage === 'group') {
    const opp = intl.groupOpponents[intl.groupRound] || intl.groupOpponents[0] || 'DE';
    return {
      code: opp,
      label: `${intl.tournamentName} · Faza grupowa (${intl.groupRound + 1}/3)`,
      isKnockout: false,
      isHome: intl.groupRound % 2 === 0,
    };
  }
  if (intl.stage === 'r16') {
    return {
      code: intl.knockoutOpponents.r16 || 'HR',
      label: `${intl.tournamentName} · 1/8 finału`,
      isKnockout: true,
      isHome: true,
    };
  }
  if (intl.stage === 'qf') {
    return {
      code: intl.knockoutOpponents.qf || 'NL',
      label: `${intl.tournamentName} · Ćwierćfinał`,
      isKnockout: true,
      isHome: true,
    };
  }
  if (intl.stage === 'sf') {
    return {
      code: intl.knockoutOpponents.sf || 'FR',
      label: `${intl.tournamentName} · Półfinał`,
      isKnockout: true,
      isHome: true,
    };
  }
  return {
    code: intl.knockoutOpponents.final || 'AR',
    label: `${intl.tournamentName} · WIELKI FINAŁ`,
    isKnockout: true,
    isHome: true,
  };
}

export function getIntlMatchSquad(state: CareerState): Player[] {
  if (!state.intl) return [];
  const myDef = getNation(state.intl.nationCode);
  const myId = `NAT:${myDef.code}`;
  if (state.mode === 'national') {
    return state.squads[state.club] || [];
  }
  if (state.squads[myId] && state.squads[myId].length >= 20) {
    return state.squads[myId];
  }
  return buildNationSquad(state, myDef.code);
}

export function createIntlMatch(
  state: CareerState,
  overrideXI?: Array<number | null>
): { match: MatchState; nextState: CareerState } {
  const nextState = structuredClone(state);
  const intl = nextState.intl!;
  const myDef = getNation(intl.nationCode);
  const nextInfo = getNextIntlOpponent(intl);
  const oppDef = getNation(nextInfo.code);
  const myId = `NAT:${myDef.code}`;
  const oppId = `NAT:${oppDef.code}`;

  const mySquad =
    nextState.mode === 'national'
      ? nextState.squads[nextState.club] || []
      : (nextState.squads[myId] && nextState.squads[myId].length >= 20
          ? nextState.squads[myId]
          : buildNationSquad(nextState, myDef.code));
  const oppSquad = buildNationSquad(nextState, oppDef.code);

  const pickBestXI = (sq: Player[]) => {
    const avail = sq
      .filter((p) => !p.inj && !p.susp)
      .sort((a, b) => getEffectiveOvr(b) - getEffectiveOvr(a));
    const slots = ['B', 'O', 'O', 'O', 'O', 'P', 'P', 'P', 'N', 'N', 'N'] as const;
    return slots.map((pos) => {
      const k = avail.findIndex((p) => p.p === pos);
      return k >= 0 ? avail.splice(k, 1)[0].id : avail.shift()?.id ?? null;
    });
  };

  const sanitizeXI = (candidate: Array<number | null>) => {
    const usedIds = new Set<number>();
    return candidate.map((id) => {
      if (id === null || usedIds.has(id)) return null;
      const p = mySquad.find((x) => x.id === id);
      if (!p || p.inj || p.susp) return null;
      usedIds.add(id);
      return id;
    });
  };

  const myOn =
    overrideXI && overrideXI.length === 11
      ? sanitizeXI(overrideXI)
      : nextState.mode === 'national' && nextState.xi.filter(Boolean).length === 11
        ? sanitizeXI(nextState.xi)
        : pickBestXI(mySquad);

  const used = new Set(myOn.filter((x): x is number => x !== null));
  myOn.forEach((id, i) => {
    if (id !== null) return;
    const alt = mySquad.find((p) => !p.inj && !p.susp && !used.has(p.id));
    if (alt) {
      myOn[i] = alt.id;
      used.add(alt.id);
    }
  });

  const oppOn = pickBestXI(oppSquad);

  const sta: Record<number, number> = {};
  myOn.forEach((id) => {
    const p = mySquad.find((x) => x.id === id);
    if (p) sta[p.id] = 100;
  });
  oppOn.forEach((id) => {
    const p = oppSquad.find((x) => x.id === id);
    if (p) sta[p.id] = 100;
  });

  const homeKit: KitConfig = {
    pattern: 'solid',
    primary: myDef.color1,
    secondary: myDef.color2,
    shorts: myDef.shorts,
  };
  const awayKit: KitConfig = {
    pattern: 'solid',
    primary: oppDef.color1.toLowerCase() === myDef.color1.toLowerCase() ? '#0f172a' : oppDef.color1,
    secondary: oppDef.color2,
    shorts: oppDef.shorts,
  };

  nextState.squads[oppId] = oppSquad;
  if (nextState.mode !== 'national') {
    nextState.squads[myId] = mySquad;
  }

  return {
    nextState,
    match: {
      teams: [myId, oppId],
      opp: oppId,
      oppStyle: pick(Object.keys(PRESETS) as PresetStyle[]),
      min: 0,
      ev: [],
      on: { [myId]: myOn, [oppId]: oppOn },
      sta,
      off: [],
      subs: 0,
      yel: {},
      cmd: null,
      st: {
        [myId]: { s: 0, c: 0, sp: 0, r: 0, y: 0 },
        [oppId]: { s: 0, c: 0, sp: 0, r: 0, y: 0 },
      },
      homeKit,
      awayKit,
      isIntl: true,
      isKnockout: nextInfo.isKnockout,
      matchLabel: nextInfo.label,
      homeName: `${myDef.flag} ${myDef.name}`,
      awayName: `${oppDef.flag} ${oppDef.name}`,
      homeAbbr: myDef.code,
      awayAbbr: oppDef.code,
      weather:
        Math.random() < 0.25 ? 'sun' : Math.random() < 0.3 ? 'rain' : Math.random() < 0.15 ? 'snow' : 'clear',
    },
  };
}

export function simulatePenaltyShootout(
  homeName: string,
  awayName: string,
  homeId: string,
  awayId: string
): PenaltyShootoutResult {
  let h = 0;
  let a = 0;
  const log: string[] = [];
  for (let i = 1; i <= 5; i++) {
    const hGoal = Math.random() < 0.76;
    const aGoal = Math.random() < 0.74;
    if (hGoal) h++;
    if (aGoal) a++;
    log.push(`Seria ${i}: ${homeName} ${hGoal ? '✅' : '❌'} — ${awayName} ${aGoal ? '✅' : '❌'}`);
    const rem = 5 - i;
    if (h > a + rem || a > h + rem) break;
  }
  let extra = 6;
  while (h === a && extra <= 12) {
    const hGoal = Math.random() < 0.75;
    const aGoal = Math.random() < 0.75;
    if (hGoal) h++;
    if (aGoal) a++;
    log.push(`Nagła śmierć (${extra}): ${homeName} ${hGoal ? '✅' : '❌'} — ${awayName} ${aGoal ? '✅' : '❌'}`);
    extra++;
  }
  if (h === a) {
    h++;
    log.push(`Decydujący karny: ${homeName} ✅!`);
  }
  return {
    home: h,
    away: a,
    winner: h > a ? homeId : awayId,
    log,
  };
}

export function estimateSuperstarChance(
  state: CareerState,
  candidate: NaturalizableCandidate,
  terms: SuperstarOfferTerms
): number {
  const intl = state.intl;
  const def = getNation(intl?.nationCode || 'PL');
  const p = candidate.player;
  const repStats = getManagerReputationStats(state);

  let pct = 38;
  // Balanced reputation vs OVR delta so mid-tier nations like Poland (76) aren't locked out of 83-90 OVR stars
  pct += Math.max(-10, Math.min(12, (def.reputation - p.o) * 0.6));

  if (candidate.snubbed || p.snubbedByOrigin) pct += 22;
  if (candidate.reason === 'dual' || candidate.isScoutLead) pct += 12;
  else if (candidate.reason === 'residency') pct += Math.min(12, Math.max(4, (candidate.yearsInLeague - 2) * 4));

  if (terms.promisedRole === 'key') pct += 8;
  if (terms.guaranteedXI) pct += 18;
  if (terms.captaincyAndNo10) pct += 16;
  if (terms.useManagerRep) pct += repStats.chanceBonusPct;

  return Math.round(Math.max(20, Math.min(95, pct)));
}

export function negotiateNaturalization(
  state: CareerState,
  candidate: NaturalizableCandidate,
  termsOrRole: SuperstarOfferTerms | 'key' | 'rotation'
): { state: CareerState; accepted: boolean; message: string; isCenturyTransfer: boolean } {
  const intl = state.intl;
  if (!intl) {
    return {
      state,
      accepted: false,
      message: 'Brak aktywnej reprezentacji narodowej.',
      isCenturyTransfer: false,
    };
  }
  if (intl.naturalizedThisSeason >= 2) {
    return {
      state,
      accepted: false,
      message: 'Wykorzystałeś już roczny limit naturalizacji (maks. 2 zawodników na sezon).',
      isCenturyTransfer: false,
    };
  }

  const terms: SuperstarOfferTerms =
    typeof termsOrRole === 'string'
      ? {
          promisedRole: termsOrRole,
          guaranteedXI: termsOrRole === 'key',
          captaincyAndNo10: false,
          useManagerRep: true,
        }
      : termsOrRole;

  const def = getNation(intl.nationCode);
  const p = candidate.player;
  const chancePct = estimateSuperstarChance(state, candidate, terms);

  const next = structuredClone(state);
  const nextIntl = next.intl!;
  const accepted = Math.random() < chancePct / 100;
  const oldNat = p.nat || 'Zagranica';
  const clubName = CLUBS[candidate.clubId]?.name || 'Topowy klub europejski';

  if (accepted) {
    const newNatName = def.natKeys[0];
    Object.values(next.squads).forEach((sq) => {
      const target = sq.find((x) => x.id === p.id);
      if (target) {
        target.nat = newNatName;
        target.cappedFor = def.code;
        target.snubbedByOrigin = false;
        if (terms.captaincyAndNo10) target.num = 10;
      }
    });

    if (next.mode === 'national') {
      const alreadyInSquad = next.squads[next.club].some((x) => x.id === p.id);
      const updatedStar: Player = {
        ...p,
        nat: newNatName,
        cappedFor: def.code,
        snubbedByOrigin: false,
        num: terms.captaincyAndNo10 ? 10 : p.num,
      };
      if (terms.captaincyAndNo10) {
        next.squads[next.club].forEach((m) => {
          if (m.id !== p.id && m.num === 10) m.num = p.num !== 10 ? p.num : 20;
        });
      }
      if (!alreadyInSquad) {
        next.squads[next.club] = ensureUniqueNumbers([...next.squads[next.club], updatedStar]);
      }

      if (terms.guaranteedXI && !next.xi.includes(p.id)) {
        const slots = ['B', 'O', 'O', 'O', 'O', 'P', 'P', 'P', 'N', 'N', 'N'] as const;
        let slotIdx = slots.findIndex((pos, idx) => pos === p.p && next.xi[idx] !== p.id);
        if (slotIdx < 0) slotIdx = p.p === 'B' ? 0 : p.p === 'O' ? 2 : p.p === 'P' ? 6 : 9;
        const displaced = next.xi[slotIdx];
        next.xi[slotIdx] = p.id;
        next.bench = [
          ...(displaced ? [displaced] : []),
          ...(next.bench || []).filter((id) => id !== p.id),
        ].slice(0, 9);
      }

      if (terms.captaincyAndNo10) {
        next.sp = { ...next.sp, cap: p.id };
      }
    }

    if (!nextIntl.squadIds.includes(p.id)) {
      nextIntl.squadIds = [...nextIntl.squadIds, p.id].slice(-26);
    }
    if (nextIntl.scoutTargets) {
      nextIntl.scoutTargets = nextIntl.scoutTargets.map((lead) =>
        lead.playerId === p.id ? { ...lead, claimed: true } : lead
      );
    }

    nextIntl.naturalizedThisSeason += 1;
    nextIntl.naturalizedIds = [...nextIntl.naturalizedIds, p.id];
    nextIntl.fanSupport = Math.max(10, Math.min(100, nextIntl.fanSupport + (p.o >= 83 ? 12 : p.o >= 74 ? 6 : -1)));
    nextIntl.fedTrust = Math.max(10, Math.min(100, nextIntl.fedTrust + (p.o >= 83 ? 8 : 3)));

    const isCenturyTransfer = p.o > 84;
    if (isCenturyTransfer) {
      const banner: CenturyTransferBanner = {
        playerName: p.n,
        ovr: p.o,
        originName: oldNat,
        flag: def.flag,
        clubName,
      };
      nextIntl.centuryTransferBanner = banner;
    }

    const posts: SocialPost[] = isCenturyTransfer
      ? [
          {
            id: nextId(),
            author: 'Fabrizio Insider',
            handle: '@FabrizioInsider',
            type: 'insider',
            text: `🚨 TRANSFER STULECIA W KADRZE! HERE WE GO! ${p.n} (${p.o} OVR, ${clubName}) porzuca grę dla ${oldNat} i przyjmuje paszport ${def.name} ${def.flag}! ${terms.captaincyAndNo10 ? 'Dostał koszulkę z nr 10 i opaskę kapitana!' : 'Gwarancja gry w pierwszym składzie przekonała gwiazdę!'}`,
            tag: 'TRANSFER STULECIA!',
            likes: rnd(145000, 390000),
            comments: rnd(18000, 48000),
            roundLabel: `Kadra ${def.name}`,
          },
          {
            id: nextId(),
            author: `${def.federation} Oficjalnie`,
            handle: `@${def.federation.replace(/\s+/g, '')}`,
            type: 'club',
            text: `${def.flag} HISTORYCZNY DZIEŃ! ${p.n} oficjalnie reprezentantem ${def.name}! Projekt Supergwiazdy zakończony pełnym sukcesem. Witamy w rodzinie!`,
            tag: 'Oficjalnie',
            likes: rnd(98000, 260000),
            comments: rnd(9400, 31000),
            roundLabel: `Kadra ${def.name}`,
          },
          {
            id: nextId(),
            author: 'Mateusz Ekspert',
            handle: '@EkspertKadry',
            type: 'journalist',
            text: `Nie wierzę własnym oczom! Gracz na poziomie ${p.o} OVR w reprezentacji ${def.name}?! Selekcjoner rozbił bank tym projektem. Rywale w grupie już mogą się bać! 🔥`,
            tag: 'Sensacja',
            likes: rnd(54000, 128000),
            comments: rnd(6200, 19000),
            roundLabel: `Kadra ${def.name}`,
          },
          {
            id: nextId(),
            author: `Kibice ${def.name}`,
            handle: `@${def.code}Ultras`,
            type: 'fan',
            text: `MAMY TO! ${p.n} z orłem/herbem ${def.name} na piersi! ${terms.captaincyAndNo10 ? 'Numer 10 czekał właśnie na niego!' : 'To zmienia nasz sufit na EURO i Mundial!'} 🏆${def.flag}`,
            tag: 'Euforia',
            likes: rnd(41000, 112000),
            comments: rnd(4900, 14500),
            roundLabel: `Kadra ${def.name}`,
          },
          {
            id: nextId(),
            author: `Prasa ${oldNat}`,
            handle: '@WorldFootballWire',
            type: 'journalist',
            text: `Szok w ${oldNat}: federacja przespała sytuację i ${p.n} (${p.o} OVR) zagra dla ${def.name}! „Brak powołań przelał czarę goryczy” — przyznaje otoczenie piłkarza.`,
            tag: 'Kulisy',
            likes: rnd(38000, 95000),
            comments: rnd(7100, 21000),
            roundLabel: `Kadra ${def.name}`,
          },
        ]
      : [
          {
            id: nextId(),
            author: 'Fabrizio Insider',
            handle: '@FabrizioInsider',
            type: 'insider',
            text: `OFICJALNIE! ${p.n} (${p.o} OVR, wcześniej ${oldNat}) przyjmuje paszport i od teraz reprezentuje ${def.name} ${def.flag}!`,
            tag: 'Naturalizacja',
            likes: rnd(18000, 74000),
            comments: rnd(2200, 11000),
            roundLabel: `Kadra ${def.name}`,
          },
          {
            id: nextId(),
            author: 'Krzysztof Prasa',
            handle: '@KrzysztofFutbol',
            type: 'journalist',
            text: `${p.n} (${p.o} OVR) wzmocni reprezentację ${def.name}! Selekcjoner przekonał zawodnika konkretną wizją gry w kadrze.`,
            tag: 'Reprezentacja',
            likes: rnd(6200, 24000),
            comments: rnd(1100, 5200),
            roundLabel: `Kadra ${def.name}`,
          },
        ];

    next.socialFeed = [...posts, ...(next.socialFeed || [])].slice(0, 60);
    next.news = isCenturyTransfer
      ? `TRANSFER STULECIA! ${p.n} (${p.o} OVR) przyjął paszport i zagra dla ${def.name}!`
      : `Sukces! ${p.n} otrzymał paszport i zagra dla ${def.name} (${nextIntl.naturalizedThisSeason}/2 w tym sezonie).`;
    return {
      state: next,
      accepted: true,
      isCenturyTransfer,
      message: isCenturyTransfer
        ? `TRANSFER STULECIA! ${p.n} (${p.o} OVR) zgodził się poprowadzić kadrę ${def.name} ${def.flag}!`
        : `${p.n} zgodził się! Przyjął paszport i od teraz reprezentuje ${def.name} ${def.flag}.`,
    };
  }

  // If rejected, scout lead loses 1 urgency window in the race with origin federation
  if (nextIntl.scoutTargets) {
    nextIntl.scoutTargets = nextIntl.scoutTargets.map((lead) =>
      lead.playerId === p.id
        ? {
            ...lead,
            urgencyWindowsLeft: Math.max(0, lead.urgencyWindowsLeft - 1),
            lostToOrigin: lead.urgencyWindowsLeft <= 1,
          }
        : lead
    );
  }

  return {
    state: next,
    accepted: false,
    isCenturyTransfer: false,
    message: `${p.n} na razie odmówił (${chancePct}% szansy) — popraw warunki projektu lub reputację selekcjonera i spróbuj ponownie.`,
  };
}

export function advanceIntlAfterMatch(
  state: CareerState,
  match: MatchState
): CareerState {
  const next = structuredClone(state);
  const intl = next.intl;
  if (!intl) return next;
  upgradeIntlState(next);

  const myId = match.teams[0];
  const oppId = match.teams[1];
  const def = getNation(intl.nationCode);
  const oppDef = getNation(nationCodeOf(oppId));

  const gf = match.ev.filter((e) => e.t === myId && e.k === 'g').length;
  const ga = match.ev.filter((e) => e.t === oppId && e.k === 'g').length;
  const wonByPen = match.penalties?.winner === myId;
  const lostByPen = match.penalties && match.penalties.winner !== myId;
  const won = gf > ga || Boolean(wonByPen);
  const drew = gf === ga && !match.penalties;
  if (won) intl.wins = (intl.wins || 0) + 1;

  // Track tournament goal scorers for Golden Boot at gala
  if (!intl.tourneyGoals) intl.tourneyGoals = {};
  const mySquad = next.squads[myId] || next.squads[next.club] || [];
  match.ev.forEach((e) => {
    if (e.t === myId && e.k === 'g' && e.pid) {
      const p = mySquad.find((x) => x.id === e.pid);
      if (p) {
        const cur = intl.tourneyGoals![p.id] || { name: p.n, goals: 0 };
        intl.tourneyGoals![p.id] = { name: p.n, goals: cur.goals + 1 };
      }
    }
  });

  const bestScorerEntry = Object.values(intl.tourneyGoals).sort((a, b) => b.goals - a.goals)[0];

  // Friendly reward scaling by opponent tier
  if (intl.stage === 'friendly') {
    const tier = intl.scheduledFriendly?.tier || getFriendlyTier(oppDef.code);
    const trustDelta = tier === 'top' ? (won ? 10 : drew ? 6 : 1) : tier === 'mid' ? (won ? 6 : drew ? 2 : -4) : won ? 4 : -6;
    const chemDelta = tier === 'top' ? 8 : tier === 'mid' ? 5 : 3;
    const fanDelta = tier === 'low' ? (won ? 9 : -6) : won ? 8 : drew ? 3 : -3;

    intl.fedTrust = Math.max(0, Math.min(100, intl.fedTrust + trustDelta));
    intl.chemistry = Math.max(0, Math.min(100, (intl.chemistry ?? 68) + chemDelta));
    intl.fanSupport = Math.max(0, Math.min(100, intl.fanSupport + fanDelta));
    intl.friendlyCount = (intl.friendlyCount || 0) + 1;

    const scoreLine = `${def.flag} ${def.name} ${gf}:${ga} ${oppDef.name} ${oppDef.flag}`;
    intl.lastSummary = `Sparing (${tier === 'top' ? 'Światowa czołówka' : tier === 'mid' ? 'Średniak' : 'Słabszy rywal'}): ${scoreLine} · Zgranie +${chemDelta}`;
    const resume = intl.returnStageAfterFriendly;
    intl.scheduledFriendly = null;
    intl.returnStageAfterFriendly = null;
    intl.stage = resume || (intl.cycleYear === 2 ? 'qualifiers' : intl.cycleYear === 4 ? 'wc_qual' : 'nations_group');
    intl.callupWindowLabel = getWindowLabelForIntl(intl);
  } else {
    // Competitive match trust & fan support
    const trustDelta = won ? 8 : drew ? 1 : -7;
    const fanDelta = won ? 9 : drew ? 2 : -8;
    intl.fedTrust = Math.max(0, Math.min(100, intl.fedTrust + trustDelta));
    intl.fanSupport = Math.max(0, Math.min(100, intl.fanSupport + fanDelta));
    intl.chemistry = Math.max(0, Math.min(100, (intl.chemistry ?? 68) + (won ? 4 : 1)));

    const scoreStr = `${gf}:${ga}${match.penalties ? ` (k. ${match.penalties.home}:${match.penalties.away})` : ''}`;
    const scoreLine = `${def.flag} ${def.name} ${scoreStr} ${oppDef.name} ${oppDef.flag}`;
    intl.lastSummary = `${match.matchLabel || 'Mecz kadry'}: ${scoreLine}`;

    const recordBracket = (st: IntlBracketSlot['stage']) => {
      intl.bracketHistory = [
        ...(intl.bracketHistory || []).filter((x) => x.stage !== st),
        { stage: st, oppCode: oppDef.code, played: true, won: won && !lostByPen, score: scoreStr },
      ];
    };

    const simulateGroupOtherPair = () => {
      const others = intl.groupTable.filter((r) => r.code !== def.code && r.code !== oppDef.code);
      if (others.length === 2) {
        const g1 = rnd(0, 3);
        const g2 = rnd(0, 3);
        others[0].p++; others[1].p++;
        others[0].gf += g1; others[0].ga += g2;
        others[1].gf += g2; others[1].ga += g1;
        if (g1 > g2) { others[0].w++; others[0].pts += 3; others[1].l++; }
        else if (g2 > g1) { others[1].w++; others[1].pts += 3; others[0].l++; }
        else { others[0].d++; others[1].d++; others[0].pts++; others[1].pts++; }
      }
      intl.groupTable.sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf);
    };

    const updateGroupRows = () => {
      const myRow = intl.groupTable.find((r) => r.code === def.code);
      const oppRow = intl.groupTable.find((r) => r.code === oppDef.code);
      if (myRow) {
        myRow.p++; myRow.gf += gf; myRow.ga += ga;
        if (won) { myRow.w++; myRow.pts += 3; }
        else if (drew) { myRow.d++; myRow.pts += 1; }
        else myRow.l++;
      }
      if (oppRow) {
        oppRow.p++; oppRow.gf += ga; oppRow.ga += gf;
        if (!won && !drew) { oppRow.w++; oppRow.pts += 3; }
        else if (drew) { oppRow.d++; oppRow.pts += 1; }
        else oppRow.l++;
      }
      simulateGroupOtherPair();
    };

    if (intl.stage === 'nations_group') {
      updateGroupRows();
      intl.groupRound++;
      if (intl.groupRound >= 3) {
        const rank = intl.groupTable.findIndex((r) => r.code === def.code) + 1;
        const curDiv = intl.nlDivision || 'B';
        if (!intl.nationsLeagueDivisions) intl.nationsLeagueDivisions = initNationsLeagueDivisions();

        if (rank === 1 && curDiv === 'A') {
          intl.nlResult = 'final_four';
          intl.stage = 'nl_sf';
          intl.callupConfirmed = false;
          intl.lastSummary += ' — Zwycięstwo w grupie Dywizji A! AWANS DO FINAL FOUR!';
        } else if (rank === 1) {
          const newDiv = promoteDivision(curDiv);
          intl.nationsLeagueDivisions[def.code] = newDiv;
          intl.nlDivision = newDiv;
          intl.nlResult = 'promoted';
          intl.lastSummary += ` — 1. miejsce! AWANS DO DYWIZJI ${newDiv}!`;
          if (intl.cycleYear === 3) {
            intl.stage = 'wc_qual';
            intl.subPhase = 'wc_qual';
            intl.qualRound = 0;
            intl.callupConfirmed = false;
          } else {
            intl.stage = 'done';
          }
        } else if (rank === 4 && curDiv !== 'D') {
          const newDiv = relegateDivision(curDiv);
          intl.nationsLeagueDivisions[def.code] = newDiv;
          intl.nlDivision = newDiv;
          intl.nlResult = 'relegated';
          intl.lastSummary += ` — 4. miejsce. Spadek do Dywizji ${newDiv}.`;
          if (intl.cycleYear === 3) {
            intl.stage = 'wc_qual';
            intl.subPhase = 'wc_qual';
            intl.qualRound = 0;
            intl.callupConfirmed = false;
          } else {
            intl.stage = 'done';
          }
        } else {
          intl.nlResult = 'stayed';
          intl.lastSummary += ` — ${rank}. miejsce w grupie (utrzymanie w Dywizji ${curDiv}).`;
          if (intl.cycleYear === 3) {
            intl.stage = 'wc_qual';
            intl.subPhase = 'wc_qual';
            intl.qualRound = 0;
            intl.callupConfirmed = false;
          } else {
            intl.stage = 'done';
          }
        }
        intl.callupWindowLabel = getWindowLabelForIntl(intl);
      }
    } else if (intl.stage === 'nl_sf') {
      if (won && !lostByPen) {
        intl.stage = 'nl_final';
        intl.lastSummary += ' — AWANS DO FINAŁU LIGI NARODÓW!';
      } else {
        intl.ceremony = {
          tournamentName: 'Final Four Ligi Narodów',
          year: 2025 + next.season,
          medal: 'bronze',
          championCode: oppDef.code,
          runnerUpCode: intl.knockoutOpponents.final || 'ES',
          thirdCode: def.code,
          topScorerName: bestScorerEntry?.name,
          topScorerGoals: bestScorerEntry?.goals,
          summary: `${def.name} kończy Final Four Ligi Narodów z brązowym medalem.`,
        };
        if (intl.cycleYear === 3) {
          intl.stage = 'wc_qual';
          intl.subPhase = 'wc_qual';
          intl.qualRound = 0;
          intl.callupConfirmed = false;
        } else {
          intl.stage = 'done';
        }
        intl.lastSummary += ' — Brązowy medal Final Four.';
      }
    } else if (intl.stage === 'nl_final') {
      const wonFinal = won && !lostByPen;
      if (wonFinal) {
        const trophy = `Liga Narodów UEFA (${2025 + next.season}) — ${def.name}`;
        intl.trophies.push(trophy);
        next.trophies.push(trophy);
      }
      intl.ceremony = {
        tournamentName: 'Liga Narodów UEFA — Final Four',
        year: 2025 + next.season,
        medal: wonFinal ? 'gold' : 'silver',
        championCode: wonFinal ? def.code : oppDef.code,
        runnerUpCode: wonFinal ? oppDef.code : def.code,
        thirdCode: intl.knockoutOpponents.sf || 'FR',
        topScorerName: bestScorerEntry?.name,
        topScorerGoals: bestScorerEntry?.goals,
        summary: wonFinal
          ? `${def.name} zdobywa trofeum Ligi Narodów UEFA!`
          : `${def.name} zdobywa srebrny medal Ligi Narodów UEFA.`,
      };
      if (intl.cycleYear === 3) {
        intl.stage = 'wc_qual';
        intl.subPhase = 'wc_qual';
        intl.qualRound = 0;
        intl.callupConfirmed = false;
      } else {
        intl.stage = 'done';
      }
    } else if (intl.stage === 'qualifiers') {
      intl.qualRound = (intl.qualRound || 0) + 1;
      if (won) intl.qualWins = (intl.qualWins || 0) + 1;
      if (intl.qualRound >= 2) {
        intl.stage = 'group';
        intl.groupRound = 0;
        intl.callupConfirmed = false;
        intl.lastSummary += ` — AWANS NA ${intl.tournamentName.toUpperCase()}!`;
        intl.callupWindowLabel = getWindowLabelForIntl(intl);
      }
    } else if (intl.stage === 'wc_qual') {
      intl.qualRound = (intl.qualRound || 0) + 1;
      if (won) intl.qualWins = (intl.qualWins || 0) + 1;
      if (intl.qualRound >= 2) {
        if (intl.cycleYear === 3) {
          intl.stage = 'done';
          intl.lastSummary += ' — Koniec jesiennej części Eliminacji MŚ! Finał eliminacji w Sezonie 4.';
        } else {
          intl.stage = 'group';
          intl.subPhase = 'mundial';
          intl.groupRound = 0;
          intl.callupConfirmed = false;
          intl.lastSummary += ' — AWANS NA MUNDIAL!';
          intl.callupWindowLabel = getWindowLabelForIntl(intl);
        }
      }
    } else if (intl.stage === 'group') {
      updateGroupRows();
      intl.groupRound++;
      if (intl.groupRound >= 3) {
        const rank = intl.groupTable.findIndex((r) => r.code === def.code) + 1;
        if (rank <= 2) {
          intl.stage = 'r16';
          intl.lastSummary += ' — AWANS DO 1/8 FINAŁU!';
        } else {
          intl.stage = 'done';
          intl.lastSummary += ` — Odpadliśmy po fazie grupowej (${rank}. miejsce).`;
        }
      }
    } else if (intl.stage === 'r16') {
      recordBracket('r16');
      if (won && !lostByPen) {
        intl.stage = 'qf';
        intl.lastSummary += ' — AWANS DO ĆWIERĆFINAŁU!';
      } else {
        intl.stage = 'done';
        intl.lastSummary += ' — Odpadliśmy w 1/8 finału.';
      }
    } else if (intl.stage === 'qf') {
      recordBracket('qf');
      if (won && !lostByPen) {
        intl.stage = 'sf';
        intl.lastSummary += ' — AWANS DO PÓŁFINAŁU!';
      } else {
        intl.stage = 'done';
        intl.lastSummary += ' — Odpadliśmy w ćwierćfinale.';
      }
    } else if (intl.stage === 'sf') {
      recordBracket('sf');
      if (won && !lostByPen) {
        intl.stage = 'final';
        intl.lastSummary += ' — AWANS DO WIELKIEGO FINAŁU!';
      } else {
        const ceremony: IntlMedalCeremony = {
          tournamentName: intl.tournamentName,
          year: 2025 + next.season,
          medal: 'bronze',
          championCode: oppDef.code,
          runnerUpCode: intl.knockoutOpponents.final || 'AR',
          thirdCode: def.code,
          topScorerName: bestScorerEntry?.name,
          topScorerGoals: bestScorerEntry?.goals,
          summary: `${def.name} zdobywa brązowy medal ${intl.tournamentName}!`,
        };
        intl.ceremony = ceremony;
        intl.stage = 'done';
        intl.lastSummary += ` — Brązowy medal ${intl.tournamentName}!`;
      }
    } else if (intl.stage === 'final') {
      recordBracket('final');
      const wonFinal = won && !lostByPen;
      if (wonFinal) {
        const trophy = `${intl.tournamentName} (${2025 + next.season}) — ${def.name}`;
        intl.trophies.push(trophy);
        next.trophies.push(trophy);
        intl.fedTrust = 100;
        intl.fanSupport = 100;
      }
      intl.ceremony = {
        tournamentName: intl.tournamentName,
        year: 2025 + next.season,
        medal: wonFinal ? 'gold' : 'silver',
        championCode: wonFinal ? def.code : oppDef.code,
        runnerUpCode: wonFinal ? oppDef.code : def.code,
        thirdCode: intl.knockoutOpponents.sf || 'FR',
        topScorerName: bestScorerEntry?.name,
        topScorerGoals: bestScorerEntry?.goals,
        summary: wonFinal
          ? `HISTORYCZNY TRIUMF! ${def.name} sięga po złoty medal i trofeum: ${intl.tournamentName}!`
          : `${def.name} sięga po srebrny medal ${intl.tournamentName}.`,
      };
      intl.stage = 'done';
      intl.lastSummary += wonFinal
        ? ` — MISTRZOWIE! Zdobyto ${intl.tournamentName}!`
        : ` — Srebrny medal ${intl.tournamentName}.`;
    }
  }

  if (next.mode === 'national') {
    next.trust = intl.fedTrust;
    next.morale = intl.fanSupport;
    next.round++;
  }

  // Add Social Media reaction
  const post: SocialPost = {
    id: nextId(),
    author: `${def.federation} Oficjalnie`,
    handle: `@${def.federation.replace(/\s+/g, '')}`,
    type: 'club',
    text: intl.lastSummary || '',
    tag: 'Reprezentacja',
    likes: won ? rnd(28000, 180000) : rnd(4200, 22000),
    comments: rnd(1200, 14000),
    roundLabel: intl.tournamentName,
  };
  next.socialFeed = [post, ...(next.socialFeed || [])].slice(0, 60);
  next.news = intl.lastSummary || '';
  refreshIntlScoutReport(next);
  return next;
}

export function startNewIntlCycle(state: CareerState): CareerState {
  const next = structuredClone(state);
  if (!next.intl) return next;
  next.season++;
  next.round = 0;
  const old = next.intl;
  const nextCycleYear: IntlCycleYear = (((old.cycleYear || 1) % 4) + 1) as IntlCycleYear;
  const fresh = initIntlState(
    next,
    old.nationCode,
    nextCycleYear,
    old.nationsLeagueDivisions || initNationsLeagueDivisions()
  );
  fresh.squadIds = old.squadIds;
  fresh.naturalizedIds = old.naturalizedIds;
  fresh.trophies = old.trophies;
  fresh.wins = old.wins || 0;
  fresh.fanSupport = old.fanSupport;
  fresh.fedTrust = old.fedTrust;
  fresh.chemistry = old.chemistry ?? 68;
  fresh.callupConfirmed = false;
  fresh.callupPendingBreak = next.mode !== 'national';
  fresh.callupWindowLabel = getWindowLabelForIntl(fresh);
  next.intl = fresh;
  refreshIntlScoutReport(next);
  next.news = `Sezon ${nextCycleYear}/4 cyklu reprezentacyjnego! Rozpoczyna się: ${fresh.tournamentName}.`;
  return next;
}
