// ./src/pages/MetaExplorerPage.tsx
import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { Droplet, RefreshCw, Search } from 'lucide-react';
import { EmptyStatePanel } from '../components/EmptyStatePanel';
import { ErrorBanner } from '../components/ErrorBanner';
import { useRoyale } from '../hooks/useRoyale';

const REGIONS = [
  { id: 'global', label: 'Global (Top Mundial)' },
  { id: '57000218', label: 'España' },
  { id: '57000153', label: 'México' },
  { id: '57000017', label: 'Argentina' },
  { id: '57000060', label: 'Colombia' },
  { id: '57000249', label: 'Estados Unidos' },
  { id: '57000038', label: 'Brasil' },
  { id: '57000056', label: 'Chile' },
  { id: '57000181', label: 'Perú' },
];

type ElixirBand = 'todos' | 'rapido' | 'medio' | 'pesado';

export const MetaExplorerPage: React.FC = () => {
  const { meta, syncMetaFromApi, loadingMeta, metaError, clearMetaError, setDataHubOpen } = useRoyale();

  const [selectedRegion, setSelectedRegion] = useState(meta.locationId || 'global');
  const [elixirBand, setElixirBand] = useState<ElixirBand>('todos');
  const [deckCardSearch, setDeckCardSearch] = useState('');

  const hasData = meta.cards.length > 0 || meta.decks.length > 0;

  const avgUsage = useMemo(() => {
    if (meta.cards.length === 0) return 10;
    const total = meta.cards.reduce((s, c) => s + c.usageRate, 0);
    return Number((total / meta.cards.length).toFixed(1));
  }, [meta.cards]);

  const filteredDecks = useMemo(() => {
    const q = deckCardSearch.trim().toLowerCase();
    return meta.decks.filter((deck) => {
      if (elixirBand === 'rapido' && deck.avgElixir > 3.1) return false;
      if (elixirBand === 'medio' && (deck.avgElixir < 3.2 || deck.avgElixir > 3.8)) return false;
      if (elixirBand === 'pesado' && deck.avgElixir < 3.9) return false;
      if (q) {
        const matchesName = deck.nameEs.toLowerCase().includes(q) || deck.archetypeEs.toLowerCase().includes(q);
        const matchesCard = deck.cards.some((c) => c.nameEs.toLowerCase().includes(q));
        if (!matchesName && !matchesCard) return false;
      }
      return true;
    });
  }, [meta.decks, elixirBand, deckCardSearch]);

  const topMetaCardsTable = useMemo(() => {
    return [...meta.cards]
      .sort((a, b) => b.winRate * 0.6 + b.usageRate * 0.4 - (a.winRate * 0.6 + a.usageRate * 0.4))
      .slice(0, 12);
  }, [meta.cards]);

  return (
    <div className="space-y-8">
      {/* Encabezado y selector regional */}
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            Meta Global y Regional
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Rendimiento de cartas por Uso % frente a Winrate %, mejores parejas de sinergia y mazos dominantes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Seleccionar región del Meta"
            value={selectedRegion}
            onChange={(e) => setSelectedRegion(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#101726] px-3 py-2 text-xs font-medium text-slate-100 focus:border-cyan-500 focus:outline-none"
          >
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void syncMetaFromApi(selectedRegion)}
            disabled={loadingMeta}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingMeta ? 'animate-spin' : ''}`} />
            <span>{loadingMeta ? 'Analizando Top 20...' : 'Consultar Meta en vivo'}</span>
          </button>
        </div>
      </section>

      {metaError && (
        <ErrorBanner error={metaError} onDismiss={clearMetaError} onOpenCsvHub={() => setDataHubOpen(true)} />
      )}

      {loadingMeta && (
        <div className="space-y-6" aria-busy="true">
          <div className="h-80 rounded-xl border border-slate-800/80 bg-[#101726] animate-pulse" />
          <div className="h-64 rounded-xl border border-slate-800/80 bg-[#101726] animate-pulse" />
        </div>
      )}

      {!loadingMeta && !hasData && (
        <EmptyStatePanel
          title="Aún no hay datos del Meta Global o Regional"
          description="Consulta los 20 mejores jugadores de Camino de Leyendas desde la API oficial para calcular Uso %, Winrate %, sinergias y mazos dominantes en vivo, o importa tus archivos CSV de análisis generados en Google Colab."
          expectedFiles={['meta_cards_analysis.csv', 'meta_top_decks.csv']}
          primaryApiLabel="Analizar Meta Global en vivo"
          onSyncApi={() => void syncMetaFromApi(selectedRegion)}
          apiLoading={loadingMeta}
          onOpenCsvHub={() => setDataHubOpen(true)}
        />
      )}

      {!loadingMeta && hasData && (
        <>
          {/* Resumen discreto sin píldoras */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 border-b border-slate-800/80 pb-4">
            <span>
              Región: <strong className="text-slate-200">{meta.locationNameEs}</strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span>
              Origen: <strong className="text-cyan-300">{meta.source === 'api' ? 'API Oficial' : 'CSV Local'}</strong>
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {meta.cards.length} cartas · {meta.decks.length} mazos · {meta.synergies.length} sinergias
            </span>
            {meta.sampledBattles ? (
              <>
                <span className="text-slate-700" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{meta.sampledBattles} batallas muestreadas</span>
              </>
            ) : null}
          </div>

          {/* Gráfico de Dispersión Uso % vs Winrate % */}
          {meta.cards.length > 0 && (
            <section className="rounded-xl border border-slate-800/90 bg-[#101726] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-50">
                    Matriz de Cartas del Meta (Uso % vs. Winrate %)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Cuadrante superior derecho: cartas dominantes con alta presencia y más de 50% de victorias.
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span className="text-emerald-400">≥ 53% WR (Fuerte)</span>
                  <span className="text-cyan-300">49%–52.9% (Estable)</span>
                  <span className="text-amber-400">&lt; 49% (Bajo)</span>
                </div>
              </div>

              <div className="h-[360px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 16, right: 24, bottom: 20, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis
                      type="number"
                      dataKey="usageRate"
                      name="Uso"
                      unit="%"
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                      label={{ value: 'Uso (%)', position: 'insideBottom', offset: -10, fill: '#94A3B8', fontSize: 12 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="winRate"
                      name="Winrate"
                      unit="%"
                      domain={['auto', 'auto']}
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                      label={{ value: 'Winrate (%)', angle: -90, position: 'insideLeft', fill: '#94A3B8', fontSize: 12 }}
                    />
                    <ZAxis type="number" dataKey="matches" range={[55, 220]} name="Partidas" />
                    <ReferenceLine y={50} stroke="#475569" strokeDasharray="4 4" />
                    <ReferenceLine x={avgUsage} stroke="#334155" strokeDasharray="4 4" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3', stroke: '#475569' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const c = payload[0].payload as (typeof meta.cards)[number];
                        return (
                          <div className="rounded-lg border border-slate-700 bg-[#0B1220] px-3.5 py-2.5 text-xs shadow-xl">
                            <div className="font-semibold text-slate-50">{c.nameEs}</div>
                            <div className="mt-1 space-y-0.5 font-mono text-slate-300 tabular-nums">
                              <div>
                                Uso: <span className="text-cyan-300">{c.usageRate}%</span>
                              </div>
                              <div>
                                Winrate:{' '}
                                <span className={c.winRate >= 52 ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                                  {c.winRate}%
                                </span>
                              </div>
                              <div className="text-slate-400">
                                {c.matches} apariciones · {c.elixir} elixir · {c.rarity}
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={meta.cards}>
                      {meta.cards.map((entry) => (
                        <Cell
                          key={entry.cardKey}
                          fill={entry.winRate >= 53 ? '#10B981' : entry.winRate >= 49 ? '#22D3EE' : '#F59E0B'}
                          fillOpacity={0.85}
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Ranking de Cartas + Top Sinergias */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Ranking de cartas más fuertes */}
            {topMetaCardsTable.length > 0 && (
              <div className="rounded-xl border border-slate-800/90 bg-[#101726] overflow-hidden">
                <div className="border-b border-slate-800/80 px-5 py-4">
                  <h2 className="text-base font-bold text-slate-50">Cartas Más Fuertes del Meta</h2>
                  <p className="text-xs text-slate-400 mt-0.5">Balance entre tasa de victoria y presencia competitiva.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 bg-[#0D1422] text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Carta</th>
                        <th className="px-4 py-2.5 font-medium text-right">Elixir</th>
                        <th className="px-4 py-2.5 font-medium text-right">Uso %</th>
                        <th className="px-4 py-2.5 font-medium text-right">Winrate %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {topMetaCardsTable.map((card) => (
                        <tr key={card.cardKey} className="hover:bg-slate-800/35 transition-colors">
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-slate-100">{card.nameEs}</div>
                            <div className="text-[11px] text-slate-500">
                              {card.rarity} · {card.category}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-fuchsia-300 tabular-nums">
                            {card.elixir}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                            {card.usageRate.toFixed(1)}%
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                              card.winRate >= 52 ? 'text-emerald-400' : card.winRate < 48 ? 'text-rose-400' : 'text-cyan-300'
                            }`}
                          >
                            {card.winRate.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Top Sinergias (Pares de cartas) */}
            <div className="rounded-xl border border-slate-800/90 bg-[#101726] overflow-hidden">
              <div className="border-b border-slate-800/80 px-5 py-4">
                <h2 className="text-base font-bold text-slate-50">Top Sinergias (Pares de Cartas)</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Combinaciones de dos cartas con mayor porcentaje de victoria conjunto.
                </p>
              </div>
              {meta.synergies.length === 0 ? (
                <div className="p-6 text-xs text-slate-400">
                  Importa <span className="font-mono text-cyan-300">meta_top_decks.csv</span> o consulta el Meta en vivo para calcular pares de sinergia.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 bg-[#0D1422] text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Pareja de Cartas</th>
                        <th className="px-4 py-2.5 font-medium text-right">Muestras</th>
                        <th className="px-4 py-2.5 font-medium text-right">Uso %</th>
                        <th className="px-4 py-2.5 font-medium text-right">Winrate %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {meta.synergies.slice(0, 12).map((pair) => (
                        <tr key={`${pair.cardAKey}-${pair.cardBKey}`} className="hover:bg-slate-800/35 transition-colors">
                          <td className="px-4 py-2.5 font-medium text-slate-100">
                            <span>{pair.cardAEs}</span>
                            <span className="mx-1.5 text-amber-400">+</span>
                            <span>{pair.cardBEs}</span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-slate-400 tabular-nums">
                            {pair.matches}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                            {pair.pairUsageRate.toFixed(1)}%
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                            {pair.pairWinRate.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Top Mazos Completos filtrables por coste de elixir */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-50">Top Mazos Completos del Meta</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Filtra por coste medio de elixir o busca cualquier carta en español.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={deckCardSearch}
                    onChange={(e) => setDeckCardSearch(e.target.value)}
                    placeholder="Filtrar por carta..."
                    className="w-44 rounded-lg border border-slate-800 bg-[#101726] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center rounded-lg border border-slate-800 bg-[#0D1422] p-0.5">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      { id: 'rapido', label: '≤ 3.1' },
                      { id: 'medio', label: '3.2 – 3.8' },
                      { id: 'pesado', label: '≥ 3.9' },
                    ] as const
                  ).map((band) => (
                    <button
                      key={band.id}
                      type="button"
                      onClick={() => setElixirBand(band.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        elixirBand === band.id
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {band.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredDecks.length === 0 ? (
              <div className="rounded-xl border border-slate-800/90 bg-[#101726] p-6 text-xs text-slate-400">
                No hay mazos del Meta que coincidan con este rango de elixir o búsqueda.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {filteredDecks.map((deck) => (
                  <div
                    key={deck.id}
                    className="rounded-xl border border-slate-800/90 bg-[#101726] p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-slate-50">{deck.nameEs}</h3>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                          <span>{deck.archetypeEs}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{deck.matches} partidas</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-xs tabular-nums shrink-0">
                        <span className="inline-flex items-center gap-1 text-fuchsia-300">
                          <Droplet className="h-3.5 w-3.5" />
                          {deck.avgElixir.toFixed(1)}
                        </span>
                        <span className="text-slate-400">Uso {deck.usageRate.toFixed(1)}%</span>
                        <span className="font-semibold text-emerald-400">WR {deck.winRate.toFixed(1)}%</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-slate-800/70 pt-3">
                      {deck.cards.map((c) => (
                        <div
                          key={`${deck.id}-${c.key}`}
                          className="flex items-center justify-between gap-1.5 rounded-md border border-slate-800/80 bg-[#0D1422] px-2.5 py-2 text-xs"
                        >
                          <span className="truncate font-medium text-slate-200" title={c.nameEs}>
                            {c.nameEs}
                          </span>
                          <span className="font-mono text-[11px] text-fuchsia-300 tabular-nums shrink-0">
                            {c.elixir}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
