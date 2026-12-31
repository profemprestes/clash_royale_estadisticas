// ./src/lib/deck-optimizer.ts
import { getCardMeta, normalizeCardKey } from './card-translations';
import type {
  BattleRecord,
  CardRarity,
  CardSynergyPair,
  CsvDeckFitRow,
  DeckRecommendation,
  DeckRecommendationCard,
  DeckScoreBreakdown,
  DeckTacticalAnalysis,
  DeckUpgradeRoi,
  HardCounterEntry,
  MetaCardStat,
  MetaDeck,
  OptimizerStrategy,
  PlayerCard,
  StructuralFlaw,
  TacticalPlayGuide,
} from '../utils/types';

/**
 * Matriz de sinergias competitivas probadas en Clash Royale (pares canónicos EN normalizados)
 * con peso de sinergia y descripción breve.
 */
const COMPETITIVE_SYNERGIES: Array<{ a: string; b: string; weight: number }> = [
  { a: 'hogrider', b: 'earthquake', weight: 16 },
  { a: 'hogrider', b: 'icespirit', weight: 11 },
  { a: 'hogrider', b: 'firecracker', weight: 13 },
  { a: 'hogrider', b: 'cannon', weight: 10 },
  { a: 'hogrider', b: 'thelog', weight: 10 },
  { a: 'royalgiant', b: 'fisherman', weight: 20 },
  { a: 'royalgiant', b: 'hunter', weight: 14 },
  { a: 'royalgiant', b: 'lightning', weight: 12 },
  { a: 'royalgiant', b: 'monk', weight: 14 },
  { a: 'lavahound', b: 'balloon', weight: 20 },
  { a: 'lavahound', b: 'infernodragon', weight: 13 },
  { a: 'lavahound', b: 'skeletondragons', weight: 14 },
  { a: 'lavahound', b: 'tombstone', weight: 12 },
  { a: 'miner', b: 'poison', weight: 18 },
  { a: 'miner', b: 'wallbreakers', weight: 18 },
  { a: 'miner', b: 'mortar', weight: 15 },
  { a: 'graveyard', b: 'poison', weight: 19 },
  { a: 'graveyard', b: 'tornado', weight: 15 },
  { a: 'graveyard', b: 'knight', weight: 14 },
  { a: 'graveyard', b: 'icewizard', weight: 14 },
  { a: 'graveyard', b: 'babydragon', weight: 13 },
  { a: 'golem', b: 'nightwitch', weight: 20 },
  { a: 'golem', b: 'electrodragon', weight: 14 },
  { a: 'golem', b: 'tornado', weight: 14 },
  { a: 'golem', b: 'lumberjack', weight: 14 },
  { a: 'balloon', b: 'lumberjack', weight: 19 },
  { a: 'balloon', b: 'freeze', weight: 15 },
  { a: 'battleram', b: 'pekka', weight: 18 },
  { a: 'battleram', b: 'bandit', weight: 15 },
  { a: 'battleram', b: 'royalghost', weight: 14 },
  { a: 'pekka', b: 'ramrider', weight: 17 },
  { a: 'pekka', b: 'electrowizard', weight: 14 },
  { a: 'goblinbarrel', b: 'princess', weight: 18 },
  { a: 'goblinbarrel', b: 'goblingang', weight: 16 },
  { a: 'goblinbarrel', b: 'infernotower', weight: 13 },
  { a: 'goblinbarrel', b: 'knight', weight: 12 },
  { a: 'xbow', b: 'tesla', weight: 20 },
  { a: 'xbow', b: 'archers', weight: 15 },
  { a: 'xbow', b: 'fireball', weight: 12 },
  { a: 'goblingiant', b: 'sparky', weight: 20 },
  { a: 'goblingiant', b: 'rage', weight: 14 },
  { a: 'electrogiant', b: 'tornado', weight: 20 },
  { a: 'electrogiant', b: 'lightning', weight: 15 },
  { a: 'giant', b: 'prince', weight: 16 },
  { a: 'giant', b: 'darkprince', weight: 14 },
  { a: 'giant', b: 'graveyard', weight: 16 },
  { a: 'royalhogs', b: 'earthquake', weight: 16 },
  { a: 'royalhogs', b: 'archerqueen', weight: 16 },
  { a: 'royalhogs', b: 'royalrecruits', weight: 16 },
  { a: 'goblindrill', b: 'poison', weight: 16 },
  { a: 'goblindrill', b: 'bomber', weight: 14 },
  { a: 'goblindrill', b: 'tesla', weight: 12 },
  { a: 'tornado', b: 'executioner', weight: 17 },
  { a: 'tornado', b: 'magicarcher', weight: 16 },
  { a: 'tornado', b: 'icewizard', weight: 15 },
  { a: 'megaknight', b: 'wallbreakers', weight: 14 },
  { a: 'megaknight', b: 'miner', weight: 13 },
  { a: 'megaknight', b: 'ramrider', weight: 14 },
];

const RARITY_UPGRADE_EFFICIENCY: Record<CardRarity, number> = {
  Común: 1.0,
  Especial: 0.9,
  Épica: 0.82,
  Legendaria: 0.72,
  Campeón: 0.65,
};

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
 * Evalúa sinergias reales, equilibrio de curva de elixir y cobertura ofensiva/defensiva.
 */
export function evaluateDeckComposition(
  cards: DeckRecommendationCard[],
  metaSynergies: CardSynergyPair[] = []
): DeckScoreBreakdown {
  const keySet = new Set(cards.map((c) => c.key));
  const nameByKey = new Map(cards.map((c) => [c.key, c.nameEs]));

  // 1. Puntuación de sinergias reales (matriz competitiva + sinergias del Meta activo)
  let rawSynergy = 35;
  const matchedSynergies: string[] = [];
  const seenPairs = new Set<string>();

  for (const syn of COMPETITIVE_SYNERGIES) {
    if (keySet.has(syn.a) && keySet.has(syn.b)) {
      const pairId = [syn.a, syn.b].sort().join('|');
      if (!seenPairs.has(pairId)) {
        seenPairs.add(pairId);
        rawSynergy += syn.weight;
        matchedSynergies.push(`${nameByKey.get(syn.a)} + ${nameByKey.get(syn.b)}`);
      }
    }
  }

  for (const pair of metaSynergies) {
    if (keySet.has(pair.cardAKey) && keySet.has(pair.cardBKey) && pair.pairWinRate >= 51) {
      const pairId = [pair.cardAKey, pair.cardBKey].sort().join('|');
      if (!seenPairs.has(pairId)) {
        seenPairs.add(pairId);
        rawSynergy += Math.min(14, Math.round((pair.pairWinRate - 48) * 2.2));
        matchedSynergies.push(`${pair.cardAEs} + ${pair.cardBEs}`);
      }
    }
  }

  const synergyScore = Math.max(20, Math.min(100, Math.round(rawSynergy)));

  // 2. Equilibrio de curva de elixir y ciclo de 4 cartas
  const sortedElixirs = [...cards].map((c) => c.elixir).sort((a, b) => a - b);
  const fourCardCycleCost = sortedElixirs.slice(0, 4).reduce((s, e) => s + e, 0);
  const avgElixir = cards.reduce((s, c) => s + c.elixir, 0) / Math.max(1, cards.length);
  const cheapCount = cards.filter((c) => c.elixir <= 2).length;
  const midCount = cards.filter((c) => c.elixir >= 3 && c.elixir <= 4).length;
  const heavyCount = cards.filter((c) => c.elixir >= 5).length;

  let curve = 100;
  // Penalizar curvas extremas o desbalanceadas
  if (avgElixir < 2.6 || avgElixir > 4.4) curve -= 22;
  else if (avgElixir > 4.1) curve -= 10;
  if (fourCardCycleCost > 13) curve -= 16;
  else if (fourCardCycleCost > 11) curve -= 7;
  if (heavyCount >= 4) curve -= 18;
  if (cheapCount === 0 && avgElixir > 3.7) curve -= 12;
  if (midCount < 2) curve -= 10;

  const elixirCurveScore = Math.max(25, Math.min(100, Math.round(curve)));

  // 3. Cobertura ofensiva y defensiva (win condition, hechizos, antiaéreo, tanque/minitanque, estructura)
  const hasWinCon = cards.some((c) => c.roles.includes('win_condition'));
  const hasSmallSpell = cards.some((c) => c.roles.includes('spell_small'));
  const hasBigSpell = cards.some((c) => c.roles.includes('spell_big'));
  const airCount = cards.filter((c) => c.roles.includes('air_defense')).length;
  const hasTankOrMini = cards.some((c) => c.roles.includes('mini_tank') || c.roles.includes('tank'));
  const hasBuilding = cards.some((c) => c.category === 'Estructura');
  const hasEvo = cards.some((c) => c.evolutionLevel > 0);

  let coverage = 0;
  if (hasWinCon) coverage += 26;
  if (hasSmallSpell) coverage += 16;
  if (hasBigSpell) coverage += 14;
  if (airCount >= 2) coverage += 18;
  else if (airCount === 1) coverage += 9;
  if (hasTankOrMini) coverage += 14;
  if (hasBuilding) coverage += 8;
  if (hasEvo) coverage += 4;

  const coverageScore = Math.max(15, Math.min(100, Math.round(coverage)));

  return {
    synergyScore,
    elixirCurveScore,
    coverageScore,
    fourCardCycleCost,
    matchedSynergies: matchedSynergies.slice(0, 4),
  };
}

/**
 * Calcula el ROI competitivo de mejora por carta del mazo:
 * combina brecha de nivel, dependencia de nivel del rol (condición de victoria / hechizos),
 * impacto en el Meta y eficiencia por rareza.
 */
export function computeDeckUpgradeRoadmap(
  cards: DeckRecommendationCard[],
  metaCards: MetaCardStat[] = []
): DeckUpgradeRoi[] {
  const metaMap = new Map(metaCards.map((c) => [c.cardKey, c]));

  const items: DeckUpgradeRoi[] = [];
  for (const card of cards) {
    if (card.ownershipStatus !== 'verificado' || card.playerLevel === null || card.levelGap === null) {
      continue;
    }
    if (card.levelGap <= 0) continue;

    const isWinCon = card.roles.includes('win_condition');
    const isSpell = card.category === 'Hechizo';
    const isAir = card.roles.includes('air_defense');

    const roleMultiplier = isWinCon ? 1.32 : isSpell ? 1.24 : isAir ? 1.1 : 1.0;
    const rarityEff = RARITY_UPGRADE_EFFICIENCY[card.rarity] ?? 0.8;
    const metaStat = metaMap.get(card.key);
    const metaBonus = metaStat ? Math.min(14, (metaStat.usageRate * 0.5 + Math.max(0, metaStat.winRate - 48) * 1.4)) : 4;

    // Brecha mayor incrementa urgencia, ponderada por impacto real en interacciones
    const rawRoi = (card.levelGap * 19 * roleMultiplier + metaBonus) * (0.75 + rarityEff * 0.25);
    const roiScore = Math.max(15, Math.min(99, Math.round(rawRoi)));
    const priority: DeckUpgradeRoi['priority'] = roiScore >= 72 ? 'Alta' : roiScore >= 46 ? 'Media' : 'Baja';

    let reasonEs = `A ${card.levelGap} ${card.levelGap === 1 ? 'nivel' : 'niveles'} del máximo (${card.playerLevel}/${card.maxLevel}).`;
    if (isWinCon) {
      reasonEs = `Condición de victoria principal con -${card.levelGap} nv.; cada nivel aumenta el daño directo a torre y supervivencia.`;
    } else if (isSpell) {
      reasonEs = `Hechizo clave con -${card.levelGap} nv.; subirlo evita fallar umbrales críticos contra tropas de soporte y cierre en Muerte Súbita.`;
    } else if (isAir) {
      reasonEs = `Soporte antiaéreo con -${card.levelGap} nv.; mejora resistencia frente a Bola de Fuego / Flechas rivales.`;
    } else if (card.rarity === 'Común' || card.rarity === 'Especial') {
      reasonEs = `Carta ${card.rarity.toLowerCase()} de alto retorno con -${card.levelGap} nv.; rápida de escalar con comodines.`;
    }

    items.push({
      cardKey: card.key,
      cardNameEs: card.nameEs,
      rarity: card.rarity,
      currentLevel: card.playerLevel,
      maxLevel: card.maxLevel,
      levelGap: card.levelGap,
      roiScore,
      priority,
      reasonEs,
    });
  }

  return items.sort((a, b) => b.roiScore - a.roiScore);
}

/**
 * Audita un mazo de 8 cartas para detectar fallos estructurales competitivos
 * y riesgos de subnivel respecto al máximo del juego.
 */
export function detectStructuralFlaws(cards: DeckRecommendationCard[]): StructuralFlaw[] {
  const flaws: StructuralFlaw[] = [];

  if (cards.length !== 8) {
    flaws.push({
      severity: 'critico',
      code: 'INVALID_DECK_SIZE',
      title: `Mazo incompleto (${cards.length}/8 cartas)`,
      detail: 'Un mazo reglamentario de Clash Royale requiere exactamente 8 cartas únicas.',
    });
  }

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

  const severelyUnderleveled = cards.filter(
    (c) => c.ownershipStatus === 'verificado' && c.levelGap !== null && c.levelGap > 2
  );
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

  const missingCards = cards.filter((c) => c.ownershipStatus === 'no_desbloqueada');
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
 * Calcula puntaje compuesto 0..100 incorporando:
 * nivel de cartas, winrate del Meta, sinergias reales (`CardSynergyPair[]`),
 * equilibrio de curva de elixir, cobertura ofensiva/defensiva y potencial de ROI de mejora.
 */
export function computeDeckScore(params: {
  strategy: OptimizerStrategy;
  avgLevelGap: number | null;
  maxedCards: number;
  metaWinRate: number;
  avgElixir: number;
  breakdown?: DeckScoreBreakdown;
  cards?: DeckRecommendationCard[];
  metaSynergies?: CardSynergyPair[];
  metaCards?: MetaCardStat[];
  upgradeRoadmap?: DeckUpgradeRoi[];
  criticalFlaws: number;
}): number {
  const {
    strategy,
    avgLevelGap,
    maxedCards,
    metaWinRate,
    avgElixir,
    cards,
    metaSynergies = [],
    metaCards = [],
    criticalFlaws,
  } = params;

  const breakdown =
    params.breakdown ??
    (cards ? evaluateDeckComposition(cards, metaSynergies) : {
      synergyScore: 50,
      elixirCurveScore: 70,
      coverageScore: 60,
      fourCardCycleCost: Math.round(avgElixir * 4),
      matchedSynergies: [],
    });

  const roadmap =
    params.upgradeRoadmap ??
    (cards ? computeDeckUpgradeRoadmap(cards, metaCards) : []);

  const hasLevels = avgLevelGap !== null;
  const levelScore = hasLevels
    ? Math.max(0, Math.min(100, 100 - avgLevelGap * 22 + maxedCards * 2.2))
    : 55;
  const winrateScore = Math.max(0, Math.min(100, (metaWinRate - 42) * 4.5));
  const cycleScore = Math.max(0, Math.min(100, (4.8 - avgElixir) * 44));
  const tacticalQuality =
    breakdown.synergyScore * 0.4 + breakdown.coverageScore * 0.35 + breakdown.elixirCurveScore * 0.25;

  // Eficiencia de mejora (ROI): bonificación sutil cuando el mazo tiene cartas mejorables con alto retorno
  const avgUpgradeRoi =
    roadmap.length > 0
      ? roadmap.slice(0, 3).reduce((acc, item) => acc + item.roiScore, 0) / Math.min(3, roadmap.length)
      : 0;
  const roiBonus = hasLevels && roadmap.length > 0 ? Math.min(3.5, (avgUpgradeRoi / 100) * 3.5) : 0;

  let weighted = 0;
  switch (strategy) {
    case 'nivel':
      weighted = hasLevels
        ? levelScore * 0.56 + winrateScore * 0.18 + tacticalQuality * 0.22 + cycleScore * 0.04 + roiBonus
        : tacticalQuality * 0.45 + winrateScore * 0.45 + cycleScore * 0.1;
      break;
    case 'winrate':
      weighted = winrateScore * 0.56 + tacticalQuality * 0.24 + levelScore * 0.16 + cycleScore * 0.04;
      break;
    case 'ciclo':
      weighted = cycleScore * 0.36 + tacticalQuality * 0.26 + levelScore * 0.2 + winrateScore * 0.18;
      break;
    case 'equilibrado':
    default:
      weighted = hasLevels
        ? levelScore * 0.37 + winrateScore * 0.33 + tacticalQuality * 0.26 + cycleScore * 0.04 + roiBonus * 0.6
        : winrateScore * 0.52 + tacticalQuality * 0.42 + cycleScore * 0.06;
      break;
  }

  const penalty = criticalFlaws * 6.5;
  return Number(Math.max(1, Math.min(99.9, weighted - penalty)).toFixed(1));
}

/**
 * Generador determinista de respaldo que cumple exactamente el contrato `DeckTacticalAnalysis`
 * (`source: 'deterministic'`) para degradación elegante ante falta de clave o error de Gemini.
 */
export function generateDeterministicDeckTacticalAnalysis(params: {
  deckNameEs?: string;
  cards: DeckRecommendationCard[];
  metaWinRate?: number;
  metaCards?: MetaCardStat[];
  metaSynergies?: CardSynergyPair[];
  fallbackNotice?: string;
}): DeckTacticalAnalysis {
  const { cards, metaCards = [], metaSynergies = [], fallbackNotice } = params;
  const avgElixir = Number(
    (cards.reduce((sum, c) => sum + c.elixir, 0) / Math.max(1, cards.length)).toFixed(1)
  );
  const breakdown = evaluateDeckComposition(cards, metaSynergies);
  const flaws = detectStructuralFlaws(cards);
  const guide = generateTacticalGuide(cards, avgElixir);
  const roadmap = computeDeckUpgradeRoadmap(cards, metaCards);

  const winCons = cards.filter((c) => c.roles.includes('win_condition'));
  const smallSpells = cards.filter((c) => c.roles.includes('spell_small'));
  const bigSpells = cards.filter((c) => c.roles.includes('spell_big'));
  const airUnits = cards.filter((c) => c.roles.includes('air_defense'));
  const buildings = cards.filter((c) => c.category === 'Estructura');
  const evolved = cards.filter((c) => c.evolutionLevel > 0);

  const fortalezas: string[] = [];
  if (breakdown.matchedSynergies.length > 0) {
    fortalezas.push(`Sinergias competitivas clave: ${breakdown.matchedSynergies.join(', ')}.`);
  }
  if (winCons.length > 0) {
    fortalezas.push(
      `Condición de victoria consistente con ${winCons.map((w) => w.nameEs).join(' y ')} y ciclo de 4 cartas de ${breakdown.fourCardCycleCost} elixir.`
    );
  }
  if (smallSpells.length > 0 && bigSpells.length > 0) {
    fortalezas.push(
      `Doble cobertura de hechizos (${smallSpells[0].nameEs} + ${bigSpells[0].nameEs}) para limpiar hordas y cerrar torres.`
    );
  }
  if (evolved.length > 0) {
    fortalezas.push(`Ventaja de evolución activa en ${evolved.map((e) => e.nameEs).join(', ')}.`);
  }
  if (fortalezas.length < 3) {
    fortalezas.push(
      `Curva de ${avgElixir} elixir equilibrada (puntuación ${breakdown.elixirCurveScore}/100) y cobertura táctica ${breakdown.coverageScore}/100.`
    );
  }

  const debilidades: string[] = flaws.map((f) => `${f.title}: ${f.detail}`);
  if (debilidades.length === 0) {
    if (buildings.length === 0) {
      debilidades.push('Sin estructura defensiva: exige posicionamiento exacto frente a Montapuercos o Globo Bombástico.');
    }
    if (avgElixir >= 3.8) {
      debilidades.push('Coste elevado en 1x Elixir: un sobrecompromiso temprano expone la torre a castigo rápido.');
    }
    if (debilidades.length === 0) {
      debilidades.push('Sin fallos estructurales críticos; el rendimiento depende de la disciplina de ciclo y niveles de cartas.');
    }
  }

  const favorables: string[] = [];
  const desfavorables: string[] = [];

  if (smallSpells.length > 0) {
    favorables.push(`Log Bait (Barril de Duendes / Princesa): ${smallSpells[0].nameEs} neutraliza su fuente principal de daño.`);
  } else {
    desfavorables.push('Log Bait (Barril de Duendes): la ausencia de hechizo pequeño encarece cada defensa en torre.');
  }

  if (buildings.length > 0 || breakdown.fourCardCycleCost <= 10) {
    favorables.push(
      `Ciclo Rápido de Montapuercos: ${buildings[0]?.nameEs || 'tu rotación rápida'} permite igualar su cadencia ofensiva.`
    );
  } else {
    desfavorables.push('Ciclo Rápido de Montapuercos: sin estructura ni ciclo ágil resulta difícil negar golpes constantes.');
  }

  if (airUnits.length >= 2) {
    favorables.push(`Mazos híbridos aéreos (Globo Bombástico): ${airUnits[0].nameEs} y ${airUnits[1].nameEs} cubren el aire con solvencia.`);
  } else {
    desfavorables.push('Sabueso de Lava con Globo Bombástico: defensa antiaérea limitada frente a empujes aéreos en 2x Elixir.');
  }

  if (bigSpells.length === 0) {
    desfavorables.push('Mazos de Asedio (Ballesta / Mortero) y chozas: sin hechizo grande cuesta romper estructuras protegidas.');
  } else if (desfavorables.length < 2) {
    desfavorables.push('Beatdown pesado con Rayo (Gólem / Gigante Eléctrico): obliga a separar defensas para evitar valor de hechizo.');
  }

  const prioridadMejoras =
    roadmap.length > 0
      ? roadmap.slice(0, 4).map((item) => ({
          carta: item.cardNameEs,
          motivo: item.reasonEs,
          roi: item.roiScore,
        }))
      : cards.slice(0, 3).map((c, idx) => ({
          carta: c.nameEs,
          motivo: c.roles.includes('win_condition')
            ? 'Condición de victoria principal: maximiza el daño garantizado a torre en escalera.'
            : c.category === 'Hechizo'
              ? 'Hechizo táctico: mantiene umbrales de eliminación críticos frente a tropas rivales.'
              : 'Unidad clave del núcleo defensivo y de contraataque.',
          roi: Math.max(50, 85 - idx * 12),
        }));

  return {
    source: 'deterministic',
    ...(fallbackNotice ? { fallbackNotice } : {}),
    generatedAt: new Date().toISOString(),
    fortalezas: fortalezas.slice(0, 4),
    debilidades: debilidades.slice(0, 4),
    planFases: {
      apertura1x: guide.apertura1x,
      defensaContraataque: guide.defensaContraataque,
      presion2x: guide.presion2x,
    },
    matchups: {
      favorables: favorables.slice(0, 3),
      desfavorables: desfavorables.slice(0, 3),
    },
    prioridadMejoras,
  };
}

/**
 * Motor principal del Constructor de Mazos Óptimos.
 * Exige estrictamente 8 cartas únicas por mazo y nunca asume cartas como desbloqueadas
 * cuando todavía no hay colección de perfil cargada.
 */
export function buildOptimalDecks(params: {
  playerCards: PlayerCard[];
  metaDecks: MetaDeck[];
  metaCards?: MetaCardStat[];
  metaSynergies?: CardSynergyPair[];
  csvDeckFits?: CsvDeckFitRow[];
  strategy: OptimizerStrategy;
  topN?: number;
}): DeckRecommendation[] {
  const {
    playerCards,
    metaDecks,
    metaCards = [],
    metaSynergies = [],
    csvDeckFits = [],
    strategy,
    topN = 3,
  } = params;

  const hasPlayerCollection = playerCards.length > 0;
  const collectionMap = new Map<string, PlayerCard>();
  for (const card of playerCards) {
    collectionMap.set(card.key, card);
  }

  const candidateMap = new Map<
    string,
    {
      id: string;
      signature: string;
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

  // 1. Ingesta estricta (exactamente 8 cartas únicas) desde Meta Top Decks
  for (const deck of metaDecks) {
    if (!deck.cards || deck.cards.length !== 8) continue;
    const uniqueCards = Array.from(
      new Map(deck.cards.map((c) => [normalizeCardKey(c.key || c.nameEs), c])).entries()
    )
      .filter(([k]) => k.length > 0)
      .map(([, c]) => c);
    if (uniqueCards.length !== 8) continue;

    const signature = uniqueCards
      .map((c) => normalizeCardKey(c.key || c.nameEs))
      .sort()
      .join('|');
    candidateMap.set(signature, {
      id: deck.id,
      signature,
      nameEs: deck.nameEs,
      cardNames: uniqueCards.map((c) => c.nameEs),
      winrateMeta: deck.winRate,
      usoMeta: deck.usageRate,
      source: 'optimizer',
    });
  }

  // 2. Ingesta estricta (exactamente 8 cartas únicas) desde player_*_meta_deck_fit.csv
  for (const row of csvDeckFits) {
    if (!row.cardKeys || !row.cardsEs || row.cardKeys.length !== 8) continue;
    const uniquePairs = Array.from(
      new Map(
        row.cardKeys.map((k, idx) => [normalizeCardKey(k), row.cardsEs[idx] || k] as const)
      ).entries()
    ).filter(([k]) => k.length > 0);
    if (uniquePairs.length !== 8) continue;

    const signature = uniquePairs
      .map(([k]) => k)
      .sort()
      .join('|');
    if (!candidateMap.has(signature)) {
      candidateMap.set(signature, {
        id: row.deckId,
        signature,
        nameEs: row.deckNameEs,
        cardNames: uniquePairs.map(([, name]) => name),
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
    const deckCards: DeckRecommendationCard[] = candidate.cardNames.map((rawName) => {
      const meta = getCardMeta(rawName);
      const ownedCard = collectionMap.get(meta.key);

      if (hasPlayerCollection && ownedCard) {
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
          ownershipStatus: 'verificado',
          evolutionLevel: ownedCard.evolutionLevel,
          roles: meta.roles,
        };
      }

      if (hasPlayerCollection && !ownedCard) {
        return {
          key: meta.key,
          nameEs: meta.nameEs,
          elixir: meta.elixir,
          rarity: meta.rarity,
          category: meta.category,
          playerLevel: 0,
          maxLevel: 15,
          levelGap: 6,
          owned: false,
          ownershipStatus: 'no_desbloqueada',
          evolutionLevel: 0,
          roles: meta.roles,
        };
      }

      // Sin perfil de colección cargado: nunca asumir como desbloqueada ni inventar nivel falso
      return {
        key: meta.key,
        nameEs: meta.nameEs,
        elixir: meta.elixir,
        rarity: meta.rarity,
        category: meta.category,
        playerLevel: null,
        maxLevel: 15,
        levelGap: null,
        owned: false,
        ownershipStatus: 'sin_coleccion',
        evolutionLevel: 0,
        roles: meta.roles,
      };
    });

    if (deckCards.length !== 8) continue;

    const computedAvgGap: number | null = hasPlayerCollection
      ? Number(
          (deckCards.reduce((sum, c) => sum + (c.levelGap ?? 6), 0) / 8).toFixed(2)
        )
      : typeof candidate.csvAvgGap === 'number'
        ? Number(candidate.csvAvgGap.toFixed(2))
        : null;

    const computedMaxed = hasPlayerCollection
      ? deckCards.filter((c) => c.ownershipStatus === 'verificado' && c.playerLevel !== null && c.playerLevel >= c.maxLevel - 1).length
      : candidate.csvMaxed ?? 0;

    const computedElixir =
      candidate.csvAvgElixir && candidate.csvAvgElixir > 0
        ? candidate.csvAvgElixir
        : deckCards.reduce((sum, c) => sum + c.elixir, 0) / 8;

    const breakdown = evaluateDeckComposition(deckCards, metaSynergies);
    const upgradeRoadmap = computeDeckUpgradeRoadmap(deckCards, metaCards);

    // Anotar el ROI directamente sobre cada carta del mazo
    const roiMap = new Map(upgradeRoadmap.map((r) => [r.cardKey, r.roiScore]));
    const cardsWithRoi = deckCards.map((c) => ({
      ...c,
      upgradeRoiScore: roiMap.get(c.key),
    }));

    const flaws = detectStructuralFlaws(cardsWithRoi);
    const guide = generateTacticalGuide(cardsWithRoi, computedElixir);
    const criticalFlaws = flaws.filter((f) => f.severity === 'critico').length;

    const compositeScore = computeDeckScore({
      strategy,
      avgLevelGap: computedAvgGap,
      maxedCards: computedMaxed,
      metaWinRate: candidate.winrateMeta,
      avgElixir: computedElixir,
      breakdown,
      upgradeRoadmap,
      criticalFlaws,
    });

    evaluated.push({
      id: candidate.id,
      signature: candidate.signature,
      rank: 0,
      nameEs: candidate.nameEs,
      archetypeEs: guide.archetypeEs,
      cards: cardsWithRoi,
      brechaPromedioNivel: computedAvgGap,
      cartasMaxeadas: computedMaxed,
      costeMedioElixir: Number(computedElixir.toFixed(1)),
      winrateMeta: Number(candidate.winrateMeta.toFixed(1)),
      usoMeta: Number(candidate.usoMeta.toFixed(1)),
      compositeScore,
      breakdown,
      upgradeRoadmap,
      flaws,
      guide,
      source: candidate.source,
      hasPlayerCollection,
    });
  }

  evaluated.sort((a, b) => b.compositeScore - a.compositeScore);

  return evaluated.slice(0, topN).map((deck, idx) => ({
    ...deck,
    rank: idx + 1,
  }));
}

/**
 * Evalúa un mazo personalizado de exactamente 8 cartas únicas armado desde cero en el Laboratorio,
 * calculando puntaje competitivo, sinergias, curva de elixir, fallos estructurales y ROI de mejora.
 */
export function evaluateCustomDeck(params: {
  cardKeys: string[];
  playerCards: PlayerCard[];
  metaCards?: MetaCardStat[];
  metaSynergies?: CardSynergyPair[];
  strategy: OptimizerStrategy;
  deckNameEs?: string;
}): DeckRecommendation | null {
  const { cardKeys, playerCards, metaCards = [], metaSynergies = [], strategy, deckNameEs } = params;
  const uniqueKeys = Array.from(new Set(cardKeys.map((k) => normalizeCardKey(k)).filter(Boolean)));
  if (uniqueKeys.length !== 8) return null;

  const hasPlayerCollection = playerCards.length > 0;
  const collectionMap = new Map<string, PlayerCard>(playerCards.map((c) => [c.key, c]));
  const metaCardMap = new Map<string, MetaCardStat>(metaCards.map((c) => [c.cardKey, c]));

  const deckCards: DeckRecommendationCard[] = uniqueKeys.map((key) => {
    const meta = getCardMeta(key);
    const ownedCard = collectionMap.get(meta.key);

    if (hasPlayerCollection && ownedCard) {
      return {
        key: meta.key,
        nameEs: meta.nameEs,
        elixir: ownedCard.elixir || meta.elixir,
        rarity: ownedCard.rarity || meta.rarity,
        category: meta.category,
        playerLevel: ownedCard.displayLevel,
        maxLevel: ownedCard.displayMaxLevel,
        levelGap: Math.max(0, ownedCard.displayMaxLevel - ownedCard.displayLevel),
        owned: true,
        ownershipStatus: 'verificado',
        evolutionLevel: ownedCard.evolutionLevel,
        roles: meta.roles,
      };
    }

    if (hasPlayerCollection && !ownedCard) {
      return {
        key: meta.key,
        nameEs: meta.nameEs,
        elixir: meta.elixir,
        rarity: meta.rarity,
        category: meta.category,
        playerLevel: 0,
        maxLevel: 15,
        levelGap: 6,
        owned: false,
        ownershipStatus: 'no_desbloqueada',
        evolutionLevel: 0,
        roles: meta.roles,
      };
    }

    return {
      key: meta.key,
      nameEs: meta.nameEs,
      elixir: meta.elixir,
      rarity: meta.rarity,
      category: meta.category,
      playerLevel: null,
      maxLevel: 15,
      levelGap: null,
      owned: false,
      ownershipStatus: 'sin_coleccion',
      evolutionLevel: 0,
      roles: meta.roles,
    };
  });

  const avgElixir = deckCards.reduce((sum, c) => sum + c.elixir, 0) / 8;
  const computedAvgGap: number | null = hasPlayerCollection
    ? Number((deckCards.reduce((sum, c) => sum + (c.levelGap ?? 6), 0) / 8).toFixed(2))
    : null;
  const computedMaxed = hasPlayerCollection
    ? deckCards.filter((c) => c.ownershipStatus === 'verificado' && c.playerLevel !== null && c.playerLevel >= c.maxLevel - 1).length
    : 0;

  // Estimar winrate de referencia a partir de las cartas presentes en el Meta (si hay datos)
  const matchedMetaStats = deckCards
    .map((c) => metaCardMap.get(c.key))
    .filter((s): s is MetaCardStat => Boolean(s));
  const estimatedWinRate =
    matchedMetaStats.length > 0
      ? matchedMetaStats.reduce((sum, s) => sum + s.winRate, 0) / matchedMetaStats.length
      : 50.5;

  const breakdown = evaluateDeckComposition(deckCards, metaSynergies);
  const upgradeRoadmap = computeDeckUpgradeRoadmap(deckCards, metaCards);
  const roiMap = new Map(upgradeRoadmap.map((r) => [r.cardKey, r.roiScore]));
  const cardsWithRoi = deckCards.map((c) => ({
    ...c,
    upgradeRoiScore: roiMap.get(c.key),
  }));

  const flaws = detectStructuralFlaws(cardsWithRoi);
  const guide = generateTacticalGuide(cardsWithRoi, avgElixir);
  const criticalFlaws = flaws.filter((f) => f.severity === 'critico').length;

  const compositeScore = computeDeckScore({
    strategy,
    avgLevelGap: computedAvgGap,
    maxedCards: computedMaxed,
    metaWinRate: estimatedWinRate,
    avgElixir,
    breakdown,
    upgradeRoadmap,
    criticalFlaws,
  });

  const signature = [...uniqueKeys].sort().join('|');
  const winCon = cardsWithRoi.find((c) => c.roles.includes('win_condition'));
  const resolvedName =
    deckNameEs?.trim() || (winCon ? `Mazo Propio · ${winCon.nameEs}` : 'Mazo Personalizado');

  return {
    id: `custom-${signature}`,
    signature,
    rank: 0,
    nameEs: resolvedName,
    archetypeEs: guide.archetypeEs,
    cards: cardsWithRoi,
    brechaPromedioNivel: computedAvgGap,
    cartasMaxeadas: computedMaxed,
    costeMedioElixir: Number(avgElixir.toFixed(1)),
    winrateMeta: Number(estimatedWinRate.toFixed(1)),
    usoMeta: 0,
    compositeScore,
    breakdown,
    upgradeRoadmap,
    flaws,
    guide,
    source: 'custom',
    hasPlayerCollection,
  };
}

