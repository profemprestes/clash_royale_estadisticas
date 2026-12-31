// ./src/context/RoyaleContext.tsx
import React, { createContext, useCallback, useEffect, useState } from 'react';
import { ClashApiError, fetchMetaFromApi, fetchPlayerFromApi, fetchServerHealth } from '../services/clashApi';
import { parseRoyaleCsvFile } from '../utils/csvParsers';
import type {
  ActiveNavSection,
  ApiErrorInfo,
  CsvFileKind,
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
  activeNav: ActiveNavSection;
  isDataHubOpen: boolean;
  health: ServerHealthStatus | null;
  loadingHealth: boolean;
  loadingPlayerTag: string | null;
  loadingMeta: boolean;
  playerError: ApiErrorInfo | null;
  metaError: ApiErrorInfo | null;
  toasts: ToastMessage[];

  setActiveNav: (nav: ActiveNavSection) => void;
  setDataHubOpen: (open: boolean) => void;
  setOptimizerStrategy: (strategy: OptimizerStrategy) => void;
  selectAccount: (tag: string) => void;
  addAccount: (tag: string, alias?: string) => { ok: boolean; error?: string };
  updateAccount: (oldTag: string, newTag: string, newAlias: string) => { ok: boolean; error?: string };
  deleteAccount: (tag: string) => void;
  checkServerHealth: () => Promise<void>;
  syncAccountFromApi: (tag?: string) => Promise<void>;
  syncMetaFromApi: (locationId?: string) => Promise<void>;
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

  // Persistencia automática en localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Si se alcanza cuota de almacenamiento del navegador, evitar caída de la app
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
        baseUrl: 'https://api.clashroyale.com/v1',
        checkedAt: new Date().toISOString(),
        ipError: 'No se pudo contactar /api/clash/health.',
      });
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  // Consultar salud/IP saliente al montar en segundo plano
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

  const addAccount = useCallback(
    (rawTag: string, alias?: string): { ok: boolean; error?: string } => {
      const clean = rawTag.trim().replace(/^#/, '').toUpperCase();
      if (!/^[0-9A-Z]{3,15}$/.test(clean)) {
        return { ok: false, error: 'El tag debe tener entre 3 y 15 caracteres alfanuméricos (ej. #89GULJPGL).' };
      }
      const normalized = `#${clean}`;
      let exists = false;
      setWorkspace((prev) => {
        if (prev.accounts.some((a) => a.tag === normalized)) {
          exists = true;
          return { ...prev, activeAccountTag: normalized };
        }
        const nextAcc = createEmptyAccount(normalized, alias || `Cuenta ${normalized}`);
        return {
          ...prev,
          accounts: [...prev.accounts, nextAcc],
          activeAccountTag: normalized,
        };
      });
      if (exists) {
        pushToast('info', `La cuenta ${normalized} ya estaba guardada y fue seleccionada.`);
        return { ok: true };
      }
      pushToast('exito', `Cuenta ${normalized} agregada y guardada localmente.`);
      return { ok: true };
    },
    [pushToast]
  );

  const updateAccount = useCallback(
    (oldTag: string, rawNewTag: string, newAlias: string): { ok: boolean; error?: string } => {
      const clean = rawNewTag.trim().replace(/^#/, '').toUpperCase();
      if (!/^[0-9A-Z]{3,15}$/.test(clean)) {
        return { ok: false, error: 'Tag inválido. Usa solo letras y números (3 a 15 caracteres).' };
      }
      const normalized = `#${clean}`;
      let duplicateError = false;
      setWorkspace((prev) => {
        if (normalized !== oldTag && prev.accounts.some((a) => a.tag === normalized)) {
          duplicateError = true;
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
      if (duplicateError) {
        return { ok: false, error: `Ya existe otra cuenta con el tag ${normalized}.` };
      }
      pushToast('exito', `Cuenta ${normalized} actualizada.`);
      return { ok: true };
    },
    [pushToast]
  );

  const deleteAccount = useCallback(
    (tag: string) => {
      setWorkspace((prev) => {
        if (prev.accounts.length <= 1) {
          return prev;
        }
        const remaining = prev.accounts.filter((a) => a.tag !== tag);
        const nextActive = prev.activeAccountTag === tag ? remaining[0].tag : prev.activeAccountTag;
        return {
          ...prev,
          accounts: remaining,
          activeAccountTag: nextActive,
        };
      });
      pushToast('info', `Cuenta ${tag} eliminada de tu lista local.`);
    },
    [pushToast]
  );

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
                      hardCountersOverride: data.hardCounters.length > 0 ? data.hardCounters : acc.hardCountersOverride,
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
                  hardCountersOverride: data.hardCounters,
                  metaDeckFitCsv: [],
                },
              ];
          return {
            ...prev,
            accounts: nextAccounts,
            activeAccountTag: targetTag,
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

            // Reemplazar registro previo del mismo tipo + cuenta
            const filteredRecords = prev.importedFiles.filter(
              (r) => !(r.kind === payload.kind && r.targetAccountTag === assignedTag)
            );

            return {
              ...prev,
              accounts: nextAccounts,
              meta: nextMeta,
              mergeTactics: nextMerge,
              importedFiles: [newRecord, ...filteredRecords],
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
    setPlayerError(null);
    setMetaError(null);
    pushToast('info', 'Datos locales restablecidos a los presets iniciales.');
  }, [pushToast]);

  const setOptimizerStrategy = useCallback((strategy: OptimizerStrategy) => {
    setWorkspace((prev) => ({ ...prev, optimizerStrategy: strategy }));
  }, []);

  return (
    <RoyaleContext.Provider
      value={{
        accounts: workspace.accounts,
        activeAccountTag: workspace.activeAccountTag,
        meta: workspace.meta,
        mergeTactics: workspace.mergeTactics,
        importedFiles: workspace.importedFiles,
        optimizerStrategy: workspace.optimizerStrategy,
        activeNav,
        isDataHubOpen,
        health,
        loadingHealth,
        loadingPlayerTag,
        loadingMeta,
        playerError,
        metaError,
        toasts,
        setActiveNav,
        setDataHubOpen,
        setOptimizerStrategy,
        selectAccount,
        addAccount,
        updateAccount,
        deleteAccount,
        checkServerHealth,
        syncAccountFromApi,
        syncMetaFromApi,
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
