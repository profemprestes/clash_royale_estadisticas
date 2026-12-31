// ./src/pages/AccountsDiagnosticPage.tsx
import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  Edit3,
  Package,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { EmptyStatePanel } from '../components/EmptyStatePanel';
import { ErrorBanner } from '../components/ErrorBanner';
import { TacticalCardTile } from '../components/TacticalCardTile';
import { useRoyale } from '../hooks/useRoyale';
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
  estandar: 'border-slate-800 bg-[#121A2B] text-slate-300',
  especial: 'border-amber-500/35 bg-amber-950/20 text-amber-200',
  epico: 'border-fuchsia-500/35 bg-fuchsia-950/20 text-fuchsia-200',
  legendario: 'border-cyan-500/45 bg-cyan-950/25 text-cyan-200',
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
    activeHardCounters,
    recentBattleStats,
    historicalWinRate,
  } = useRoyale();

  // Estados de gestión de cuentas
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [newAlias, setNewAlias] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [editTagValue, setEditTagValue] = useState('');
  const [editAliasValue, setEditAliasValue] = useState('');

  // Filtros de colección de cartas
  const [cardSearch, setCardSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<'Todas' | CardRarity>('Todas');
  const [onlyEvolved, setOnlyEvolved] = useState(false);
  const [cardSort, setCardSort] = useState<'nivel' | 'elixir' | 'nombre'>('nivel');
  const [collectionView, setCollectionView] = useState<'tarjetas' | 'tabla'>('tarjetas');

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
    return activeHardCounters.slice(0, 10).map((hc) => ({
      ...hc,
      shortName: hc.cardNameEs.length > 16 ? `${hc.cardNameEs.slice(0, 15)}…` : hc.cardNameEs,
    }));
  }, [activeHardCounters]);

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = addAccount(newTag, newAlias);
    if (!res.ok) {
      setFormError(res.error || 'No se pudo agregar la cuenta.');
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
    setFormError(null);
  };

  const handleSaveEdit = (oldTag: string) => {
    const res = updateAccount(oldTag, editTagValue, editAliasValue);
    if (!res.ok) {
      setFormError(res.error || 'No se pudo actualizar la cuenta.');
      return;
    }
    setEditingTag(null);
    setFormError(null);
  };

  return (
    <div className="space-y-8">
      {/* Encabezado y selector de múltiples cuentas */}
      <section className="space-y-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              Mis Cuentas y Diagnóstico
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Gestiona tus etiquetas de jugador, consulta métricas en vivo y analiza qué cartas te generan más derrotas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4 text-cyan-400" />
              <span>Agregar #PLAYER_TAG</span>
            </button>

            <button
              type="button"
              onClick={() => void syncAccountFromApi(activeAccount?.tag)}
              disabled={isLoadingActive}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoadingActive ? 'animate-spin' : ''}`} />
              <span>{isLoadingActive ? 'Sincronizando...' : `Sincronizar ${activeAccount?.tag}`}</span>
            </button>
          </div>
        </div>

        {/* Selector horizontal de cuentas guardadas (editables) */}
        <div className="flex flex-wrap items-center gap-2.5">
          {accounts.map((acc) => {
            const isActive = acc.tag === activeAccount?.tag;
            const isEditing = editingTag === acc.tag;

            if (isEditing) {
              return (
                <div
                  key={acc.tag}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-cyan-500/50 bg-[#121D32] px-3 py-2"
                >
                  <input
                    type="text"
                    value={editAliasValue}
                    onChange={(e) => setEditAliasValue(e.target.value)}
                    placeholder="Alias"
                    className="w-32 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={editTagValue}
                    onChange={(e) => setEditTagValue(e.target.value)}
                    placeholder="#89GULJPGL"
                    className="w-28 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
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
                    onClick={() => setEditingTag(null)}
                    aria-label="Cancelar edición"
                    className="rounded-md border border-slate-700 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            }

            return (
              <div
                key={acc.tag}
                className={`flex items-center rounded-lg border transition-colors ${
                  isActive
                    ? 'border-cyan-500/55 bg-[#121F35] text-slate-50'
                    : 'border-slate-800 bg-[#101726] text-slate-300 hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectAccount(acc.tag)}
                  className="flex items-center gap-2.5 px-3.5 py-2 text-left cursor-pointer whitespace-nowrap"
                >
                  <span className="text-xs font-semibold">{acc.profile?.name || acc.alias}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="font-mono text-xs text-cyan-300 tabular-nums">{acc.tag}</span>
                  {acc.profile && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-amber-400 tabular-nums">
                        {acc.profile.trophies.toLocaleString('es-ES')} copas
                      </span>
                    </>
                  )}
                </button>
                <div className="flex items-center border-l border-slate-800/80 px-1.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => startEditing(acc.tag, acc.alias)}
                    aria-label={`Editar ${acc.tag}`}
                    className="rounded p-1.5 text-slate-400 hover:text-slate-100 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  {accounts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteAccount(acc.tag)}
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

        {/* Formulario para agregar nuevo PLAYER_TAG */}
        {showAddForm && (
          <form
            onSubmit={handleAddAccount}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-800 bg-[#101726] p-4"
          >
            <div className="space-y-1">
              <label htmlFor="new-player-tag" className="block text-xs font-medium text-slate-300">
                Etiqueta de jugador (#PLAYER_TAG)
              </label>
              <input
                id="new-player-tag"
                type="text"
                required
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="#89GULJPGL"
                className="w-44 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="new-player-alias" className="block text-xs font-medium text-slate-300">
                Alias opcional
              </label>
              <input
                id="new-player-alias"
                type="text"
                value={newAlias}
                onChange={(e) => setNewAlias(e.target.value)}
                placeholder="Ej. Cuenta Smurf"
                className="w-48 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
            >
              Guardar cuenta
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setFormError(null);
              }}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              Cancelar
            </button>
          </form>
        )}

        {formError && <p className="text-xs text-rose-400">{formError}</p>}
      </section>

      {/* Banner de error API accionable */}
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
              <div key={idx} className="h-28 rounded-xl border border-slate-800/80 bg-[#101726] p-5 animate-pulse">
                <div className="h-3 w-28 rounded bg-slate-800" />
                <div className="mt-4 h-7 w-36 rounded bg-slate-800" />
                <div className="mt-3 h-3 w-44 rounded bg-slate-800/70" />
              </div>
            ))}
          </div>
          <div className="h-72 rounded-xl border border-slate-800/80 bg-[#101726] animate-pulse" />
        </div>
      )}

      {/* Estado vacío inicial (preferencia confirmada por el usuario) */}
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
        />
      )}

      {/* Contenido poblado */}
      {!isLoadingActive && hasAnyAccountData && activeAccount && (
        <>
          {/* 4 Tarjetas KPI */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* KPI 1: Copas Actuales / Máximas */}
            <div className="rounded-xl border border-slate-800/90 bg-[#101726] p-5">
              <div className="text-xs font-medium text-slate-400">Copas actuales / Máximas</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
                  {activeAccount.profile ? activeAccount.profile.trophies.toLocaleString('es-ES') : '—'}
                </span>
                {activeAccount.profile && (
                  <span className="font-mono text-sm text-slate-400 tabular-nums">
                    / {activeAccount.profile.bestTrophies.toLocaleString('es-ES')}
                  </span>
                )}
              </div>
              <div className="mt-2 text-xs text-slate-400 truncate">
                {activeAccount.profile
                  ? `${activeAccount.profile.arenaEs}${activeAccount.profile.clanName ? ` · ${activeAccount.profile.clanName}` : ''}`
                  : 'Disponible al sincronizar vía API'}
              </div>
            </div>

            {/* KPI 2: Winrate Histórico vs Reciente */}
            <div className="rounded-xl border border-slate-800/90 bg-[#101726] p-5">
              <div className="text-xs font-medium text-slate-400">Winrate histórico vs. Reciente</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
                  {historicalWinRate !== null ? `${historicalWinRate.toFixed(1)}%` : '—'}
                </span>
                <span className="text-slate-600 text-xs">vs.</span>
                <span
                  className={`font-mono text-xl font-bold tabular-nums ${
                    recentBattleStats.recentWinRate === null
                      ? 'text-slate-500'
                      : recentBattleStats.recentWinRate >= 52
                        ? 'text-emerald-400'
                        : recentBattleStats.recentWinRate < 48
                          ? 'text-rose-400'
                          : 'text-cyan-300'
                  }`}
                >
                  {recentBattleStats.recentWinRate !== null
                    ? `${recentBattleStats.recentWinRate.toFixed(1)}%`
                    : '—'}
                </span>
              </div>
              <div className="mt-2 font-mono text-xs text-slate-400 tabular-nums">
                {recentBattleStats.recentCount > 0
                  ? `Últimas ${recentBattleStats.recentCount} partidas: ${recentBattleStats.recentWins}V - ${recentBattleStats.recentLosses}D`
                  : 'Sin historial reciente cargado'}
              </div>
            </div>

            {/* KPI 3: Racha / Modo de juego */}
            <div className="rounded-xl border border-slate-800/90 bg-[#101726] p-5">
              <div className="text-xs font-medium text-slate-400">Racha y modo principal</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`font-mono text-2xl font-bold tabular-nums ${
                    recentBattleStats.streakType === 'victoria'
                      ? 'text-emerald-400'
                      : recentBattleStats.streakType === 'derrota'
                        ? 'text-rose-400'
                        : 'text-slate-300'
                  }`}
                >
                  {recentBattleStats.streakType
                    ? `${recentBattleStats.streakCount} ${recentBattleStats.streakType === 'victoria' ? 'victorias' : 'derrotas'}`
                    : 'Sin racha'}
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-400 truncate">
                {recentBattleStats.primaryModeEs || 'Carga battlelog para detectar modo'}
              </div>
            </div>

            {/* KPI 4: Colección y Evoluciones */}
            <div className="rounded-xl border border-slate-800/90 bg-[#101726] p-5">
              <div className="text-xs font-medium text-slate-400">Colección y evoluciones</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                  {collectionStats.evolved}
                </span>
                <span className="text-xs text-slate-400">evoluciones</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono text-lg font-semibold text-slate-200 tabular-nums">
                  {collectionStats.maxed}
                </span>
                <span className="text-xs text-slate-400">nv. 14–15</span>
              </div>
              <div className="mt-2 font-mono text-xs text-slate-400 tabular-nums">
                {collectionStats.total > 0
                  ? `${collectionStats.total} cartas registradas en colección`
                  : 'Sincroniza API para leer niveles de colección'}
              </div>
            </div>
          </section>

          {/* Próximos Cofres (Línea de tiempo visual) */}
          {activeAccount.upcomingChests.length > 0 && (
            <section className="rounded-xl border border-slate-800/90 bg-[#101726] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-amber-400" />
                  <h2 className="text-base font-bold text-slate-50">Próximos Cofres</h2>
                </div>
                <span className="text-xs text-slate-400">
                  Ciclo confirmado desde la API oficial (índice de victorias restantes)
                </span>
              </div>

              <div className="flex gap-3 overflow-x-auto pb-2">
                {activeAccount.upcomingChests.map((chest) => (
                  <div
                    key={`${chest.index}-${chest.nameEn}`}
                    className={`min-w-[148px] shrink-0 rounded-lg border px-3.5 py-3 ${CHEST_TIER_STYLES[chest.tier]}`}
                  >
                    <div className="font-mono text-xs font-semibold opacity-80 tabular-nums">
                      {chest.index === 0 ? 'Siguiente' : `+${chest.index + 1}`}
                    </div>
                    <div className="mt-1 text-sm font-semibold leading-snug">{chest.nameEs}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Gráfico de Barras de Hard Counters */}
          <section className="rounded-xl border border-slate-800/90 bg-[#101726] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-50">
                  Hard Counters (Mayor tasa de derrota en contra)
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Cartas rivales presentes en al menos 3 partidas ordenadas por porcentaje de derrota.
                </p>
              </div>
              {activeHardCounters.length > 0 && (
                <div className="font-mono text-xs text-slate-400 tabular-nums">
                  {activeHardCounters.length} cartas analizadas
                </div>
              )}
            </div>

            {hardCountersChartData.length === 0 ? (
              <div className="rounded-lg border border-slate-800/80 bg-[#0D1422] p-6 text-sm text-slate-400">
                Aún no hay suficientes batallas con 3 o más enfrentamientos contra una misma carta rival. Importa{' '}
                <span className="font-mono text-cyan-300">player_*_hard_counters.csv</span> o{' '}
                <span className="font-mono text-cyan-300">player_*_battlelog.csv</span> para completar este diagnóstico.
              </div>
            ) : (
              <div className="h-[340px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={hardCountersChartData}
                    layout="vertical"
                    margin={{ top: 6, right: 28, left: 16, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      width={130}
                      stroke="#64748B"
                      tick={{ fill: '#E2E8F0', fontSize: 12 }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const d = payload[0].payload as (typeof hardCountersChartData)[number];
                        return (
                          <div className="rounded-lg border border-slate-700 bg-[#0B1220] px-3.5 py-2.5 text-xs shadow-xl">
                            <div className="font-semibold text-slate-100">{d.cardNameEs}</div>
                            <div className="mt-1 space-y-0.5 font-mono text-slate-300 tabular-nums">
                              <div>
                                Derrotas: <span className="text-rose-400 font-semibold">{d.lossRate}%</span> ({d.losses}/{d.matches})
                              </div>
                              <div>
                                Victorias: <span className="text-emerald-400">{d.winRate}%</span> ({d.wins}/{d.matches})
                              </div>
                              <div className="text-slate-400">
                                {d.rarity} · {d.elixir} elixir
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="lossRate" radius={[0, 6, 6, 0]} maxBarSize={26}>
                      {hardCountersChartData.map((entry) => (
                        <Cell
                          key={entry.cardKey}
                          fill={entry.lossRate >= 65 ? '#F43F5E' : entry.lossRate >= 50 ? '#F59E0B' : '#06B6D4'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Colección de Cartas (Tarjetas Tácticas o Tabla Compacta) */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-50">
                  Colección de Cartas y Evoluciones
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Progreso real de nivel frente al máximo del juego con estado de evolución desbloqueada.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Búsqueda */}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={cardSearch}
                    onChange={(e) => setCardSearch(e.target.value)}
                    placeholder="Buscar carta en español..."
                    className="w-52 rounded-lg border border-slate-800 bg-[#101726] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                {/* Toggle solo evoluciones */}
                <button
                  type="button"
                  onClick={() => setOnlyEvolved((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    onlyEvolved
                      ? 'border-cyan-500/60 bg-cyan-950/40 text-cyan-200'
                      : 'border-slate-800 bg-[#101726] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Solo Evoluciones</span>
                </button>

                {/* Ordenar */}
                <select
                  aria-label="Ordenar colección"
                  value={cardSort}
                  onChange={(e) => setCardSort(e.target.value as 'nivel' | 'elixir' | 'nombre')}
                  className="rounded-lg border border-slate-800 bg-[#101726] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="nivel">Ordenar: Mayor nivel</option>
                  <option value="elixir">Ordenar: Coste elixir</option>
                  <option value="nombre">Ordenar: Alfabético</option>
                </select>

                {/* Selector de vista */}
                <div className="flex items-center rounded-lg border border-slate-800 bg-[#0D1422] p-0.5">
                  <button
                    type="button"
                    onClick={() => setCollectionView('tarjetas')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      collectionView === 'tarjetas'
                        ? 'bg-slate-800 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Tarjetas
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollectionView('tabla')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      collectionView === 'tabla'
                        ? 'bg-slate-800 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Tabla
                  </button>
                </div>
              </div>
            </div>

            {/* Filtros de rareza */}
            <div className="flex flex-wrap items-center gap-1.5">
              {RARITY_FILTERS.map((rarity) => (
                <button
                  key={rarity}
                  type="button"
                  onClick={() => setRarityFilter(rarity)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    rarityFilter === rarity
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/45'
                      : 'bg-[#101726] text-slate-400 border border-slate-800/80 hover:text-slate-200'
                  }`}
                >
                  {rarity}
                </button>
              ))}
            </div>

            {activeAccount.cards.length === 0 ? (
              <div className="rounded-xl border border-slate-800/90 bg-[#101726] p-6 text-sm text-slate-400">
                La colección detallada de niveles de cartas se obtiene al sincronizar tu etiqueta{' '}
                <span className="font-mono text-slate-200">{activeAccount.tag}</span> con la API oficial de Clash Royale.
              </div>
            ) : filteredCards.length === 0 ? (
              <div className="rounded-xl border border-slate-800/90 bg-[#101726] p-6 text-sm text-slate-400">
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
                  />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-[#101726]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#0D1422] text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">Carta</th>
                      <th className="px-4 py-3 font-medium">Rareza</th>
                      <th className="px-4 py-3 font-medium">Categoría</th>
                      <th className="px-4 py-3 font-medium text-right">Elixir</th>
                      <th className="px-4 py-3 font-medium">Progreso de Nivel</th>
                      <th className="px-4 py-3 font-medium">Evolución</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredCards.map((card) => {
                      const pct = Math.min(100, (card.displayLevel / card.displayMaxLevel) * 100);
                      return (
                        <tr key={card.key} className="hover:bg-slate-800/35 transition-colors">
                          <td className="px-4 py-2.5 font-semibold text-slate-100">{card.nameEs}</td>
                          <td className="px-4 py-2.5 text-slate-300">{card.rarity}</td>
                          <td className="px-4 py-2.5 text-slate-400">{card.category}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-fuchsia-300 tabular-nums">
                            {card.elixir}
                          </td>
                          <td className="px-4 py-2.5 min-w-[180px]">
                            <div className="flex items-center gap-3">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                                <div
                                  className={`h-full rounded-full ${
                                    card.displayLevel >= card.displayMaxLevel - 1
                                      ? 'bg-emerald-400'
                                      : card.displayMaxLevel - card.displayLevel > 2
                                        ? 'bg-amber-400'
                                        : 'bg-cyan-400'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="font-mono text-slate-200 tabular-nums whitespace-nowrap">
                                {card.displayLevel} / {card.displayMaxLevel}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            {card.evolutionLevel > 0 ? (
                              <span className="inline-flex items-center gap-1 font-medium text-cyan-300">
                                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                                <span>Nv. {card.evolutionLevel}</span>
                              </span>
                            ) : (
                              <span className="text-slate-600">—</span>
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
