// ./src/lib/card-translations.ts
import type { CardCategory, CardDictionaryEntry, CardRarity, CardRoleTag, UpcomingChest } from '../utils/types';

/**
 * Diccionario maestro EN -> ES para todas las cartas de Clash Royale,
 * con metadatos tácticos (coste de elixir, rareza, categoría y roles)
 * usados por el traductor automático y el optimizador de mazos.
 */
const RAW_CARD_LIST: Omit<CardDictionaryEntry, 'key' | 'maxLevel'>[] = [
  // --- COMUNES ---
  { en: 'Knight', es: 'Caballero', elixir: 3, rarity: 'Común', category: 'Tropa', roles: ['mini_tank'], canEvolve: true },
  { en: 'Archers', es: 'Arqueras', elixir: 3, rarity: 'Común', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Goblins', es: 'Duendes', elixir: 2, rarity: 'Común', category: 'Tropa', roles: ['swarm', 'cycle'] },
  { en: 'Spear Goblins', es: 'Duendes con Lanza', elixir: 2, rarity: 'Común', category: 'Tropa', roles: ['air_defense', 'cycle', 'swarm'] },
  { en: 'Bomber', es: 'Bombardero', elixir: 2, rarity: 'Común', category: 'Tropa', roles: ['support', 'cycle'], canEvolve: true },
  { en: 'Skeletons', es: 'Esqueletos', elixir: 1, rarity: 'Común', category: 'Tropa', roles: ['cycle', 'swarm'], canEvolve: true },
  { en: 'Minions', es: 'Esbirros', elixir: 3, rarity: 'Común', category: 'Tropa', roles: ['air_defense', 'swarm'] },
  { en: 'Minion Horde', es: 'Horda de Esbirros', elixir: 5, rarity: 'Común', category: 'Tropa', roles: ['air_defense', 'swarm'] },
  { en: 'Barbarians', es: 'Bárbaros', elixir: 5, rarity: 'Común', category: 'Tropa', roles: ['swarm'], canEvolve: true },
  { en: 'Fire Spirit', es: 'Espíritu de Fuego', elixir: 1, rarity: 'Común', category: 'Tropa', roles: ['cycle'] },
  { en: 'Ice Spirit', es: 'Espíritu de Hielo', elixir: 1, rarity: 'Común', category: 'Tropa', roles: ['cycle'], canEvolve: true },
  { en: 'Electro Spirit', es: 'Espíritu Eléctrico', elixir: 1, rarity: 'Común', category: 'Tropa', roles: ['cycle'] },
  { en: 'Bats', es: 'Murciélagos', elixir: 2, rarity: 'Común', category: 'Tropa', roles: ['air_defense', 'cycle', 'swarm'], canEvolve: true },
  { en: 'Firecracker', es: 'Lanzafuegos', elixir: 3, rarity: 'Común', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Skeleton Dragons', es: 'Dragones Esqueleto', elixir: 4, rarity: 'Común', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Skeleton Barrel', es: 'Barril de Esqueletos', elixir: 3, rarity: 'Común', category: 'Tropa', roles: ['win_condition', 'swarm'], canEvolve: true },
  { en: 'Goblin Gang', es: 'Pandilla de Duendes', elixir: 3, rarity: 'Común', category: 'Tropa', roles: ['air_defense', 'swarm'] },
  { en: 'Royal Giant', es: 'Gigante Noble', elixir: 6, rarity: 'Común', category: 'Tropa', roles: ['win_condition', 'tank'], canEvolve: true },
  { en: 'Elite Barbarians', es: 'Bárbaros de Élite', elixir: 6, rarity: 'Común', category: 'Tropa', roles: ['support'] },
  { en: 'Royal Recruits', es: 'Reclutas Reales', elixir: 7, rarity: 'Común', category: 'Tropa', roles: ['swarm'], canEvolve: true },
  { en: 'Rascals', es: 'Pillos', elixir: 5, rarity: 'Común', category: 'Tropa', roles: ['mini_tank', 'air_defense'] },
  { en: 'Royal Delivery', es: 'Paquete Real', elixir: 3, rarity: 'Común', category: 'Hechizo', roles: ['spell_small', 'air_defense'] },
  { en: 'Arrows', es: 'Flechas', elixir: 3, rarity: 'Común', category: 'Hechizo', roles: ['spell_small'] },
  { en: 'Zap', es: 'Descarga', elixir: 2, rarity: 'Común', category: 'Hechizo', roles: ['spell_small'], canEvolve: true },
  { en: 'Giant Snowball', es: 'Bola de Nieve', elixir: 2, rarity: 'Común', category: 'Hechizo', roles: ['spell_small'], canEvolve: true },
  { en: 'Cannon', es: 'Cañón', elixir: 3, rarity: 'Común', category: 'Estructura', roles: ['building'], canEvolve: true },
  { en: 'Tesla', es: 'Torre Tesla', elixir: 4, rarity: 'Común', category: 'Estructura', roles: ['building', 'air_defense'], canEvolve: true },
  { en: 'Mortar', es: 'Mortero', elixir: 4, rarity: 'Común', category: 'Estructura', roles: ['win_condition', 'building'], canEvolve: true },
  { en: 'Berserker', es: 'Berserker', elixir: 2, rarity: 'Común', category: 'Tropa', roles: ['mini_tank', 'cycle'] },

  // --- ESPECIALES ---
  { en: 'Giant', es: 'Gigante', elixir: 5, rarity: 'Especial', category: 'Tropa', roles: ['win_condition', 'tank'] },
  { en: 'Musketeer', es: 'Mosquetera', elixir: 4, rarity: 'Especial', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Three Musketeers', es: 'Trío de Mosqueteras', elixir: 9, rarity: 'Especial', category: 'Tropa', roles: ['win_condition', 'air_defense'] },
  { en: 'Mini P.E.K.K.A', es: 'Mini P.E.K.K.A', elixir: 4, rarity: 'Especial', category: 'Tropa', roles: ['mini_tank'] },
  { en: 'Valkyrie', es: 'Valquiria', elixir: 4, rarity: 'Especial', category: 'Tropa', roles: ['mini_tank'], canEvolve: true },
  { en: 'Hog Rider', es: 'Montapuercos', elixir: 4, rarity: 'Especial', category: 'Tropa', roles: ['win_condition'] },
  { en: 'Battle Ram', es: 'Ariete de Batalla', elixir: 4, rarity: 'Especial', category: 'Tropa', roles: ['win_condition'], canEvolve: true },
  { en: 'Royal Hogs', es: 'Puercos Reales', elixir: 5, rarity: 'Especial', category: 'Tropa', roles: ['win_condition'] },
  { en: 'Wizard', es: 'Mago', elixir: 5, rarity: 'Especial', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Ice Golem', es: 'Gólem de Hielo', elixir: 2, rarity: 'Especial', category: 'Tropa', roles: ['mini_tank', 'cycle'] },
  { en: 'Mega Minion', es: 'Megaesbirro', elixir: 3, rarity: 'Especial', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Dart Goblin', es: 'Duende Lanzadardos', elixir: 3, rarity: 'Especial', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Flying Machine', es: 'Máquina Voladora', elixir: 4, rarity: 'Especial', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Zappies', es: 'Electrocutadores', elixir: 4, rarity: 'Especial', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Battle Healer', es: 'Curandera Guerrera', elixir: 4, rarity: 'Especial', category: 'Tropa', roles: ['mini_tank', 'support'] },
  { en: 'Elixir Golem', es: 'Gólem de Elixir', elixir: 3, rarity: 'Especial', category: 'Tropa', roles: ['win_condition', 'tank'] },
  { en: 'Heal Spirit', es: 'Espíritu Sanador', elixir: 1, rarity: 'Especial', category: 'Tropa', roles: ['cycle'] },
  { en: 'Goblin Demolisher', es: 'Duende Demoledor', elixir: 4, rarity: 'Especial', category: 'Tropa', roles: ['support'] },
  { en: 'Suspicious Bush', es: 'Arbusto Sospechoso', elixir: 2, rarity: 'Especial', category: 'Tropa', roles: ['win_condition', 'cycle'] },
  { en: 'Fireball', es: 'Bola de Fuego', elixir: 4, rarity: 'Especial', category: 'Hechizo', roles: ['spell_big'] },
  { en: 'Rocket', es: 'Cohete', elixir: 6, rarity: 'Especial', category: 'Hechizo', roles: ['spell_big'] },
  { en: 'Earthquake', es: 'Terremoto', elixir: 3, rarity: 'Especial', category: 'Hechizo', roles: ['spell_big'] },
  { en: 'Goblin Hut', es: 'Choza de Duendes', elixir: 5, rarity: 'Especial', category: 'Estructura', roles: ['building', 'air_defense'] },
  { en: 'Barbarian Hut', es: 'Choza de Bárbaros', elixir: 6, rarity: 'Especial', category: 'Estructura', roles: ['building'] },
  { en: 'Tombstone', es: 'Lápida', elixir: 3, rarity: 'Especial', category: 'Estructura', roles: ['building', 'swarm'] },
  { en: 'Bomb Tower', es: 'Torre Bombardera', elixir: 4, rarity: 'Especial', category: 'Estructura', roles: ['building'] },
  { en: 'Inferno Tower', es: 'Torre Infernal', elixir: 5, rarity: 'Especial', category: 'Estructura', roles: ['building', 'air_defense'] },
  { en: 'Furnace', es: 'Horno', elixir: 4, rarity: 'Especial', category: 'Estructura', roles: ['building'] },
  { en: 'Goblin Cage', es: 'Jaula del Forzudo', elixir: 4, rarity: 'Especial', category: 'Estructura', roles: ['building', 'mini_tank'], canEvolve: true },
  { en: 'Elixir Collector', es: 'Recolector de Elixir', elixir: 6, rarity: 'Especial', category: 'Estructura', roles: ['building'] },

  // --- ÉPICAS ---
  { en: 'Witch', es: 'Bruja', elixir: 5, rarity: 'Épica', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Baby Dragon', es: 'Bebé Dragón', elixir: 4, rarity: 'Épica', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Skeleton Army', es: 'Ejército de Esqueletos', elixir: 3, rarity: 'Épica', category: 'Tropa', roles: ['swarm'] },
  { en: 'Prince', es: 'Príncipe', elixir: 5, rarity: 'Épica', category: 'Tropa', roles: ['mini_tank'] },
  { en: 'Dark Prince', es: 'Príncipe Oscuro', elixir: 4, rarity: 'Épica', category: 'Tropa', roles: ['mini_tank'] },
  { en: 'P.E.K.K.A', es: 'P.E.K.K.A', elixir: 7, rarity: 'Épica', category: 'Tropa', roles: ['tank'], canEvolve: true },
  { en: 'Balloon', es: 'Globo Bombástico', elixir: 5, rarity: 'Épica', category: 'Tropa', roles: ['win_condition'] },
  { en: 'Giant Skeleton', es: 'Esqueleto Gigante', elixir: 6, rarity: 'Épica', category: 'Tropa', roles: ['tank'] },
  { en: 'Golem', es: 'Gólem', elixir: 8, rarity: 'Épica', category: 'Tropa', roles: ['win_condition', 'tank'] },
  { en: 'Goblin Giant', es: 'Duende Gigante', elixir: 6, rarity: 'Épica', category: 'Tropa', roles: ['win_condition', 'tank'], canEvolve: true },
  { en: 'Electro Giant', es: 'Gigante Eléctrico', elixir: 7, rarity: 'Épica', category: 'Tropa', roles: ['win_condition', 'tank'] },
  { en: 'Bowler', es: 'Lanzarrocas', elixir: 5, rarity: 'Épica', category: 'Tropa', roles: ['mini_tank', 'support'] },
  { en: 'Executioner', es: 'Verdugo', elixir: 5, rarity: 'Épica', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Hunter', es: 'Cazador', elixir: 4, rarity: 'Épica', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Electro Dragon', es: 'Dragón Eléctrico', elixir: 5, rarity: 'Épica', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Guards', es: 'Guardias', elixir: 3, rarity: 'Épica', category: 'Tropa', roles: ['swarm'] },
  { en: 'Cannon Cart', es: 'Cañón con Ruedas', elixir: 5, rarity: 'Épica', category: 'Tropa', roles: ['mini_tank', 'support'] },
  { en: 'Wall Breakers', es: 'Rompemuros', elixir: 2, rarity: 'Épica', category: 'Tropa', roles: ['win_condition', 'cycle'], canEvolve: true },
  { en: 'Rune Giant', es: 'Gigante Rúnica', elixir: 4, rarity: 'Épica', category: 'Tropa', roles: ['mini_tank', 'support'] },
  { en: 'Goblin Barrel', es: 'Barril de Duendes', elixir: 3, rarity: 'Épica', category: 'Hechizo', roles: ['win_condition'], canEvolve: true },
  { en: 'Lightning', es: 'Rayo', elixir: 6, rarity: 'Épica', category: 'Hechizo', roles: ['spell_big'] },
  { en: 'Poison', es: 'Veneno', elixir: 4, rarity: 'Épica', category: 'Hechizo', roles: ['spell_big'] },
  { en: 'Freeze', es: 'Hielo', elixir: 4, rarity: 'Épica', category: 'Hechizo', roles: ['spell_big'] },
  { en: 'Rage', es: 'Furia', elixir: 2, rarity: 'Épica', category: 'Hechizo', roles: ['spell_small'] },
  { en: 'Tornado', es: 'Tornado', elixir: 3, rarity: 'Épica', category: 'Hechizo', roles: ['spell_small'] },
  { en: 'Clone', es: 'Clon', elixir: 3, rarity: 'Épica', category: 'Hechizo', roles: ['spell_small'] },
  { en: 'Mirror', es: 'Espejo', elixir: 1, rarity: 'Épica', category: 'Hechizo', roles: ['support'] },
  { en: 'Barbarian Barrel', es: 'Barril de Bárbaro', elixir: 2, rarity: 'Épica', category: 'Hechizo', roles: ['spell_small'] },
  { en: 'Goblin Curse', es: 'Maldición Duende', elixir: 2, rarity: 'Épica', category: 'Hechizo', roles: ['spell_small'] },
  { en: 'Void', es: 'Vacío', elixir: 3, rarity: 'Épica', category: 'Hechizo', roles: ['spell_big'] },
  { en: 'X-Bow', es: 'Ballesta', elixir: 6, rarity: 'Épica', category: 'Estructura', roles: ['win_condition', 'building'] },
  { en: 'Goblin Drill', es: 'Excavadora de Duendes', elixir: 4, rarity: 'Épica', category: 'Estructura', roles: ['win_condition', 'building'], canEvolve: true },

  // --- LEGENDARIAS ---
  { en: 'The Log', es: 'El Tronco', elixir: 2, rarity: 'Legendaria', category: 'Hechizo', roles: ['spell_small'] },
  { en: 'Graveyard', es: 'Cementerio', elixir: 5, rarity: 'Legendaria', category: 'Hechizo', roles: ['win_condition'] },
  { en: 'Miner', es: 'Minero', elixir: 3, rarity: 'Legendaria', category: 'Tropa', roles: ['win_condition', 'mini_tank'] },
  { en: 'Princess', es: 'Princesa', elixir: 3, rarity: 'Legendaria', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Ice Wizard', es: 'Mago de Hielo', elixir: 3, rarity: 'Legendaria', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Electro Wizard', es: 'Mago Eléctrico', elixir: 4, rarity: 'Legendaria', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Inferno Dragon', es: 'Dragón Infernal', elixir: 4, rarity: 'Legendaria', category: 'Tropa', roles: ['air_defense', 'support'], canEvolve: true },
  { en: 'Lumberjack', es: 'Leñador', elixir: 4, rarity: 'Legendaria', category: 'Tropa', roles: ['mini_tank'], canEvolve: true },
  { en: 'Lava Hound', es: 'Sabueso de Lava', elixir: 7, rarity: 'Legendaria', category: 'Tropa', roles: ['win_condition', 'tank'] },
  { en: 'Sparky', es: 'Chispitas', elixir: 6, rarity: 'Legendaria', category: 'Tropa', roles: ['support'] },
  { en: 'Bandit', es: 'Bandida', elixir: 3, rarity: 'Legendaria', category: 'Tropa', roles: ['mini_tank'] },
  { en: 'Royal Ghost', es: 'Fantasma Real', elixir: 3, rarity: 'Legendaria', category: 'Tropa', roles: ['mini_tank'] },
  { en: 'Night Witch', es: 'Bruja Nocturna', elixir: 4, rarity: 'Legendaria', category: 'Tropa', roles: ['support'] },
  { en: 'Magic Archer', es: 'Arquero Mágico', elixir: 4, rarity: 'Legendaria', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Mega Knight', es: 'Megacaballero', elixir: 7, rarity: 'Legendaria', category: 'Tropa', roles: ['tank'], canEvolve: true },
  { en: 'Ram Rider', es: 'Montacarneros', elixir: 5, rarity: 'Legendaria', category: 'Tropa', roles: ['win_condition'] },
  { en: 'Fisherman', es: 'Pescador', elixir: 3, rarity: 'Legendaria', category: 'Tropa', roles: ['mini_tank', 'support'] },
  { en: 'Mother Witch', es: 'Bruja Madre', elixir: 4, rarity: 'Legendaria', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Phoenix', es: 'Fénix', elixir: 4, rarity: 'Legendaria', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Goblin Machine', es: 'Máquina Duende', elixir: 5, rarity: 'Legendaria', category: 'Tropa', roles: ['tank'] },
  { en: 'Spirit Empress', es: 'Emperatriz Espiritual', elixir: 6, rarity: 'Legendaria', category: 'Tropa', roles: ['air_defense', 'support'] },

  // --- CAMPEONES ---
  { en: 'Archer Queen', es: 'Reina Arquera', elixir: 5, rarity: 'Campeón', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Golden Knight', es: 'Caballero Dorado', elixir: 4, rarity: 'Campeón', category: 'Tropa', roles: ['mini_tank'] },
  { en: 'Skeleton King', es: 'Rey Esqueleto', elixir: 4, rarity: 'Campeón', category: 'Tropa', roles: ['mini_tank', 'swarm'] },
  { en: 'Mighty Miner', es: 'Gran Minero', elixir: 4, rarity: 'Campeón', category: 'Tropa', roles: ['mini_tank'] },
  { en: 'Monk', es: 'Monje', elixir: 5, rarity: 'Campeón', category: 'Tropa', roles: ['mini_tank'] },
  { en: 'Little Prince', es: 'Principito', elixir: 3, rarity: 'Campeón', category: 'Tropa', roles: ['air_defense', 'support'] },
  { en: 'Goblinstein', es: 'Goblinstein', elixir: 5, rarity: 'Campeón', category: 'Tropa', roles: ['mini_tank', 'air_defense'] },
  { en: 'Boss Bandit', es: 'Jefa Bandida', elixir: 6, rarity: 'Campeón', category: 'Tropa', roles: ['mini_tank'] },

  // --- TROPAS DE TORRE ---
  { en: 'Tower Princess', es: 'Princesa de Torre', elixir: 0, rarity: 'Común', category: 'Tropa de Torre', roles: ['air_defense'] },
  { en: 'Cannoneer', es: 'Cañonero', elixir: 0, rarity: 'Épica', category: 'Tropa de Torre', roles: ['air_defense'] },
  { en: 'Dagger Duchess', es: 'Duquesa de Dagas', elixir: 0, rarity: 'Legendaria', category: 'Tropa de Torre', roles: ['air_defense'] },
  { en: 'Royal Chef', es: 'Chef Real', elixir: 0, rarity: 'Legendaria', category: 'Tropa de Torre', roles: ['air_defense'] },
];

const RARITY_BASE_MAX: Record<CardRarity, number> = {
  Común: 14,
  Especial: 12,
  Épica: 9,
  Legendaria: 6,
  Campeón: 4,
};

export function normalizeCardKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/^evo[\s_-]+/i, '')
    .replace(/\s*\(evo\)$/i, '')
    .replace(/\s+evolucionad[oa]$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export const CARD_DICTIONARY_BY_KEY: Record<string, CardDictionaryEntry> = {};
const SPANISH_ALIAS_TO_KEY: Record<string, string> = {};

for (const item of RAW_CARD_LIST) {
  const key = normalizeCardKey(item.en);
  const entry: CardDictionaryEntry = {
    ...item,
    key,
    maxLevel: RARITY_BASE_MAX[item.rarity],
  };
  CARD_DICTIONARY_BY_KEY[key] = entry;
  SPANISH_ALIAS_TO_KEY[normalizeCardKey(item.es)] = key;
  SPANISH_ALIAS_TO_KEY[key] = key;
}

export const PLAYABLE_CARD_CATALOG: CardDictionaryEntry[] = Object.values(CARD_DICTIONARY_BY_KEY)
  .filter((entry) => entry.category !== 'Tropa de Torre')
  .sort((a, b) => a.es.localeCompare(b.es, 'es'));

// Alias adicionales comunes en CSVs y datasets de comunidad
const EXTRA_ALIASES: Record<string, string> = {
  log: 'thelog',
  eltronco: 'thelog',
  tronco: 'thelog',
  pekka: 'pekka',
  minipekka: 'minipekka',
  xbow: 'xbow',
  hog: 'hogrider',
  mk: 'megaknight',
  rg: 'royalgiant',
  egolem: 'elixirgolem',
  egiant: 'electrogiant',
  ewiz: 'electrowizard',
  iwiz: 'icewizard',
  edrag: 'electrodragon',
  idrag: 'infernodragon',
  skarmy: 'skeletonarmy',
  ebarbs: 'elitebarbarians',
  '3m': 'threemusketeers',
  gobbarrel: 'goblinbarrel',
  gobgang: 'goblingang',
  gobgiant: 'goblingiant',
  gobdrill: 'goblindrill',
  gobcage: 'goblincage',
  wb: 'wallbreakers',
  snowball: 'giantsnowball',
  delivery: 'royaldelivery',
  aq: 'archerqueen',
  sk: 'skeletonking',
  gk: 'goldenknight',
  mm: 'mightyminer',
  lp: 'littleprince',
  ma: 'magicarcher',
  nw: 'nightwitch',
  mw: 'motherwitch',
  fc: 'firecracker',
  bb: 'barbarianbarrel',
  eq: 'earthquake',
  gy: 'graveyard',
};

for (const [alias, targetKey] of Object.entries(EXTRA_ALIASES)) {
  if (CARD_DICTIONARY_BY_KEY[targetKey]) {
    SPANISH_ALIAS_TO_KEY[alias] = targetKey;
  }
}

export function isEvolvedName(rawName: string): boolean {
  return /(^evo[\s_-]+|\(evo\)|\bevolucionad[oa]\b)/i.test(rawName.trim());
}

export function resolveCardEntry(rawName: string): CardDictionaryEntry | null {
  if (!rawName) return null;
  const cleaned = normalizeCardKey(rawName);
  const resolvedKey = SPANISH_ALIAS_TO_KEY[cleaned] || cleaned;
  return CARD_DICTIONARY_BY_KEY[resolvedKey] || null;
}

/**
 * Traduce automáticamente cualquier carta desde EN (o alias) a su nombre oficial en ESPAÑOL.
 * Preserva el sufijo "(Evo)" si venía marcado como carta evolucionada.
 */
export function translateCardName(rawName: string): string {
  if (!rawName) return 'Carta Desconocida';
  const evolved = isEvolvedName(rawName);
  const entry = resolveCardEntry(rawName);
  if (entry) {
    return evolved ? `${entry.es} (Evo)` : entry.es;
  }
  return rawName.trim();
}

export function getCardMeta(rawName: string): {
  key: string;
  nameEs: string;
  nameEn: string;
  elixir: number;
  rarity: CardRarity;
  category: CardCategory;
  roles: CardRoleTag[];
  maxLevel: number;
} {
  const entry = resolveCardEntry(rawName);
  if (entry) {
    return {
      key: entry.key,
      nameEs: entry.es,
      nameEn: entry.en,
      elixir: entry.elixir,
      rarity: entry.rarity,
      category: entry.category,
      roles: entry.roles,
      maxLevel: entry.maxLevel,
    };
  }
  const fallbackName = rawName.trim() || 'Carta';
  return {
    key: normalizeCardKey(fallbackName) || 'unknown',
    nameEs: fallbackName,
    nameEn: fallbackName,
    elixir: 3,
    rarity: 'Común',
    category: 'Tropa',
    roles: ['support'],
    maxLevel: 14,
  };
}

/**
 * Convierte el nivel interno de la API de Clash Royale (donde Legendarias van de 1 a 6,
 * Épicas de 1 a 9, etc.) al nivel estándar visible dentro del juego (1 a 15).
 */
export function toStandardCardLevel(level: number, maxLevel: number): { displayLevel: number; displayMaxLevel: number } {
  const safeMax = maxLevel > 0 ? maxLevel : 14;
  // Si ya viene en escala 1..15 (ej. desde CSV de Colab o nivel élite 15)
  if (safeMax >= 14) {
    const targetMax = Math.max(15, safeMax);
    return { displayLevel: Math.min(level, targetMax), displayMaxLevel: targetMax };
  }
  // En la API v1: offset = 14 - maxLevel (ej. Legendaria maxLevel=6 -> offset 8 -> level 6 = nivel 14)
  const offset = 14 - safeMax;
  const standard = level + offset;
  return {
    displayLevel: Math.max(1, Math.min(15, standard)),
    displayMaxLevel: 15,
  };
}

export function translateRarity(rawRarity?: string): CardRarity {
  const norm = (rawRarity || '').trim().toLowerCase();
  if (norm === 'common' || norm === 'comun' || norm === 'común') return 'Común';
  if (norm === 'rare' || norm === 'especial') return 'Especial';
  if (norm === 'epic' || norm === 'epica' || norm === 'épica') return 'Épica';
  if (norm === 'legendary' || norm === 'legendaria') return 'Legendaria';
  if (norm === 'champion' || norm === 'campeon' || norm === 'campeón') return 'Campeón';
  return 'Común';
}

const CHEST_TRANSLATIONS: Record<string, { es: string; tier: UpcomingChest['tier'] }> = {
  'silver chest': { es: 'Cofre de Plata', tier: 'estandar' },
  silver: { es: 'Cofre de Plata', tier: 'estandar' },
  'golden chest': { es: 'Cofre de Oro', tier: 'estandar' },
  gold: { es: 'Cofre de Oro', tier: 'estandar' },
  'gold crate': { es: 'Caja de Oro', tier: 'estandar' },
  'plentiful gold crate': { es: 'Caja de Oro Abundante', tier: 'especial' },
  'overflowing gold crate': { es: 'Caja de Oro Rebosante', tier: 'especial' },
  'giant chest': { es: 'Cofre Gigante', tier: 'especial' },
  giant: { es: 'Cofre Gigante', tier: 'especial' },
  'magical chest': { es: 'Cofre Mágico', tier: 'epico' },
  magical: { es: 'Cofre Mágico', tier: 'epico' },
  'epic chest': { es: 'Cofre Épico', tier: 'epico' },
  epic: { es: 'Cofre Épico', tier: 'epico' },
  'legendary chest': { es: 'Cofre Legendario', tier: 'legendario' },
  legendary: { es: 'Cofre Legendario', tier: 'legendario' },
  'mega lightning chest': { es: 'Cofre Megarrelámpago', tier: 'legendario' },
  'mega lightning': { es: 'Cofre Megarrelámpago', tier: 'legendario' },
  'royal wild chest': { es: 'Cofre Comodín Real', tier: 'legendario' },
  'royal wild': { es: 'Cofre Comodín Real', tier: 'legendario' },
  'tower troop chest': { es: 'Cofre de Tropa de Torre', tier: 'especial' },
};

export function translateChest(rawName: string, index: number): UpcomingChest {
  const key = (rawName || '').trim().toLowerCase();
  const match = CHEST_TRANSLATIONS[key];
  if (match) {
    return { index, nameEs: match.es, nameEn: rawName, tier: match.tier };
  }
  return {
    index,
    nameEs: rawName.replace(/chest/i, 'Cofre').trim() || 'Cofre',
    nameEn: rawName,
    tier: 'estandar',
  };
}

const GAME_MODE_TRANSLATIONS: Record<string, string> = {
  ladder: 'Camino de Trofeos',
  pvp: 'Camino de Trofeos',
  pathoflegend: 'Camino de Leyendas',
  ranked1v1_newarena: 'Camino de Leyendas',
  ranked1v1: 'Camino de Leyendas',
  clanwarbattle: 'Guerra de Clanes',
  river_race_pvp: 'Guerra de Clanes',
  river_race_duel: 'Duelo de Guerra',
  challenge: 'Desafío Clásico / Gran Desafío',
  tournament: 'Torneo',
  friendly: 'Batalla Amistosa',
  '2v2': 'Batalla 2c2',
  doubleelixir: 'Elixir x2',
  tripleelixir: 'Elixir x3',
  suddendeath: 'Muerte Súbita',
  draft: 'Elección',
  megadraft: 'Megaelección',
};

export function translateGameMode(rawMode?: string): string {
  if (!rawMode) return 'Partida Competitiva';
  const norm = rawMode.trim().toLowerCase().replace(/\s+/g, '');
  if (GAME_MODE_TRANSLATIONS[norm]) return GAME_MODE_TRANSLATIONS[norm];
  if (norm.includes('pathoflegend') || norm.includes('ranked')) return 'Camino de Leyendas';
  if (norm.includes('ladder') || norm.includes('trophy')) return 'Camino de Trofeos';
  if (norm.includes('war') || norm.includes('river')) return 'Guerra de Clanes';
  if (norm.includes('draft')) return 'Modo Elección';
  if (norm.includes('2v2') || norm.includes('team')) return 'Batalla 2c2';
  if (norm.includes('challenge')) return 'Desafío';
  return rawMode;
}

const ARENA_TRANSLATIONS: Record<string, string> = {
  'goblin stadium': 'Estadio Duende',
  'bone pit': 'Foso de Huesos',
  'barbarian bowl': 'Coliseo Bárbaro',
  "p.e.k.k.a's playhouse": 'Fuerte del P.E.K.K.A',
  'spell valley': 'Valle de Hechizos',
  "builder's workshop": 'Taller del Constructor',
  'royal arena': 'Arena Real',
  'frozen peak': 'Pico Helado',
  'jungle arena': 'Arena Selvática',
  'hog mountain': 'Montepuerco',
  'electro valley': 'Electrovalle',
  'spooky town': 'Pueblo Espeluznante',
  "rascal's hideout": 'Escondite de los Pillos',
  'serenity peak': 'Pico Serenidad',
  "miner's mine": 'Mina del Minero',
  "executioner's kitchen": 'Cocina del Verdugo',
  'royal crypt': 'Cripta Real',
  'silent sanctuary': 'Santuario Silencioso',
  'dragon spa': 'Termas de Dragones',
  'boot camp': 'Campo de Entrenamiento',
  'clash fest': 'Clash Fest',
  'pancakes!': '¡Tortitas!',
  'valkyrie hall': 'Salón de la Valquiria',
  'legendary arena': 'Arena Legendaria',
};

export function translateArena(rawArena?: string): string {
  if (!rawArena) return 'Arena Competitiva';
  const key = rawArena.trim().toLowerCase();
  if (ARENA_TRANSLATIONS[key]) return ARENA_TRANSLATIONS[key];
  if (key.startsWith('arena ')) return rawArena;
  return rawArena;
}

export const MERGE_TRAIT_TRANSLATIONS: Record<string, string> = {
  noble: 'Noble',
  goblin: 'Duende',
  undead: 'No Muerto',
  clan: 'Clan',
  ace: 'As',
  avenger: 'Vengador',
  brawler: 'Luchador',
  ranger: 'Tirador',
  assassin: 'Asesino',
  thrower: 'Lanzador',
  juggernaut: 'Coloso',
  fire: 'Fuego',
  electric: 'Eléctrico',
  ice: 'Hielo',
  royal: 'Real',
  giant: 'Gigante',
};

export function translateTrait(rawTrait?: string): string {
  if (!rawTrait) return 'Sin rasgo';
  const key = rawTrait.trim().toLowerCase();
  return MERGE_TRAIT_TRANSLATIONS[key] || rawTrait.trim();
}
