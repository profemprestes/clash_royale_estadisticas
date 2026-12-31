// ./src/pages/DeckOptimizerPage.tsx
import React from 'react';
import { AlertTriangle, CheckCircle2, Compass, ShieldAlert, Swords, Zap } from 'lucide-react';
import { EmptyStatePanel } from '../components/EmptyStatePanel';
import { TacticalCardTile } from '../components/TacticalCardTile';
import { useRoyale } from '../hooks/useRoyale';
import type { OptimizerStrategy } from '../utils/types';

const STRATEGIES: { id: OptimizerStrategy; label: string; hint: string }[] = [
  { id: 'equilibrado', label: 'Equilibrado', hint: 'Nivel de tus cartas + Winrate Meta' },
  { id: 'nivel', label: 'Mayor Nivel', hint: 'Prioriza cartas más cerca del máximo' },
  { id: 'winrate', label: 'Winrate Meta', hint: 'Prioriza mazos con mejor rendimiento global' },
  { id: 'ciclo', label: 'Ciclo Rápido', hint: 'Favorece menor coste medio de elixir' },
];

export const DeckOptimizerPage: React.FC = () => {
  const {
    activeAccount,
    meta,
    recommendedDecks,
    optimizerStrategy,
    setOptimizerStrategy,
    syncMetaFromApi,
    loadingMeta,
    setDataHubOpen,
  } = useRoyale();

  const hasCards = (activeAccount?.cards.length ?? 0) > 0;
  const hasMetaOrFit = meta.decks.length > 0 || (activeAccount?.metaDeckFitCsv.length ?? 0) > 0;

  return (
    <div className="space-y-8">
      {/* Encabezado y selector de estrategia */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            Constructor de Mazos Óptimos
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Cruza los niveles reales de tu colección ({activeAccount?.tag}) con los mazos dominantes del Meta y detecta fallos estructurales.
          </p>
        </div>

        {/* Selector interactivo de criterio */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0D1422] p-1">
          {STRATEGIES.map((st) => {
            const active = optimizerStrategy === st.id;
            return (
              <button
                key={st.id}
                type="button"
                title={st.hint}
                onClick={() => setOptimizerStrategy(st.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Contexto de fuentes activas */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 border-b border-slate-800/80 pb-4">
        <span>
          Cuenta activa: <strong className="font-mono text-slate-200">{activeAccount?.tag}</strong>
        </span>
        <span className="text-slate-700" aria-hidden="true">·</span>
        <span>
          Cartas en colección: <strong className="font-mono text-slate-200 tabular-nums">{activeAccount?.cards.length ?? 0}</strong>
        </span>
        <span className="text-slate-700" aria-hidden="true">·</span>
        <span>
          Mazos Meta analizados: <strong className="font-mono text-slate-200 tabular-nums">{meta.decks.length}</strong>
        </span>
        {(activeAccount?.metaDeckFitCsv.length ?? 0) > 0 && (
          <>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span>
              Filas Deck Fit CSV:{' '}
              <strong className="font-mono text-cyan-300 tabular-nums">{activeAccount?.metaDeckFitCsv.length}</strong>
            </span>
          </>
        )}
      </div>

      {/* Aviso si hay mazos Meta pero no niveles de colección */}
      {hasMetaOrFit && !hasCards && (activeAccount?.metaDeckFitCsv.length ?? 0) === 0 && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-950/15 px-4 py-3 text-xs text-amber-200">
          Tienes mazos del Meta cargados, pero todavía no sincronizaste los niveles de cartas de{' '}
          <span className="font-mono">{activeAccount?.tag}</span>. Sincroniza la cuenta en la API o importa{' '}
          <span className="font-mono">player_*_meta_deck_fit.csv</span> para calcular tu brecha real de nivel.
        </div>
      )}

      {/* Estado vacío */}
      {!hasMetaOrFit ? (
        <EmptyStatePanel
          title="Necesitas mazos del Meta o un CSV de Deck Fit para generar el Top 3"
          description="Sincroniza el Meta Global desde la API oficial para cruzarlo con tu colección de cartas, o importa los archivos meta_top_decks.csv / player_*_meta_deck_fit.csv generados en Google Colab."
          expectedFiles={['meta_top_decks.csv', 'player_*_meta_deck_fit.csv']}
          primaryApiLabel="Sincronizar Meta Global vía API"
          onSyncApi={() => void syncMetaFromApi('global')}
          apiLoading={loadingMeta}
          onOpenCsvHub={() => setDataHubOpen(true)}
        />
      ) : (
        <div className="space-y-8">
          {recommendedDecks.map((deck) => (
            <article
              key={deck.id}
              className="rounded-xl border border-slate-800/90 bg-[#101726] overflow-hidden"
            >
              {/* Cabecera del Mazo Recomendado */}
              <div className="flex flex-col gap-4 border-b border-slate-800/80 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-amber-400">TOP #{deck.rank}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-cyan-300 font-medium">{deck.archetypeEs}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      Puntaje táctico: {deck.compositeScore} / 100
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-50">{deck.nameEs}</h2>
                </div>

                {/* 4 métricas clave solicitadas */}
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4 text-xs">
                  <div>
                    <div className="text-slate-400">Brecha prom. nivel</div>
                    <div
                      className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                        deck.brechaPromedioNivel <= 1
                          ? 'text-emerald-400'
                          : deck.brechaPromedioNivel <= 2
                            ? 'text-amber-300'
                            : 'text-rose-400'
                      }`}
                    >
                      -{deck.brechaPromedioNivel.toFixed(2)} nv
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Cartas maxeadas</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-slate-100 tabular-nums">
                      {deck.cartasMaxeadas} / 8
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Coste medio elixir</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-fuchsia-300 tabular-nums">
                      {deck.costeMedioElixir.toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Winrate Meta</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-cyan-300 tabular-nums">
                      {deck.winrateMeta.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Cuadrícula de las 8 Cartas en Español */}
              <div className="px-5 py-5 sm:px-6 space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {deck.cards.map((card) => (
                    <TacticalCardTile
                      key={card.key}
                      nameEs={card.nameEs}
                      elixir={card.elixir}
                      rarity={card.rarity}
                      category={card.category}
                      level={card.playerLevel}
                      maxLevel={card.maxLevel}
                      evolutionLevel={card.evolutionLevel}
                      owned={card.owned}
                      compact
                    />
                  ))}
                </div>

                {/* Auditoría de Fallos Estructurales */}
                <div className="border-t border-slate-800/80 pt-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-2.5">
                    {deck.flaws.length === 0 ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span className="text-emerald-300">
                          Auditoría estructural aprobada — equilibrio sólido de condición de victoria, hechizos y niveles
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-4 w-4 text-amber-400" />
                        <span>Auditoría estructural ({deck.flaws.length} {deck.flaws.length === 1 ? 'alerta' : 'alertas'})</span>
                      </>
                    )}
                  </div>

                  {deck.flaws.length > 0 && (
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {deck.flaws.map((flaw) => (
                        <div
                          key={flaw.code}
                          className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
                            flaw.severity === 'critico'
                              ? 'border-rose-500/35 bg-rose-950/20 text-rose-100'
                              : 'border-amber-500/35 bg-amber-950/15 text-amber-100'
                          }`}
                        >
                          <AlertTriangle
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              flaw.severity === 'critico' ? 'text-rose-400' : 'text-amber-400'
                            }`}
                          />
                          <div>
                            <div className="font-semibold">
                              {flaw.severity === 'critico' ? 'Crítico: ' : 'Aviso: '}
                              {flaw.title}
                            </div>
                            <p className="mt-0.5 text-slate-300 leading-relaxed">{flaw.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tarjeta Táctica: Cómo jugarlo para subir más rápido */}
                <div className="border-t border-slate-800/80 pt-5">
                  <div className="text-sm font-bold text-slate-100 mb-3.5">
                    Cómo jugarlo para subir más rápido
                  </div>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-3 md:divide-x md:divide-slate-800/80">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                        <Compass className="h-3.5 w-3.5" />
                        <span>01. Apertura en 1x Elixir</span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">{deck.guide.apertura1x}</p>
                    </div>

                    <div className="space-y-1.5 md:pl-5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                        <Swords className="h-3.5 w-3.5" />
                        <span>02. Defensa → Contraataque</span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">{deck.guide.defensaContraataque}</p>
                    </div>

                    <div className="space-y-1.5 md:pl-5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                        <Zap className="h-3.5 w-3.5" />
                        <span>03. Presión en 2x Elixir</span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">{deck.guide.presion2x}</p>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
