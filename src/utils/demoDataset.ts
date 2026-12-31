// ./src/utils/demoDataset.ts
import { getCardMeta } from '../lib/card-translations';
import type {
  BattleRecord,
  CardSynergyPair,
  MergeTacticsUnit,
  MetaCardStat,
  MetaDataset,
  MetaDeck,
  PlayerAccountData,
  PlayerCard,
  UpcomingChest,
} from './types';

function makePlayerCard(rawEn: string, displayLevel: number, evolutionLevel = 0): PlayerCard {
  const meta = getCardMeta(rawEn);
  return {
    key: meta.key,
    nameEs: meta.nameEs,
    nameEn: meta.nameEn,
    level: displayLevel,
    maxLevel: 15,
    displayLevel,
    displayMaxLevel: 15,
    count: displayLevel >= 14 ? 0 : 120,
    elixir: meta.elixir,
    rarity: meta.rarity,
    category: meta.category,
    evolutionLevel,
    maxEvolutionLevel: evolutionLevel > 0 ? 1 : undefined,
    roles: meta.roles,
  };
}

function makeMetaDeck(
  id: string,
  nameEs: string,
  archetypeEs: string,
  cardNamesEn: string[],
  winRate: number,
  usageRate: number,
  matches: number
): MetaDeck {
  const cards = cardNamesEn.map((en) => {
    const meta = getCardMeta(en);
    return {
      key: meta.key,
      nameEs: meta.nameEs,
      elixir: meta.elixir,
      rarity: meta.rarity,
    };
  });
  const avgElixir = Number((cards.reduce((sum, c) => sum + c.elixir, 0) / cards.length).toFixed(1));
  return {
    id,
    nameEs,
    archetypeEs,
    cards,
    avgElixir,
    winRate,
    usageRate,
    matches,
  };
}

function makeBattle(
  index: number,
  hoursAgo: number,
  gameModeEs: string,
  result: BattleRecord['result'],
  playerCrowns: number,
  opponentCrowns: number,
  trophyChange: number,
  opponentName: string,
  playerDeckEn: string[],
  opponentDeckEn: string[]
): BattleRecord {
  const ts = new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
  const oppMeta = opponentDeckEn.map((en) => getCardMeta(en));
  return {
    id: `demo-battle-${index}`,
    battleTime: ts,
    gameModeEs,
    result,
    playerCrowns,
    opponentCrowns,
    trophyChange,
    opponentName,
    playerDeckEs: playerDeckEn.map((en) => getCardMeta(en).nameEs),
    opponentDeckEs: oppMeta.map((m) => m.nameEs),
    opponentDeckKeys: oppMeta.map((m) => m.key),
  };
}

/**
 * Construye un conjunto de datos de demostración realista en español (estrictamente opcional)
 * para explorar Diagnóstico, Batallas, Constructor, Laboratorio IA, Meta Global y Merge Tactics
 * sin requerir API Key ni CSV previos.
 */
export function createDemoWorkspaceData(): {
  accounts: PlayerAccountData[];
  activeAccountTag: string;
  meta: MetaDataset;
  mergeTactics: MergeTacticsUnit[];
  customDeckKeys: string[];
} {
  const nowIso = new Date().toISOString();

  const mainCards: PlayerCard[] = [
    makePlayerCard('Hog Rider', 15, 0),
    makePlayerCard('Firecracker', 15, 1),
    makePlayerCard('Knight', 15, 1),
    makePlayerCard('Cannon', 14, 1),
    makePlayerCard('Earthquake', 13, 0),
    makePlayerCard('The Log', 14, 0),
    makePlayerCard('Ice Spirit', 14, 1),
    makePlayerCard('Skeletons', 15, 1),
    makePlayerCard('Valkyrie', 14, 1),
    makePlayerCard('Tesla', 14, 1),
    makePlayerCard('Goblin Barrel', 14, 1),
    makePlayerCard('Princess', 13, 0),
    makePlayerCard('Goblin Gang', 14, 0),
    makePlayerCard('Inferno Tower', 13, 0),
    makePlayerCard('Rocket', 12, 0),
    makePlayerCard('Royal Giant', 14, 1),
    makePlayerCard('Fisherman', 13, 0),
    makePlayerCard('Hunter', 13, 0),
    makePlayerCard('Lightning', 12, 0),
    makePlayerCard('Electro Spirit', 14, 0),
    makePlayerCard('Royal Ghost', 13, 0),
    makePlayerCard('Barbarian Barrel', 14, 0),
    makePlayerCard('Miner', 13, 0),
    makePlayerCard('Wall Breakers', 14, 1),
    makePlayerCard('Poison', 13, 0),
    makePlayerCard('Bomb Tower', 13, 0),
    makePlayerCard('Bats', 14, 1),
    makePlayerCard('Arrows', 15, 0),
    makePlayerCard('Fireball', 14, 0),
    makePlayerCard('Zap', 14, 1),
    makePlayerCard('Musketeer', 14, 0),
    makePlayerCard('Ice Golem', 14, 0),
    makePlayerCard('P.E.K.K.A', 13, 1),
    makePlayerCard('Battle Ram', 14, 1),
    makePlayerCard('Bandit', 13, 0),
    makePlayerCard('Electro Wizard', 12, 0),
    makePlayerCard('Magic Archer', 12, 0),
    makePlayerCard('Tornado', 13, 0),
    makePlayerCard('Graveyard', 12, 0),
    makePlayerCard('Baby Dragon', 13, 0),
    makePlayerCard('Ice Wizard', 12, 0),
    makePlayerCard('Mighty Miner', 12, 0),
  ];

  const upcomingChests: UpcomingChest[] = [
    { index: 0, nameEs: 'Cofre de Oro', nameEn: 'Golden Chest', tier: 'estandar' },
    { index: 1, nameEs: 'Caja de Oro Abundante', nameEn: 'Plentiful Gold Crate', tier: 'especial' },
    { index: 2, nameEs: 'Cofre de Plata', nameEn: 'Silver Chest', tier: 'estandar' },
    { index: 3, nameEs: 'Cofre Mágico', nameEn: 'Magical Chest', tier: 'epico' },
    { index: 4, nameEs: 'Cofre de Plata', nameEn: 'Silver Chest', tier: 'estandar' },
    { index: 5, nameEs: 'Cofre Gigante', nameEn: 'Giant Chest', tier: 'especial' },
    { index: 6, nameEs: 'Cofre de Oro', nameEn: 'Golden Chest', tier: 'estandar' },
    { index: 7, nameEs: 'Cofre Comodín Real', nameEn: 'Royal Wild Chest', tier: 'legendario' },
  ];

  const myHogDeck = ['Hog Rider', 'Firecracker', 'Knight', 'Cannon', 'Earthquake', 'The Log', 'Ice Spirit', 'Skeletons'];
  const oppMkBalloon = ['Mega Knight', 'Balloon', 'Lumberjack', 'Tornado', 'Arrows', 'Bats', 'Inferno Dragon', 'Freeze'];
  const oppLavaLoon = ['Lava Hound', 'Balloon', 'Skeleton Dragons', 'Guards', 'Tombstone', 'Fireball', 'Zap', 'Inferno Dragon'];
  const oppLogBait = ['Goblin Barrel', 'Princess', 'Knight', 'Goblin Gang', 'Inferno Tower', 'Rocket', 'The Log', 'Ice Spirit'];
  const oppPekkaBs = ['P.E.K.K.A', 'Battle Ram', 'Bandit', 'Royal Ghost', 'Electro Wizard', 'Magic Archer', 'Zap', 'Fireball'];
  const oppRgFish = ['Royal Giant', 'Fisherman', 'Hunter', 'Royal Ghost', 'Electro Spirit', 'Skeletons', 'Lightning', 'The Log'];
  const oppSplashyard = ['Graveyard', 'Poison', 'Tornado', 'Baby Dragon', 'Ice Wizard', 'Knight', 'Tombstone', 'Barbarian Barrel'];

  // 18 batallas recientes ordenadas de más reciente (idx 0) a más antigua (idx 17)
  const battlelog: BattleRecord[] = [
    makeBattle(1, 0.5, 'Camino de Leyendas', 'victoria', 2, 1, 31, 'ReyTáctico', myHogDeck, oppLogBait),
    makeBattle(2, 1.2, 'Camino de Leyendas', 'victoria', 1, 0, 30, 'KaelenCR', myHogDeck, oppPekkaBs),
    makeBattle(3, 2.0, 'Camino de Leyendas', 'derrota', 0, 2, -29, 'SombraReal', myHogDeck, oppMkBalloon),
    makeBattle(4, 3.1, 'Camino de Leyendas', 'victoria', 2, 0, 32, 'Norteño99', myHogDeck, oppRgFish),
    makeBattle(5, 4.0, 'Camino de Trofeos', 'derrota', 1, 2, -28, 'VientoLava', myHogDeck, oppLavaLoon),
    makeBattle(6, 5.4, 'Camino de Trofeos', 'victoria', 1, 0, 29, 'MagoVeloz', myHogDeck, oppLogBait),
    makeBattle(7, 6.2, 'Camino de Leyendas', 'derrota', 0, 1, -30, 'TornadoPro', myHogDeck, oppSplashyard),
    makeBattle(8, 7.5, 'Camino de Leyendas', 'victoria', 3, 1, 31, 'DuendeFeroz', myHogDeck, oppPekkaBs),
    makeBattle(9, 9.0, 'Camino de Trofeos', 'derrota', 1, 3, -31, 'GloboMortal', myHogDeck, oppMkBalloon),
    makeBattle(10, 10.5, 'Camino de Leyendas', 'victoria', 2, 1, 29, 'EscudoAzul', myHogDeck, oppRgFish),
    makeBattle(11, 12.0, 'Camino de Leyendas', 'derrota', 0, 2, -30, 'CieloFuego', myHogDeck, oppLavaLoon),
    makeBattle(12, 14.0, 'Camino de Trofeos', 'victoria', 1, 0, 30, 'BarónCiclo', myHogDeck, oppLogBait),
    makeBattle(13, 16.5, 'Camino de Leyendas', 'derrota', 1, 2, -28, 'FrioEterno', myHogDeck, oppSplashyard),
    makeBattle(14, 19.0, 'Camino de Leyendas', 'victoria', 2, 1, 31, 'AceroNegro', myHogDeck, oppPekkaBs),
    makeBattle(15, 21.0, 'Camino de Trofeos', 'derrota', 0, 2, -29, 'TitanOscuro', myHogDeck, oppMkBalloon),
    makeBattle(16, 23.0, 'Camino de Leyendas', 'victoria', 1, 0, 30, 'PescadorMX', myHogDeck, oppRgFish),
    makeBattle(17, 25.0, 'Camino de Leyendas', 'derrota', 0, 1, -29, 'AirePuro', myHogDeck, oppLavaLoon),
    makeBattle(18, 28.0, 'Camino de Trofeos', 'victoria', 2, 1, 31, 'PrincesaAR', myHogDeck, oppLogBait),
  ];

  const mainAccount: PlayerAccountData = {
    tag: '#89GULJPGL',
    alias: 'Cuenta Principal (Demo)',
    profile: {
      tag: '#89GULJPGL',
      name: 'Comandante Demo',
      trophies: 8420,
      bestTrophies: 8650,
      expLevel: 54,
      wins: 3420,
      losses: 2980,
      battleCount: 6400,
      threeCrownWins: 1185,
      arenaEs: 'Arena Legendaria',
      clanName: 'Escuadrón RoyaleStrat',
      pathOfLegendLeague: 8,
      pathOfLegendRating: 1845,
      favoriteCardEs: 'Montapuercos',
      lastSyncedAt: nowIso,
      source: 'csv',
    },
    cards: mainCards,
    currentDeck: mainCards.slice(0, 8),
    upcomingChests,
    battlelog,
    hardCountersOverride: [],
    metaDeckFitCsv: [],
  };

  const secondaryAccount: PlayerAccountData = {
    tag: '#20UJ20C8LY',
    alias: 'Cuenta Secundaria',
    profile: null,
    cards: [],
    currentDeck: [],
    upcomingChests: [],
    battlelog: [],
    hardCountersOverride: [],
    metaDeckFitCsv: [],
  };

  const metaCards: MetaCardStat[] = [
    { cardKey: 'knight', nameEs: 'Caballero', usageRate: 28.4, winRate: 53.6, matches: 412, elixir: 3, rarity: 'Común', category: 'Tropa' },
    { cardKey: 'thelog', nameEs: 'El Tronco', usageRate: 34.2, winRate: 52.1, matches: 498, elixir: 2, rarity: 'Legendaria', category: 'Hechizo' },
    { cardKey: 'arrows', nameEs: 'Flechas', usageRate: 31.0, winRate: 54.4, matches: 451, elixir: 3, rarity: 'Común', category: 'Hechizo' },
    { cardKey: 'firecracker', nameEs: 'Lanzafuegos', usageRate: 21.5, winRate: 51.4, matches: 312, elixir: 3, rarity: 'Común', category: 'Tropa' },
    { cardKey: 'hogrider', nameEs: 'Montapuercos', usageRate: 18.6, winRate: 52.8, matches: 270, elixir: 4, rarity: 'Especial', category: 'Tropa' },
    { cardKey: 'royalgiant', nameEs: 'Gigante Noble', usageRate: 14.2, winRate: 55.1, matches: 206, elixir: 6, rarity: 'Común', category: 'Tropa' },
    { cardKey: 'fisherman', nameEs: 'Pescador', usageRate: 13.8, winRate: 55.6, matches: 201, elixir: 3, rarity: 'Legendaria', category: 'Tropa' },
    { cardKey: 'miner', nameEs: 'Minero', usageRate: 17.4, winRate: 54.1, matches: 253, elixir: 3, rarity: 'Legendaria', category: 'Tropa' },
    { cardKey: 'poison', nameEs: 'Veneno', usageRate: 19.2, winRate: 53.9, matches: 279, elixir: 4, rarity: 'Épica', category: 'Hechizo' },
    { cardKey: 'wallbreakers', nameEs: 'Rompemuros', usageRate: 15.1, winRate: 54.7, matches: 220, elixir: 2, rarity: 'Épica', category: 'Tropa' },
    { cardKey: 'cannon', nameEs: 'Cañón', usageRate: 22.8, winRate: 53.2, matches: 332, elixir: 3, rarity: 'Común', category: 'Estructura' },
    { cardKey: 'tesla', nameEs: 'Torre Tesla', usageRate: 19.5, winRate: 51.8, matches: 284, elixir: 4, rarity: 'Común', category: 'Estructura' },
    { cardKey: 'goblinbarrel', nameEs: 'Barril de Duendes', usageRate: 16.0, winRate: 50.9, matches: 233, elixir: 3, rarity: 'Épica', category: 'Hechizo' },
    { cardKey: 'pekka', nameEs: 'P.E.K.K.A', usageRate: 12.9, winRate: 52.3, matches: 188, elixir: 7, rarity: 'Épica', category: 'Tropa' },
    { cardKey: 'balloon', nameEs: 'Globo Bombástico', usageRate: 11.4, winRate: 54.9, matches: 166, elixir: 5, rarity: 'Épica', category: 'Tropa' },
    { cardKey: 'tornado', nameEs: 'Tornado', usageRate: 16.8, winRate: 53.4, matches: 245, elixir: 3, rarity: 'Épica', category: 'Hechizo' },
    { cardKey: 'graveyard', nameEs: 'Cementerio', usageRate: 10.6, winRate: 55.2, matches: 154, elixir: 5, rarity: 'Legendaria', category: 'Hechizo' },
    { cardKey: 'megaknight', nameEs: 'Megacaballero', usageRate: 14.8, winRate: 48.2, matches: 215, elixir: 7, rarity: 'Legendaria', category: 'Tropa' },
    { cardKey: 'earthquake', nameEs: 'Terremoto', usageRate: 13.5, winRate: 53.1, matches: 196, elixir: 3, rarity: 'Especial', category: 'Hechizo' },
    { cardKey: 'skeletons', nameEs: 'Esqueletos', usageRate: 29.1, winRate: 52.9, matches: 424, elixir: 1, rarity: 'Común', category: 'Tropa' },
  ];

  const metaSynergies: CardSynergyPair[] = [
    { cardAKey: 'royalgiant', cardAEs: 'Gigante Noble', cardBKey: 'fisherman', cardBEs: 'Pescador', pairWinRate: 56.4, pairUsageRate: 11.2, matches: 163 },
    { cardAKey: 'miner', cardAEs: 'Minero', cardBKey: 'poison', cardBEs: 'Veneno', pairWinRate: 55.8, pairUsageRate: 12.6, matches: 184 },
    { cardAKey: 'graveyard', cardAEs: 'Cementerio', cardBKey: 'poison', cardBEs: 'Veneno', pairWinRate: 55.4, pairUsageRate: 9.8, matches: 142 },
    { cardAKey: 'hogrider', cardAEs: 'Montapuercos', cardBKey: 'earthquake', cardBEs: 'Terremoto', pairWinRate: 54.6, pairUsageRate: 12.1, matches: 176 },
    { cardAKey: 'miner', cardAEs: 'Minero', cardBKey: 'wallbreakers', cardBEs: 'Rompemuros', pairWinRate: 54.9, pairUsageRate: 10.5, matches: 153 },
    { cardAKey: 'goblinbarrel', cardAEs: 'Barril de Duendes', cardBKey: 'princess', cardBEs: 'Princesa', pairWinRate: 52.4, pairUsageRate: 11.0, matches: 160 },
    { cardAKey: 'pekka', cardAEs: 'P.E.K.K.A', cardBKey: 'battleram', cardBEs: 'Ariete de Batalla', pairWinRate: 53.3, pairUsageRate: 9.2, matches: 134 },
    { cardAKey: 'lavahound', cardAEs: 'Sabueso de Lava', cardBKey: 'balloon', cardBEs: 'Globo Bombástico', pairWinRate: 56.1, pairUsageRate: 8.6, matches: 125 },
  ];

  const metaDecks: MetaDeck[] = [
    makeMetaDeck(
      'demo-deck-hog-eq',
      'Montapuercos Terremoto Ciclo Rápido',
      'Ciclo Rápido',
      ['Hog Rider', 'Firecracker', 'Knight', 'Cannon', 'Earthquake', 'The Log', 'Ice Spirit', 'Skeletons'],
      54.8,
      7.4,
      214
    ),
    makeMetaDeck(
      'demo-deck-rg-fish',
      'Gigante Noble Pescador Control',
      'Control y Contraataque',
      ['Royal Giant', 'Fisherman', 'Hunter', 'Royal Ghost', 'Electro Spirit', 'Skeletons', 'Lightning', 'Barbarian Barrel'],
      56.2,
      6.1,
      178
    ),
    makeMetaDeck(
      'demo-deck-miner-wb',
      'Minero Rompemuros Veneno',
      'Ciclo Rápido',
      ['Miner', 'Wall Breakers', 'Knight', 'Poison', 'Bomb Tower', 'Bats', 'The Log', 'Skeletons'],
      55.4,
      5.8,
      169
    ),
    makeMetaDeck(
      'demo-deck-logbait',
      'Log Bait Clásico con Torre Tesla',
      'Señuelo de Hechizos (Bait)',
      ['Goblin Barrel', 'Princess', 'Valkyrie', 'Goblin Gang', 'Tesla', 'Rocket', 'The Log', 'Ice Spirit'],
      52.9,
      6.5,
      189
    ),
    makeMetaDeck(
      'demo-deck-pekka-bs',
      'P.E.K.K.A Bridge Spam',
      'Control y Contraataque',
      ['P.E.K.K.A', 'Battle Ram', 'Bandit', 'Royal Ghost', 'Electro Wizard', 'Magic Archer', 'Zap', 'Fireball'],
      53.6,
      4.9,
      142
    ),
    makeMetaDeck(
      'demo-deck-splashyard',
      'Cementerio Veneno Control Total',
      'Control y Contraataque',
      ['Graveyard', 'Poison', 'Knight', 'Baby Dragon', 'Ice Wizard', 'Tornado', 'Tombstone', 'Barbarian Barrel'],
      55.9,
      4.4,
      128
    ),
  ];

  const meta: MetaDataset = {
    locationId: 'global',
    locationNameEs: 'Global (Demo)',
    source: 'csv',
    updatedAt: nowIso,
    sampledPlayers: 20,
    sampledBattles: 1200,
    cards: metaCards,
    synergies: metaSynergies,
    decks: metaDecks,
  };

  const mergeTactics: MergeTacticsUnit[] = [
    { id: 'mt-1', nameEs: 'Reina Arquera', tier: 'S', rasgo1: 'Clan', rasgo2: 'Tirador', costeElixir: 5, winRate: 59.4, pickRate: 24.1, roleEs: 'Daño sostenido', notesEs: 'Invisibilidad decisiva en rondas finales; priorizar protección trasera.' },
    { id: 'mt-2', nameEs: 'Caballero Dorado', tier: 'S', rasgo1: 'Noble', rasgo2: 'Asesino', costeElixir: 4, winRate: 58.2, pickRate: 22.8, roleEs: 'Flanqueador', notesEs: 'Cadena de embestidas limpia retaguardias de Tiradores en segundos.' },
    { id: 'mt-3', nameEs: 'P.E.K.K.A', tier: 'S', rasgo1: 'As', rasgo2: 'Coloso', costeElixir: 4, winRate: 57.6, pickRate: 21.5, roleEs: 'Tanque de choque', notesEs: 'Escala con sinergia Coloso; imparable contra composiciones cuerpo a cuerpo.' },
    { id: 'mt-4', nameEs: 'Princesa', tier: 'A', rasgo1: 'Noble', rasgo2: 'Tirador', costeElixir: 3, winRate: 55.1, pickRate: 19.3, roleEs: 'Área a distancia', notesEs: 'Excelente daño en área desde la esquina opuesta al asesino rival.' },
    { id: 'mt-5', nameEs: 'Valquiria', tier: 'A', rasgo1: 'Clan', rasgo2: 'Luchador', costeElixir: 3, winRate: 54.8, pickRate: 20.6, roleEs: 'Minitanque área', notesEs: 'Ancla económica de primera línea; habilita Clan temprano.' },
    { id: 'mt-6', nameEs: 'Rey Esqueleto', tier: 'A', rasgo1: 'No Muerto', rasgo2: 'Coloso', costeElixir: 5, winRate: 54.3, pickRate: 16.4, roleEs: 'Invocador tanque', notesEs: 'Brilla en combates largos absorbiendo daño y generando esqueletos.' },
    { id: 'mt-7', nameEs: 'Bandida', tier: 'A', rasgo1: 'As', rasgo2: 'Asesino', costeElixir: 4, winRate: 53.7, pickRate: 17.9, roleEs: 'Asesino', notesEs: 'Interrumpe lanzadores con su embestida inicial.' },
    { id: 'mt-8', nameEs: 'Lanzarrocas', tier: 'B', rasgo1: 'No Muerto', rasgo2: 'Lanzador', costeElixir: 3, winRate: 51.9, pickRate: 14.2, roleEs: 'Control lineal', notesEs: 'Controla columnas completas; ideal frente a composiciones agrupadas.' },
    { id: 'mt-9', nameEs: 'Caballero', tier: 'B', rasgo1: 'Noble', rasgo2: 'Coloso', costeElixir: 2, winRate: 51.4, pickRate: 18.0, roleEs: 'Vanguardia', notesEs: 'Fácil de fusionar a 3 estrellas para sostener economía temprana.' },
    { id: 'mt-10', nameEs: 'Duende Lanzadardos', tier: 'B', rasgo1: 'Duende', rasgo2: 'Tirador', costeElixir: 2, winRate: 50.8, pickRate: 15.1, roleEs: 'Velocidad ataque', notesEs: 'Fuerte en juego temprano con sinergia Duende para generar oro.' },
    { id: 'mt-11', nameEs: 'Verdugo', tier: 'B', rasgo1: 'As', rasgo2: 'Lanzador', costeElixir: 3, winRate: 50.5, pickRate: 12.7, roleEs: 'Daño penetrante', notesEs: 'Contrarresta invocadores de No Muerto y líneas dobles.' },
    { id: 'mt-12', nameEs: 'Bárbaros', tier: 'C', rasgo1: 'Clan', rasgo2: 'Luchador', costeElixir: 2, winRate: 47.9, pickRate: 10.8, roleEs: 'Transición', notesEs: 'Útil solo como puente temprano hacia Valquiria y Reina Arquera.' },
    { id: 'mt-13', nameEs: 'Duendes con Lanza', tier: 'C', rasgo1: 'Duende', rasgo2: 'Lanzador', costeElixir: 1, winRate: 46.5, pickRate: 9.4, roleEs: 'Economía', notesEs: 'Sirve para activar bono Duende en rondas 1–3 antes de pivotar.' },
  ];

  return {
    accounts: [mainAccount, secondaryAccount],
    activeAccountTag: '#89GULJPGL',
    meta,
    mergeTactics,
    customDeckKeys: ['hogrider', 'firecracker', 'knight', 'cannon', 'earthquake', 'thelog', 'icespirit', 'skeletons'],
  };
}
