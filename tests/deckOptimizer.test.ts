// ./tests/deckOptimizer.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { getCardMeta } from '../src/lib/card-translations.ts';
import {
  buildOptimalDecks,
  computeDeckScore,
  computeDeckUpgradeRoadmap,
  evaluateCustomDeck,
  evaluateDeckComposition,
} from '../src/lib/deck-optimizer.ts';
import {
  buildClashRoyaleDeckLink,
  buildTacticalReportMarkdown,
  formatDeckForClipboard,
} from '../src/utils/deckExport.ts';
import { createDemoWorkspaceData } from '../src/utils/demoDataset.ts';
import type {
  CardSynergyPair,
  DeckRecommendationCard,
  MetaDeck,
  PlayerCard,
} from '../src/utils/types.ts';

function makeMetaDeck(id: string, rawNames: string[], winRate = 54.5, usageRate = 3.2): MetaDeck {
  const cards = rawNames.map((name) => {
    const m = getCardMeta(name);
    return {
      key: m.key,
      nameEs: m.nameEs,
      elixir: m.elixir,
      rarity: m.rarity,
    };
  });
  const avgElixir = Number(
    (cards.reduce((s, c) => s + c.elixir, 0) / Math.max(1, cards.length)).toFixed(1)
  );
  return {
    id,
    nameEs: `Mazo ${id}`,
    archetypeEs: 'Control',
    cards,
    avgElixir,
    winRate,
    usageRate,
    matches: 120,
  };
}

function makePlayerCard(name: string, displayLevel: number, evolutionLevel = 0): PlayerCard {
  const m = getCardMeta(name);
  return {
    key: m.key,
    nameEs: m.nameEs,
    nameEn: m.nameEn,
    level: displayLevel,
    maxLevel: 15,
    displayLevel,
    displayMaxLevel: 15,
    count: 100,
    elixir: m.elixir,
    rarity: m.rarity,
    category: m.category,
    evolutionLevel,
    roles: m.roles,
  };
}

function makeDeckCards(names: string[], level = 13): DeckRecommendationCard[] {
  return names.map((name) => {
    const m = getCardMeta(name);
    return {
      key: m.key,
      nameEs: m.nameEs,
      elixir: m.elixir,
      rarity: m.rarity,
      category: m.category,
      playerLevel: level,
      maxLevel: 15,
      levelGap: 15 - level,
      owned: true,
      ownershipStatus: 'verificado',
      evolutionLevel: 0,
      roles: m.roles,
    };
  });
}

test('buildOptimalDecks exige estrictamente 8 cartas únicas por mazo', () => {
  const validDeck = makeMetaDeck('valido', [
    'Hog Rider',
    'Firecracker',
    'Knight',
    'Cannon',
    'Earthquake',
    'The Log',
    'Ice Spirit',
    'Skeletons',
  ]);
  const sevenCardDeck = makeMetaDeck('siete', [
    'Hog Rider',
    'Firecracker',
    'Knight',
    'Cannon',
    'Earthquake',
    'The Log',
    'Ice Spirit',
  ]);
  const duplicateCardDeck = makeMetaDeck('duplicado', [
    'Hog Rider',
    'Hog Rider',
    'Knight',
    'Cannon',
    'Earthquake',
    'The Log',
    'Ice Spirit',
    'Skeletons',
  ]);

  const result = buildOptimalDecks({
    playerCards: [],
    metaDecks: [sevenCardDeck, duplicateCardDeck, validDeck],
    strategy: 'equilibrado',
    topN: 5,
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'valido');
  assert.equal(result[0].cards.length, 8);
});

test('buildOptimalDecks no marca cartas como owned: true cuando playerCards está vacío', () => {
  const deck = makeMetaDeck('hog-eq', [
    'Hog Rider',
    'Firecracker',
    'Knight',
    'Cannon',
    'Earthquake',
    'The Log',
    'Ice Spirit',
    'Skeletons',
  ]);

  const result = buildOptimalDecks({
    playerCards: [],
    metaDecks: [deck],
    strategy: 'equilibrado',
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].hasPlayerCollection, false);
  assert.equal(result[0].brechaPromedioNivel, null);
  for (const card of result[0].cards) {
    assert.equal(card.owned, false);
    assert.equal(card.ownershipStatus, 'sin_coleccion');
    assert.equal(card.playerLevel, null);
  }
});

test('computeDeckScore premia sinergias reales, curva equilibrada, cobertura táctica y ROI de mejora', () => {
  const balancedSynergyCards = makeDeckCards([
    'Hog Rider',
    'Earthquake',
    'Firecracker',
    'Knight',
    'Cannon',
    'The Log',
    'Ice Spirit',
    'Skeletons',
  ], 13);

  const poorUnbalancedCards = makeDeckCards([
    'Golem',
    'P.E.K.K.A',
    'Mega Knight',
    'Lava Hound',
    'Three Musketeers',
    'Royal Recruits',
    'Sparky',
    'Barbarian Hut',
  ], 13);

  const liveSynergies: CardSynergyPair[] = [
    {
      cardAKey: 'hogrider',
      cardAEs: 'Montapuercos',
      cardBKey: 'earthquake',
      cardBEs: 'Terremoto',
      pairWinRate: 56.4,
      pairUsageRate: 8.2,
      matches: 85,
    },
  ];

  const goodBreakdown = evaluateDeckComposition(balancedSynergyCards, liveSynergies);
  const badBreakdown = evaluateDeckComposition(poorUnbalancedCards, liveSynergies);

  assert.ok(goodBreakdown.synergyScore > badBreakdown.synergyScore);
  assert.ok(goodBreakdown.elixirCurveScore > badBreakdown.elixirCurveScore);
  assert.ok(goodBreakdown.coverageScore > badBreakdown.coverageScore);

  const goodScore = computeDeckScore({
    strategy: 'equilibrado',
    avgLevelGap: 2,
    maxedCards: 0,
    metaWinRate: 54,
    avgElixir: 2.8,
    cards: balancedSynergyCards,
    metaSynergies: liveSynergies,
    criticalFlaws: 0,
  });

  const badScore = computeDeckScore({
    strategy: 'equilibrado',
    avgLevelGap: 2,
    maxedCards: 0,
    metaWinRate: 54,
    avgElixir: 6.8,
    cards: poorUnbalancedCards,
    metaSynergies: liveSynergies,
    criticalFlaws: 2,
  });

  assert.ok(goodScore > badScore, `Expected ${goodScore} > ${badScore}`);
});

test('computeDeckUpgradeRoadmap prioriza win condition y hechizos con mayor ROI', () => {
  const playerCards: PlayerCard[] = [
    makePlayerCard('Hog Rider', 12),
    makePlayerCard('Earthquake', 12),
    makePlayerCard('Knight', 14),
    makePlayerCard('Firecracker', 14),
    makePlayerCard('Cannon', 15),
    makePlayerCard('The Log', 14),
    makePlayerCard('Ice Spirit', 14),
    makePlayerCard('Skeletons', 15),
  ];

  const deck = makeMetaDeck('hog-eq', [
    'Hog Rider',
    'Earthquake',
    'Knight',
    'Firecracker',
    'Cannon',
    'The Log',
    'Ice Spirit',
    'Skeletons',
  ]);

  const [recommended] = buildOptimalDecks({
    playerCards,
    metaDecks: [deck],
    strategy: 'nivel',
  });

  assert.ok(recommended.upgradeRoadmap.length > 0);
  const topPriority = recommended.upgradeRoadmap[0];
  assert.equal(topPriority.cardNameEs, 'Montapuercos');
  assert.equal(topPriority.priority, 'Alta');
  assert.ok(topPriority.roiScore >= 72);

  const directRoadmap = computeDeckUpgradeRoadmap(recommended.cards);
  assert.equal(directRoadmap[0].cardKey, 'hogrider');
});

test('evaluateCustomDeck evalúa mazos propios de 8 cartas únicas y rechaza incompletos', () => {
  const incomplete = evaluateCustomDeck({
    cardKeys: ['hogrider', 'knight', 'cannon'],
    playerCards: [],
    strategy: 'equilibrado',
  });
  assert.equal(incomplete, null);

  const custom = evaluateCustomDeck({
    cardKeys: ['hogrider', 'firecracker', 'knight', 'cannon', 'earthquake', 'thelog', 'icespirit', 'skeletons'],
    playerCards: [makePlayerCard('Hog Rider', 13), makePlayerCard('Earthquake', 12)],
    strategy: 'equilibrado',
  });

  assert.ok(custom);
  assert.equal(custom.source, 'custom');
  assert.equal(custom.cards.length, 8);
  assert.ok(custom.compositeScore > 0);
  assert.ok(custom.breakdown.matchedSynergies.length > 0);

  const link = buildClashRoyaleDeckLink(custom.cards.map((c) => c.key));
  assert.ok(link?.startsWith('https://link.clashroyale.com/deck/es?deck='));

  const clip = formatDeckForClipboard(custom);
  assert.equal(clip.hasOfficialLink, true);
  assert.ok(clip.text.includes('Montapuercos'));

  const md = buildTacticalReportMarkdown({ deck: custom, accountTag: '#89GULJPGL' });
  assert.ok(md.includes('# Dossier Táctico RoyaleStrat'));
  assert.ok(md.includes('Montapuercos'));
});

test('createDemoWorkspaceData genera datos válidos y completos en español', () => {
  const demo = createDemoWorkspaceData();
  assert.ok(demo.accounts[0].cards.length >= 30);
  assert.ok(demo.accounts[0].battlelog.length >= 15);
  assert.ok(demo.meta.decks.length >= 4);
  assert.ok(demo.mergeTactics.length >= 10);
  assert.equal(demo.customDeckKeys.length, 8);
});

