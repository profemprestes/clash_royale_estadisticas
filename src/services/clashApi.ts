// ./src/services/clashApi.ts
import type {
  AiDeckAnalysis,
  ApiErrorInfo,
  BattleRecord,
  DeckRecommendationCard,
  DeckTacticalAnalysis,
  HardCounterEntry,
  MetaDataset,
  PlayerCard,
  PlayerProfileSummary,
  ServerHealthStatus,
  UpcomingChest,
} from '../utils/types';

export interface PlayerApiResponse {
  profile: PlayerProfileSummary;
  cards: PlayerCard[];
  currentDeck: PlayerCard[];
  upcomingChests: UpcomingChest[];
  battlelog: BattleRecord[];
  hardCounters: HardCounterEntry[];
}

export interface AnalyzeDeckRequestPayload {
  deckNameEs: string;
  cards: DeckRecommendationCard[];
  metaWinRate?: number;
  playerTrophies?: number;
  hardCounters?: Array<{ cardNameEs: string; lossRate: number }>;
  matchedSynergies?: string[];
}

export class ClashApiError extends Error {
  public readonly info: ApiErrorInfo;

  constructor(info: ApiErrorInfo) {
    super(info.message);
    this.name = 'ClashApiError';
    this.info = info;
  }
}

async function parseErrorResponse(res: Response): Promise<ClashApiError> {
  try {
    const body = (await res.json()) as Partial<ApiErrorInfo>;
    return new ClashApiError({
      status: body.status ?? res.status,
      code:
        body.code ??
        (res.status === 403
          ? 'FORBIDDEN_IP_OR_KEY'
          : res.status === 404
            ? 'NOT_FOUND'
            : res.status === 429
              ? 'RATE_LIMIT'
              : 'SERVER_ERROR'),
      message: body.message || `Error HTTP ${res.status} al consultar el servidor.`,
      hint: body.hint || 'Verifica tu conexión o utiliza la importación de archivos CSV.',
      outboundIp: body.outboundIp ?? null,
    });
  } catch {
    return new ClashApiError({
      status: res.status,
      code: 'SERVER_ERROR',
      message: `Respuesta inesperada del servidor (HTTP ${res.status}).`,
      hint: 'Reintenta en unos segundos o trabaja en modo offline importando CSV.',
    });
  }
}

export async function fetchServerHealth(): Promise<ServerHealthStatus> {
  try {
    const res = await fetch('/api/clash/health', { headers: { Accept: 'application/json' } });
    if (!res.ok) {
      throw await parseErrorResponse(res);
    }
    return (await res.json()) as ServerHealthStatus;
  } catch (err) {
    if (err instanceof ClashApiError) throw err;
    throw new ClashApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'No se pudo conectar con el servidor local de RoyaleStrat.',
      hint: 'Comprueba que el servidor backend esté activo.',
    });
  }
}

export async function fetchPlayerFromApi(tag: string): Promise<PlayerApiResponse> {
  const normalized = tag.trim().replace(/^#/, '').toUpperCase();
  try {
    const res = await fetch(`/api/clash/player?tag=${encodeURIComponent(normalized)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw await parseErrorResponse(res);
    }
    return (await res.json()) as PlayerApiResponse;
  } catch (err) {
    if (err instanceof ClashApiError) throw err;
    throw new ClashApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Error de red al consultar el perfil del jugador.',
      hint: 'Revisa tu conexión o importa archivos player_*_battlelog.csv.',
    });
  }
}

export async function fetchMetaFromApi(locationId = 'global'): Promise<MetaDataset> {
  try {
    const res = await fetch(`/api/clash/meta?locationId=${encodeURIComponent(locationId)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw await parseErrorResponse(res);
    }
    return (await res.json()) as MetaDataset;
  } catch (err) {
    if (err instanceof ClashApiError) throw err;
    throw new ClashApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Error de red al consultar el Meta Global/Regional.',
      hint: 'Puedes cargar meta_cards_analysis.csv y meta_top_decks.csv en modo offline.',
    });
  }
}

export async function analyzeDeckWithAi(
  payload: AnalyzeDeckRequestPayload
): Promise<DeckTacticalAnalysis> {
  try {
    const res = await fetch('/api/ai/analyze-deck', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw await parseErrorResponse(res);
    }
    return (await res.json()) as DeckTacticalAnalysis;
  } catch (err) {
    if (err instanceof ClashApiError) throw err;
    throw new ClashApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'No se pudo completar el análisis táctico con el servidor.',
      hint: 'Verifica que el servidor esté en ejecución y vuelve a intentarlo.',
    });
  }
}

export async function requestDeckAiAnalysis(payload: AnalyzeDeckRequestPayload): Promise<AiDeckAnalysis> {
  try {
    const res = await fetch('/api/clash/analyze-deck', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw await parseErrorResponse(res);
    }
    return (await res.json()) as AiDeckAnalysis;
  } catch (err) {
    if (err instanceof ClashApiError) throw err;
    throw new ClashApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'No se pudo completar el análisis táctico con el servidor.',
      hint: 'Verifica que el servidor esté en ejecución y vuelve a intentarlo.',
    });
  }
}
