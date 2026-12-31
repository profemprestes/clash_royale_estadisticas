// ./src/context/RoyaleContext.tsx
import React, { createContext, useCallback, useEffect, useState } from 'react';
import {
  analyzeDeckWithAi as fetchDeckTacticalAnalysis,
  ClashApiError,
  fetchMetaFromApi,
  fetchPlayerFromApi,
  fetchServerHealth,
} from '../services/clashApi';
import { parseRoyaleCsvFile } from '../utils/csvParsers';
import { createDemoWorkspaceData } from '../utils/demoDataset';
import type {
  ActiveNavSection,
  ApiErrorInfo,
  DeckRecommendation,
  DeckTacticalAnalysis,
  HardCounterEntry,
  ImportedCsvRecord,
  MergeTacticsUnit,
  MetaDataset,
  OptimizerStrategy,
  PlayerAccountData,
  ServerHealthStatus,
} from '../utils/types';

const STORAGE_KEY = 'royalestrat_workspace_v1';

interface PersistedWorkspace {
  accounts: PlayerAccountData[];
  activeAccountTag: string;
  meta: MetaDataset;
  mergeTactics: MergeTacticsUnit[];
  importedFiles: ImportedCsvRecord[];
  optimizerStrategy: OptimizerStrategy;
  customDeckKeys: string[];
  isDemoMode: boolean;
}

export interface ToastMessage {
  id: string;
  tone: 'exito' | 'error' | 'info';
  text: string;
}

function createEmptyAccount(tag: string, alias: string): PlayerAccountData {
  const normalizedTag = `#${tag.trim().replace(/^#/, '').toUpperCase()}`;
  return {
    tag: normalizedTag,
    alias: alias.trim() || normalizedTag,
    profile: null,
    cards: [],
    currentDeck: [],
    upcomingChests: [],
    battlelog: [],
    hardCountersOverride: [],
    metaDeckFitCsv: [],
  };
}

const DEFAULT_META: MetaDataset = {
  locationId: 'global',
  locationNameEs: 'Global',
  source: 'vacio',
  updatedAt: null,
  cards: [],
  synergies: [],
  decks: [],
};

function createDefaultWorkspace(): PersistedWorkspace {
  return {
    accounts: [
      createEmptyAccount('#89GULJPGL', 'Cuenta Principal'),
      createEmptyAccount('#20UJ20C8LY', 'Cuenta Secundaria'),
    ],
    activeAccountTag: '#89GULJPGL',
    meta: DEFAULT_META,
    mergeTactics: [],
    importedFiles: [],
    optimizerStrategy: 'equilibrado',
    customDeckKeys: [],
    isDemoMode: false,
  };
}

function loadInitialWorkspace(): PersistedWorkspace {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultWorkspace();
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;
    const accounts =
      Array.isArray(parsed.accounts) && parsed.accounts.length > 0
        ? parsed.accounts
        : createDefaultWorkspace().accounts;
    const activeAccountTag =
      parsed.activeAccountTag && accounts.some((a) => a.tag === parsed.activeAccountTag)
        ? parsed.activeAccountTag
        : accounts[0].tag;

    return {
      accounts,
      activeAccountTag,
      meta: parsed.meta ?? DEFAULT_META,
      mergeTactics: Array.isArray(parsed.mergeTactics) ? parsed.mergeTactics : [],
      importedFiles: Array.isArray(parsed.importedFiles) ? parsed.importedFiles : [],
      optimizerStrategy: parsed.optimizerStrategy ?? 'equilibrado',
      customDeckKeys: Array.isArray(parsed.customDeckKeys) ? parsed.customDeckKeys.slice(0, 8) : [],
      isDemoMode: Boolean(parsed.isDemoMode),
    };
  } catch {
    return createDefaultWorkspace();
  }
}

export interface RoyaleContextValue {
  accounts: PlayerAccountData[];
  activeAccountTag: string;
  meta: MetaDataset;
  mergeTactics: MergeTacticsUnit[];
  importedFiles: ImportedCsvRecord[];
  optimizerStrategy: OptimizerStrategy;
  customDeckKeys: string[];
  isDemoMode: boolean;
  activeNav: ActiveNavSection;
  isDataHubOpen: boolean;
  health: ServerHealthStatus | null;
  loadingHealth: boolean;
  loadingPlayerTag: string | null;
  loadingMeta: boolean;
  playerError: ApiErrorInfo | null;
  metaError: ApiErrorInfo | null;
  toasts: ToastMessage[];
  deckAnalyses: Record<string, DeckTacticalAnalysis>;
  analyzingDeckKey: string | null;

  setActiveNav: (nav: ActiveNavSection) => void;
  setDataHubOpen: (open: boolean) => void;
  setOptimizerStrategy: (strategy: OptimizerStrategy) => void;
  toggleCustomDeckCard: (cardKey: string) => void;
  setCustomDeckKeys: (keys: string[]) => void;
  clearCustomDeck: () => void;
  loadDemoDataset: () => void;
  selectAccount: (tag: string) => void;
  addAccount: (tag: string, alias?: string) => { ok: boolean; error?: string };
  updateAccount: (oldTag: string, newTag: string, newAlias: string) => { ok: boolean; error?: string };
  deleteAccount: (tag: string) => void;
  checkServerHealth: () => Promise<void>;
  syncAccountFromApi: (tag?: string) => Promise<void>;
  syncMetaFromApi: (locationId?: string) => Promise<void>;
  analyzeDeckWithAi: (
    deck: DeckRecommendation,
    hardCounters: HardCounterEntry[],
    playerTrophies?: number
  ) => Promise<void>;
  importCsvFiles: (files: FileList | File[], targetAccountTag?: string) => Promise<{ imported: number; errors: string[] }>;
  removeImportedFile: (recordId: string) => void;
  clearAllData: () => void;
  dismissToast: (id: string) => void;
  clearPlayerError: () => void;
  clearMetaError: () => void;
}

export const RoyaleContext = createContext<RoyaleContextValue | null>(null);

export const RoyaleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [workspace, setWorkspace] = useState<PersistedWorkspace>(loadInitialWorkspace);
  const [activeNav, setActiveNav] = useState<ActiveNavSection>('cuentas');
  const [isDataHubOpen, setDataHubOpen] = useState(false);

  const [health, setHealth] = useState<ServerHealthStatus | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [loadingPlayerTag, setLoadingPlayerTag] = useState<string | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [playerError, setPlayerError] = useState<ApiErrorInfo | null>(null);
  const [metaError, setMetaError] = useState<ApiErrorInfo | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [deckAnalyses, setDeckAnalyses] = useState<Record<string, DeckTacticalAnalysis>>({});
  const [analyzingDeckKey, setAnalyzingDeckKey] = useState<string | null>(null);

  const pushToast = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignorar si se alcanza cuota de almacenamiento local
    }
  }, [workspace]);

  const checkServerHealth = useCallback(async () => {
    setLoadingHealth(true);
    try {
      const data = await fetchServerHealth();
      setHealth(data);
    } catch {
      setHealth({
        ok: false,
        outboundIp: null,
        apiKeyConfigured: false,
        geminiConfigured: false,
        baseUrl: 'https://api.clashroyale.com/v1',
        checkedAt: new Date().toISOString(),
        ipError: 'No se pudo contactar /api/clash/health.',
      });
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    void checkServerHealth();
  }, [checkServerHealth]);

  const selectAccount = useCallback((tag: string) => {
    setPlayerError(null);
    setWorkspace((prev) => ({
      ...prev,
      activeAccountTag: tag,
    }));
  }, []);

  // Validación previa fuera del updater sin mutar variables externas (seguro para React 19)
  const addAccount = useCallback(
    (rawTag: string, alias?: string): { ok: boolean; error?: string } => {
      const clean = rawTag.trim().replace(/^#/, '').toUpperCase();
      if (!/^[0-9A-Z]{3,15}$/.test(clean)) {
        return { ok: false, error: 'El tag debe tener entre 3 y 15 caracteres alfanuméricos (ej. #89GULJPGL).' };
      }
      const normalized = `#${clean}`;
      const alreadyExists = workspace.accounts.some((a) => a.tag === normalized);

      if (alreadyExists) {
        setWorkspace((prev) => ({
          ...prev,
          activeAccountTag: normalized,
        }));
        pushToast('info', `La cuenta ${normalized} ya estaba guardada y fue seleccionada.`);
        return { ok: true };
      }

      const nextAcc = createEmptyAccount(normalized, alias || `Cuenta ${normalized}`);
      setWorkspace((prev) => {
        if (prev.accounts.some((a) => a.tag === normalized)) {
          return { ...prev, activeAccountTag: normalized };
        }
        return {
          ...prev,
          accounts: [...prev.accounts, nextAcc],
          activeAccountTag: normalized,
        };
      });
      pushToast('exito', `Cuenta ${normalized} agregada y guardada localmente.`);
      return { ok: true };
    },
    [workspace.accounts, pushToast]
  );

  // Validación previa fuera del updater sin mutar variables externas (seguro para React 19)
  const updateAccount = useCallback(
    (oldTag: string, rawNewTag: string, newAlias: string): { ok: boolean; error?: string } => {
      const clean = rawNewTag.trim().replace(/^#/, '').toUpperCase();
      if (!/^[0-9A-Z]{3,15}$/.test(clean)) {
        return { ok: false, error: 'Tag inválido. Usa solo letras y números (3 a 15 caracteres).' };
      }
      const normalized = `#${clean}`;
      const hasDuplicate =
        normalized !== oldTag && workspace.accounts.some((a) => a.tag === normalized);

      if (hasDuplicate) {
        return { ok: false, error: `Ya existe otra cuenta con el tag ${normalized}.` };
      }

      setWorkspace((prev) => {
        if (normalized !== oldTag && prev.accounts.some((a) => a.tag === normalized)) {
          return prev;
        }
        const updated = prev.accounts.map((acc) => {
          if (acc.tag !== oldTag) return acc;
          const tagChanged = normalized !== oldTag;
          return {
            ...(tagChanged ? createEmptyAccount(normalized, newAlias) : acc),
            tag: normalized,
            alias: newAlias.trim() || normalized,
          };
        });
        return {
          ...prev,
          accounts: updated,
          activeAccountTag: prev.activeAccountTag === oldTag ? normalized : prev.activeAccountTag,
        };
      });
      pushToast('exito', `Cuenta ${normalized} actualizada.`);
      return { ok: true };
    },
    [workspace.accounts, pushToast]
  );

  const deleteAccount = useCallback(
    (tag: string) => {
      if (workspace.accounts.length <= 1) return;
      setWorkspace((prev) => {
        if (prev.accounts.length <= 1) return prev;
        const remaining = prev.accounts.filter((a) => a.tag !== tag);
        const nextActive = prev.activeAccountTag === tag ? remaining[0].tag : prev.activeAccountTag;
        return {
          ...prev,
          accounts: remaining,
          activeAccountTag: nextActive,
          importedFiles: prev.importedFiles.filter((f) => f.targetAccountTag !== tag),
        };
      });
      pushToast('info', `Cuenta ${tag} eliminada de tu lista local.`);
    },
    [workspace.accounts.length, pushToast]
  );

  // Al sincronizar desde la API, limpiar overrides CSV obsoletos de esa cuenta
  const syncAccountFromApi = useCallback(
    async (tagOverride?: string) => {
      const targetTag = tagOverride || workspace.activeAccountTag;
      setLoadingPlayerTag(targetTag);
      setPlayerError(null);
      try {
        const data = await fetchPlayerFromApi(targetTag);
        setWorkspace((prev) => {
          const exists = prev.accounts.some((a) => a.tag === targetTag);
          const nextAccounts = exists
            ? prev.accounts.map((acc) =>
                acc.tag === targetTag
                  ? {
                      ...acc,
                      alias: acc.alias.startsWith('Cuenta ') ? data.profile.name : acc.alias,
                      profile: data.profile,
                      cards: data.cards,
                      currentDeck: data.currentDeck,
                      upcomingChests: data.upcomingChests,
                      battlelog: data.battlelog,
                      // Limpiar overrides obsoletos provenientes de CSV antiguos
                      hardCountersOverride: [],
                      metaDeckFitCsv: [],
                    }
                  : acc
              )
            : [
                ...prev.accounts,
                {
                  tag: targetTag,
                  alias: data.profile.name,
                  profile: data.profile,
                  cards: data.cards,
                  currentDeck: data.currentDeck,
                  upcomingChests: data.upcomingChests,
                  battlelog: data.battlelog,
                  hardCountersOverride: [],
                  metaDeckFitCsv: [],
                },
              ];

          const cleanedImports = prev.importedFiles.filter(
            (file) =>
              !(
                file.targetAccountTag === targetTag &&
                (file.kind === 'player_battlelog' ||
                  file.kind === 'player_hard_counters' ||
                  file.kind === 'player_meta_deck_fit')
              )
          );

          return {
            ...prev,
            accounts: nextAccounts,
            activeAccountTag: targetTag,
            importedFiles: cleanedImports,
            isDemoMode: false,
          };
        });
        pushToast('exito', `Datos sincronizados en vivo para ${data.profile.name} (${targetTag}).`);
      } catch (err) {
        if (err instanceof ClashApiError) {
          setPlayerError(err.info);
        } else {
          setPlayerError({
            status: 500,
            code: 'SERVER_ERROR',
            message: 'No se pudo consultar la cuenta en la API oficial.',
            hint: 'Intenta de nuevo o importa tus archivos CSV de Google Colab.',
          });
        }
      } finally {
        setLoadingPlayerTag(null);
      }
    },
    [workspace.activeAccountTag, pushToast]
  );

  const syncMetaFromApi = useCallback(
    async (locationId = 'global') => {
      setLoadingMeta(true);
      setMetaError(null);
      try {
        const metaData = await fetchMetaFromApi(locationId);
        setWorkspace((prev) => ({
          ...prev,
          meta: metaData,
          // Retirar marcas CSV de Meta reemplazadas por datos en vivo
          importedFiles: prev.importedFiles.filter(
            (f) => f.kind !== 'meta_cards_analysis' && f.kind !== 'meta_top_decks'
          ),
          isDemoMode: false,
        }));
        pushToast(
          'exito',
          `Meta ${metaData.locationNameEs} actualizado (${metaData.sampledBattles ?? 0} batallas analizadas).`
        );
      } catch (err) {
        if (err instanceof ClashApiError) {
          setMetaError(err.info);
        } else {
          setMetaError({
            status: 500,
            code: 'SERVER_ERROR',
            message: 'Error inesperado al actualizar el Meta.',
            hint: 'Puedes cargar meta_cards_analysis.csv y meta_top_decks.csv en modo offline.',
          });
        }
      } finally {
        setLoadingMeta(false);
      }
    },
    [pushToast]
  );

  const analyzeDeckWithAi = useCallback(
    async (
      deck: DeckRecommendation,
      hardCounters: HardCounterEntry[],
      playerTrophies?: number
    ) => {
      const cacheKey = `${workspace.activeAccountTag}:${deck.signature}`;
      setAnalyzingDeckKey(cacheKey);
      try {
        const analysis = await fetchDeckTacticalAnalysis({
          deckNameEs: deck.nameEs,
          cards: deck.cards,
          metaWinRate: deck.winrateMeta,
          playerTrophies,
          hardCounters: hardCounters.slice(0, 6).map((h) => ({
            cardNameEs: h.cardNameEs,
            lossRate: h.lossRate,
          })),
          matchedSynergies: deck.breakdown.matchedSynergies,
        });
        setDeckAnalyses((prev) => ({
          ...prev,
          [cacheKey]: analysis,
        }));
        pushToast(
          analysis.source === 'gemini' ? 'exito' : 'info',
          analysis.source === 'gemini'
            ? `Análisis con IA Gemini completado para ${deck.nameEs}.`
            : `Análisis Determinista generado para ${deck.nameEs}.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error al analizar el mazo.';
        pushToast('error', msg);
      } finally {
        setAnalyzingDeckKey(null);
      }
    },
    [workspace.activeAccountTag, pushToast]
  );

  const importCsvFiles = useCallback(
    async (
      files: FileList | File[],
      targetAccountTagOverride?: string
    ): Promise<{ imported: number; errors: string[] }> => {
      const fileArray = Array.from(files);
      const errors: string[] = [];
      let importedCount = 0;

      for (const file of fileArray) {
        if (!file.name.toLowerCase().endsWith('.csv')) {
          errors.push(`"${file.name}" no es un archivo .csv.`);
          continue;
        }
        try {
          const payload = await parseRoyaleCsvFile(file);
          const resolvedTag = payload.detectedAccountTag || targetAccountTagOverride || workspace.activeAccountTag;

          setWorkspace((prev) => {
            let nextAccounts = [...prev.accounts];
            let nextMeta = { ...prev.meta };
            let nextMerge = prev.mergeTactics;
            let assignedTag: string | undefined;

            const ensureAccount = (tag: string) => {
              if (!nextAccounts.some((a) => a.tag === tag)) {
                nextAccounts.push(createEmptyAccount(tag, `Cuenta ${tag}`));
              }
            };

            if (payload.kind === 'meta_cards_analysis' && payload.metaCards) {
              nextMeta = {
                ...nextMeta,
                source: 'csv',
                updatedAt: new Date().toISOString(),
                cards: payload.metaCards,
              };
            } else if (payload.kind === 'meta_top_decks' && payload.metaDecks) {
              nextMeta = {
                ...nextMeta,
                source: 'csv',
                updatedAt: new Date().toISOString(),
                decks: payload.metaDecks,
                synergies:
                  payload.metaSynergies && payload.metaSynergies.length > 0
                    ? payload.metaSynergies
                    : nextMeta.synergies,
              };
            } else if (payload.kind === 'merge_tactics_strategy_summary' && payload.mergeTactics) {
              nextMerge = payload.mergeTactics;
            } else if (
              payload.kind === 'player_battlelog' ||
              payload.kind === 'player_hard_counters' ||
              payload.kind === 'player_meta_deck_fit'
            ) {
              assignedTag = resolvedTag;
              ensureAccount(resolvedTag);
              nextAccounts = nextAccounts.map((acc) => {
                if (acc.tag !== resolvedTag) return acc;
                if (payload.kind === 'player_battlelog' && payload.battlelog) {
                  return { ...acc, battlelog: payload.battlelog };
                }
                if (payload.kind === 'player_hard_counters' && payload.hardCounters) {
                  return { ...acc, hardCountersOverride: payload.hardCounters };
                }
                if (payload.kind === 'player_meta_deck_fit' && payload.metaDeckFit) {
                  return { ...acc, metaDeckFitCsv: payload.metaDeckFit };
                }
                return acc;
              });
            }

            const newRecord: ImportedCsvRecord = {
              id: `${payload.kind}-${assignedTag || 'global'}-${Date.now()}`,
              fileName: payload.fileName,
              kind: payload.kind,
              rowCount: payload.rowCount,
              importedAt: new Date().toISOString(),
              targetAccountTag: assignedTag,
            };

            const filteredRecords = prev.importedFiles.filter(
              (r) => !(r.kind === payload.kind && r.targetAccountTag === assignedTag)
            );

            return {
              ...prev,
              accounts: nextAccounts,
              meta: nextMeta,
              mergeTactics: nextMerge,
              importedFiles: [newRecord, ...filteredRecords],
              isDemoMode: false,
            };
          });

          importedCount += 1;
        } catch (err) {
          errors.push(err instanceof Error ? err.message : `Error al leer "${file.name}".`);
        }
      }

      if (importedCount > 0) {
        pushToast(
          'exito',
          `${importedCount} ${importedCount === 1 ? 'archivo CSV importado' : 'archivos CSV importados'} y traducido al español.`
        );
      }
      if (errors.length > 0) {
        pushToast('error', errors[0]);
      }

      return { imported: importedCount, errors };
    },
    [workspace.activeAccountTag, pushToast]
  );

  const removeImportedFile = useCallback(
    (recordId: string) => {
      setWorkspace((prev) => {
        const target = prev.importedFiles.find((f) => f.id === recordId);
        if (!target) return prev;

        let nextMeta = { ...prev.meta };
        let nextMerge = prev.mergeTactics;
        let nextAccounts = prev.accounts;

        if (target.kind === 'meta_cards_analysis') {
          nextMeta = { ...nextMeta, cards: [], source: nextMeta.decks.length > 0 ? nextMeta.source : 'vacio' };
        } else if (target.kind === 'meta_top_decks') {
          nextMeta = {
            ...nextMeta,
            decks: [],
            synergies: [],
            source: nextMeta.cards.length > 0 ? nextMeta.source : 'vacio',
          };
        } else if (target.kind === 'merge_tactics_strategy_summary') {
          nextMerge = [];
        } else if (target.targetAccountTag) {
          nextAccounts = prev.accounts.map((acc) => {
            if (acc.tag !== target.targetAccountTag) return acc;
            if (target.kind === 'player_battlelog') return { ...acc, battlelog: [] };
            if (target.kind === 'player_hard_counters') return { ...acc, hardCountersOverride: [] };
            if (target.kind === 'player_meta_deck_fit') return { ...acc, metaDeckFitCsv: [] };
            return acc;
          });
        }

        return {
          ...prev,
          accounts: nextAccounts,
          meta: nextMeta,
          mergeTactics: nextMerge,
          importedFiles: prev.importedFiles.filter((f) => f.id !== recordId),
        };
      });
      pushToast('info', 'Archivo CSV eliminado del almacenamiento local.');
    },
    [pushToast]
  );

  const clearAllData = useCallback(() => {
    const fresh = createDefaultWorkspace();
    setWorkspace(fresh);
    setDeckAnalyses({});
    setPlayerError(null);
    setMetaError(null);
    pushToast('info', 'Datos locales restablecidos al estado inicial vacío.');
  }, [pushToast]);

  const setOptimizerStrategy = useCallback((strategy: OptimizerStrategy) => {
    setWorkspace((prev) => ({ ...prev, optimizerStrategy: strategy }));
  }, []);

  const toggleCustomDeckCard = useCallback((cardKey: string) => {
    setWorkspace((prev) => {
      const exists = prev.customDeckKeys.includes(cardKey);
      if (exists) {
        return {
          ...prev,
          customDeckKeys: prev.customDeckKeys.filter((k) => k !== cardKey),
        };
      }
      if (prev.customDeckKeys.length >= 8) {
        return prev;
      }
      return {
        ...prev,
        customDeckKeys: [...prev.customDeckKeys, cardKey],
      };
    });
  }, []);

  const setCustomDeckKeys = useCallback((keys: string[]) => {
    const unique = Array.from(new Set(keys)).slice(0, 8);
    setWorkspace((prev) => ({
      ...prev,
      customDeckKeys: unique,
    }));
  }, []);

  const clearCustomDeck = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      customDeckKeys: [],
    }));
  }, []);

  const loadDemoDataset = useCallback(() => {
    const demo = createDemoWorkspaceData();
    setWorkspace((prev) => ({
      ...prev,
      accounts: demo.accounts,
      activeAccountTag: demo.activeAccountTag,
      meta: demo.meta,
      mergeTactics: demo.mergeTactics,
      customDeckKeys: demo.customDeckKeys,
      importedFiles: [],
      isDemoMode: true,
    }));
    setDeckAnalyses({});
    setPlayerError(null);
    setMetaError(null);
    pushToast('exito', 'Dataset de demostración cargado en español. Puedes restablecerlo en cualquier momento.');
  }, [pushToast]);

  return (
    <RoyaleContext.Provider
      value={{
        accounts: workspace.accounts,
        activeAccountTag: workspace.activeAccountTag,
        meta: workspace.meta,
        mergeTactics: workspace.mergeTactics,
        importedFiles: workspace.importedFiles,
        optimizerStrategy: workspace.optimizerStrategy,
        customDeckKeys: workspace.customDeckKeys,
        isDemoMode: workspace.isDemoMode,
        activeNav,
        isDataHubOpen,
        health,
        loadingHealth,
        loadingPlayerTag,
        loadingMeta,
        playerError,
        metaError,
        toasts,
        deckAnalyses,
        analyzingDeckKey,
        setActiveNav,
        setDataHubOpen,
        setOptimizerStrategy,
        toggleCustomDeckCard,
        setCustomDeckKeys,
        clearCustomDeck,
        loadDemoDataset,
        selectAccount,
        addAccount,
        updateAccount,
        deleteAccount,
        checkServerHealth,
        syncAccountFromApi,
        syncMetaFromApi,
        analyzeDeckWithAi,
        importCsvFiles,
        removeImportedFile,
        clearAllData,
        dismissToast,
        clearPlayerError: () => setPlayerError(null),
        clearMetaError: () => setMetaError(null),
      }}
    >
      {children}
    </RoyaleContext.Provider>
  );
};
