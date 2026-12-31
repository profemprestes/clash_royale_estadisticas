// ./server.ts
import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getCardMeta,
  toStandardCardLevel,
  translateArena,
  translateChest,
  translateGameMode,
  translateRarity,
} from './src/lib/card-translations.ts';
import {
  computeDeckUpgradeRoadmap,
  computeHardCountersFromBattles,
  detectStructuralFlaws,
  evaluateDeckComposition,
  generateDeterministicDeckTacticalAnalysis,
  generateTacticalGuide,
} from './src/lib/deck-optimizer.ts';
import type {
  AiDeckAnalysis,
  BattleRecord,
  CardSynergyPair,
  DeckMatchupEntry,
  DeckRecommendationCard,
  DeckTacticalAnalysis,
  MetaCardStat,
  MetaDeck,
  PlayerCard,
  PlayerProfileSummary,
  UpcomingChest,
} from './src/utils/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_CLASH_BASE_URL = 'https://api.clashroyale.com/v1';
const GEMINI_TACTICAL_MODEL = 'gemini-helium';

const LOCATION_LABELS: Record<string, string> = {
  global: 'Global',
  '57000218': 'España',
  '57000153': 'México',
  '57000017': 'Argentina',
  '57000060': 'Colombia',
  '57000249': 'Estados Unidos',
  '57000038': 'Brasil',
  '57000056': 'Chile',
  '57000181': 'Perú',
};

function getGeminiApiKey(): string {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return '';
  return key;
}

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const key = getGeminiApiKey();
  if (!key) return null;
  if (!cachedGeminiClient || cachedGeminiKey !== key) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedGeminiKey = key;
  }
  return cachedGeminiClient;
}

const CLASH_COACH_SYSTEM_INSTRUCTION = `Eres un entrenador profesional de Clash Royale (nivel CRL, Top 1000 Camino de Leyendas y Grandes Desafíos).
Responde SIEMPRE en ESPAÑOL natural, técnico y accionable. Usa exclusivamente nombres oficiales de cartas de Clash Royale en español (Caballero, Montapuercos, El Tronco, Flechas, Descarga, Lanzafuegos, Megacaballero, Torre Tesla, etc.).
Domina y aplica terminología competitiva real: control de elixir, rotación de 4 cartas, ventaja de elixir, activación de Torre del Rey, presión en doble línea (split-lane), timing de evoluciones, predicción de hechizos, gestión de 1x vs 2x Elixir y cierre en Muerte Súbita.
Sé directo, concreto y específico para las 8 cartas exactas recibidas. Nunca inventes cartas que no existan en el mazo analizado.
Devuelve estrictamente JSON válido ajustado al esquema solicitado.`;

const DECK_ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    archetypeEs: { type: 'string', description: 'Nombre del arquetipo competitivo en español.' },
    headlineVerdictEs: { type: 'string', description: 'Diagnóstico ejecutivo en 1-2 frases sobre la viabilidad real del mazo.' },
    strengthsEs: {
      type: 'array',
      items: { type: 'string' },
      description: '3 a 4 fortalezas tácticas concretas del mazo.',
    },
    weaknessesEs: {
      type: 'array',
      items: { type: 'string' },
      description: '2 a 4 debilidades estructurales o riesgos de nivel.',
    },
    gameplan: {
      type: 'object',
      properties: {
        apertura1x: { type: 'string', description: 'Plan detallado en 1x Elixir (primeros 2 minutos).' },
        defensaContraataque: { type: 'string', description: 'Cómo defender eficiente y convertir tropas en contraataque.' },
        dobleElixirMuerteSubita: { type: 'string', description: 'Plan de presión en 2x Elixir y cierre en Muerte Súbita.' },
      },
      required: ['apertura1x', 'defensaContraataque', 'dobleElixirMuerteSubita'],
    },
    matchups: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          archetypeEs: { type: 'string' },
          keyCardsEs: { type: 'array', items: { type: 'string' } },
          verdict: { type: 'string', enum: ['Favorable', 'Equilibrado', 'Desfavorable'] },
          tipEs: { type: 'string' },
        },
        required: ['archetypeEs', 'keyCardsEs', 'verdict', 'tipEs'],
      },
      description: '4 enfrentamientos clave (al menos 2 favorables y 2 desfavorables o exigentes).',
    },
    upgradePriorities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          cardNameEs: { type: 'string' },
          currentLevel: { type: 'integer' },
          maxLevel: { type: 'integer' },
          priority: { type: 'string', enum: ['Alta', 'Media', 'Baja'] },
          roiScore: { type: 'integer' },
          reasonEs: { type: 'string' },
        },
        required: ['cardNameEs', 'currentLevel', 'maxLevel', 'priority', 'roiScore', 'reasonEs'],
      },
      description: 'Top 3-4 cartas prioritarias para subir de nivel primero con justificación competitiva.',
    },
    elixirDisciplineTipEs: {
      type: 'string',
      description: 'Consejo específico sobre el ciclo de 4 cartas y control de elixir del mazo.',
    },
  },
  required: [
    'archetypeEs',
    'headlineVerdictEs',
    'strengthsEs',
    'weaknessesEs',
    'gameplan',
    'matchups',
    'upgradePriorities',
    'elixirDisciplineTipEs',
  ],
};

const DECK_TACTICAL_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    fortalezas: {
      type: 'array',
      items: { type: 'string' },
      description: '3 a 4 fortalezas tácticas concretas basadas en las 8 cartas del mazo.',
    },
    debilidades: {
      type: 'array',
      items: { type: 'string' },
      description: '2 a 4 debilidades estructurales, huecos defensivos o riesgos por nivel.',
    },
    planFases: {
      type: 'object',
      properties: {
        apertura1x: { type: 'string', description: 'Plan en 1x Elixir (control de elixir y lectura de ciclos).' },
        defensaContraataque: { type: 'string', description: 'Respuestas defensivas y conversión a contraataque.' },
        presion2x: { type: 'string', description: 'Plan de presión en 2x Elixir y cierre en Muerte Súbita.' },
      },
      required: ['apertura1x', 'defensaContraataque', 'presion2x'],
    },
    matchups: {
      type: 'object',
      properties: {
        favorables: {
          type: 'array',
          items: { type: 'string' },
          description: '2 a 3 arquetipos rivales favorables con explicación breve en español.',
        },
        desfavorables: {
          type: 'array',
          items: { type: 'string' },
          description: '2 a 3 arquetipos rivales desfavorables y cómo mitigarlos en español.',
        },
      },
      required: ['favorables', 'desfavorables'],
    },
    prioridadMejoras: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          carta: { type: 'string', description: 'Nombre oficial de la carta en español.' },
          motivo: { type: 'string', description: 'Razón competitiva de priorización.' },
          roi: { type: 'integer', description: 'Puntaje de retorno de mejora entre 1 y 100.' },
        },
        required: ['carta', 'motivo', 'roi'],
      },
      description: 'Top 3 a 4 cartas a subir primero ordenadas por ROI.',
    },
  },
  required: ['fortalezas', 'debilidades', 'planFases', 'matchups', 'prioridadMejoras'],
};

export interface TacticalAnalysisRequestInput {
  deckNameEs: string;
  cards: DeckRecommendationCard[];
  metaWinRate?: number;
  playerTrophies?: number;
  hardCounters?: string[];
}

export interface TacticalAnalysisDeps {
  apiKey?: string;
  timeoutMs?: number;
  invokeGemini?: (prompt: string) => Promise<string | undefined>;
}

function sanitizeIncomingDeckCards(rawCards: unknown[]): DeckRecommendationCard[] {
  return rawCards.slice(0, 8).map((rawCard) => {
    const c = rawCard as Partial<DeckRecommendationCard>;
    const meta = getCardMeta(String(c.nameEs || c.key || 'Caballero'));
    const playerLevel =
      typeof c.playerLevel === 'number' && Number.isFinite(c.playerLevel)
        ? Math.max(0, Math.min(15, Math.round(c.playerLevel)))
        : null;
    const maxLevel =
      typeof c.maxLevel === 'number' && Number.isFinite(c.maxLevel)
        ? Math.max(14, Math.min(15, Math.round(c.maxLevel)))
        : 15;
    const ownershipStatus =
      c.ownershipStatus === 'verificado' ||
      c.ownershipStatus === 'no_desbloqueada' ||
      c.ownershipStatus === 'sin_coleccion'
        ? c.ownershipStatus
        : playerLevel !== null && playerLevel > 0
          ? 'verificado'
          : 'sin_coleccion';

    return {
      key: meta.key,
      nameEs: meta.nameEs,
      elixir: typeof c.elixir === 'number' && c.elixir > 0 ? c.elixir : meta.elixir,
      rarity: meta.rarity,
      category: meta.category,
      playerLevel,
      maxLevel,
      levelGap: playerLevel !== null && ownershipStatus === 'verificado' ? Math.max(0, maxLevel - playerLevel) : null,
      owned: ownershipStatus === 'verificado',
      ownershipStatus,
      evolutionLevel:
        typeof c.evolutionLevel === 'number' && c.evolutionLevel > 0 ? Math.min(3, Math.round(c.evolutionLevel)) : 0,
      roles: meta.roles,
    };
  });
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Orquestador resiliente para `POST /api/ai/analyze-deck`.
 * Si falta GEMINI_API_KEY o la llamada falla (429/503/timeout/JSON inválido),
 * degrada con elegancia al generador determinista (`source: 'deterministic'`) sin exponer secretos.
 */
export async function runTacticalDeckAnalysis(
  input: TacticalAnalysisRequestInput,
  deps: TacticalAnalysisDeps = {}
): Promise<DeckTacticalAnalysis> {
  const { deckNameEs, cards, metaWinRate, playerTrophies, hardCounters = [] } = input;
  const resolvedApiKey = deps.apiKey !== undefined ? deps.apiKey.trim() : getGeminiApiKey();
  const timeoutMs = deps.timeoutMs ?? 30000;

  const hasCustomInvoker = typeof deps.invokeGemini === 'function';
  if (!hasCustomInvoker && (!resolvedApiKey || resolvedApiKey === 'MY_GEMINI_API_KEY')) {
    return generateDeterministicDeckTacticalAnalysis({
      deckNameEs,
      cards,
      metaWinRate,
      fallbackNotice:
        'Análisis determinista activo: el motor de respaldo generó la guía porque el servicio de IA no está configurado.',
    });
  }

  const breakdown = evaluateDeckComposition(cards);
  const roadmap = computeDeckUpgradeRoadmap(cards);
  const avgElixir = Number((cards.reduce((s, c) => s + c.elixir, 0) / Math.max(1, cards.length)).toFixed(1));

  const promptPayload = {
    mazo: deckNameEs,
    costeMedioElixir: avgElixir,
    ciclo4Cartas: breakdown.fourCardCycleCost,
    winrateMeta: metaWinRate ?? null,
    copasJugador: playerTrophies ?? null,
    sinergiasDetectadas: breakdown.matchedSynergies,
    hardCountersDelJugador: hardCounters.slice(0, 6),
    cartas: cards.map((c) => ({
      nombre: c.nameEs,
      elixir: c.elixir,
      rareza: c.rarity,
      categoria: c.category,
      nivelJugador: c.playerLevel,
      nivelMaximo: c.maxLevel,
      estadoPropiedad: c.ownershipStatus,
      evolucion: c.evolutionLevel > 0,
    })),
    roiReferencia: roadmap.slice(0, 4).map((r) => ({
      carta: r.cardNameEs,
      nivelActual: r.currentLevel,
      maximo: r.maxLevel,
      roi: r.roiScore,
    })),
  };

  const userPrompt = `Analiza este mazo competitivo de Clash Royale en español enfocándote en control de elixir, rotación de 4 cartas, arquetipos y respuestas a win conditions.
Datos del mazo y perfil:
${JSON.stringify(promptPayload, null, 2)}

Devuelve estrictamente JSON con: fortalezas, debilidades, planFases (apertura1x, defensaContraataque, presion2x), matchups (favorables, desfavorables) y prioridadMejoras (carta, motivo, roi 1-100).`;

  const callGemini = async (): Promise<string | undefined> => {
    if (deps.invokeGemini) {
      return withTimeout(deps.invokeGemini(userPrompt), timeoutMs);
    }
    const client =
      deps.apiKey !== undefined
        ? new GoogleGenAI({
            apiKey: resolvedApiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          })
        : getGeminiClient();
    if (!client) return undefined;

    const interaction = await withTimeout(
      client.interactions.create({
        model: GEMINI_TACTICAL_MODEL,
        input: userPrompt,
        system_instruction: CLASH_COACH_SYSTEM_INSTRUCTION,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DECK_TACTICAL_ANALYSIS_SCHEMA,
        },
      }),
      timeoutMs
    );
    return interaction.output_text?.trim();
  };

  try {
    const rawText = await callGemini();
    if (!rawText) {
      throw new Error('EMPTY_RESPONSE');
    }
    const parsed = JSON.parse(rawText) as Partial<DeckTacticalAnalysis>;
    if (
      !Array.isArray(parsed.fortalezas) ||
      !Array.isArray(parsed.debilidades) ||
      !parsed.planFases ||
      !parsed.matchups ||
      !Array.isArray(parsed.prioridadMejoras)
    ) {
      throw new Error('INVALID_SCHEMA');
    }

    return {
      source: 'gemini',
      model: GEMINI_TACTICAL_MODEL,
      generatedAt: new Date().toISOString(),
      fortalezas: parsed.fortalezas.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 5),
      debilidades: parsed.debilidades.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 5),
      planFases: {
        apertura1x: String(parsed.planFases.apertura1x || ''),
        defensaContraataque: String(parsed.planFases.defensaContraataque || ''),
        presion2x: String(parsed.planFases.presion2x || ''),
      },
      matchups: {
        favorables: Array.isArray(parsed.matchups.favorables)
          ? parsed.matchups.favorables.filter((s): s is string => typeof s === 'string').slice(0, 4)
          : [],
        desfavorables: Array.isArray(parsed.matchups.desfavorables)
          ? parsed.matchups.desfavorables.filter((s): s is string => typeof s === 'string').slice(0, 4)
          : [],
      },
      prioridadMejoras: parsed.prioridadMejoras
        .filter((item) => item && typeof item.carta === 'string' && typeof item.motivo === 'string')
        .map((item) => ({
          carta: item.carta,
          motivo: item.motivo,
          roi: Math.max(1, Math.min(100, Math.round(Number(item.roi) || 60))),
        }))
        .slice(0, 5),
    };
  } catch {
    return generateDeterministicDeckTacticalAnalysis({
      deckNameEs,
      cards,
      metaWinRate,
      fallbackNotice:
        'Respaldo determinista activado automáticamente porque el servicio de IA no estuvo disponible temporalmente.',
    });
  }
}

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function getSafeClashBaseUrl(): string {
  const raw = (process.env.CLASH_ROYALE_BASE_URL || DEFAULT_CLASH_BASE_URL).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' || isBlockedHost(parsed.hostname)) {
      return DEFAULT_CLASH_BASE_URL;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return DEFAULT_CLASH_BASE_URL;
  }
}

async function fetchOutboundIp(): Promise<{ ip: string | null; error?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch('https://api.ipify.org?format=json', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { ip: null, error: `No se pudo obtener la IP pública (HTTP ${res.status}).` };
    }
    const data = (await res.json()) as { ip?: string };
    return { ip: typeof data.ip === 'string' ? data.ip : null };
  } catch {
    return { ip: null, error: 'Tiempo de espera agotado al consultar api.ipify.org.' };
  }
}

async function clashFetch<T>(
  endpointPath: string,
  apiKey: string,
  timeoutMs = 10000
): Promise<{ ok: true; data: T } | { ok: false; status: number; reason?: string }> {
  const baseUrl = getSafeClashBaseUrl();
  const url = `${baseUrl}${endpointPath}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });
    clearTimeout(timer);

    if (!response.ok) {
      let reason: string | undefined;
      try {
        const errBody = (await response.json()) as { message?: string; reason?: string };
        reason = errBody.message || errBody.reason;
      } catch {
        // Ignorar cuerpo no JSON
      }
      return { ok: false, status: response.status, reason };
    }

    const data = (await response.json()) as T;
    return { ok: true, data };
  } catch {
    clearTimeout(timer);
    return { ok: false, status: 504, reason: 'Tiempo de espera agotado al conectar con Clash Royale API.' };
  }
}

async function sendClashError(res: Response, status: number, contextLabel: string) {
  if (status === 403) {
    const { ip } = await fetchOutboundIp();
    return res.status(403).json({
      status: 403,
      code: 'FORBIDDEN_IP_OR_KEY',
      message: 'Acceso denegado (403): IP del servidor no autorizada o token inválido.',
      hint: ip
        ? `Autoriza la IP saliente ${ip} en tu clave de developer.clashroyale.com (o usa un proxy configurado en CLASH_ROYALE_BASE_URL).`
        : 'Verifica tu CLASH_ROYALE_API_KEY y asegúrate de incluir la IP saliente del servidor en developer.clashroyale.com.',
      outboundIp: ip,
    });
  }
  if (status === 404) {
    return res.status(404).json({
      status: 404,
      code: 'NOT_FOUND',
      message: `No encontrado (404): ${contextLabel} no existe en la API oficial.`,
      hint: 'Comprueba que el #PLAYER_TAG sea correcto (solo letras y números, sin letra O en lugar de cero 0).',
    });
  }
  if (status === 429) {
    return res.status(429).json({
      status: 429,
      code: 'RATE_LIMIT',
      message: 'Límite de peticiones excedido (429) en la API de Clash Royale.',
      hint: 'Espera entre 15 y 30 segundos antes de volver a consultar o utiliza archivos CSV locales.',
    });
  }
  return res.status(status >= 400 && status < 600 ? status : 502).json({
    status,
    code: 'SERVER_ERROR',
    message: `Error al comunicarse con la API oficial de Clash Royale (HTTP ${status}).`,
    hint: 'Inténtalo nuevamente en unos instantes o importa tus archivos CSV generados desde Google Colab.',
  });
}

interface RawApiCard {
  name: string;
  id?: number;
  level: number;
  maxLevel: number;
  count?: number;
  elixirCost?: number;
  rarity?: string;
  evolutionLevel?: number;
  maxEvolutionLevel?: number;
}

interface RawApiPlayer {
  tag: string;
  name: string;
  trophies: number;
  bestTrophies: number;
  expLevel: number;
  wins: number;
  losses: number;
  battleCount: number;
  threeCrownWins: number;
  arena?: { name?: string };
  clan?: { name?: string };
  currentFavouriteCard?: { name?: string };
  currentPathOfLegendSeasonResult?: { leagueNumber?: number; trophies?: number };
  pathOfLegendStats?: { currentSeason?: { leagueNumber?: number; trophies?: number } };
  cards?: RawApiCard[];
  currentDeck?: RawApiCard[];
}

interface RawApiBattle {
  type?: string;
  battleTime?: string;
  gameMode?: { name?: string };
  team?: Array<{
    tag?: string;
    name?: string;
    crowns?: number;
    trophyChange?: number;
    cards?: RawApiCard[];
  }>;
  opponent?: Array<{
    tag?: string;
    name?: string;
    crowns?: number;
    cards?: RawApiCard[];
  }>;
}

function mapRawCard(raw: RawApiCard): PlayerCard {
  const meta = getCardMeta(raw.name);
  const { displayLevel, displayMaxLevel } = toStandardCardLevel(raw.level, raw.maxLevel || meta.maxLevel);
  return {
    key: meta.key,
    nameEs: meta.nameEs,
    nameEn: raw.name,
    level: raw.level,
    maxLevel: raw.maxLevel || meta.maxLevel,
    displayLevel,
    displayMaxLevel,
    count: raw.count ?? 0,
    elixir: typeof raw.elixirCost === 'number' && raw.elixirCost > 0 ? raw.elixirCost : meta.elixir,
    rarity: raw.rarity ? translateRarity(raw.rarity) : meta.rarity,
    category: meta.category,
    evolutionLevel: raw.evolutionLevel ?? 0,
    maxEvolutionLevel: raw.maxEvolutionLevel,
    roles: meta.roles,
  };
}

function mapRawBattles(rawBattles: RawApiBattle[], playerTag: string): BattleRecord[] {
  const cleanSelf = playerTag.replace(/^#/, '').toUpperCase();
  return rawBattles.map((battle, idx) => {
    const selfTeam =
      battle.team?.find((m) => (m.tag || '').replace(/^#/, '').toUpperCase() === cleanSelf) || battle.team?.[0];
    const opp = battle.opponent?.[0];
    const pCrowns = selfTeam?.crowns ?? 0;
    const oCrowns = opp?.crowns ?? 0;
    const result: BattleRecord['result'] =
      pCrowns > oCrowns ? 'victoria' : pCrowns < oCrowns ? 'derrota' : 'empate';

    const playerDeckEs = (selfTeam?.cards || []).map((c) => getCardMeta(c.name).nameEs);
    const opponentCards = opp?.cards || [];
    const opponentDeckEs = opponentCards.map((c) => getCardMeta(c.name).nameEs);
    const opponentDeckKeys = opponentCards.map((c) => getCardMeta(c.name).key);

    return {
      id: `${battle.battleTime || 'b'}-${idx}`,
      battleTime: battle.battleTime || new Date().toISOString(),
      gameModeEs: translateGameMode(battle.gameMode?.name || battle.type),
      result,
      playerCrowns: pCrowns,
      opponentCrowns: oCrowns,
      trophyChange: selfTeam?.trophyChange,
      playerDeckEs,
      opponentDeckEs,
      opponentDeckKeys,
      opponentName: opp?.name,
    };
  });
}

function buildDeckArchetypeName(cardNamesEs: string[]): string {
  const winCons = cardNamesEs.filter((name) => getCardMeta(name).roles.includes('win_condition'));
  if (winCons.length >= 2) return `${winCons[0]} + ${winCons[1]}`;
  if (winCons.length === 1) {
    const support = cardNamesEs.find((n) => n !== winCons[0] && getCardMeta(n).category === 'Tropa');
    return support ? `${winCons[0]} · ${support}` : `Mazo de ${winCons[0]}`;
  }
  return `${cardNamesEs[0] || 'Mazo'} · ${cardNamesEs[1] || 'Control'}`;
}

/**
 * Analizador táctico determinista de respaldo (cuando GEMINI_API_KEY no está configurada o hay fallo de red).
 */
function buildDeterministicDeckAnalysis(params: {
  deckNameEs: string;
  cards: DeckRecommendationCard[];
  metaWinRate?: number;
  fallbackNotice: string;
}): AiDeckAnalysis {
  const { deckNameEs, cards, metaWinRate, fallbackNotice } = params;
  const avgElixir = Number((cards.reduce((s, c) => s + c.elixir, 0) / Math.max(1, cards.length)).toFixed(1));
  const breakdown = evaluateDeckComposition(cards);
  const flaws = detectStructuralFlaws(cards);
  const guide = generateTacticalGuide(cards, avgElixir);
  const roadmap = computeDeckUpgradeRoadmap(cards);

  const winCons = cards.filter((c) => c.roles.includes('win_condition'));
  const bigSpells = cards.filter((c) => c.roles.includes('spell_big'));
  const smallSpells = cards.filter((c) => c.roles.includes('spell_small'));
  const airUnits = cards.filter((c) => c.roles.includes('air_defense'));
  const buildings = cards.filter((c) => c.category === 'Estructura');
  const tanks = cards.filter((c) => c.roles.includes('tank') || c.roles.includes('mini_tank'));
  const evolved = cards.filter((c) => c.evolutionLevel > 0);

  const strengthsEs: string[] = [];
  if (breakdown.matchedSynergies.length > 0) {
    strengthsEs.push(`Sinergias probadas en competitivo: ${breakdown.matchedSynergies.join(', ')}.`);
  }
  if (winCons.length > 0) {
    strengthsEs.push(
      `Condición de victoria fiable con ${winCons.map((w) => w.nameEs).join(' y ')} respaldada por ciclo de 4 cartas de ${breakdown.fourCardCycleCost} elixir.`
    );
  }
  if (smallSpells.length > 0 && bigSpells.length > 0) {
    strengthsEs.push(
      `Doble cobertura de hechizos (${smallSpells[0].nameEs} + ${bigSpells[0].nameEs}) para limpiar hordas y cerrar torres en Muerte Súbita.`
    );
  }
  if (evolved.length > 0) {
    strengthsEs.push(`Ventaja de evolución activa en ${evolved.map((e) => e.nameEs).join(', ')}, clave para girar defensas en 2x Elixir.`);
  }
  if (strengthsEs.length < 3) {
    strengthsEs.push(`Equilibrio sólido de curva (${avgElixir} elixir) con cobertura táctica puntuada en ${breakdown.coverageScore}/100.`);
  }

  const weaknessesEs: string[] = flaws.map((f) => `${f.title}: ${f.detail}`);
  if (weaknessesEs.length === 0) {
    if (buildings.length === 0) {
      weaknessesEs.push('Sin estructura defensiva: exige posicionamiento preciso de tropas para desviar Montapuercos o Globo Bombástico.');
    }
    if (avgElixir >= 3.8) {
      weaknessesEs.push('Ciclo exigente en 1x Elixir: un sobrecompromiso temprano puede dejar la torre expuesta al puente contrario.');
    }
    if (weaknessesEs.length === 0) {
      weaknessesEs.push('Sin fallos graves de composición; el principal factor limitante será la disciplina de ciclo y niveles en partidas cerradas.');
    }
  }

  const matchups: DeckMatchupEntry[] = [
    {
      archetypeEs: 'Ciclo Rápido de Montapuercos',
      keyCardsEs: ['Montapuercos', 'Lanzafuegos', 'Terremoto'],
      verdict: buildings.length > 0 || breakdown.fourCardCycleCost <= 10 ? 'Favorable' : 'Equilibrado',
      tipEs: buildings.length > 0
        ? `Rota ${buildings[0].nameEs} al mismo ritmo que su Montapuercos y cambia la colocación alta/baja para esquivar Terremoto.`
        : `Guarda ${tanks[0]?.nameEs || 'tu defensa principal'} exclusivamente para frenar Montapuercos y castiga el contraataque inmediato.`,
    },
    {
      archetypeEs: 'Señuelo de Hechizos (Log Bait)',
      keyCardsEs: ['Barril de Duendes', 'Princesa', 'Pandilla de Duendes'],
      verdict: smallSpells.length > 0 ? 'Favorable' : 'Desfavorable',
      tipEs: smallSpells.length > 0
        ? `Reserva ${smallSpells[0].nameEs} exclusivamente para Barril de Duendes y resuelve Princesa en el puente con tropas baratas.`
        : 'Al no llevar hechizo pequeño dedicado, exige timing perfecto de tropas sobre la torre para minimizar daño del Barril.',
    },
    {
      archetypeEs: 'Beatdown Aéreo (Sabueso + Globo)',
      keyCardsEs: ['Sabueso de Lava', 'Globo Bombástico', 'Dragones Esqueleto'],
      verdict: airUnits.length >= 2 ? 'Equilibrado' : 'Desfavorable',
      tipEs: airUnits.length >= 2
        ? `Separa ${airUnits[0].nameEs} y ${airUnits[1].nameEs} para no regalar valor a Bola de Fuego y presiona línea contraria cuando bajen Sabueso atrás.`
        : 'Al contar con defensa aérea limitada, debes castigar la línea opuesta en cuanto planten Sabueso de Lava en el fondo.',
    },
    {
      archetypeEs: 'Beatdown Pesado (Gólem / Gigante Eléctrico)',
      keyCardsEs: ['Gólem', 'Bruja Nocturna', 'Rayo'],
      verdict: buildings.length > 0 && bigSpells.length > 0 ? 'Favorable' : 'Equilibrado',
      tipEs: `Evita agrupar defensas cerca de tu torre para negar valor a Rayo; aplica presión opuesta antes del 2x Elixir para cortar su soporte.`,
    },
  ];

  const upgradePriorities =
    roadmap.length > 0
      ? roadmap.slice(0, 4).map((item) => ({
          cardNameEs: item.cardNameEs,
          currentLevel: item.currentLevel,
          maxLevel: item.maxLevel,
          priority: item.priority,
          roiScore: item.roiScore,
          reasonEs: item.reasonEs,
        }))
      : cards.slice(0, 3).map((c, idx) => ({
          cardNameEs: c.nameEs,
          currentLevel: c.playerLevel ?? 14,
          maxLevel: c.maxLevel,
          priority: idx === 0 ? ('Alta' as const) : ('Media' as const),
          roiScore: Math.max(55, 86 - idx * 12),
          reasonEs: c.roles.includes('win_condition')
            ? 'Prioridad natural por ser condición de victoria principal del mazo.'
            : c.category === 'Hechizo'
              ? 'Escalar este hechizo garantiza umbrales de daño decisivos en escalera.'
              : 'Pieza defensiva clave para sostener intercambios positivos de elixir.',
        }));

  return {
    source: 'determinista',
    fallbackNotice,
    generatedAt: new Date().toISOString(),
    archetypeEs: guide.archetypeEs,
    headlineVerdictEs: `${deckNameEs} opera como ${guide.archetypeEs} (${avgElixir} elixir${metaWinRate ? `, ${metaWinRate.toFixed(1)}% WR Meta` : ''}) con cobertura ${breakdown.coverageScore}/100 y sinergia ${breakdown.synergyScore}/100.`,
    strengthsEs: strengthsEs.slice(0, 4),
    weaknessesEs: weaknessesEs.slice(0, 4),
    gameplan: {
      apertura1x: guide.apertura1x,
      defensaContraataque: guide.defensaContraataque,
      dobleElixirMuerteSubita: `${guide.presion2x} En Muerte Súbita controla el reloj rotando tu ciclo de ${breakdown.fourCardCycleCost} elixir y asegurando daño garantizado sin descuidar la defensa de línea.`,
    },
    matchups,
    upgradePriorities,
    elixirDisciplineTipEs: `Tu ciclo rápido de 4 cartas cuesta ${breakdown.fourCardCycleCost} de elixir (media ${avgElixir}). Nunca caigas por debajo de 3 de elixir en 1x sin saber cuál es la condición de victoria rival.`,
  };
}

export function createApiApp(aiDeps?: TacticalAnalysisDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // 1. GET /api/clash/health
  app.get('/api/clash/health', async (_req: Request, res: Response) => {
    const apiKey = (process.env.CLASH_ROYALE_API_KEY || '').trim();
    const baseUrl = getSafeClashBaseUrl();
    const { ip, error } = await fetchOutboundIp();
    res.json({
      ok: true,
      outboundIp: ip,
      apiKeyConfigured: apiKey.length > 10,
      geminiConfigured: getGeminiApiKey().length > 10,
      baseUrl,
      checkedAt: new Date().toISOString(),
      ...(error ? { ipError: error } : {}),
    });
  });

  // 2. GET /api/clash/player?tag=...
  app.get('/api/clash/player', async (req: Request, res: Response) => {
    const apiKey = (process.env.CLASH_ROYALE_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({
        status: 503,
        code: 'MISSING_API_KEY',
        message: 'Falta configurar CLASH_ROYALE_API_KEY en el servidor.',
        hint: 'Define CLASH_ROYALE_API_KEY en las variables de entorno del proyecto o importa tus archivos CSV de Google Colab en modo offline.',
      });
    }

    const rawTag = String(req.query.tag || '').trim();
    const cleanTag = rawTag.replace(/^#/, '').toUpperCase();
    if (!/^[0-9A-Z]{3,15}$/.test(cleanTag)) {
      return res.status(400).json({
        status: 400,
        code: 'NOT_FOUND',
        message: 'Formato de #PLAYER_TAG inválido.',
        hint: 'Ingresa un tag válido de 3 a 15 caracteres alfanuméricos (por ejemplo: #89GULJPGL).',
      });
    }

    const encodedTag = `%23${encodeURIComponent(cleanTag)}`;

    const profileRes = await clashFetch<RawApiPlayer>(`/players/${encodedTag}`, apiKey);
    if (!profileRes.ok) {
      return sendClashError(res, profileRes.status, `El jugador #${cleanTag}`);
    }

    const [chestsRes, battlesRes] = await Promise.all([
      clashFetch<{ items?: Array<{ index: number; name: string }> }>(
        `/players/${encodedTag}/upcomingchests`,
        apiKey
      ),
      clashFetch<RawApiBattle[]>(`/players/${encodedTag}/battlelog`, apiKey),
    ]);

    const p = profileRes.data;
    const polSeason = p.currentPathOfLegendSeasonResult || p.pathOfLegendStats?.currentSeason;

    const profile: PlayerProfileSummary = {
      tag: `#${cleanTag}`,
      name: p.name,
      trophies: p.trophies ?? 0,
      bestTrophies: p.bestTrophies ?? p.trophies ?? 0,
      expLevel: p.expLevel ?? 1,
      wins: p.wins ?? 0,
      losses: p.losses ?? 0,
      battleCount: p.battleCount ?? (p.wins ?? 0) + (p.losses ?? 0),
      threeCrownWins: p.threeCrownWins ?? 0,
      arenaEs: translateArena(p.arena?.name),
      clanName: p.clan?.name,
      pathOfLegendLeague: polSeason?.leagueNumber,
      pathOfLegendRating: polSeason?.trophies,
      favoriteCardEs: p.currentFavouriteCard?.name ? getCardMeta(p.currentFavouriteCard.name).nameEs : undefined,
      lastSyncedAt: new Date().toISOString(),
      source: 'api',
    };

    const cards: PlayerCard[] = (p.cards || []).map(mapRawCard).sort((a, b) => {
      if (b.displayLevel !== a.displayLevel) return b.displayLevel - a.displayLevel;
      if (b.evolutionLevel !== a.evolutionLevel) return b.evolutionLevel - a.evolutionLevel;
      return a.nameEs.localeCompare(b.nameEs, 'es');
    });

    const currentDeck: PlayerCard[] = (p.currentDeck || []).map(mapRawCard);

    const upcomingChests: UpcomingChest[] = chestsRes.ok
      ? (chestsRes.data.items || []).map((c) => translateChest(c.name, c.index))
      : [];

    const battlelog: BattleRecord[] =
      battlesRes.ok && Array.isArray(battlesRes.data) ? mapRawBattles(battlesRes.data, cleanTag) : [];

    const hardCounters = computeHardCountersFromBattles(battlelog, 3);

    return res.json({
      profile,
      cards,
      currentDeck,
      upcomingChests,
      battlelog,
      hardCounters,
    });
  });

  // 3. GET /api/clash/meta?locationId=global
  app.get('/api/clash/meta', async (req: Request, res: Response) => {
    const apiKey = (process.env.CLASH_ROYALE_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({
        status: 503,
        code: 'MISSING_API_KEY',
        message: 'Falta configurar CLASH_ROYALE_API_KEY en el servidor.',
        hint: 'Agrega CLASH_ROYALE_API_KEY en los secretos del servidor o carga meta_cards_analysis.csv y meta_top_decks.csv.',
      });
    }

    const rawLocation = String(req.query.locationId || 'global').trim();
    const isValidLocation = rawLocation === 'global' || /^\d{4,12}$/.test(rawLocation);
    if (!isValidLocation) {
      return res.status(400).json({
        status: 400,
        code: 'NOT_FOUND',
        message: 'Identificador de región inválido.',
        hint: 'Usa "global" o un identificador numérico oficial de Clash Royale.',
      });
    }

    let leaderboardRes = await clashFetch<{ items?: Array<{ tag: string; name: string }> }>(
      `/locations/${encodeURIComponent(rawLocation)}/pathoflegend/players?limit=20`,
      apiKey
    );

    if (!leaderboardRes.ok && leaderboardRes.status === 404) {
      leaderboardRes = await clashFetch<{ items?: Array<{ tag: string; name: string }> }>(
        `/locations/${encodeURIComponent(rawLocation)}/rankings/players?limit=20`,
        apiKey
      );
    }

    if (!leaderboardRes.ok) {
      return sendClashError(res, leaderboardRes.status, `La clasificación regional (${rawLocation})`);
    }

    const players = (leaderboardRes.data.items || []).slice(0, 20);
    if (players.length === 0) {
      return res.status(404).json({
        status: 404,
        code: 'NOT_FOUND',
        message: 'No se encontraron jugadores en esta región.',
        hint: 'Prueba consultando la región "Global" o importa los CSV de análisis del Meta.',
      });
    }

    const allAppearances: Array<{ cardKeys: string[]; won: boolean }> = [];
    const seenBattleKeys = new Set<string>();

    const batchSize = 5;
    for (let i = 0; i < players.length; i += batchSize) {
      const batch = players.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(async (pl) => {
          const tagClean = pl.tag.replace(/^#/, '').toUpperCase();
          if (!/^[0-9A-Z]{3,15}$/.test(tagClean)) return [];
          const logRes = await clashFetch<RawApiBattle[]>(
            `/players/%23${encodeURIComponent(tagClean)}/battlelog`,
            apiKey,
            8000
          );
          return logRes.ok && Array.isArray(logRes.data) ? logRes.data : [];
        })
      );

      for (const logs of batchResults) {
        for (const battle of logs) {
          const t0 = battle.team?.[0];
          const o0 = battle.opponent?.[0];
          if (!t0?.cards || !o0?.cards || t0.cards.length !== 8 || o0.cards.length !== 8) continue;

          const pCrowns = t0.crowns ?? 0;
          const oCrowns = o0.crowns ?? 0;
          if (pCrowns === oCrowns) continue;

          const dedupId = [battle.battleTime || '', [t0.tag || '', o0.tag || ''].sort().join('-')].join('|');
          if (seenBattleKeys.has(dedupId)) continue;
          seenBattleKeys.add(dedupId);

          allAppearances.push({
            cardKeys: t0.cards.map((c) => getCardMeta(c.name).key),
            won: pCrowns > oCrowns,
          });
          allAppearances.push({
            cardKeys: o0.cards.map((c) => getCardMeta(c.name).key),
            won: oCrowns > pCrowns,
          });
        }
      }
    }

    const totalDeckSamples = Math.max(1, allAppearances.length);
    const cardStatsMap = new Map<string, { matches: number; wins: number }>();
    const pairStatsMap = new Map<string, { a: string; b: string; matches: number; wins: number }>();
    const deckStatsMap = new Map<string, { keys: string[]; matches: number; wins: number }>();

    for (const sample of allAppearances) {
      const uniqueKeys = Array.from(new Set(sample.cardKeys)).sort();
      if (uniqueKeys.length !== 8) continue;

      for (const key of uniqueKeys) {
        const cur = cardStatsMap.get(key) || { matches: 0, wins: 0 };
        cur.matches += 1;
        if (sample.won) cur.wins += 1;
        cardStatsMap.set(key, cur);
      }

      for (let i = 0; i < uniqueKeys.length; i++) {
        for (let j = i + 1; j < uniqueKeys.length; j++) {
          const pairKey = `${uniqueKeys[i]}|${uniqueKeys[j]}`;
          const cur = pairStatsMap.get(pairKey) || { a: uniqueKeys[i], b: uniqueKeys[j], matches: 0, wins: 0 };
          cur.matches += 1;
          if (sample.won) cur.wins += 1;
          pairStatsMap.set(pairKey, cur);
        }
      }

      const deckSig = uniqueKeys.join('|');
      const dCur = deckStatsMap.get(deckSig) || { keys: uniqueKeys, matches: 0, wins: 0 };
      dCur.matches += 1;
      if (sample.won) dCur.wins += 1;
      deckStatsMap.set(deckSig, dCur);
    }

    const cards: MetaCardStat[] = Array.from(cardStatsMap.entries())
      .map(([key, stat]) => {
        const meta = getCardMeta(key);
        return {
          cardKey: meta.key,
          nameEs: meta.nameEs,
          usageRate: Number(((stat.matches / totalDeckSamples) * 100).toFixed(1)),
          winRate: Number(((stat.wins / Math.max(1, stat.matches)) * 100).toFixed(1)),
          matches: stat.matches,
          elixir: meta.elixir,
          rarity: meta.rarity,
          category: meta.category,
        };
      })
      .filter((c) => c.matches >= 2)
      .sort((a, b) => b.usageRate - a.usageRate);

    const synergies: CardSynergyPair[] = Array.from(pairStatsMap.values())
      .filter((p) => p.matches >= 3)
      .map((p) => {
        const metaA = getCardMeta(p.a);
        const metaB = getCardMeta(p.b);
        return {
          cardAKey: metaA.key,
          cardAEs: metaA.nameEs,
          cardBKey: metaB.key,
          cardBEs: metaB.nameEs,
          pairWinRate: Number(((p.wins / p.matches) * 100).toFixed(1)),
          pairUsageRate: Number(((p.matches / totalDeckSamples) * 100).toFixed(1)),
          matches: p.matches,
        };
      })
      .sort((a, b) => {
        if (b.pairWinRate !== a.pairWinRate) return b.pairWinRate - a.pairWinRate;
        return b.matches - a.matches;
      })
      .slice(0, 20);

    const decks: MetaDeck[] = Array.from(deckStatsMap.entries())
      .filter(([, d]) => d.matches >= 2)
      .map(([sig, d], idx) => {
        const cardObjs = d.keys.map((k) => {
          const meta = getCardMeta(k);
          return {
            key: meta.key,
            nameEs: meta.nameEs,
            elixir: meta.elixir,
            rarity: meta.rarity,
          };
        });
        const avgElixir = Number(
          (cardObjs.reduce((s, c) => s + c.elixir, 0) / Math.max(1, cardObjs.length)).toFixed(1)
        );
        const nameEs = buildDeckArchetypeName(cardObjs.map((c) => c.nameEs));
        return {
          id: `meta-${idx}-${sig.slice(0, 12)}`,
          nameEs,
          archetypeEs: avgElixir <= 3.1 ? 'Ciclo Rápido' : avgElixir >= 3.9 ? 'Beatdown Pesado' : 'Control Meta',
          cards: cardObjs,
          avgElixir,
          winRate: Number(((d.wins / d.matches) * 100).toFixed(1)),
          usageRate: Number(((d.matches / totalDeckSamples) * 100).toFixed(1)),
          matches: d.matches,
        };
      })
      .sort((a, b) => {
        if (b.matches !== a.matches) return b.matches - a.matches;
        return b.winRate - a.winRate;
      })
      .slice(0, 25);

    return res.json({
      locationId: rawLocation,
      locationNameEs: LOCATION_LABELS[rawLocation] || `Región ${rawLocation}`,
      source: 'api',
      updatedAt: new Date().toISOString(),
      sampledPlayers: players.length,
      sampledBattles: seenBattleKeys.size,
      cards,
      synergies,
      decks,
    });
  });

  // 4. POST /api/clash/analyze-deck — Razonamiento Estratégico con Gemini (salida JSON estructurada + fallback determinista)
  app.post('/api/clash/analyze-deck', async (req: Request, res: Response) => {
    const body = req.body as {
      deckNameEs?: unknown;
      cards?: unknown;
      metaWinRate?: unknown;
      playerTrophies?: unknown;
      hardCounters?: unknown;
      matchedSynergies?: unknown;
    };

    if (!body || !Array.isArray(body.cards) || body.cards.length !== 8) {
      return res.status(400).json({
        status: 400,
        code: 'SERVER_ERROR',
        message: 'Se requieren exactamente 8 cartas para ejecutar el análisis táctico.',
        hint: 'Selecciona un mazo completo de 8 cartas en el Constructor de Mazos Óptimos.',
      });
    }

    const deckNameEs =
      typeof body.deckNameEs === 'string' && body.deckNameEs.trim().length > 0
        ? body.deckNameEs.trim().slice(0, 80)
        : 'Mazo Competitivo';

    const sanitizedCards: DeckRecommendationCard[] = body.cards.slice(0, 8).map((rawCard) => {
      const c = rawCard as Partial<DeckRecommendationCard>;
      const meta = getCardMeta(String(c.nameEs || c.key || 'Caballero'));
      const playerLevel =
        typeof c.playerLevel === 'number' && Number.isFinite(c.playerLevel)
          ? Math.max(0, Math.min(15, Math.round(c.playerLevel)))
          : null;
      const maxLevel =
        typeof c.maxLevel === 'number' && Number.isFinite(c.maxLevel)
          ? Math.max(14, Math.min(15, Math.round(c.maxLevel)))
          : 15;
      const ownershipStatus =
        c.ownershipStatus === 'verificado' ||
        c.ownershipStatus === 'no_desbloqueada' ||
        c.ownershipStatus === 'sin_coleccion'
          ? c.ownershipStatus
          : playerLevel !== null && playerLevel > 0
            ? 'verificado'
            : 'sin_coleccion';

      return {
        key: meta.key,
        nameEs: meta.nameEs,
        elixir: typeof c.elixir === 'number' && c.elixir > 0 ? c.elixir : meta.elixir,
        rarity: meta.rarity,
        category: meta.category,
        playerLevel,
        maxLevel,
        levelGap: playerLevel !== null && ownershipStatus === 'verificado' ? Math.max(0, maxLevel - playerLevel) : null,
        owned: ownershipStatus === 'verificado',
        ownershipStatus,
        evolutionLevel: typeof c.evolutionLevel === 'number' && c.evolutionLevel > 0 ? Math.min(3, Math.round(c.evolutionLevel)) : 0,
        roles: meta.roles,
      };
    });

    const uniqueKeys = new Set(sanitizedCards.map((c) => c.key));
    if (uniqueKeys.size !== 8) {
      return res.status(400).json({
        status: 400,
        code: 'SERVER_ERROR',
        message: 'El mazo debe contener exactamente 8 cartas distintas.',
        hint: 'Revisa que no existan cartas duplicadas antes de solicitar el análisis.',
      });
    }

    const metaWinRate =
      typeof body.metaWinRate === 'number' && Number.isFinite(body.metaWinRate) ? body.metaWinRate : undefined;
    const playerTrophies =
      typeof body.playerTrophies === 'number' && Number.isFinite(body.playerTrophies) ? body.playerTrophies : undefined;
    const hardCountersList = Array.isArray(body.hardCounters)
      ? body.hardCounters
          .slice(0, 6)
          .map((hc) => String((hc as { cardNameEs?: string }).cardNameEs || '').trim())
          .filter(Boolean)
      : [];

    const geminiClient = getGeminiClient();
    if (!geminiClient) {
      const fallback = buildDeterministicDeckAnalysis({
        deckNameEs,
        cards: sanitizedCards,
        metaWinRate,
        fallbackNotice:
          'Motor determinista activo: GEMINI_API_KEY no está configurada en el servidor. Configúrala en Settings > Secrets para activar el razonamiento profundo con Gemini.',
      });
      return res.json(fallback);
    }

    const breakdown = evaluateDeckComposition(sanitizedCards);
    const roadmap = computeDeckUpgradeRoadmap(sanitizedCards);
    const avgElixir = Number((sanitizedCards.reduce((s, c) => s + c.elixir, 0) / 8).toFixed(1));

    const promptPayload = {
      mazo: deckNameEs,
      costeMedioElixir: avgElixir,
      ciclo4Cartas: breakdown.fourCardCycleCost,
      winrateMeta: metaWinRate ?? null,
      copasJugador: playerTrophies ?? null,
      sinergiasDetectadas: breakdown.matchedSynergies,
      hardCountersDelJugador: hardCountersList,
      cartas: sanitizedCards.map((c) => ({
        nombre: c.nameEs,
        elixir: c.elixir,
        rareza: c.rarity,
        categoria: c.category,
        nivelJugador: c.playerLevel,
        nivelMaximo: c.maxLevel,
        estadoPropiedad: c.ownershipStatus,
        evolucion: c.evolutionLevel > 0,
      })),
      roiCalculadoReferencia: roadmap.slice(0, 4).map((r) => ({
        carta: r.cardNameEs,
        nivelActual: r.currentLevel,
        maximo: r.maxLevel,
        roi: r.roiScore,
        prioridad: r.priority,
      })),
    };

    const userPrompt = `Analiza estratégicamente este mazo de Clash Royale para escalar en Camino de Trofeos y Camino de Leyendas.
Datos del mazo y del jugador (JSON):
${JSON.stringify(promptPayload, null, 2)}

Entrega un análisis profundo en español que incluya:
1. Veredicto ejecutivo directo.
2. Fortalezas reales basadas en las 8 cartas y sus evoluciones/sinergias.
3. Debilidades estructurales o riesgos por subnivel (si estadoPropiedad es "sin_coleccion", aclara que los niveles están pendientes de sincronizar).
4. Plan de partida exacto en 3 fases: Apertura en 1x Elixir, Defensa y Contraataque, y 2x Elixir + Muerte Súbita.
5. 4 Matchups clave (favorables y desfavorables) mencionando cartas exactas en español.
6. Priorización inteligente de mejoras (qué carta subir primero con ROI 1-99 y razón competitiva).
7. Consejo concreto de disciplina de elixir y rotación de 4 cartas.`;

    const runGeminiCall = async () => {
      const interaction = await geminiClient.interactions.create({
        model: GEMINI_TACTICAL_MODEL,
        input: userPrompt,
        system_instruction: CLASH_COACH_SYSTEM_INSTRUCTION,
        store: false,
        generation_config: {
          thinking_level: 'medium',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DECK_ANALYSIS_JSON_SCHEMA,
        },
      });
      const text = interaction.output_text?.trim();
      if (!text) throw new Error('Respuesta vacía de Gemini.');
      return JSON.parse(text) as Omit<AiDeckAnalysis, 'source' | 'model' | 'generatedAt'>;
    };

    try {
      let parsed: Omit<AiDeckAnalysis, 'source' | 'model' | 'generatedAt'>;
      try {
        parsed = await runGeminiCall();
      } catch {
        // 1 reintento breve ante fallo transitorio
        await new Promise((r) => setTimeout(r, 700));
        parsed = await runGeminiCall();
      }

      if (!parsed.headlineVerdictEs || !parsed.gameplan || !Array.isArray(parsed.strengthsEs)) {
        throw new Error('Estructura JSON incompleta devuelta por Gemini.');
      }

      const result: AiDeckAnalysis = {
        source: 'gemini',
        model: GEMINI_TACTICAL_MODEL,
        generatedAt: new Date().toISOString(),
        archetypeEs: parsed.archetypeEs || deckNameEs,
        headlineVerdictEs: parsed.headlineVerdictEs,
        strengthsEs: parsed.strengthsEs.slice(0, 5),
        weaknessesEs: Array.isArray(parsed.weaknessesEs) ? parsed.weaknessesEs.slice(0, 5) : [],
        gameplan: parsed.gameplan,
        matchups: Array.isArray(parsed.matchups) ? parsed.matchups.slice(0, 5) : [],
        upgradePriorities: Array.isArray(parsed.upgradePriorities) ? parsed.upgradePriorities.slice(0, 5) : [],
        elixirDisciplineTipEs: parsed.elixirDisciplineTipEs || '',
      };

      return res.json(result);
    } catch {
      const fallback = buildDeterministicDeckAnalysis({
        deckNameEs,
        cards: sanitizedCards,
        metaWinRate,
        fallbackNotice:
          'Se activó el respaldo táctico determinista porque la consulta a Gemini no pudo completarse en este momento.',
      });
      return res.json(fallback);
    }
  });

  // 5. POST /api/ai/analyze-deck — Contrato unificado DeckTacticalAnalysis con resiliencia HTTP 200
  app.post('/api/ai/analyze-deck', async (req: Request, res: Response) => {
    const body = req.body as {
      deckNameEs?: unknown;
      cards?: unknown;
      metaWinRate?: unknown;
      playerTrophies?: unknown;
      hardCounters?: unknown;
    };

    if (!body || !Array.isArray(body.cards) || body.cards.length !== 8) {
      return res.status(400).json({
        status: 400,
        code: 'SERVER_ERROR',
        message: 'Se requieren exactamente 8 cartas para ejecutar el análisis táctico.',
        hint: 'Envía un mazo reglamentario de 8 cartas únicas.',
      });
    }

    const sanitizedCards = sanitizeIncomingDeckCards(body.cards);
    const uniqueKeys = new Set(sanitizedCards.map((c) => c.key));
    if (uniqueKeys.size !== 8) {
      return res.status(400).json({
        status: 400,
        code: 'SERVER_ERROR',
        message: 'El mazo debe contener exactamente 8 cartas distintas.',
        hint: 'Elimina cartas duplicadas antes de solicitar el análisis táctico.',
      });
    }

    const deckNameEs =
      typeof body.deckNameEs === 'string' && body.deckNameEs.trim().length > 0
        ? body.deckNameEs.trim().slice(0, 80)
        : 'Mazo Competitivo';
    const metaWinRate =
      typeof body.metaWinRate === 'number' && Number.isFinite(body.metaWinRate) ? body.metaWinRate : undefined;
    const playerTrophies =
      typeof body.playerTrophies === 'number' && Number.isFinite(body.playerTrophies) ? body.playerTrophies : undefined;
    const hardCounters = Array.isArray(body.hardCounters)
      ? body.hardCounters
          .slice(0, 6)
          .map((hc) => String((hc as { cardNameEs?: string }).cardNameEs || hc || '').trim())
          .filter(Boolean)
      : [];

    const analysis = await runTacticalDeckAnalysis(
      {
        deckNameEs,
        cards: sanitizedCards,
        metaWinRate,
        playerTrophies,
        hardCounters,
      },
      aiDeps
    );

    return res.status(200).json(analysis);
  });

  return app;
}

async function createServer() {
  const app = createApiApp();

  // Frontend Vite middleware (dev) o archivos estáticos compilados (prod)
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build no encontrado. Ejecuta npm run build.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`RoyaleStrat servidor activo en http://0.0.0.0:${port}`);
  });
}

const isMainModule = Boolean(
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)
);

if (isMainModule) {
  createServer().catch((err) => {
    console.error('Error al iniciar el servidor RoyaleStrat:', err);
    process.exit(1);
  });
}
