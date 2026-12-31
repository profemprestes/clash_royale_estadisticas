// ./tests/csvParsers.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectCsvKind,
  parseNumber,
  parseRoyaleCsvText,
} from '../src/utils/csvParsers.ts';

test('parseNumber distingue correctamente separadores de miles y decimales', () => {
  assert.equal(parseNumber('1,250'), 1250);
  assert.equal(parseNumber('12,500'), 12500);
  assert.equal(parseNumber('1,234,567'), 1234567);
  assert.equal(parseNumber('1.250,5'), 1250.5);
  assert.equal(parseNumber('1,250.5'), 1250.5);
  assert.equal(parseNumber('54,2%'), 54.2);
  assert.equal(parseNumber('0,542'), 0.542);
  assert.equal(parseNumber('-1,250'), -1250);
  assert.equal(parseNumber('1.234.567'), 1234567);
  assert.equal(parseNumber('', 77), 77);
  assert.equal(parseNumber('N/A', 42), 42);
});

test('detectCsvKind no clasifica meta_cards_analysis erróneamente como meta_top_decks', () => {
  assert.equal(
    detectCsvKind('meta_cards_analysis.csv', ['card', 'usage_rate', 'win_rate', 'matches']),
    'meta_cards_analysis'
  );
  assert.equal(
    detectCsvKind('export_generico.csv', ['card_name', 'uso_pct', 'winrate_pct', 'partidas']),
    'meta_cards_analysis'
  );
  assert.equal(
    detectCsvKind('export_generico.csv', ['carta', 'usage_pct', 'win_rate', 'elixir']),
    'meta_cards_analysis'
  );
  assert.equal(
    detectCsvKind('export_generico.csv', ['deck_name', 'cards', 'win_rate', 'usage_rate']),
    'meta_top_decks'
  );
  assert.equal(
    detectCsvKind('meta_top_decks.csv', ['card_1', 'card_2', 'win_rate']),
    'meta_top_decks'
  );
});

test('parseRoyaleCsvText exige exactamente 8 cartas válidas y únicas al parsear mazos', () => {
  const validAndInvalidCsv = [
    'deck_name,cards,win_rate,usage_rate,matches',
    '"Hog 2.6","Hog Rider|Musketeer|Ice Golem|Cannon|Skeletons|Ice Spirit|Fireball|The Log","54,2%","3,4%","1,250"',
    '"Mazo Incompleto","Hog Rider|Musketeer|Ice Golem|Cannon|Skeletons|Ice Spirit|Fireball","60,0%","1,0%","500"',
    '"Mazo Con Duplicado","Hog Rider|Hog Rider|Ice Golem|Cannon|Skeletons|Ice Spirit|Fireball|The Log","58,0%","1,0%","500"',
    '"Mazo Con 9 Cartas","Hog Rider|Musketeer|Ice Golem|Cannon|Skeletons|Ice Spirit|Fireball|The Log|Knight","55,0%","1,0%","500"',
  ].join('\n');

  const payload = parseRoyaleCsvText(validAndInvalidCsv, 'meta_top_decks.csv');
  assert.equal(payload.kind, 'meta_top_decks');
  assert.equal(payload.metaDecks?.length, 1);

  const deck = payload.metaDecks![0];
  assert.equal(deck.cards.length, 8);
  assert.equal(deck.winRate, 54.2);
  assert.equal(deck.usageRate, 3.4);
  assert.equal(deck.matches, 1250);
  assert.ok(deck.cards.some((c) => c.nameEs === 'Montapuercos'));
  assert.ok(deck.cards.some((c) => c.nameEs === 'El Tronco'));
});

test('parseRoyaleCsvText rechaza archivos de mazos donde ninguna fila tiene 8 cartas válidas', () => {
  const invalidOnlyCsv = [
    'deck_name,cards,win_rate',
    '"Solo 6 cartas","Hog Rider|Musketeer|Cannon|Skeletons|Fireball|The Log","52,5%"',
  ].join('\n');

  assert.throws(
    () => parseRoyaleCsvText(invalidOnlyCsv, 'meta_top_decks.csv'),
    /exactamente 8 cartas únicas/i
  );
});

test('parseRoyaleCsvText parsea meta_cards_analysis con números europeos y traducciones al español', () => {
  const cardsCsv = [
    'card,usage_rate,win_rate,matches',
    'Knight,"21,5%","53,8%","1.250"',
    'Firecracker,"18,2%","51,4%","1,450"',
  ].join('\n');

  const payload = parseRoyaleCsvText(cardsCsv, 'meta_cards_analysis.csv');
  assert.equal(payload.kind, 'meta_cards_analysis');
  assert.equal(payload.metaCards?.length, 2);
  assert.equal(payload.metaCards![0].nameEs, 'Caballero');
  assert.equal(payload.metaCards![0].usageRate, 21.5);
  assert.equal(payload.metaCards![0].winRate, 53.8);
  assert.equal(payload.metaCards![1].nameEs, 'Lanzafuegos');
  assert.equal(payload.metaCards![1].matches, 1450);
});
