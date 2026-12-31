// ./src/lib/deck-optimizer.ts
import { getCardMeta, normalizeCardKey } from './card-translations';
import type {
  BattleRecord,
  CsvDeckFitRow,
  DeckRecommendation,
  DeckRecommendationCard,
  HardCounterEntry,
  MetaDeck,
  OptimizerStrategy,
  PlayerCard,
  StructuralFlaw,
  TacticalPlayGuide,
} from '../utils/types';

/**
 * Calcula los Hard Counters a partir del historial de batallas:
 * cartas rivales presentes en al menos `minMatches` (3 por defecto) partidas,
 * ordenadas por mayor tasa de derrota.
 */
export function computeHardCountersFromBattles(
  battles: BattleRecord[],
  minMatches = 3
): HardCounterEntry[] {
  const stats = new Map<string, { nameEs: string; matches: number; losses: number; wins: number }>();

  for (const battle of battles) {
    const uniqueOpponentKeys = new Set<string>();
    battle.opponentDeckKeys.forEach((rawKey, idx) => {
      const key = normalizeCardKey(rawKey);
      if (!key || uniqueOpponentKeys.has(key)) return;
      uniqueOpponentKeys.add(key);

      const fallbackName = battle.opponentDeckEs[idx] || rawKey;
      const meta = getCardMeta(fallbackName);
      const current = stats.get(meta.key) || {
        nameEs: meta.nameEs,
        matches: 0,
        losses: 0,
        wins: 0,
      };
      current.matches += 1;
      if (battle.result === 'derrota') current.losses += 1;
      if (battle.result === 'victoria') current.wins += 1;
      stats.set(meta.key, current);
    });
  }

  const entries: HardCounterEntry[] = [];
  for (const [cardKey, row] of stats.entries()) {
    if (row.matches < minMatches) continue;
    const meta = getCardMeta(row.nameEs);
    const lossRate = Number(((row.losses / row.matches) * 100).toFixed(1));
    const winRate = Number(((row.wins / row.matches) * 100).toFixed(1));
    entries.push({
      cardKey,
      cardNameEs: meta.nameEs,
      matches: row.matches,
      losses: row.losses,
      wins: row.wins,
      lossRate,
      winRate,
      elixir: meta.elixir,
      rarity: meta.rarity,
    });
  }

  return entries.sort((a, b) => {
    if (b.lossRate !== a.lossRate) return b.lossRate - a.lossRate;
    return b.matches - a.matches;
  });
}

/**
 * Audita un mazo de 8 cartas para detectar fallos estructurales competitivos
 * y riesgos de subnivel respecto al máximo del juego.
 */
export function detectStructuralFlaws(cards: DeckRecommendationCard[]): StructuralFlaw[] {
  const flaws: StructuralFlaw[] = [];

  const winConditions = cards.filter((c) => c.roles.includes('win_condition'));
  if (winConditions.length === 0) {
    flaws.push({
      severity: 'critico',
      code: 'NO_WIN_CONDITION',
      title: '0 condiciones de victoria directas',
      detail: 'El mazo carece de una carta fiable para dañar torres de forma constante en partidas cerradas.',
    });
  }

  const spells = cards.filter((c) => c.category === 'Hechizo' && !c.roles.includes('win_condition'));
  if (spells.length === 0) {
    flaws.push({
      severity: 'critico',
      code: 'NO_SPELLS',
      title: '0 hechizos de soporte',
      detail: 'Sin hechizos pierdes la capacidad de rematar torres a poca vida o limpiar hordas rápidamente.',
    });
  } else if (spells.length === 1) {
    flaws.push({
      severity: 'advertencia',
      code: 'SINGLE_SPELL',
      title: 'Solo 1 hechizo en el mazo',
      detail: 'Contar con un único hechizo limita tus respuestas ante estructuras o mazos de señuelo (Log Bait).',
    });
  }

  const airDefenses = cards.filter((c) => c.roles.includes('air_defense'));
  if (airDefenses.length < 2) {
    flaws.push({
      severity: 'advertencia',
      code: 'LOW_AIR_DEFENSE',
      title: 'Defensa antiaérea frágil',
      detail: `Solo cuenta con ${airDefenses.length} unidad antiaérea sólida; vulnerable contra Sabueso de Lava o Globo Bombástico.`,
    });
  }

  const severelyUnderleveled = cards.filter((c) => c.owned && c.levelGap > 2);
  if (severelyUnderleveled.length > 0) {
    const names = severelyUnderleveled
      .slice(0, 3)
      .map((c) => `${c.nameEs} (Nv. ${c.playerLevel}/${c.maxLevel})`)
      .join(', ');
    flaws.push({
      severity: 'critico',
      code: 'UNDERLEVELED_CARDS',
      title: `${severelyUnderleveled.length} ${severelyUnderleveled.length === 1 ? 'carta' : 'cartas'} a más de 2 niveles del máximo`,
      detail: `Prioriza subir de nivel: ${names}. Las interacciones clave cambian drásticamente con -3 niveles.`,
    });
  }

  const missingCards = cards.filter((c) => !c.owned);
  if (missingCards.length > 0) {
    flaws.push({
      severity: 'critico',
      code: 'UNOWNED_CARDS',
      title: `${missingCards.length} ${missingCards.length === 1 ? 'carta' : 'cartas'} aún no desbloqueadas`,
      detail: `Falta desbloquear: ${missingCards.map((c) => c.nameEs).join(', ')}.`,
    });
  }

  const avgElixir = cards.reduce((acc, c) => acc + c.elixir, 0) / Math.max(1, cards.length);
  if (avgElixir > 4.2) {
    flaws.push({
      severity: 'advertencia',
      code: 'HEAVY_ELIXIR',
      title: `Ciclo pesado (${avgElixir.toFixed(1)} de elixir)`,
      detail: 'Evita sobreinvertir en 1x Elixir; el mazo alcanza su verdadero potencial defensivo y ofensivo en 2x.',
    });
  }

  return flaws;
}

/**
 * Clasifica el arquetipo en español y redacta la guía táctica
 * "Cómo jugarlo para subir más rápido" en 3 fases.
 */
export function generateTacticalGuide(cards: DeckRecommendationCard[], avgElixir: number): TacticalPlayGuide {
  const winCons = cards.filter((c) => c.roles.includes('win_condition'));
  const tanks = cards.filter((c) => c.roles.includes('tank'));
  const buildings = cards.filter((c) => c.category === 'Estructura');
  const bigSpells = cards.filter((c) => c.roles.includes('spell_big'));
  const smallSpells = cards.filter((c) => c.roles.includes('spell_small'));
  const cycleCards = cards.filter((c) => c.roles.includes('cycle'));
  const miniTanks = cards.filter((c) => c.roles.includes('mini_tank'));

  const primaryWinCon = winCons[0]?.nameEs || tanks[0]?.nameEs || cards[0]?.nameEs || 'tu carta principal';
  const primaryBuilding = buildings[0]?.nameEs;
  const primaryBigSpell = bigSpells[0]?.nameEs;
  const primarySmallSpell = smallSpells[0]?.nameEs;
  const primaryCycle = cycleCards[0]?.nameEs || miniTanks[0]?.nameEs || 'cartas baratas';
  const primaryMiniTank = miniTanks[0]?.nameEs || 'tu minitanque';

  const isBeatdown = tanks.some((t) => t.elixir >= 6) || avgElixir >= 3.9;
  const isFastCycle = avgElixir <= 3.1;
  const isSiege = cards.some((c) => c.key === 'xbow' || c.key === 'mortar');
  const isBait = cards.some((c) => c.key === 'goblinbarrel' || c.key === 'skeletonbarrel' || c.key === 'princess');

  let archetypeEs = 'Control y Contraataque';
  if (isSiege) archetypeEs = 'Asedio Táctico';
  else if (isBeatdown) archetypeEs = 'Beatdown Pesado';
  else if (isBait) archetypeEs = 'Señuelo de Hechizos (Bait)';
  else if (isFastCycle) archetypeEs = 'Ciclo Rápido';

  if (isSiege) {
    return {
      archetypeEs,
      apertura1x: `Inicia con paciencia ciclando ${primaryCycle} desde atrás para descubrir los contadores rivales. No plantes ${primaryWinCon} en el puente sin confirmar que el rival gastó su tanque o hechizo fuerte.`,
      defensaContraataque: `Defiende con bajo coste usando ${primaryMiniTank} y conserva ${primaryWinCon} en posición defensiva ante mazos pesados. Cada defensa limpia te da la ventaja de elixir para conectar al puente.`,
      presion2x: `En 2x Elixir acelera el ciclo de ${primaryWinCon}${primaryBigSpell ? ` y complementa el cierre de torre con ${primaryBigSpell}` : ''}. Protege siempre la estructura con unidades baratas en el puente.`,
    };
  }

  if (isBeatdown) {
    return {
      archetypeEs,
      apertura1x: `Juega conservador durante el primer minuto: cicla ${primaryCycle} atrás y defiende con eficiencia. Evita invertir ${primaryWinCon} en 1x salvo que tengas clara ventaja de elixir (+3 o más).`,
      defensaContraataque: `Absorbe algo de daño menor en torre si eso te permite acumular elixir y convertir tu defensa con ${primaryMiniTank} en un contraataque imparable detrás de ${primaryWinCon}.`,
      presion2x: `Al entrar en 2x Elixir toma la iniciativa desde el fondo con ${primaryWinCon} y apila tropas de soporte${primaryBigSpell ? `, preparando ${primaryBigSpell} para eliminar defensas rivales` : ''}.`,
    };
  }

  if (isBait) {
    return {
      archetypeEs,
      apertura1x: `Sonsea el hechizo pequeño rival desde el inicio alternando presión con ${primaryCycle} y ${primaryWinCon}. Varía siempre la colocación para castigar predicciones.`,
      defensaContraataque: `Usa ${primaryBuilding ? `${primaryBuilding} en el centro` : primaryMiniTank} para frenar empujes y fuerza al rival a gastar su hechizo defensivo antes de contraatacar con ${primaryWinCon}.`,
      presion2x: `En 2x Elixir supera su rotación aplicando presión en doble carril${primaryBigSpell ? ` y cierra la partida rotando ${primaryBigSpell}` : ''}. Mantén la presión constante para impedir que arme un empuje grande.`,
    };
  }

  if (isFastCycle) {
    return {
      archetypeEs,
      apertura1x: `Marca el ritmo desde el segundo 1 rotando ${primaryCycle} y probando su respuesta contra ${primaryWinCon}${primarySmallSpell ? ` con ${primarySmallSpell} listo en mano` : ''}.`,
      defensaContraataque: `Defiende barato con ${primaryBuilding ? `${primaryBuilding} y ` : ''}${primaryMiniTank} en el centro de tu campo para activar ambas torres, y castiga al instante cuando el rival se quede corto de elixir.`,
      presion2x: `Aprovecha tu ciclo de ${avgElixir.toFixed(1)} elixir para superar su carta contador cada 4 cartas${primaryBigSpell ? ` y asegura el cierre con daño directo de ${primaryBigSpell}` : ''}.`,
    };
  }

  return {
    archetypeEs,
    apertura1x: `Comienza evaluando el mazo rival con ${primaryCycle} o ${primaryMiniTank} desde atrás. Mantén ${primarySmallSpell || 'tu hechizo de control'} disponible antes de comprometer ${primaryWinCon}.`,
    defensaContraataque: `Construye tus ataques a partir de defensas sólidas${primaryBuilding ? ` apoyándote en ${primaryBuilding}` : ''}: convierte las tropas sobrevivientes en soporte directo para ${primaryWinCon}.`,
    presion2x: `En 2x Elixir encadena ataques en la línea más dañada combinando ${primaryWinCon}${primaryBigSpell ? ` y ${primaryBigSpell}` : ''} para castigar cualquier defensa agrupada junto a la torre.`,
  };
}

/**
 * Calcula puntaje compuesto 0..100 según la estrategia elegida por el jugador.
 * Por defecto: "equilibrado" (balance entre cercanía al nivel máximo y winrate del Meta).
 */
function computeDeckScore(params: {
  strategy: OptimizerStrategy;
  avgLevelGap: number;
  maxedCards: number;
  metaWinRate: number;
  avgElixir: number;
  criticalFlaws: number;
}): number {
  const { strategy, avgLevelGap, maxedCards, metaWinRate, avgElixir, criticalFlaws } = params;

  // Normalizamos cada dimensión a 0..100
  const levelScore = Math.max(0, Math.min(100, 100 - avgLevelGap * 22 + maxedCards * 2.5));
  const winrateScore = Math.max(0, Math.min(100, (metaWinRate - 42) * 4.5));
  const cycleScore = Math.max(0, Math.min(100, (4.8 - avgElixir) * 45));

  let weighted = 0;
  switch (strategy) {
    case 'nivel':
      weighted = levelScore * 0.72 + winrateScore * 0.23 + cycleScore * 0.05;
      break;
    case 'winrate':
      weighted = winrateScore * 0.72 + levelScore * 0.23 + cycleScore * 0.05;
      break;
    case 'ciclo':
      weighted = cycleScore * 0.45 + levelScore * 0.3 + winrateScore * 0.25;
      break;
    case 'equilibrado':
    default:
      weighted = levelScore * 0.52 + winrateScore * 0.43 + cycleScore * 0.05;
      break;
  }

  const penalty = criticalFlaws * 7;
  return Number(Math.max(1, Math.min(99.9, weighted - penalty)).toFixed(1));
}

/**
 * Motor principal del Constructor de Mazos Óptimos.
 * Combina mazos del Meta Global/Regional y filas de `player_*_meta_deck_fit.csv`
 * cruzados contra los niveles reales de cartas del jugador.
 */
export function buildOptimalDecks(params: {
  playerCards: PlayerCard[];
  metaDecks: MetaDeck[];
  csvDeckFits?: CsvDeckFitRow[];
  strategy: OptimizerStrategy;
  topN?: number;
}): DeckRecommendation[] {
  const { playerCards, metaDecks, csvDeckFits = [], strategy, topN = 3 } = params;

  const collectionMap = new Map<string, PlayerCard>();
  for (const card of playerCards) {
    collectionMap.set(card.key, card);
  }

  const candidateMap = new Map<
    string,
    {
      id: string;
      nameEs: string;
      cardNames: string[];
      winrateMeta: number;
      usoMeta: number;
      csvAvgGap?: number;
      csvMaxed?: number;
      csvAvgElixir?: number;
      source: 'optimizer' | 'csv_fit';
    }
  >();

  // 1. Ingesta desde Meta Top Decks (API o meta_top_decks.csv)
  for (const deck of metaDecks) {
    if (!deck.cards || deck.cards.length < 4) continue;
    const signature = deck.cards
      .map((c) => c.key)
      .sort()
      .join('|');
    candidateMap.set(signature, {
      id: deck.id,
      nameEs: deck.nameEs,
      cardNames: deck.cards.map((c) => c.nameEs),
      winrateMeta: deck.winRate,
      usoMeta: deck.usageRate,
      source: 'optimizer',
    });
  }

  // 2. Ingesta desde player_*_meta_deck_fit.csv (si existe)
  for (const row of csvDeckFits) {
    if (!row.cardKeys || row.cardKeys.length < 4) continue;
    const signature = [...row.cardKeys].sort().join('|');
    if (!candidateMap.has(signature)) {
      candidateMap.set(signature, {
        id: row.deckId,
        nameEs: row.deckNameEs,
        cardNames: row.cardsEs,
        winrateMeta: row.metaWinRate,
        usoMeta: row.metaUsageRate ?? 1.5,
        csvAvgGap: row.avgLevelGap,
        csvMaxed: row.maxedCards,
        csvAvgElixir: row.avgElixir,
        source: 'csv_fit',
      });
    }
  }

  const evaluated: DeckRecommendation[] = [];

  for (const candidate of candidateMap.values()) {
    const deckCards: DeckRecommendationCard[] = candidate.cardNames.slice(0, 8).map((rawName) => {
      const meta = getCardMeta(rawName);
      const ownedCard = collectionMap.get(meta.key);
      if (ownedCard) {
        const gap = Math.max(0, ownedCard.displayMaxLevel - ownedCard.displayLevel);
        return {
          key: meta.key,
          nameEs: meta.nameEs,
          elixir: ownedCard.elixir || meta.elixir,
          rarity: ownedCard.rarity || meta.rarity,
          category: meta.category,
          playerLevel: ownedCard.displayLevel,
          maxLevel: ownedCard.displayMaxLevel,
          levelGap: gap,
          owned: true,
          evolutionLevel: ownedCard.evolutionLevel,
          roles: meta.roles,
        };
      }
      // Si el usuario cargó solo CSV de deck_fit sin perfil completo, asumimos nivel estimado según brecha promedio del CSV
      const inferredGap =
        playerCards.length === 0 && typeof candidate.csvAvgGap === 'number'
          ? Math.max(0, Math.round(candidate.csvAvgGap))
          : 5;
      const estimatedLevel = Math.max(1, 15 - inferredGap);
      return {
        key: meta.key,
        nameEs: meta.nameEs,
        elixir: meta.elixir,
        rarity: meta.rarity,
        category: meta.category,
        playerLevel: playerCards.length === 0 ? estimatedLevel : 0,
        maxLevel: 15,
        levelGap: playerCards.length === 0 ? inferredGap : 6,
        owned: playerCards.length === 0,
        evolutionLevel: 0,
        roles: meta.roles,
      };
    });

    const computedAvgGap =
      playerCards.length > 0
        ? deckCards.reduce((sum, c) => sum + c.levelGap, 0) / Math.max(1, deckCards.length)
        : candidate.csvAvgGap ?? 0;

    const computedMaxed =
      playerCards.length > 0
        ? deckCards.filter((c) => c.owned && c.playerLevel >= c.maxLevel - 1).length
        : candidate.csvMaxed ?? 0;

    const computedElixir =
      candidate.csvAvgElixir && candidate.csvAvgElixir > 0
        ? candidate.csvAvgElixir
        : deckCards.reduce((sum, c) => sum + c.elixir, 0) / Math.max(1, deckCards.length);

    const flaws = detectStructuralFlaws(deckCards);
    const guide = generateTacticalGuide(deckCards, computedElixir);
    const criticalFlaws = flaws.filter((f) => f.severity === 'critico').length;

    const compositeScore = computeDeckScore({
      strategy,
      avgLevelGap: computedAvgGap,
      maxedCards: computedMaxed,
      metaWinRate: candidate.winrateMeta,
      avgElixir: computedElixir,
      criticalFlaws,
    });

    evaluated.push({
      id: candidate.id,
      rank: 0,
      nameEs: candidate.nameEs,
      archetypeEs: guide.archetypeEs,
      cards: deckCards,
      brechaPromedioNivel: Number(computedAvgGap.toFixed(2)),
      cartasMaxeadas: computedMaxed,
      costeMedioElixir: Number(computedElixir.toFixed(1)),
      winrateMeta: Number(candidate.winrateMeta.toFixed(1)),
      usoMeta: Number(candidate.usoMeta.toFixed(1)),
      compositeScore,
      flaws,
      guide,
      source: candidate.source,
    });
  }

  evaluated.sort((a, b) => b.compositeScore - a.compositeScore);

  return evaluated.slice(0, topN).map((deck, idx) => ({
    ...deck,
    rank: idx + 1,
  }));
}
