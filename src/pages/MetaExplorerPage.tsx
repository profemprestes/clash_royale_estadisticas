// ./src/pages/MetaExplorerPage.tsx
import React, { useEffect, useMemo, useState } from 'react';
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
import { RefreshCw, Search } from 'lucide-react';
import { EmptyStatePanel } from '../components/EmptyStatePanel';
import { ErrorBanner } from '../components/ErrorBanner';
import { useIsMobile, useRoyale } from '../hooks/useRoyale';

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
  const { meta, syncMetaFromApi, loadingMeta, metaError, clearMetaError, setDataHubOpen, loadDemoDataset } =
    useRoyale();
  const isMobile = useIsMobile(640);

  const [selectedRegion, setSelectedRegion] = useState(meta.locationId || 'global');
  const [elixirBand, setElixirBand] = useState<ElixirBand>('todos');
  const [deckCardSearch, setDeckCardSearch] = useState('');

  useEffect(() => {
    if (meta.locationId) {
      setSelectedRegion(meta.locationId);
    }
  }, [meta.locationId]);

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
          <h1 className="royal-heading text-2xl sm:text-3xl font-extrabold text-slate-50">
            Meta Global y Regional
          </h1>
          <p className="mt-1 text-sm text-sky-200/75">
            Matriz de cartas por Uso % vs. Winrate %, parejas con mayor sinergia y mazos dominantes del Top 20.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Seleccionar región del Meta"
            value={selectedRegion}
            onChange={(e) => setSelectedRegion(e.target.value)}
            className="rounded-lg border border-[#2C4F8F] bg-[#0B1A36] px-3 py-2 text-xs font-semibold text-slate-100 focus:border-amber-400 focus:outline-none"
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
            className="btn-royal-gold inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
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
          <div className="royal-panel h-80 animate-pulse" />
          <div className="royal-panel h-64 animate-pulse" />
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
          onLoadDemo={loadDemoDataset}
        />
      )}

      {!loadingMeta && hasData && (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-sky-200/75 border-b border-[#213F77]/75 pb-4">
            <span>
              Región: <strong className="text-amber-300">{meta.locationNameEs}</strong>
            </span>
            <span className="text-sky-500/45" aria-hidden="true">·</span>
            <span>
              Origen: <strong className="text-cyan-300">{meta.source === 'api' ? 'API Oficial' : 'CSV Local'}</strong>
            </span>
            <span className="text-sky-500/45" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {meta.cards.length} cartas · {meta.decks.length} mazos · {meta.synergies.length} sinergias
            </span>
            {meta.sampledBattles ? (
              <>
                <span className="text-sky-500/45" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{meta.sampledBattles} batallas muestreadas</span>
              </>
            ) : null}
          </div>

          {/* Gráfico de Dispersión Uso % vs Winrate % (Mobile responsive) */}
          {meta.cards.length > 0 && (
            <section className="royal-panel p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="royal-heading text-base font-bold text-slate-50">
                    Matriz de Cartas del Meta (Uso % vs. Winrate %)
                  </h2>
                  <p className="mt-0.5 text-xs text-sky-200/70">
                    Cuadrante superior derecho: cartas dominantes con alta presencia y más de 50% de victorias.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
                    <span>≥ 53% WR (Dominante)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-400" aria-hidden="true" />
                    <span>49%–52.9% (Sólida)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden="true" />
                    <span>&lt; 49% (Situacional)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sky-200/75 font-mono text-[11px] tabular-nums">
                    <span className="w-3 border-t border-dashed border-amber-400" aria-hidden="true" />
                    <span>50% WR · Uso medio {avgUsage}%</span>
                  </span>
                </div>
              </div>

              <div className="w-full" style={{ height: isMobile ? 280 : 365 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart
                    margin={{
                      top: 14,
                      right: isMobile ? 12 : 24,
                      bottom: isMobile ? 22 : 26,
                      left: isMobile ? -10 : 8,
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E3A6D" />
                    <XAxis
                      type="number"
                      dataKey="usageRate"
                      name="Uso"
                      unit="%"
                      tickCount={isMobile ? 4 : 6}
                      stroke="#64748B"
                      tick={{ fill: '#BAE6FD', fontSize: isMobile ? 10 : 12, fontFamily: 'JetBrains Mono' }}
                      label={{
                        value: 'Uso (%)',
                        position: 'insideBottom',
                        offset: -12,
                        fill: '#93C5FD',
                        fontSize: isMobile ? 10 : 12,
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="winRate"
                      name="Winrate"
                      unit="%"
                      domain={['auto', 'auto']}
                      tickCount={isMobile ? 5 : 6}
                      stroke="#64748B"
                      tick={{ fill: '#BAE6FD', fontSize: isMobile ? 10 : 12, fontFamily: 'JetBrains Mono' }}
                      label={
                        isMobile
                          ? undefined
                          : { value: 'Winrate (%)', angle: -90, position: 'insideLeft', fill: '#93C5FD', fontSize: 12 }
                      }
                    />
                    <ZAxis
                      type="number"
                      dataKey="matches"
                      range={isMobile ? [35, 130] : [55, 220]}
                      name="Partidas"
                    />
                    <ReferenceLine y={50} stroke="#F5B014" strokeOpacity={0.5} strokeDasharray="4 4" />
                    <ReferenceLine x={avgUsage} stroke="#38BDF8" strokeOpacity={0.35} strokeDasharray="4 4" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3', stroke: '#60A5FA' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const c = payload[0].payload as (typeof meta.cards)[number];
                        return (
                          <div className="rounded-xl border border-amber-400/50 bg-[#08152E] px-3.5 py-2.5 text-xs shadow-2xl">
                            <div className="font-display font-bold text-amber-300">{c.nameEs}</div>
                            <div className="mt-1 space-y-0.5 font-mono text-slate-200 tabular-nums">
                              <div>
                                Uso: <span className="text-sky-300">{c.usageRate}%</span>
                              </div>
                              <div>
                                Winrate:{' '}
                                <span className={c.winRate >= 52 ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                                  {c.winRate}%
                                </span>
                              </div>
                              <div className="text-sky-200/70">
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
                          fill={entry.winRate >= 53 ? '#10B981' : entry.winRate >= 49 ? '#38BDF8' : '#F5B014'}
                          fillOpacity={0.88}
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
            {topMetaCardsTable.length > 0 && (
              <div className="royal-panel overflow-hidden">
                <div className="border-b border-[#22417A]/80 bg-[#0A1834]/80 px-5 py-4">
                  <h2 className="royal-heading text-base font-bold text-slate-50">Cartas Más Fuertes del Meta</h2>
                  <p className="text-xs text-sky-200/70 mt-0.5">Balance entre tasa de victoria y presencia competitiva.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#22417A]/75 bg-[#08152E] text-sky-200/75">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Carta</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Elixir</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Uso %</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Winrate %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1D386B]/70">
                      {topMetaCardsTable.map((card) => (
                        <tr key={card.cardKey} className="hover:bg-[#152B54]/60 transition-colors">
                          <td className="px-4 py-2.5">
                            <div className="font-display font-bold text-slate-100">{card.nameEs}</div>
                            <div className="text-[11px] text-sky-200/60">
                              {card.rarity} · {card.category}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-fuchsia-300 tabular-nums">
                            {card.elixir}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                            {card.usageRate.toFixed(1)}%
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                              card.winRate >= 52 ? 'text-emerald-400' : card.winRate < 48 ? 'text-rose-400' : 'text-amber-300'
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

            <div className="royal-panel overflow-hidden">
              <div className="border-b border-[#22417A]/80 bg-[#0A1834]/80 px-5 py-4">
                <h2 className="royal-heading text-base font-bold text-slate-50">Top Sinergias (Pares de Cartas)</h2>
                <p className="text-xs text-sky-200/70 mt-0.5">
                  Combinaciones de dos cartas con mayor porcentaje de victoria conjunto.
                </p>
              </div>
              {meta.synergies.length === 0 ? (
                <div className="p-6 text-xs text-sky-100/75">
                  Importa <span className="font-mono text-amber-300">meta_top_decks.csv</span> o consulta el Meta en vivo para calcular pares de sinergia.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#22417A]/75 bg-[#08152E] text-sky-200/75">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Pareja de Cartas</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Muestras</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Uso %</th>
                        <th className="px-4 py-2.5 font-semibold text-right">Winrate %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1D386B]/70">
                      {meta.synergies.slice(0, 12).map((pair) => (
                        <tr key={`${pair.cardAKey}-${pair.cardBKey}`} className="hover:bg-[#152B54]/60 transition-colors">
                          <td className="px-4 py-2.5 font-display font-semibold text-slate-100">
                            <span>{pair.cardAEs}</span>
                            <span className="mx-1.5 text-amber-400 font-bold">+</span>
                            <span>{pair.cardBEs}</span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-sky-200/70 tabular-nums">
                            {pair.matches}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                            {pair.pairUsageRate.toFixed(1)}%
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-400 tabular-nums">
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

          {/* Top Mazos Completos filtrables */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="royal-heading text-base font-bold text-slate-50">Top Mazos Completos del Meta</h2>
                <p className="text-xs text-sky-200/70 mt-0.5">
                  Filtra por banda de coste medio de elixir o busca cualquier carta en español.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sky-300/60" />
                  <input
                    type="text"
                    value={deckCardSearch}
                    onChange={(e) => setDeckCardSearch(e.target.value)}
                    placeholder="Filtrar por carta..."
                    className="w-44 rounded-lg border border-[#264785] bg-[#0B1A36] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div className="flex items-center rounded-lg border border-[#264785] bg-[#08152E] p-0.5">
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
                      className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        elixirBand === band.id
                          ? 'bg-gradient-to-b from-[#FFE066] to-[#D9820B] text-[#1C1203]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {band.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredDecks.length === 0 ? (
              <div className="royal-panel p-6 text-xs text-sky-100/75">
                No hay mazos del Meta que coincidan con este rango de elixir o búsqueda.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {filteredDecks.map((deck) => (
                  <div key={deck.id} className="royal-panel p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-bold text-slate-50">{deck.nameEs}</h3>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-sky-200/70">
                          <span>{deck.archetypeEs}</span>
                          <span className="text-sky-500/45" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{deck.matches} partidas</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-xs tabular-nums shrink-0">
                        <span className="inline-flex items-center justify-center rounded-full bg-fuchsia-600/90 px-2 py-0.5 font-bold text-white">
                          {deck.avgElixir.toFixed(1)}
                        </span>
                        <span className="text-sky-200/80">Uso {deck.usageRate.toFixed(1)}%</span>
                        <span className="font-bold text-emerald-400">WR {deck.winRate.toFixed(1)}%</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-[#213F77]/75 pt-3">
                      {deck.cards.map((c) => (
                        <div
                          key={`${deck.id}-${c.key}`}
                          className="royal-surface flex items-center justify-between gap-1.5 px-2.5 py-2 text-xs"
                        >
                          <span className="truncate font-semibold text-slate-100" title={c.nameEs}>
                            {c.nameEs}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-fuchsia-300 tabular-nums shrink-0">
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
