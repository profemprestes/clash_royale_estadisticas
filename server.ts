// ./server.ts
import 'dotenv/config';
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
import { computeHardCountersFromBattles } from './src/lib/deck-optimizer.ts';
import type {
  BattleRecord,
  CardSynergyPair,
  MetaCardStat,
  MetaDeck,
  PlayerCard,
  PlayerProfileSummary,
  UpcomingChest,
} from './src/utils/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_CLASH_BASE_URL = 'https://api.clashroyale.com/v1';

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

async function createServer() {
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

    // Consultar top 20 Path of Legend (con fallback a rankings de trofeos si la región no soporta PoL directo)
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

    // Obtener battlelogs en lotes controlados de 5 jugadores para evitar 429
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

      // Cartas individuales
      for (const key of uniqueKeys) {
        const cur = cardStatsMap.get(key) || { matches: 0, wins: 0 };
        cur.matches += 1;
        if (sample.won) cur.wins += 1;
        cardStatsMap.set(key, cur);
      }

      // Pares de sinergia
      for (let i = 0; i < uniqueKeys.length; i++) {
        for (let j = i + 1; j < uniqueKeys.length; j++) {
          const pairKey = `${uniqueKeys[i]}|${uniqueKeys[j]}`;
          const cur = pairStatsMap.get(pairKey) || { a: uniqueKeys[i], b: uniqueKeys[j], matches: 0, wins: 0 };
          cur.matches += 1;
          if (sample.won) cur.wins += 1;
          pairStatsMap.set(pairKey, cur);
        }
      }

      // Mazo completo de 8 cartas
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

createServer().catch((err) => {
  console.error('Error al iniciar el servidor RoyaleStrat:', err);
  process.exit(1);
});
