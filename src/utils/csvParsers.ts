// ./src/utils/csvParsers.ts
import Papa from 'papaparse';
import { getCardMeta, translateGameMode, translateTrait } from '../lib/card-translations';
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

function parseNumber(raw: string, fallback = 0): number {
  if (!raw) return fallback;
  const cleaned = raw.replace(/%/g, '').replace(/,/g, '.').replace(/[^0-9.-]/g, '');
  const n = Number(cleaned);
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

function detectCsvKind(fileName: string, headers: string[]): CsvFileKind | null {
  const lower = fileName.toLowerCase();
  const hSet = new Set(headers.map(normKey));

  if (lower.includes('merge_tactics') || hSet.has('rasgo_1') || hSet.has('trait_1') || hSet.has('rasgo1')) {
    return 'merge_tactics_strategy_summary';
  }
  if (lower.includes('hard_counter') || hSet.has('loss_rate') || hSet.has('tasa_derrota')) {
    return 'player_hard_counters';
  }
  if (
    lower.includes('deck_fit') ||
    hSet.has('brecha_promedio_nivel') ||
    hSet.has('avg_level_gap') ||
    hSet.has('cartas_maxeadas') ||
    hSet.has('maxed_cards')
  ) {
    return 'player_meta_deck_fit';
  }
  if (
    lower.includes('battlelog') ||
    hSet.has('opponent_deck') ||
    hSet.has('mazo_rival') ||
    hSet.has('battle_time')
  ) {
    return 'player_battlelog';
  }
  if (
    lower.includes('meta_top_decks') ||
    lower.includes('top_decks') ||
    hSet.has('deck') ||
    hSet.has('cartas') ||
    hSet.has('mazo') ||
    hSet.has('card_1')
  ) {
    return 'meta_top_decks';
  }
  if (
    lower.includes('meta_cards') ||
    hSet.has('usage_rate') ||
    hSet.has('uso_pct') ||
    hSet.has('use_rate') ||
    hSet.has('win_rate') ||
    hSet.has('winrate')
  ) {
    return 'meta_cards_analysis';
  }

  return null;
}

function deriveSynergiesFromDecks(decks: MetaDeck[]): CardSynergyPair[] {
  const pairMap = new Map<string, { aKey: string; aEs: string; bKey: string; bEs: string; weightedWr: number; usage: number; matches: number }>();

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
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
  });

  const headers = parsed.meta.fields || [];
  const rows = parsed.data.map(normalizeRow).filter((r) => Object.values(r).some((v) => v !== ''));

  if (rows.length === 0) {
    throw new Error(`El archivo "${file.name}" no contiene filas válidas.`);
  }

  const kind = detectCsvKind(file.name, headers);
  if (!kind) {
    throw new Error(
      `No se reconoció el esquema de "${file.name}". Usa archivos como meta_cards_analysis.csv, meta_top_decks.csv, player_*_battlelog.csv, player_*_hard_counters.csv, player_*_meta_deck_fit.csv o merge_tactics_strategy_summary.csv.`
    );
  }

  const detectedAccountTag = extractTagFromFilename(file.name);

  if (kind === 'meta_cards_analysis') {
    const metaCards: MetaCardStat[] = rows
      .map((row) => {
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
      fileName: file.name,
      rowCount: metaCards.length,
      metaCards,
    };
  }

  if (kind === 'meta_top_decks') {
    const metaDecks: MetaDeck[] = rows
      .map((row, idx) => {
        const rawCards = extractCardsFromRow(
          row,
          ['cards', 'deck', 'cartas', 'mazo', 'deck_cards', 'card_list'],
          ['card', 'carta', 'c']
        );
        if (rawCards.length < 4) return null;
        const cardObjs = rawCards.slice(0, 8).map((c) => {
          const meta = getCardMeta(c);
          return {
            key: meta.key,
            nameEs: meta.nameEs,
            elixir: meta.elixir,
            rarity: meta.rarity,
          };
        });
        const avgElixirRaw = parseNumber(pick(row, ['avg_elixir', 'coste_medio_elixir', 'elixir_medio', 'elixir']), 0);
        const avgElixir =
          avgElixirRaw > 0
            ? Number(avgElixirRaw.toFixed(1))
            : Number((cardObjs.reduce((s, c) => s + c.elixir, 0) / cardObjs.length).toFixed(1));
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

    return {
      kind,
      fileName: file.name,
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
      fileName: file.name,
      rowCount: battlelog.length,
      detectedAccountTag,
      battlelog,
    };
  }

  if (kind === 'player_hard_counters') {
    const hardCounters: HardCounterEntry[] = rows
      .map((row) => {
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
      fileName: file.name,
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
        if (rawCards.length < 4) return null;
        const metas = rawCards.slice(0, 8).map((c) => getCardMeta(c));
        const avgElixirRaw = parseNumber(pick(row, ['coste_medio_elixir', 'avg_elixir', 'elixir_medio']), 0);
        const avgElixir =
          avgElixirRaw > 0
            ? Number(avgElixirRaw.toFixed(1))
            : Number((metas.reduce((s, m) => s + m.elixir, 0) / metas.length).toFixed(1));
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

    return {
      kind,
      fileName: file.name,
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
    fileName: file.name,
    rowCount: mergeTactics.length,
    mergeTactics,
  };
}
