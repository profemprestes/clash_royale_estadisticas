// ./src/utils/csvParsers.ts
import Papa from 'papaparse';
import { getCardMeta, normalizeCardKey, translateGameMode, translateTrait } from '../lib/card-translations';
import type {
  BattleRecord,
  CardSynergyPair,
  CsvDeckFitRow,
  CsvFileKind,
  HardCounterEntry,
  MergeTacticsUnit,
  MetaCardStat,
  MetaDeck,
} from './types';

const MAX_CSV_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ParsedCsvPayload {
  kind: CsvFileKind;
  fileName: string;
  rowCount: number;
  detectedAccountTag?: string;
  metaCards?: MetaCardStat[];
  metaDecks?: MetaDeck[];
  metaSynergies?: CardSynergyPair[];
  battlelog?: BattleRecord[];
  hardCounters?: HardCounterEntry[];
  metaDeckFit?: CsvDeckFitRow[];
  mergeTactics?: MergeTacticsUnit[];
}

function normKey(key: string): string {
  return key
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function normalizeRow(raw: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    const nk = normKey(k);
    if (!nk) continue;
    out[nk] = v === null || v === undefined ? '' : String(v).trim();
  }
  return out;
}

function pick(row: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== '') return row[k];
  }
  return '';
}

/**
 * Parseo numérico robusto con soporte para separadores de miles y decimales
 * en formato inglés ("1,234.56", "12,500") y europeo ("1.234,56", "54,2").
 */
export function parseNumber(raw: string, fallback = 0): number {
  if (!raw) return fallback;
  // Conservar solo dígitos, signos y separadores . ,
  let s = raw.replace(/\s+/g, '').replace(/%/g, '').replace(/[^0-9.,-]/g, '');
  if (!s || s === '-' || s === '.' || s === ',') return fallback;

  const hasDot = s.includes('.');
  const hasComma = s.includes(',');

  if (hasDot && hasComma) {
    // El último separador es el decimal; el otro es separador de miles
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Formato europeo: 1.250,5
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // Formato anglosajón: 1,250.5
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    const commaParts = s.split(',');
    if (commaParts.length > 2) {
      // Múltiples comas => separadores de miles (ej. 1,234,567)
      s = s.replace(/,/g, '');
    } else {
      const [intPart, fracPart] = commaParts;
      const absInt = intPart.replace(/^-/, '');
      // Agrupación anglosajona de millar (1..3 dígitos antes de la coma y exactamente 3 después, ej. "1,250" o "12,500")
      if (fracPart.length === 3 && absInt.length >= 1 && absInt.length <= 3 && absInt !== '0') {
        s = `${intPart}${fracPart}`;
      } else {
        // Decimal europeo (ej. "54,2", "0,542", "1234,567")
        s = `${intPart}.${fracPart}`;
      }
    }
  } else if (hasDot) {
    const dotParts = s.split('.');
    if (dotParts.length > 2) {
      // Múltiples puntos => separadores de miles europeos (ej. 1.234.567)
      s = s.replace(/\./g, '');
    }
  }

  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
}

function parsePercent(raw: string, fallback = 0): number {
  if (!raw) return fallback;
  const hasPct = raw.includes('%');
  const num = parseNumber(raw, fallback);
  if (!hasPct && num > 0 && num <= 1) {
    return Number((num * 100).toFixed(1));
  }
  return Number(num.toFixed(1));
}

function splitCardList(raw: string): string[] {
  if (!raw) return [];
  const stripped = raw.replace(/^\[|\]$/g, '').replace(/['"]/g, '');
  const delimiter = stripped.includes('|') ? '|' : stripped.includes(';') ? ';' : ',';
  return stripped
    .split(delimiter)
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractCardsFromRow(row: Record<string, string>, listKeys: string[], prefixKeys: string[]): string[] {
  const direct = pick(row, listKeys);
  if (direct) {
    const items = splitCardList(direct);
    if (items.length > 0) return items;
  }
  const collected: string[] = [];
  for (let i = 1; i <= 8; i++) {
    for (const prefix of prefixKeys) {
      const val = row[`${prefix}${i}`] || row[`${prefix}_${i}`];
      if (val) {
        collected.push(val);
        break;
      }
    }
  }
  return collected;
}

export function extractTagFromFilename(fileName: string): string | undefined {
  const match = fileName.match(/player_#?([0-9A-Za-z]{3,15})_/i);
  if (match && match[1]) {
    return `#${match[1].toUpperCase()}`;
  }
  return undefined;
}

/**
 * Autodetección precisa por nombre de archivo y encabezados, evitando falsos positivos
 * entre `meta_cards_analysis.csv` (carta única) y `meta_top_decks.csv` (mazo de 8 cartas).
 */
export function detectCsvKind(fileName: string, headers: string[]): CsvFileKind | null {
  const lower = fileName.toLowerCase();
  const hSet = new Set(headers.map(normKey));

  // 1. Coincidencias explícitas por nombre de archivo (máxima prioridad)
  if (lower.includes('merge_tactics')) return 'merge_tactics_strategy_summary';
  if (lower.includes('hard_counter')) return 'player_hard_counters';
  if (lower.includes('deck_fit')) return 'player_meta_deck_fit';
  if (lower.includes('battlelog')) return 'player_battlelog';
  if (lower.includes('meta_cards') || lower.includes('cards_analysis')) return 'meta_cards_analysis';
  if (lower.includes('meta_top_decks') || lower.includes('top_decks')) return 'meta_top_decks';

  // 2. Coincidencias por firma de columnas
  if (hSet.has('rasgo_1') || hSet.has('trait_1') || hSet.has('rasgo1') || (hSet.has('tier') && hSet.has('coste_elixir'))) {
    return 'merge_tactics_strategy_summary';
  }
  if (hSet.has('loss_rate') || hSet.has('tasa_derrota') || (hSet.has('opponent_card') && hSet.has('losses'))) {
    return 'player_hard_counters';
  }
  if (
    hSet.has('brecha_promedio_nivel') ||
    hSet.has('avg_level_gap') ||
    hSet.has('cartas_maxeadas') ||
    hSet.has('maxed_cards') ||
    hSet.has('fit_score')
  ) {
    return 'player_meta_deck_fit';
  }
  if (
    hSet.has('opponent_deck') ||
    hSet.has('mazo_rival') ||
    hSet.has('battle_time') ||
    (hSet.has('player_crowns') && hSet.has('opponent_crowns'))
  ) {
    return 'player_battlelog';
  }

  // Distinguir claramente mazo completo (lista de 8 cartas) vs análisis por carta individual
  const hasDeckListCol =
    hSet.has('deck') ||
    hSet.has('cards') ||
    hSet.has('cartas') ||
    hSet.has('mazo') ||
    hSet.has('deck_cards') ||
    hSet.has('card_list') ||
    (hSet.has('card_1') && hSet.has('card_2')) ||
    (hSet.has('carta_1') && hSet.has('carta_2'));

  const hasSingleCardCol =
    hSet.has('card') || hSet.has('card_name') || hSet.has('carta') || hSet.has('nombre') || hSet.has('name');

  const hasMetaMetrics =
    hSet.has('usage_rate') ||
    hSet.has('usage_pct') ||
    hSet.has('uso_pct') ||
    hSet.has('use_rate') ||
    hSet.has('win_rate') ||
    hSet.has('winrate') ||
    hSet.has('winrate_pct');

  // Priorizar análisis por carta cuando hay columna de carta individual sin lista de mazo
  if (hasSingleCardCol && hasMetaMetrics && !hasDeckListCol) {
    return 'meta_cards_analysis';
  }
  if (hasDeckListCol) {
    return 'meta_top_decks';
  }
  if (hasSingleCardCol && hasMetaMetrics) {
    return 'meta_cards_analysis';
  }

  return null;
}

function deriveSynergiesFromDecks(decks: MetaDeck[]): CardSynergyPair[] {
  const pairMap = new Map<
    string,
    { aKey: string; aEs: string; bKey: string; bEs: string; weightedWr: number; usage: number; matches: number }
  >();

  for (const deck of decks) {
    const cards = deck.cards;
    const weight = Math.max(1, deck.matches);
    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) {
        const [first, second] = cards[i].key < cards[j].key ? [cards[i], cards[j]] : [cards[j], cards[i]];
        const pk = `${first.key}|${second.key}`;
        const cur = pairMap.get(pk) || {
          aKey: first.key,
          aEs: first.nameEs,
          bKey: second.key,
          bEs: second.nameEs,
          weightedWr: 0,
          usage: 0,
          matches: 0,
        };
        cur.weightedWr += deck.winRate * weight;
        cur.usage += deck.usageRate;
        cur.matches += weight;
        pairMap.set(pk, cur);
      }
    }
  }

  return Array.from(pairMap.values())
    .map((item) => ({
      cardAKey: item.aKey,
      cardAEs: item.aEs,
      cardBKey: item.bKey,
      cardBEs: item.bEs,
      pairWinRate: Number((item.weightedWr / Math.max(1, item.matches)).toFixed(1)),
      pairUsageRate: Number(Math.min(100, item.usage).toFixed(1)),
      matches: item.matches,
    }))
    .sort((a, b) => {
      if (b.pairWinRate !== a.pairWinRate) return b.pairWinRate - a.pairWinRate;
      return b.matches - a.matches;
    })
    .slice(0, 20);
}

function parseTier(raw: string): MergeTacticsUnit['tier'] {
  const up = raw.trim().toUpperCase();
  if (up.startsWith('S')) return 'S';
  if (up.startsWith('A')) return 'A';
  if (up.startsWith('B')) return 'B';
  return 'C';
}

export async function parseRoyaleCsvFile(file: File): Promise<ParsedCsvPayload> {
  if (file.size > MAX_CSV_BYTES) {
    throw new Error(`El archivo "${file.name}" supera el límite de 10 MB.`);
  }

  const text = await file.text();
  return parseRoyaleCsvText(text, file.name);
}

export function parseRoyaleCsvText(text: string, fileName: string): ParsedCsvPayload {
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
  });

  const headers = parsed.meta.fields || [];
  const rows = parsed.data.map(normalizeRow).filter((r) => Object.values(r).some((v) => v !== ''));

  if (rows.length === 0) {
    throw new Error(`El archivo "${fileName}" no contiene filas válidas.`);
  }

  const kind = detectCsvKind(fileName, headers);
  if (!kind) {
    throw new Error(
      `No se reconoció el esquema de "${fileName}". Usa archivos como meta_cards_analysis.csv, meta_top_decks.csv, player_*_battlelog.csv, player_*_hard_counters.csv, player_*_meta_deck_fit.csv o merge_tactics_strategy_summary.csv.`
    );
  }

  const detectedAccountTag = extractTagFromFilename(fileName);

  if (kind === 'meta_cards_analysis') {
    const metaCards: MetaCardStat[] = rows
      .map<MetaCardStat | null>((row) => {
        const rawCard = pick(row, ['card', 'card_name', 'carta', 'nombre', 'name']);
        if (!rawCard) return null;
        const meta = getCardMeta(rawCard);
        const usageRate = parsePercent(
          pick(row, ['usage_rate', 'usage_pct', 'uso_pct', 'uso', 'use_rate', 'pick_rate', 'usage'])
        );
        const winRate = parsePercent(
          pick(row, ['win_rate', 'winrate_pct', 'winrate', 'wr', 'tasa_victoria', 'victoria_pct']),
          50
        );
        const matches = Math.round(
          parseNumber(pick(row, ['matches', 'partidas', 'games', 'appearances', 'count', 'muestras']), 10)
        );
        const elixirVal = parseNumber(pick(row, ['elixir', 'coste_elixir', 'elixir_cost']), meta.elixir);
        return {
          cardKey: meta.key,
          nameEs: meta.nameEs,
          usageRate,
          winRate,
          matches,
          elixir: elixirVal || meta.elixir,
          rarity: meta.rarity,
          category: meta.category,
        };
      })
      .filter((item): item is MetaCardStat => item !== null)
      .sort((a, b) => b.usageRate - a.usageRate);

    return {
      kind,
      fileName,
      rowCount: metaCards.length,
      metaCards,
    };
  }

  if (kind === 'meta_top_decks') {
    const metaDecks: MetaDeck[] = rows
      .map<MetaDeck | null>((row, idx) => {
        const rawCards = extractCardsFromRow(
          row,
          ['cards', 'deck', 'cartas', 'mazo', 'deck_cards', 'card_list'],
          ['card', 'carta', 'c']
        );
        // Validación estricta: exactamente 8 cartas válidas y únicas
        const validTokens = rawCards.filter((c) => normalizeCardKey(c).length > 0);
        if (rawCards.length !== 8 || validTokens.length !== 8) return null;

        const uniqueMetas = Array.from(
          new Map(
            validTokens.map((c) => {
              const m = getCardMeta(c);
              return [m.key, m] as const;
            })
          ).values()
        );
        if (uniqueMetas.length !== 8) return null;

        const cardObjs = uniqueMetas.map((meta) => ({
          key: meta.key,
          nameEs: meta.nameEs,
          elixir: meta.elixir,
          rarity: meta.rarity,
        }));
        const avgElixirRaw = parseNumber(pick(row, ['avg_elixir', 'coste_medio_elixir', 'elixir_medio', 'elixir']), 0);
        const avgElixir =
          avgElixirRaw > 0
            ? Number(avgElixirRaw.toFixed(1))
            : Number((cardObjs.reduce((s, c) => s + c.elixir, 0) / 8).toFixed(1));
        const winRate = parsePercent(
          pick(row, ['win_rate', 'winrate', 'winrate_meta', 'winrate_pct', 'wr', 'tasa_victoria']),
          52
        );
        const usageRate = parsePercent(
          pick(row, ['usage_rate', 'uso_meta', 'uso_pct', 'uso', 'use_rate', 'pick_rate']),
          2.0
        );
        const matches = Math.round(parseNumber(pick(row, ['matches', 'partidas', 'games', 'count']), 25));
        const explicitName = pick(row, ['deck_name', 'nombre_mazo', 'archetype', 'arquetipo', 'name']);
        const winCon = cardObjs.find((c) => getCardMeta(c.key).roles.includes('win_condition'));
        const nameEs = explicitName || (winCon ? `Mazo de ${winCon.nameEs}` : `${cardObjs[0].nameEs} · ${cardObjs[1].nameEs}`);
        const archetypeEs =
          pick(row, ['archetype', 'arquetipo']) ||
          (avgElixir <= 3.1 ? 'Ciclo Rápido' : avgElixir >= 3.9 ? 'Beatdown Pesado' : 'Control Meta');

        return {
          id: `csv-deck-${idx}-${cardObjs.map((c) => c.key).slice(0, 3).join('-')}`,
          nameEs,
          archetypeEs,
          cards: cardObjs,
          avgElixir,
          winRate,
          usageRate,
          matches,
        };
      })
      .filter((d): d is MetaDeck => d !== null)
      .sort((a, b) => b.winRate - a.winRate);

    if (metaDecks.length === 0) {
      throw new Error(`"${fileName}" no contiene mazos válidos con exactamente 8 cartas únicas.`);
    }

    return {
      kind,
      fileName,
      rowCount: metaDecks.length,
      metaDecks,
      metaSynergies: deriveSynergiesFromDecks(metaDecks),
    };
  }

  if (kind === 'player_battlelog') {
    const battlelog: BattleRecord[] = rows.map((row, idx) => {
      const pCrowns = Math.round(parseNumber(pick(row, ['player_crowns', 'team_crowns', 'coronas', 'my_crowns']), 0));
      const oCrowns = Math.round(parseNumber(pick(row, ['opponent_crowns', 'opp_crowns', 'coronas_rival']), 0));
      const rawRes = pick(row, ['result', 'resultado', 'outcome', 'win', 'won']).toLowerCase();

      let result: BattleRecord['result'] = 'empate';
      if (['win', 'won', 'victoria', 'true', '1', 'w'].includes(rawRes)) {
        result = 'victoria';
      } else if (['loss', 'lose', 'lost', 'derrota', 'false', '0', 'l'].includes(rawRes)) {
        result = 'derrota';
      } else if (pCrowns !== oCrowns) {
        result = pCrowns > oCrowns ? 'victoria' : 'derrota';
      }

      const playerRaw = extractCardsFromRow(
        row,
        ['player_deck', 'my_deck', 'team_deck', 'mazo_jugador', 'player_cards'],
        ['player_card', 'p_card']
      );
      const oppRaw = extractCardsFromRow(
        row,
        ['opponent_deck', 'opp_deck', 'mazo_rival', 'opponent_cards', 'rival_deck'],
        ['opponent_card', 'opp_card']
      );

      const playerDeckEs = playerRaw.map((c) => getCardMeta(c).nameEs);
      const opponentDeckEs = oppRaw.map((c) => getCardMeta(c).nameEs);
      const opponentDeckKeys = oppRaw.map((c) => getCardMeta(c).key);
      const trophyChangeRaw = pick(row, ['trophy_change', 'cambio_copas', 'trophies_delta']);

      return {
        id: `csv-battle-${idx}`,
        battleTime: pick(row, ['battle_time', 'timestamp', 'fecha', 'date']) || new Date().toISOString(),
        gameModeEs: translateGameMode(pick(row, ['game_mode', 'mode', 'modo', 'type'])),
        result,
        playerCrowns: pCrowns,
        opponentCrowns: oCrowns,
        trophyChange: trophyChangeRaw !== '' ? Math.round(parseNumber(trophyChangeRaw, 0)) : undefined,
        playerDeckEs,
        opponentDeckEs,
        opponentDeckKeys,
        opponentName: pick(row, ['opponent_name', 'rival', 'opponent']) || undefined,
      };
    });

    return {
      kind,
      fileName,
      rowCount: battlelog.length,
      detectedAccountTag,
      battlelog,
    };
  }

  if (kind === 'player_hard_counters') {
    const hardCounters: HardCounterEntry[] = rows
      .map<HardCounterEntry | null>((row) => {
        const rawCard = pick(row, ['card', 'opponent_card', 'carta', 'carta_rival', 'card_name', 'name']);
        if (!rawCard) return null;
        const meta = getCardMeta(rawCard);
        const matches = Math.round(parseNumber(pick(row, ['matches', 'partidas', 'games', 'count', 'total']), 3));
        const lossesRaw = pick(row, ['losses', 'derrotas', 'defeats']);
        const winsRaw = pick(row, ['wins', 'victorias']);
        const lossRateRaw = pick(row, ['loss_rate', 'tasa_derrota', 'loss_pct', 'derrota_pct']);
        const winRateRaw = pick(row, ['win_rate', 'winrate', 'tasa_victoria']);

        let lossRate = lossRateRaw ? parsePercent(lossRateRaw, 50) : 0;
        let losses = lossesRaw ? Math.round(parseNumber(lossesRaw, 0)) : 0;
        let wins = winsRaw ? Math.round(parseNumber(winsRaw, 0)) : 0;

        if (!lossRateRaw && matches > 0) {
          if (lossesRaw) {
            lossRate = Number(((losses / matches) * 100).toFixed(1));
          } else if (winRateRaw) {
            lossRate = Number((100 - parsePercent(winRateRaw, 50)).toFixed(1));
          }
        }
        if (!lossesRaw && matches > 0) {
          losses = Math.round((lossRate / 100) * matches);
        }
        if (!winsRaw && matches > 0) {
          wins = Math.max(0, matches - losses);
        }

        return {
          cardKey: meta.key,
          cardNameEs: meta.nameEs,
          matches,
          losses,
          wins,
          lossRate,
          winRate: Number(Math.max(0, 100 - lossRate).toFixed(1)),
          elixir: meta.elixir,
          rarity: meta.rarity,
        };
      })
      .filter((entry): entry is HardCounterEntry => entry !== null && entry.matches >= 3)
      .sort((a, b) => b.lossRate - a.lossRate);

    return {
      kind,
      fileName,
      rowCount: hardCounters.length,
      detectedAccountTag,
      hardCounters,
    };
  }

  if (kind === 'player_meta_deck_fit') {
    const metaDeckFit: CsvDeckFitRow[] = rows
      .map<CsvDeckFitRow | null>((row, idx) => {
        const rawCards = extractCardsFromRow(
          row,
          ['cards', 'deck', 'cartas', 'mazo', 'deck_cards'],
          ['card', 'carta', 'c']
        );
        const validTokens = rawCards.filter((c) => normalizeCardKey(c).length > 0);
        if (rawCards.length !== 8 || validTokens.length !== 8) return null;

        const metas = Array.from(
          new Map(
            validTokens.map((c) => {
              const m = getCardMeta(c);
              return [m.key, m] as const;
            })
          ).values()
        );
        // Validación estricta de 8 cartas únicas
        if (metas.length !== 8) return null;

        const avgElixirRaw = parseNumber(pick(row, ['coste_medio_elixir', 'avg_elixir', 'elixir_medio']), 0);
        const avgElixir =
          avgElixirRaw > 0
            ? Number(avgElixirRaw.toFixed(1))
            : Number((metas.reduce((s, m) => s + m.elixir, 0) / 8).toFixed(1));
        const avgLevelGap = Number(
          parseNumber(pick(row, ['brecha_promedio_nivel', 'avg_level_gap', 'level_gap', 'brecha_nivel']), 1.0).toFixed(2)
        );
        const maxedCards = Math.round(
          parseNumber(pick(row, ['cartas_maxeadas', 'maxed_cards', 'max_cards']), 0)
        );
        const metaWinRate = parsePercent(
          pick(row, ['winrate_meta', 'meta_winrate', 'win_rate', 'winrate', 'wr']),
          53
        );
        const metaUsageRate = parsePercent(
          pick(row, ['uso_meta', 'usage_rate', 'uso_pct', 'uso']),
          2.1
        );
        const fitScoreRaw = pick(row, ['fit_score', 'score', 'puntaje']);
        const winCon = metas.find((m) => m.roles.includes('win_condition'));
        const explicitName = pick(row, ['deck_name', 'nombre_mazo', 'archetype', 'arquetipo', 'name']);

        return {
          deckId: `csv-fit-${idx}`,
          deckNameEs: explicitName || (winCon ? `Mazo de ${winCon.nameEs}` : `${metas[0].nameEs} · ${metas[1].nameEs}`),
          cardsEs: metas.map((m) => m.nameEs),
          cardKeys: metas.map((m) => m.key),
          avgLevelGap,
          maxedCards,
          avgElixir,
          metaWinRate,
          metaUsageRate,
          fitScore: fitScoreRaw ? parseNumber(fitScoreRaw) : undefined,
        };
      })
      .filter((row): row is CsvDeckFitRow => row !== null);

    if (metaDeckFit.length === 0) {
      throw new Error(`"${fileName}" no contiene mazos válidos con exactamente 8 cartas únicas.`);
    }

    return {
      kind,
      fileName,
      rowCount: metaDeckFit.length,
      detectedAccountTag,
      metaDeckFit,
    };
  }

  // merge_tactics_strategy_summary
  const mergeTactics: MergeTacticsUnit[] = rows
    .map<MergeTacticsUnit | null>((row, idx) => {
      const rawName = pick(row, ['unit', 'unidad', 'card', 'carta', 'name', 'nombre', 'tropa']);
      if (!rawName) return null;
      const meta = getCardMeta(rawName);
      const tier = parseTier(pick(row, ['tier', 'rango', 'clasificacion']) || 'B');
      const rasgo1 = translateTrait(pick(row, ['rasgo_1', 'rasgo1', 'trait_1', 'trait1', 'synergy_1']));
      const rasgo2 = translateTrait(pick(row, ['rasgo_2', 'rasgo2', 'trait_2', 'trait2', 'synergy_2']));
      const costeElixir = Math.round(
        parseNumber(pick(row, ['coste_elixir', 'elixir_cost', 'coste', 'elixir', 'cost']), meta.elixir)
      );
      const winRateRaw = pick(row, ['win_rate', 'winrate', 'tasa_victoria', 'wr']);
      const pickRateRaw = pick(row, ['pick_rate', 'usage_rate', 'uso_pct', 'uso']);
      const avgPlacementRaw = pick(row, ['avg_placement', 'posicion_media', 'placement']);

      return {
        id: `merge-${idx}-${meta.key}`,
        nameEs: meta.nameEs,
        tier,
        rasgo1,
        rasgo2,
        costeElixir: Math.max(1, costeElixir),
        winRate: winRateRaw ? parsePercent(winRateRaw) : undefined,
        pickRate: pickRateRaw ? parsePercent(pickRateRaw) : undefined,
        avgPlacement: avgPlacementRaw ? Number(parseNumber(avgPlacementRaw).toFixed(2)) : undefined,
        roleEs: pick(row, ['role', 'rol', 'funcion']) || undefined,
        notesEs: pick(row, ['notes', 'notas', 'estrategia', 'strategy', 'resumen', 'tip']) || undefined,
      };
    })
    .filter((u): u is MergeTacticsUnit => u !== null);

  return {
    kind: 'merge_tactics_strategy_summary',
    fileName,
    rowCount: mergeTactics.length,
    mergeTactics,
  };
}
