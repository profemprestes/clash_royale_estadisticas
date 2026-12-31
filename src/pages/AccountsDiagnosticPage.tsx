// ./src/pages/AccountsDiagnosticPage.tsx
import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Check,
  Edit3,
  Package,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Swords,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { EmptyStatePanel } from '../components/EmptyStatePanel';
import { ErrorBanner } from '../components/ErrorBanner';
import { TacticalCardTile } from '../components/TacticalCardTile';
import { useIsMobile, useRoyale } from '../hooks/useRoyale';
import type { CardRarity } from '../utils/types';

const RARITY_FILTERS: Array<'Todas' | CardRarity> = [
  'Todas',
  'Común',
  'Especial',
  'Épica',
  'Legendaria',
  'Campeón',
];

const CHEST_TIER_STYLES = {
  estandar: 'border-[#2D4F8E]/80 bg-gradient-to-b from-[#15294F] to-[#0C1A36] text-slate-200',
  especial: 'border-amber-400/60 bg-gradient-to-b from-[#34240D] to-[#171B33] text-amber-200',
  epico: 'border-fuchsia-400/65 bg-gradient-to-b from-[#2F164A] to-[#151A36] text-fuchsia-200',
  legendario:
    'border-cyan-300/75 bg-gradient-to-b from-[#123856] via-[#1B244F] to-[#0D1A36] text-cyan-200 shadow-[0_0_16px_-6px_rgba(34,211,238,0.45)]',
};

export const AccountsDiagnosticPage: React.FC = () => {
  const {
    accounts,
    activeAccount,
    selectAccount,
    addAccount,
    updateAccount,
    deleteAccount,
    syncAccountFromApi,
    loadingPlayerTag,
    playerError,
    clearPlayerError,
    setDataHubOpen,
    loadDemoDataset,
    activeHardCounters,
    recentBattleStats,
    historicalWinRate,
  } = useRoyale();

  const isMobile = useIsMobile(640);
  const isCompactMobile = useIsMobile(420);

  // Gestión de cuentas y confirmación destructiva
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [newAlias, setNewAlias] = useState('');
  const [addFormError, setAddFormError] = useState<string | null>(null);

  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [editTagValue, setEditTagValue] = useState('');
  const [editAliasValue, setEditAliasValue] = useState('');
  const [editFormError, setEditFormError] = useState<string | null>(null);
  const [pendingDeleteTag, setPendingDeleteTag] = useState<string | null>(null);

  // Filtros de colección de cartas y batallas recientes
  const [cardSearch, setCardSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<'Todas' | CardRarity>('Todas');
  const [onlyEvolved, setOnlyEvolved] = useState(false);
  const [cardSort, setCardSort] = useState<'nivel' | 'elixir' | 'nombre'>('nivel');
  const [collectionView, setCollectionView] = useState<'tarjetas' | 'tabla'>('tarjetas');
  const [battleOutcomeFilter, setBattleOutcomeFilter] = useState<'todas' | 'victoria' | 'derrota'>('todas');

  const isLoadingActive = loadingPlayerTag === activeAccount?.tag;

  const hasAnyAccountData = Boolean(
    activeAccount &&
      (activeAccount.profile ||
        activeAccount.cards.length > 0 ||
        activeAccount.battlelog.length > 0 ||
        activeHardCounters.length > 0)
  );

  const filteredCards = useMemo(() => {
    const list = activeAccount?.cards || [];
    const q = cardSearch.trim().toLowerCase();
    return list
      .filter((c) => {
        if (rarityFilter !== 'Todas' && c.rarity !== rarityFilter) return false;
        if (onlyEvolved && c.evolutionLevel <= 0) return false;
        if (q && !c.nameEs.toLowerCase().includes(q) && !c.nameEn.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (cardSort === 'elixir') return a.elixir - b.elixir || a.nameEs.localeCompare(b.nameEs, 'es');
        if (cardSort === 'nombre') return a.nameEs.localeCompare(b.nameEs, 'es');
        if (b.displayLevel !== a.displayLevel) return b.displayLevel - a.displayLevel;
        return b.evolutionLevel - a.evolutionLevel || a.nameEs.localeCompare(b.nameEs, 'es');
      });
  }, [activeAccount?.cards, cardSearch, rarityFilter, onlyEvolved, cardSort]);

  const collectionStats = useMemo(() => {
    const list = activeAccount?.cards || [];
    const evolved = list.filter((c) => c.evolutionLevel > 0).length;
    const maxed = list.filter((c) => c.displayLevel >= c.displayMaxLevel - 1).length;
    return { total: list.length, evolved, maxed };
  }, [activeAccount?.cards]);

  const hardCountersChartData = useMemo(() => {
    const maxLen = isCompactMobile ? 9 : isMobile ? 12 : 16;
    return activeHardCounters.slice(0, isCompactMobile ? 6 : isMobile ? 8 : 10).map((hc) => ({
      ...hc,
      shortName: hc.cardNameEs.length > maxLen ? `${hc.cardNameEs.slice(0, maxLen - 1)}…` : hc.cardNameEs,
    }));
  }, [activeHardCounters, isMobile, isCompactMobile]);

  const topHardCounterKeySet = useMemo(() => {
    return new Set(activeHardCounters.slice(0, 5).filter((hc) => hc.lossRate >= 50).map((hc) => hc.cardKey));
  }, [activeHardCounters]);

  const winrateTrendData = useMemo(() => {
    const sample = (activeAccount?.battlelog || []).slice(0, 25).reverse();
    let wins = 0;
    let decided = 0;
    return sample.map((b, idx) => {
      if (b.result === 'victoria') {
        wins += 1;
        decided += 1;
      } else if (b.result === 'derrota') {
        decided += 1;
      }
      const winRate = decided > 0 ? Number(((wins / decided) * 100).toFixed(1)) : 50;
      return {
        order: idx + 1,
        label: `#${idx + 1}`,
        winRate,
        result: b.result,
        crowns: `${b.playerCrowns}-${b.opponentCrowns}`,
        modeEs: b.gameModeEs,
        opponentName: b.opponentName || 'Rival',
      };
    });
  }, [activeAccount?.battlelog]);

  const filteredBattles = useMemo(() => {
    const list = (activeAccount?.battlelog || []).slice(0, 25);
    if (battleOutcomeFilter === 'todas') return list;
    return list.filter((b) => b.result === battleOutcomeFilter);
  }, [activeAccount?.battlelog, battleOutcomeFilter]);

  const pendingDeleteAccount = useMemo(
    () => accounts.find((a) => a.tag === pendingDeleteTag) || null,
    [accounts, pendingDeleteTag]
  );

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setAddFormError(null);
    const res = addAccount(newTag, newAlias);
    if (!res.ok) {
      setAddFormError(res.error || 'No se pudo agregar la cuenta.');
      return;
    }
    setNewTag('');
    setNewAlias('');
    setShowAddForm(false);
  };

  const startEditing = (tag: string, alias: string) => {
    setEditingTag(tag);
    setEditTagValue(tag);
    setEditAliasValue(alias);
    setEditFormError(null);
  };

  const handleSaveEdit = (oldTag: string) => {
    const res = updateAccount(oldTag, editTagValue, editAliasValue);
    if (!res.ok) {
      setEditFormError(res.error || 'No se pudo actualizar la cuenta.');
      return;
    }
    setEditingTag(null);
    setEditFormError(null);
  };

  const confirmDeleteAccount = () => {
    if (!pendingDeleteTag) return;
    deleteAccount(pendingDeleteTag);
    setPendingDeleteTag(null);
  };

  return (
    <div className="space-y-8">
      {/* Encabezado y selector de cuentas */}
      <section className="space-y-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="royal-heading text-2xl sm:text-3xl font-extrabold text-slate-50">
              Mis Cuentas y Diagnóstico
            </h1>
            <p className="mt-1 text-sm text-sky-200/75">
              Administra tus cuentas guardadas, revisa trofeos, ciclo de cofres y cartas rivales que más te complican.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="btn-royal-slate inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4 text-amber-300" />
              <span>Agregar #PLAYER_TAG</span>
            </button>

            <button
              type="button"
              onClick={() => void syncAccountFromApi(activeAccount?.tag)}
              disabled={isLoadingActive}
              className="btn-royal-gold inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoadingActive ? 'animate-spin' : ''}`} />
              <span>{isLoadingActive ? 'Sincronizando...' : `Sincronizar ${activeAccount?.tag}`}</span>
            </button>
          </div>
        </div>

        {/* Selector horizontal de cuentas guardadas */}
        <div className="flex flex-wrap items-center gap-2.5">
          {accounts.map((acc) => {
            const isActive = acc.tag === activeAccount?.tag;
            const isEditing = editingTag === acc.tag;

            if (isEditing) {
              return (
                <div
                  key={acc.tag}
                  className="flex flex-col gap-1.5 rounded-xl border border-amber-400/60 bg-[#12264B] px-3 py-2 shadow-md"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editAliasValue}
                      onChange={(e) => {
                        setEditAliasValue(e.target.value);
                        if (editFormError) setEditFormError(null);
                      }}
                      placeholder="Alias"
                      aria-label="Editar alias de cuenta"
                      className="w-32 rounded-md border border-[#2C4F8F] bg-[#07132A] px-2 py-1 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editTagValue}
                      onChange={(e) => {
                        setEditTagValue(e.target.value);
                        if (editFormError) setEditFormError(null);
                      }}
                      placeholder="#89GULJPGL"
                      aria-label="Editar etiqueta de jugador"
                      className="w-28 rounded-md border border-[#2C4F8F] bg-[#07132A] px-2 py-1 font-mono text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(acc.tag)}
                      aria-label="Guardar cuenta"
                      className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTag(null);
                        setEditFormError(null);
                      }}
                      aria-label="Cancelar edición"
                      className="btn-royal-slate rounded-md p-1.5 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {editFormError && (
                    <p role="alert" className="text-[11px] font-semibold text-rose-300">
                      {editFormError}
                    </p>
                  )}
                </div>
              );
            }

            return (
              <div
                key={acc.tag}
                className={`flex items-center rounded-xl border transition-all ${
                  isActive
                    ? 'border-amber-400/70 bg-gradient-to-b from-[#173468] to-[#102348] text-slate-50 shadow-[inset_0_1px_0_rgba(254,240,138,0.2)]'
                    : 'border-[#22417A]/80 bg-[#0D1D3B] text-slate-300 hover:border-[#3A65B3]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectAccount(acc.tag)}
                  className="flex items-center gap-2 px-3.5 py-2 text-left cursor-pointer whitespace-nowrap"
                >
                  <span className="text-xs font-bold">{acc.profile?.name || acc.alias}</span>
                  <span className="text-sky-400/50" aria-hidden="true">·</span>
                  <span className="font-mono text-xs text-amber-300 tabular-nums">{acc.tag}</span>
                  {acc.profile && (
                    <>
                      <span className="text-sky-400/50 hidden sm:inline" aria-hidden="true">·</span>
                      <span className="hidden sm:inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-200 tabular-nums">
                        <Trophy className="h-3 w-3 text-amber-400" />
                        {acc.profile.trophies.toLocaleString('es-ES')}
                      </span>
                    </>
                  )}
                </button>
                <div className="flex items-center border-l border-[#22417A]/70 px-1.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => startEditing(acc.tag, acc.alias)}
                    aria-label={`Editar ${acc.tag}`}
                    className="rounded p-1.5 text-slate-400 hover:text-amber-300 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  {accounts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteTag(acc.tag)}
                      aria-label={`Eliminar ${acc.tag}`}
                      className="rounded p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Formulario agregar cuenta */}
        {showAddForm && (
          <form onSubmit={handleAddAccount} className="royal-panel p-4 space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <label htmlFor="new-player-tag" className="block text-xs font-semibold text-sky-200">
                  Etiqueta de jugador (#PLAYER_TAG)
                </label>
                <input
                  id="new-player-tag"
                  type="text"
                  required
                  value={newTag}
                  onChange={(e) => {
                    setNewTag(e.target.value);
                    if (addFormError) setAddFormError(null);
                  }}
                  placeholder="#89GULJPGL"
                  className="w-44 rounded-lg border border-[#2C4F8F] bg-[#07132A] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="new-player-alias" className="block text-xs font-semibold text-sky-200">
                  Alias opcional
                </label>
                <input
                  id="new-player-alias"
                  type="text"
                  value={newAlias}
                  onChange={(e) => setNewAlias(e.target.value)}
                  placeholder="Ej. Cuenta Smurf"
                  className="w-48 rounded-lg border border-[#2C4F8F] bg-[#07132A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="btn-royal-blue rounded-lg px-4 py-2 text-xs cursor-pointer"
              >
                Guardar cuenta
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setAddFormError(null);
                }}
                className="btn-royal-slate rounded-lg px-3.5 py-2 text-xs cursor-pointer"
              >
                Cancelar
              </button>
            </div>
            {addFormError && (
              <p role="alert" className="text-xs font-semibold text-rose-300">
                {addFormError}
              </p>
            )}
          </form>
        )}
      </section>

      {/* Modal de confirmación antes de acción destructiva (eliminar cuenta) */}
      {pendingDeleteAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020816]/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <div className="royal-panel w-full max-w-md p-6 space-y-4 border-rose-500/50">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 id="delete-account-title" className="font-display text-base font-bold text-slate-50">
                  ¿Eliminar cuenta guardada?
                </h3>
                <p className="text-xs leading-relaxed text-sky-100/80">
                  Se eliminará <strong className="text-amber-300">{pendingDeleteAccount.alias}</strong>{' '}
                  (<span className="font-mono">{pendingDeleteAccount.tag}</span>) junto con su historial y archivos CSV
                  asociados del navegador. Esta acción no afecta a tu cuenta real en Clash Royale.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteTag(null)}
                className="btn-royal-slate rounded-lg px-3.5 py-2 text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDeleteAccount}
                className="rounded-lg bg-gradient-to-b from-rose-500 to-rose-700 border border-rose-400/50 border-b-[3px] border-b-rose-950 px-4 py-2 text-xs font-bold text-white hover:brightness-110 active:translate-y-[1px] cursor-pointer"
              >
                Confirmar eliminación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Banner de error API */}
      {playerError && (
        <ErrorBanner
          error={playerError}
          onDismiss={clearPlayerError}
          onOpenCsvHub={() => setDataHubOpen(true)}
        />
      )}

      {/* Esqueletos de carga */}
      {isLoadingActive && (
        <div className="space-y-6" aria-busy="true">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="royal-panel h-28 p-5 animate-pulse">
                <div className="h-3 w-28 rounded bg-[#1D386B]" />
                <div className="mt-4 h-7 w-36 rounded bg-[#1D386B]" />
                <div className="mt-3 h-3 w-44 rounded bg-[#162C56]" />
              </div>
            ))}
          </div>
          <div className="royal-panel h-72 animate-pulse" />
        </div>
      )}

      {/* Estado vacío inicial */}
      {!isLoadingActive && !hasAnyAccountData && (
        <EmptyStatePanel
          title={`Sin datos cargados para ${activeAccount?.alias} (${activeAccount?.tag})`}
          description="Consulta esta cuenta directamente contra la API oficial de Clash Royale (requiere CLASH_ROYALE_API_KEY e IP autorizada) o importa los archivos CSV exportados desde Google Colab para analizar tu historial, hard counters y mazos óptimos sin conexión."
          expectedFiles={[
            'player_*_battlelog.csv',
            'player_*_hard_counters.csv',
            'player_*_meta_deck_fit.csv',
          ]}
          primaryApiLabel={`Consultar ${activeAccount?.tag} vía API`}
          onSyncApi={() => void syncAccountFromApi(activeAccount?.tag)}
          apiLoading={isLoadingActive}
          onOpenCsvHub={() => setDataHubOpen(true)}
          onLoadDemo={loadDemoDataset}
        />
      )}

      {/* Contenido poblado */}
      {!isLoadingActive && hasAnyAccountData && activeAccount && (
        <>
          {/* 4 Tarjetas KPI */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="royal-panel p-5">
              <div className="text-xs font-semibold text-sky-200/75">Copas actuales / Máximas</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                  {activeAccount.profile ? activeAccount.profile.trophies.toLocaleString('es-ES') : '—'}
                </span>
                {activeAccount.profile && (
                  <span className="font-mono text-sm text-sky-200/60 tabular-nums">
                    / {activeAccount.profile.bestTrophies.toLocaleString('es-ES')}
                  </span>
                )}
              </div>
              <div className="mt-2 text-xs text-slate-300/80 truncate">
                {activeAccount.profile
                  ? `${activeAccount.profile.arenaEs}${activeAccount.profile.clanName ? ` · ${activeAccount.profile.clanName}` : ''}`
                  : 'Disponible al sincronizar vía API'}
              </div>
            </div>

            <div className="royal-panel p-5">
              <div className="text-xs font-semibold text-sky-200/75">Winrate histórico vs. Reciente</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
                  {historicalWinRate !== null ? `${historicalWinRate.toFixed(1)}%` : '—'}
                </span>
                <span className="text-sky-400/50 text-xs">vs.</span>
                <span
                  className={`font-mono text-xl font-bold tabular-nums ${
                    recentBattleStats.recentWinRate === null
                      ? 'text-slate-500'
                      : recentBattleStats.recentWinRate >= 52
                        ? 'text-emerald-400'
                        : recentBattleStats.recentWinRate < 48
                          ? 'text-rose-400'
                          : 'text-amber-300'
                  }`}
                >
                  {recentBattleStats.recentWinRate !== null
                    ? `${recentBattleStats.recentWinRate.toFixed(1)}%`
                    : '—'}
                </span>
              </div>
              <div className="mt-2 font-mono text-xs text-slate-300/80 tabular-nums">
                {recentBattleStats.recentCount > 0
                  ? `Últimas ${recentBattleStats.recentCount} partidas: ${recentBattleStats.recentWins}V - ${recentBattleStats.recentLosses}D`
                  : 'Sin historial reciente cargado'}
              </div>
            </div>

            <div className="royal-panel p-5">
              <div className="text-xs font-semibold text-sky-200/75">Racha y modo principal</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`font-mono text-2xl font-bold tabular-nums ${
                    recentBattleStats.streakType === 'victoria'
                      ? 'text-emerald-400'
                      : recentBattleStats.streakType === 'derrota'
                        ? 'text-rose-400'
                        : 'text-slate-200'
                  }`}
                >
                  {recentBattleStats.streakType
                    ? `${recentBattleStats.streakCount} ${recentBattleStats.streakType === 'victoria' ? 'victorias' : 'derrotas'}`
                    : 'Sin racha'}
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-300/80 truncate">
                {recentBattleStats.primaryModeEs || 'Carga battlelog para detectar modo'}
              </div>
            </div>

            <div className="royal-panel p-5">
              <div className="text-xs font-semibold text-sky-200/75">Colección y evoluciones</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-fuchsia-300 tabular-nums">
                  {collectionStats.evolved}
                </span>
                <span className="text-xs text-slate-300">evos</span>
                <span className="text-sky-400/50" aria-hidden="true">·</span>
                <span className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                  {collectionStats.maxed}
                </span>
                <span className="text-xs text-slate-300">nv. 14–15</span>
              </div>
              <div className="mt-2 font-mono text-xs text-slate-300/80 tabular-nums">
                {collectionStats.total > 0
                  ? `${collectionStats.total} cartas registradas en colección`
                  : 'Sincroniza API para leer niveles reales'}
              </div>
            </div>
          </section>

          {/* Próximos Cofres */}
          {activeAccount.upcomingChests.length > 0 && (
            <section className="royal-panel p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-amber-400" />
                  <h2 className="royal-heading text-base font-bold text-slate-50">Próximos Cofres</h2>
                </div>
                <span className="text-xs text-sky-200/70">
                  Rotación oficial confirmada por victorias restantes
                </span>
              </div>

              <div className="flex gap-3 overflow-x-auto pb-2">
                {activeAccount.upcomingChests.map((chest) => (
                  <div
                    key={`${chest.index}-${chest.nameEn}`}
                    className={`min-w-[144px] shrink-0 rounded-xl border px-3.5 py-3 shadow-sm ${CHEST_TIER_STYLES[chest.tier]}`}
                  >
                    <div className="font-mono text-xs font-bold opacity-85 tabular-nums">
                      {chest.index === 0 ? 'Siguiente' : `+${chest.index + 1}`}
                    </div>
                    <div className="mt-1 font-display text-sm font-bold leading-snug">{chest.nameEs}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Gráfico de Barras Hard Counters (Responsivo en móvil) */}
          <section className="royal-panel p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="royal-heading text-base font-bold text-slate-50">
                  Hard Counters (Mayor tasa de derrota en contra)
                </h2>
                <p className="mt-0.5 text-xs text-sky-200/70">
                  Cartas rivales enfrentadas al menos 3 veces, ordenadas por tasa de derrota.
                </p>
              </div>
              {activeHardCounters.length > 0 && (
                <div className="font-mono text-xs text-amber-200/80 tabular-nums">
                  {activeHardCounters.length} cartas analizadas
                </div>
              )}
            </div>

            {hardCountersChartData.length === 0 ? (
              <div className="royal-surface p-6 text-sm text-sky-100/80">
                Aún no hay suficientes batallas con 3 o más enfrentamientos contra una misma carta rival. Importa{' '}
                <span className="font-mono text-amber-300">player_*_hard_counters.csv</span> o{' '}
                <span className="font-mono text-amber-300">player_*_battlelog.csv</span> para completar este diagnóstico.
              </div>
            ) : (
              <div className="w-full" style={{ height: isCompactMobile ? 270 : isMobile ? 300 : 350 }}>
                <ResponsiveContainer width="100%" height="100%">
                  {isCompactMobile ? (
                    <BarChart
                      data={hardCountersChartData}
                      margin={{ top: 8, right: 8, left: -12, bottom: 28 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A6D" vertical={false} />
                      <XAxis
                        type="category"
                        dataKey="shortName"
                        interval={0}
                        angle={-28}
                        textAnchor="end"
                        height={54}
                        stroke="#64748B"
                        tick={{ fill: '#F1F5F9', fontSize: 10 }}
                      />
                      <YAxis
                        type="number"
                        domain={[0, 100]}
                        tickCount={4}
                        tickFormatter={(v) => `${v}%`}
                        stroke="#64748B"
                        tick={{ fill: '#BAE6FD', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(59, 130, 246, 0.12)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const d = payload[0].payload as (typeof hardCountersChartData)[number];
                          return (
                            <div className="rounded-xl border border-amber-400/50 bg-[#08152E] px-3.5 py-2.5 text-xs shadow-2xl">
                              <div className="font-display font-bold text-amber-300">{d.cardNameEs}</div>
                              <div className="mt-1 space-y-0.5 font-mono text-slate-200 tabular-nums">
                                <div>
                                  Derrotas: <span className="text-rose-400 font-bold">{d.lossRate}%</span> ({d.losses}/{d.matches})
                                </div>
                                <div>
                                  Victorias: <span className="text-emerald-400">{d.winRate}%</span> ({d.wins}/{d.matches})
                                </div>
                                <div className="text-sky-200/70">
                                  {d.rarity} · {d.elixir} elixir
                                </div>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="lossRate" radius={[6, 6, 0, 0]} maxBarSize={28}>
                        {hardCountersChartData.map((entry) => (
                          <Cell
                            key={entry.cardKey}
                            fill={entry.lossRate >= 65 ? '#F43F5E' : entry.lossRate >= 50 ? '#F5B014' : '#38BDF8'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  ) : (
                    <BarChart
                      data={hardCountersChartData}
                      layout="vertical"
                      margin={{ top: 6, right: isMobile ? 16 : 28, left: 4, bottom: 6 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A6D" horizontal={false} />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tickCount={isMobile ? 4 : 6}
                        tickFormatter={(v) => `${v}%`}
                        stroke="#64748B"
                        tick={{ fill: '#BAE6FD', fontSize: isMobile ? 10 : 12, fontFamily: 'JetBrains Mono' }}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortName"
                        width={isMobile ? 88 : 118}
                        stroke="#64748B"
                        tick={{ fill: '#F1F5F9', fontSize: isMobile ? 11 : 12 }}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(59, 130, 246, 0.12)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const d = payload[0].payload as (typeof hardCountersChartData)[number];
                          return (
                            <div className="rounded-xl border border-amber-400/50 bg-[#08152E] px-3.5 py-2.5 text-xs shadow-2xl">
                              <div className="font-display font-bold text-amber-300">{d.cardNameEs}</div>
                              <div className="mt-1 space-y-0.5 font-mono text-slate-200 tabular-nums">
                                <div>
                                  Derrotas: <span className="text-rose-400 font-bold">{d.lossRate}%</span> ({d.losses}/{d.matches})
                                </div>
                                <div>
                                  Victorias: <span className="text-emerald-400">{d.winRate}%</span> ({d.wins}/{d.matches})
                                </div>
                                <div className="text-sky-200/70">
                                  {d.rarity} · {d.elixir} elixir
                                </div>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="lossRate" radius={[0, 6, 6, 0]} maxBarSize={isMobile ? 20 : 26}>
                        {hardCountersChartData.map((entry) => (
                          <Cell
                            key={entry.cardKey}
                            fill={entry.lossRate >= 65 ? '#F43F5E' : entry.lossRate >= 50 ? '#F5B014' : '#38BDF8'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Evolución de Winrate y Tabla de Batallas Recientes */}
          {activeAccount.battlelog.length > 0 && (
            <section className="space-y-6">
              {/* Gráfico de Evolución de Winrate Reciente */}
              <div className="royal-panel p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-emerald-400" />
                      <h2 className="royal-heading text-base font-bold text-slate-50">
                        Evolución de Winrate Reciente
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs text-sky-200/70">
                      Progresión acumulada de victorias en tus últimas {winrateTrendData.length} partidas (de más antigua a más reciente).
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                    <span className="text-emerald-300 font-bold">
                      {recentBattleStats.recentWins}V
                    </span>
                    <span className="text-sky-500/50" aria-hidden="true">·</span>
                    <span className="text-rose-400 font-bold">
                      {recentBattleStats.recentLosses}D
                    </span>
                    <span className="text-sky-500/50" aria-hidden="true">·</span>
                    <span className="text-amber-300">
                      Ref. 50%
                    </span>
                  </div>
                </div>

                <div className="w-full" style={{ height: isCompactMobile ? 210 : 250 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={winrateTrendData}
                      margin={{ top: 10, right: isCompactMobile ? 8 : 20, left: isCompactMobile ? -16 : -4, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="winrateAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10B981" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A6D" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="#64748B"
                        tick={{ fill: '#BAE6FD', fontSize: isCompactMobile ? 10 : 11, fontFamily: 'JetBrains Mono' }}
                        interval={isCompactMobile ? 2 : 1}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tickCount={5}
                        tickFormatter={(v) => `${v}%`}
                        stroke="#64748B"
                        tick={{ fill: '#BAE6FD', fontSize: isCompactMobile ? 10 : 11, fontFamily: 'JetBrains Mono' }}
                      />
                      <ReferenceLine y={50} stroke="#F5B014" strokeOpacity={0.55} strokeDasharray="4 4" />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const pt = payload[0].payload as (typeof winrateTrendData)[number];
                          return (
                            <div className="rounded-xl border border-amber-400/50 bg-[#08152E] px-3.5 py-2.5 text-xs shadow-2xl">
                              <div className="font-display font-bold text-amber-300">
                                Partida {pt.label} · vs. {pt.opponentName}
                              </div>
                              <div className="mt-1 space-y-0.5 font-mono text-slate-200 tabular-nums">
                                <div>
                                  Winrate acumulado:{' '}
                                  <span className={pt.winRate >= 50 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                    {pt.winRate}%
                                  </span>
                                </div>
                                <div>
                                  Resultado:{' '}
                                  <span
                                    className={
                                      pt.result === 'victoria'
                                        ? 'text-emerald-300'
                                        : pt.result === 'derrota'
                                          ? 'text-rose-300'
                                          : 'text-slate-300'
                                    }
                                  >
                                    {pt.result === 'victoria' ? 'Victoria' : pt.result === 'derrota' ? 'Derrota' : 'Empate'} ({pt.crowns})
                                  </span>
                                </div>
                                <div className="text-sky-200/70">{pt.modeEs}</div>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="winRate"
                        stroke="#34D399"
                        strokeWidth={2.5}
                        fill="url(#winrateAreaGrad)"
                        dot={{ r: isCompactMobile ? 2.5 : 3.5, fill: '#08152E', stroke: '#34D399', strokeWidth: 2 }}
                        activeDot={{ r: 5, fill: '#F5B014', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Tabla de Batallas Recientes */}
              <div className="royal-panel overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-[#22417A]/80 bg-[#0A1834]/90 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <Swords className="h-4 w-4 text-amber-400" />
                      <h2 className="royal-heading text-base font-bold text-slate-50">
                        Historial de Batallas Recientes
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs text-sky-200/70">
                      Las cartas rivales marcadas en rojo corresponden a tus Hard Counters principales.
                    </p>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-[#264785] bg-[#08152E] p-0.5 self-start sm:self-auto">
                    {(
                      [
                        { id: 'todas', label: 'Todas' },
                        { id: 'victoria', label: 'Victorias' },
                        { id: 'derrota', label: 'Derrotas' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBattleOutcomeFilter(opt.id)}
                        className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          battleOutcomeFilter === opt.id
                            ? 'bg-gradient-to-b from-[#FFE066] to-[#D9820B] text-[#1C1203]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#22417A]/75 bg-[#08152E] text-sky-200/75">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Resultado</th>
                        <th className="px-4 py-3 font-semibold">Modo y Rival</th>
                        <th className="px-4 py-3 font-semibold text-center">Coronas</th>
                        <th className="px-4 py-3 font-semibold text-right">Trofeos</th>
                        <th className="px-4 py-3 font-semibold">Mazo Rival (Español)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1D386B]/70">
                      {filteredBattles.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-6 text-center text-sky-200/70">
                            No hay batallas recientes con este filtro.
                          </td>
                        </tr>
                      ) : (
                        filteredBattles.map((battle) => (
                          <tr key={battle.id} className="hover:bg-[#152B54]/60 transition-colors">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold ${
                                  battle.result === 'victoria'
                                    ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-300'
                                    : battle.result === 'derrota'
                                      ? 'border-rose-400/50 bg-rose-950/50 text-rose-300'
                                      : 'border-slate-500/50 bg-slate-900/60 text-slate-300'
                                }`}
                              >
                                {battle.result === 'victoria'
                                  ? 'Victoria'
                                  : battle.result === 'derrota'
                                    ? 'Derrota'
                                    : 'Empate'}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="font-display font-bold text-slate-100">
                                {battle.opponentName || 'Rival'}
                              </div>
                              <div className="text-[11px] text-sky-200/65">{battle.gameModeEs}</div>
                            </td>
                            <td className="px-4 py-3 text-center font-mono font-bold text-amber-200 tabular-nums whitespace-nowrap">
                              {battle.playerCrowns} – {battle.opponentCrowns}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                              {typeof battle.trophyChange === 'number' && battle.trophyChange !== 0 ? (
                                <span className={battle.trophyChange > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                  {battle.trophyChange > 0 ? `+${battle.trophyChange}` : battle.trophyChange}
                                </span>
                              ) : (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1.5 min-w-[260px]">
                                {battle.opponentDeckEs.map((cardName, idx) => {
                                  const key = battle.opponentDeckKeys[idx] || '';
                                  const isHardCounter = topHardCounterKeySet.has(key);
                                  return (
                                    <span
                                      key={`${battle.id}-${idx}`}
                                      title={isHardCounter ? 'Carta presente en tus Hard Counters principales' : undefined}
                                      className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                                        isHardCounter
                                          ? 'border-rose-400/60 bg-rose-950/55 text-rose-200 font-semibold'
                                          : 'border-[#254580] bg-[#0B1934] text-slate-200'
                                      }`}
                                    >
                                      {cardName}
                                    </span>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* Colección de Cartas */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="royal-heading text-base font-bold text-slate-50">
                  Colección de Cartas y Evoluciones
                </h2>
                <p className="mt-0.5 text-xs text-sky-200/70">
                  Progreso real de nivel frente al máximo del juego con insignias de evolución y rareza.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sky-300/60" />
                  <input
                    type="text"
                    value={cardSearch}
                    onChange={(e) => setCardSearch(e.target.value)}
                    placeholder="Buscar carta en español..."
                    className="w-48 sm:w-52 rounded-lg border border-[#264785] bg-[#0B1A36] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setOnlyEvolved((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    onlyEvolved
                      ? 'border-fuchsia-400/70 bg-fuchsia-950/50 text-fuchsia-200'
                      : 'border-[#264785] bg-[#0B1A36] text-slate-200 hover:border-amber-400/60'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
                  <span>Solo Evoluciones</span>
                </button>

                <select
                  aria-label="Ordenar colección"
                  value={cardSort}
                  onChange={(e) => setCardSort(e.target.value as 'nivel' | 'elixir' | 'nombre')}
                  className="rounded-lg border border-[#264785] bg-[#0B1A36] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                >
                  <option value="nivel">Ordenar: Mayor nivel</option>
                  <option value="elixir">Ordenar: Coste elixir</option>
                  <option value="nombre">Ordenar: Alfabético</option>
                </select>

                <div className="flex items-center rounded-lg border border-[#264785] bg-[#08152E] p-0.5">
                  <button
                    type="button"
                    onClick={() => setCollectionView('tarjetas')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      collectionView === 'tarjetas'
                        ? 'bg-[#1D3E78] text-amber-300'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    Tarjetas
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollectionView('tabla')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      collectionView === 'tabla'
                        ? 'bg-[#1D3E78] text-amber-300'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    Tabla
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {RARITY_FILTERS.map((rarity) => (
                <button
                  key={rarity}
                  type="button"
                  onClick={() => setRarityFilter(rarity)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    rarityFilter === rarity
                      ? 'bg-gradient-to-b from-[#FFE066] to-[#D9820B] text-[#1C1203] border border-yellow-200/70'
                      : 'bg-[#0C1B38] text-slate-300 border border-[#22417A]/80 hover:border-amber-400/50 hover:text-white'
                  }`}
                >
                  {rarity}
                </button>
              ))}
            </div>

            {activeAccount.cards.length === 0 ? (
              <div className="royal-panel p-6 text-sm text-sky-100/80">
                La colección detallada de niveles de cartas se obtiene al sincronizar tu etiqueta{' '}
                <span className="font-mono text-amber-300">{activeAccount.tag}</span> con la API oficial de Clash Royale.
              </div>
            ) : filteredCards.length === 0 ? (
              <div className="royal-panel p-6 text-sm text-sky-100/80">
                Ninguna carta coincide con los filtros actuales.
              </div>
            ) : collectionView === 'tarjetas' ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                {filteredCards.map((card) => (
                  <TacticalCardTile
                    key={card.key}
                    nameEs={card.nameEs}
                    elixir={card.elixir}
                    rarity={card.rarity}
                    category={card.category}
                    level={card.displayLevel}
                    maxLevel={card.displayMaxLevel}
                    evolutionLevel={card.evolutionLevel}
                    ownershipStatus="verificado"
                  />
                ))}
              </div>
            ) : (
              <div className="royal-panel overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#22417A]/80 bg-[#08152E] text-sky-200/75">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Carta</th>
                      <th className="px-4 py-3 font-semibold">Rareza</th>
                      <th className="px-4 py-3 font-semibold">Categoría</th>
                      <th className="px-4 py-3 font-semibold text-right">Elixir</th>
                      <th className="px-4 py-3 font-semibold">Progreso de Nivel</th>
                      <th className="px-4 py-3 font-semibold">Evolución</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D386B]/70">
                    {filteredCards.map((card) => {
                      const pct = Math.min(100, (card.displayLevel / card.displayMaxLevel) * 100);
                      return (
                        <tr key={card.key} className="hover:bg-[#152B54]/60 transition-colors">
                          <td className="px-4 py-2.5 font-display font-bold text-slate-100">{card.nameEs}</td>
                          <td className="px-4 py-2.5 text-slate-200">{card.rarity}</td>
                          <td className="px-4 py-2.5 text-sky-200/70">{card.category}</td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-fuchsia-300 tabular-nums">
                            {card.elixir}
                          </td>
                          <td className="px-4 py-2.5 min-w-[180px]">
                            <div className="flex items-center gap-3">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#060E1F] border border-slate-700/70">
                                <div
                                  className={`h-full rounded-full ${
                                    card.displayLevel >= card.displayMaxLevel - 1
                                      ? 'bg-emerald-400'
                                      : card.displayMaxLevel - card.displayLevel > 2
                                        ? 'bg-amber-400'
                                        : 'bg-sky-400'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="font-mono font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                                {card.displayLevel} / {card.displayMaxLevel}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            {card.evolutionLevel > 0 ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-cyan-300">
                                <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
                                <span>Nv. {card.evolutionLevel}</span>
                              </span>
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
