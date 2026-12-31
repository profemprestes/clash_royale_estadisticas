// ./tests/aiFallback.test.ts
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { createApiApp, runTacticalDeckAnalysis } from '../server.ts';
import { getCardMeta } from '../src/lib/card-translations.ts';
import { generateDeterministicDeckTacticalAnalysis } from '../src/lib/deck-optimizer.ts';
import type { DeckRecommendationCard, DeckTacticalAnalysis } from '../src/utils/types.ts';

function buildSampleDeck(): DeckRecommendationCard[] {
  const names = [
    'Hog Rider',
    'Musketeer',
    'Ice Golem',
    'Cannon',
    'Skeletons',
    'Ice Spirit',
    'Fireball',
    'The Log',
  ];
  return names.map((name, idx) => {
    const m = getCardMeta(name);
    const level = idx < 2 ? 12 : 14;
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
      evolutionLevel: idx === 4 ? 1 : 0,
      roles: m.roles,
    };
  });
}

function assertValidContract(analysis: DeckTacticalAnalysis) {
  assert.ok(analysis.source === 'gemini' || analysis.source === 'deterministic');
  assert.ok(Array.isArray(analysis.fortalezas) && analysis.fortalezas.length > 0);
  assert.ok(Array.isArray(analysis.debilidades) && analysis.debilidades.length > 0);
  assert.equal(typeof analysis.planFases.apertura1x, 'string');
  assert.ok(analysis.planFases.apertura1x.length > 10);
  assert.equal(typeof analysis.planFases.defensaContraataque, 'string');
  assert.equal(typeof analysis.planFases.presion2x, 'string');
  assert.ok(Array.isArray(analysis.matchups.favorables));
  assert.ok(Array.isArray(analysis.matchups.desfavorables));
  assert.ok(Array.isArray(analysis.prioridadMejoras) && analysis.prioridadMejoras.length > 0);
  for (const item of analysis.prioridadMejoras) {
    assert.equal(typeof item.carta, 'string');
    assert.equal(typeof item.motivo, 'string');
    assert.equal(typeof item.roi, 'number');
    assert.ok(item.roi >= 1 && item.roi <= 100);
  }
}

test('generateDeterministicDeckTacticalAnalysis cumple exactamente el contrato DeckTacticalAnalysis', () => {
  const analysis = generateDeterministicDeckTacticalAnalysis({
    deckNameEs: 'Montapuercos 2.6',
    cards: buildSampleDeck(),
    metaWinRate: 53.5,
  });

  assert.equal(analysis.source, 'deterministic');
  assertValidContract(analysis);
  assert.equal(analysis.prioridadMejoras[0].carta, 'Montapuercos');
});

test('runTacticalDeckAnalysis degrada a deterministic cuando falta GEMINI_API_KEY', async () => {
  const result = await runTacticalDeckAnalysis(
    {
      deckNameEs: 'Montapuercos 2.6',
      cards: buildSampleDeck(),
      metaWinRate: 53.5,
    },
    { apiKey: '' }
  );

  assert.equal(result.source, 'deterministic');
  assertValidContract(result);
});

test('runTacticalDeckAnalysis degrada a deterministic ante errores 429, 503 o timeout sin exponer secretos', async () => {
  const fakeSecret = 'SUPER_SECRET_TOKEN_XYZ_999';
  const result429 = await runTacticalDeckAnalysis(
    {
      deckNameEs: 'Montapuercos 2.6',
      cards: buildSampleDeck(),
    },
    {
      apiKey: fakeSecret,
      invokeGemini: async () => {
        throw new Error(`429 RESOURCE_EXHAUSTED for key ${fakeSecret}`);
      },
    }
  );

  assert.equal(result429.source, 'deterministic');
  assertValidContract(result429);
  assert.ok(!JSON.stringify(result429).includes(fakeSecret));

  const resultTimeout = await runTacticalDeckAnalysis(
    {
      deckNameEs: 'Montapuercos 2.6',
      cards: buildSampleDeck(),
    },
    {
      apiKey: fakeSecret,
      timeoutMs: 25,
      invokeGemini: async () =>
        new Promise((resolve) => {
          setTimeout(() => resolve('{}'), 250);
        }),
    }
  );

  assert.equal(resultTimeout.source, 'deterministic');
  assertValidContract(resultTimeout);
});

test('POST /api/ai/analyze-deck responde HTTP 200 con fallback determinista ante fallo 503 y HTTP 400 con <8 cartas', async () => {
  const app = createApiApp({
    apiKey: 'DUMMY_KEY',
    invokeGemini: async () => {
      throw new Error('503 Service Unavailable');
    },
  });

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Fallo 503 => HTTP 200 con source: 'deterministic'
    const okRes = await fetch(`${baseUrl}/api/ai/analyze-deck`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deckNameEs: 'Montapuercos 2.6',
        cards: buildSampleDeck(),
        metaWinRate: 53.5,
      }),
    });
    assert.equal(okRes.status, 200);
    const body = (await okRes.json()) as DeckTacticalAnalysis;
    assert.equal(body.source, 'deterministic');
    assertValidContract(body);

    // 2. Mazo inválido (<8 cartas) => HTTP 400
    const badRes = await fetch(`${baseUrl}/api/ai/analyze-deck`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deckNameEs: 'Incompleto',
        cards: buildSampleDeck().slice(0, 5),
      }),
    });
    assert.equal(badRes.status, 400);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
