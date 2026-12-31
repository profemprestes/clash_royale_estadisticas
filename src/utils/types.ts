// ./src/utils/types.ts

export type CardRarity = 'Común' | 'Especial' | 'Épica' | 'Legendaria' | 'Campeón';

export type CardCategory = 'Tropa' | 'Hechizo' | 'Estructura' | 'Tropa de Torre';

export type CardRoleTag =
  | 'win_condition'
  | 'spell_small'
  | 'spell_big'
  | 'building'
  | 'air_defense'
  | 'mini_tank'
  | 'tank'
  | 'swarm'
  | 'cycle'
  | 'support';

export interface CardDictionaryEntry {
  key: string;
  en: string;
  es: string;
  elixir: number;
  rarity: CardRarity;
  category: CardCategory;
  roles: CardRoleTag[];
  maxLevel: number;
  canEvolve?: boolean;
}

export interface PlayerCard {
  key: string;
  nameEs: string;
  nameEn: string;
  level: number;
  maxLevel: number;
  displayLevel: number; // Normalized to 1..15 Clash Royale standard level
  displayMaxLevel: number; // Typically 15 (or 14/15)
  count: number;
  elixir: number;
  rarity: CardRarity;
  category: CardCategory;
  evolutionLevel: number; // 0 = none, 1+ = evolved
  maxEvolutionLevel?: number;
  roles: CardRoleTag[];
}

export interface UpcomingChest {
  index: number;
  nameEs: string;
  nameEn: string;
  tier: 'estandar' | 'especial' | 'epico' | 'legendario';
}

export interface BattleRecord {
  id: string;
  battleTime: string;
  gameModeEs: string;
  result: 'victoria' | 'derrota' | 'empate';
  playerCrowns: number;
  opponentCrowns: number;
  trophyChange?: number;
  playerDeckEs: string[];
  opponentDeckEs: string[];
  opponentDeckKeys: string[];
  opponentName?: string;
}

export interface HardCounterEntry {
  cardKey: string;
  cardNameEs: string;
  matches: number;
  losses: number;
  wins: number;
  lossRate: number; // 0 - 100
  winRate: number; // 0 - 100
  elixir: number;
  rarity: CardRarity;
}

export interface PlayerProfileSummary {
  tag: string;
  name: string;
  trophies: number;
  bestTrophies: number;
  expLevel: number;
  wins: number;
  losses: number;
  battleCount: number;
  threeCrownWins: number;
  arenaEs: string;
  clanName?: string;
  pathOfLegendLeague?: number;
  pathOfLegendRating?: number;
  favoriteCardEs?: string;
  lastSyncedAt: string;
  source: 'api' | 'csv';
}

export interface MetaCardStat {
  cardKey: string;
  nameEs: string;
  usageRate: number; // 0 - 100
  winRate: number; // 0 - 100
  matches: number;
  elixir: number;
  rarity: CardRarity;
  category: CardCategory;
  deltaWinRate?: number;
}

export interface CardSynergyPair {
  cardAKey: string;
  cardAEs: string;
  cardBKey: string;
  cardBEs: string;
  pairWinRate: number; // 0 - 100
  pairUsageRate: number; // 0 - 100
  matches: number;
}

export interface MetaDeck {
  id: string;
  nameEs: string;
  archetypeEs: string;
  cards: {
    key: string;
    nameEs: string;
    elixir: number;
    rarity: CardRarity;
    isEvolved?: boolean;
  }[];
  avgElixir: number;
  winRate: number; // 0 - 100
  usageRate: number; // 0 - 100
  matches: number;
}

export interface CsvDeckFitRow {
  deckId: string;
  deckNameEs: string;
  cardsEs: string[];
  cardKeys: string[];
  avgLevelGap: number;
  maxedCards: number;
  avgElixir: number;
  metaWinRate: number;
  metaUsageRate?: number;
  fitScore?: number;
}

export interface StructuralFlaw {
  severity: 'critico' | 'advertencia';
  code: string;
  title: string;
  detail: string;
}

export interface TacticalPlayGuide {
  archetypeEs: string;
  apertura1x: string;
  defensaContraataque: string;
  presion2x: string;
}

export type OptimizerStrategy = 'equilibrado' | 'nivel' | 'winrate' | 'ciclo';

export type CardOwnershipStatus = 'verificado' | 'no_desbloqueada' | 'sin_coleccion';

export interface DeckUpgradeRoi {
  cardKey: string;
  cardNameEs: string;
  rarity: CardRarity;
  currentLevel: number;
  maxLevel: number;
  levelGap: number;
  roiScore: number; // 0 - 100
  priority: 'Alta' | 'Media' | 'Baja';
  reasonEs: string;
}

export interface DeckScoreBreakdown {
  synergyScore: number; // 0 - 100
  elixirCurveScore: number; // 0 - 100
  coverageScore: number; // 0 - 100
  fourCardCycleCost: number;
  matchedSynergies: string[];
}

export interface DeckRecommendationCard {
  key: string;
  nameEs: string;
  elixir: number;
  rarity: CardRarity;
  category: CardCategory;
  playerLevel: number | null;
  maxLevel: number;
  levelGap: number | null;
  owned: boolean;
  ownershipStatus: CardOwnershipStatus;
  evolutionLevel: number;
  roles: CardRoleTag[];
  upgradeRoiScore?: number;
}

export interface DeckRecommendation {
  id: string;
  signature: string;
  rank: number;
  nameEs: string;
  archetypeEs: string;
  cards: DeckRecommendationCard[];
  brechaPromedioNivel: number | null;
  cartasMaxeadas: number;
  costeMedioElixir: number;
  winrateMeta: number;
  usoMeta: number;
  compositeScore: number;
  breakdown: DeckScoreBreakdown;
  upgradeRoadmap: DeckUpgradeRoi[];
  flaws: StructuralFlaw[];
  guide: TacticalPlayGuide;
  source: 'optimizer' | 'csv_fit' | 'custom';
  hasPlayerCollection: boolean;
}

export interface DeckMatchupEntry {
  archetypeEs: string;
  keyCardsEs: string[];
  verdict: 'Favorable' | 'Equilibrado' | 'Desfavorable';
  tipEs: string;
}

export interface AiUpgradePriority {
  cardNameEs: string;
  currentLevel: number;
  maxLevel: number;
  priority: 'Alta' | 'Media' | 'Baja';
  roiScore: number;
  reasonEs: string;
}

export interface AiDeckAnalysis {
  source: 'gemini' | 'determinista';
  model?: string;
  fallbackNotice?: string;
  generatedAt: string;
  archetypeEs: string;
  headlineVerdictEs: string;
  strengthsEs: string[];
  weaknessesEs: string[];
  gameplan: {
    apertura1x: string;
    defensaContraataque: string;
    dobleElixirMuerteSubita: string;
  };
  matchups: DeckMatchupEntry[];
  upgradePriorities: AiUpgradePriority[];
  elixirDisciplineTipEs: string;
}

export interface DeckTacticalAnalysis {
  source: 'gemini' | 'deterministic';
  model?: string;
  fallbackNotice?: string;
  generatedAt?: string;
  fortalezas: string[];
  debilidades: string[];
  planFases: {
    apertura1x: string;
    defensaContraataque: string;
    presion2x: string;
  };
  matchups: {
    favorables: string[];
    desfavorables: string[];
  };
  prioridadMejoras: Array<{
    carta: string;
    motivo: string;
    roi: number;
  }>;
}

export interface MergeTacticsUnit {
  id: string;
  nameEs: string;
  tier: 'S' | 'A' | 'B' | 'C';
  rasgo1: string;
  rasgo2: string;
  costeElixir: number;
  winRate?: number;
  pickRate?: number;
  avgPlacement?: number;
  roleEs?: string;
  notesEs?: string;
}

export interface PlayerAccountData {
  tag: string;
  alias: string;
  profile: PlayerProfileSummary | null;
  cards: PlayerCard[];
  currentDeck: PlayerCard[];
  upcomingChests: UpcomingChest[];
  battlelog: BattleRecord[];
  hardCountersOverride: HardCounterEntry[];
  metaDeckFitCsv: CsvDeckFitRow[];
}

export interface MetaDataset {
  locationId: string;
  locationNameEs: string;
  source: 'api' | 'csv' | 'vacio';
  updatedAt: string | null;
  sampledPlayers?: number;
  sampledBattles?: number;
  cards: MetaCardStat[];
  synergies: CardSynergyPair[];
  decks: MetaDeck[];
}

export type CsvFileKind =
  | 'meta_cards_analysis'
  | 'meta_top_decks'
  | 'player_battlelog'
  | 'player_hard_counters'
  | 'player_meta_deck_fit'
  | 'merge_tactics_strategy_summary';

export interface ImportedCsvRecord {
  id: string;
  fileName: string;
  kind: CsvFileKind;
  rowCount: number;
  importedAt: string;
  targetAccountTag?: string;
}

export interface ServerHealthStatus {
  ok: boolean;
  outboundIp: string | null;
  apiKeyConfigured: boolean;
  geminiConfigured?: boolean;
  baseUrl: string;
  checkedAt: string;
  ipError?: string;
}

export interface ApiErrorInfo {
  status: number;
  code: 'FORBIDDEN_IP_OR_KEY' | 'NOT_FOUND' | 'RATE_LIMIT' | 'MISSING_API_KEY' | 'SERVER_ERROR' | 'NETWORK_ERROR';
  message: string;
  hint: string;
  outboundIp?: string | null;
}

export type ActiveNavSection = 'cuentas' | 'constructor' | 'meta' | 'merge';
