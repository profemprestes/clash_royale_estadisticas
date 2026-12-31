// ./src/pages/DeckOptimizerPage.tsx
import React from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Compass,
  Loader2,
  ShieldAlert,
  Sparkles,
  Swords,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { EmptyStatePanel } from '../components/EmptyStatePanel';
import { TacticalCardTile } from '../components/TacticalCardTile';
import { useRoyale } from '../hooks/useRoyale';
import type { DeckMatchupEntry, OptimizerStrategy } from '../utils/types';

const STRATEGIES: { id: OptimizerStrategy; label: string; hint: string }[] = [
  { id: 'equilibrado', label: 'Equilibrado', hint: 'Nivel de tus cartas + Winrate Meta + Sinergia' },
  { id: 'nivel', label: 'Mayor Nivel', hint: 'Prioriza cartas más cerca del máximo' },
  { id: 'winrate', label: 'Winrate Meta', hint: 'Prioriza mazos con mejor rendimiento global' },
  { id: 'ciclo', label: 'Ciclo Rápido', hint: 'Favorece menor coste medio de elixir' },
];

const VERDICT_STYLES: Record<DeckMatchupEntry['verdict'], string> = {
  Favorable: 'text-emerald-300',
  Equilibrado: 'text-amber-300',
  Desfavorable: 'text-rose-400',
};

export const DeckOptimizerPage: React.FC = () => {
  const {
    activeAccount,
    activeAccountTag,
    activeHardCounters,
    meta,
    recommendedDecks,
    optimizerStrategy,
    setOptimizerStrategy,
    syncMetaFromApi,
    loadingMeta,
    setDataHubOpen,
    deckAnalyses,
    analyzingDeckKey,
    analyzeDeckWithAi,
  } = useRoyale();

  const hasCards = (activeAccount?.cards.length ?? 0) > 0;
  const hasMetaOrFit = meta.decks.length > 0 || (activeAccount?.metaDeckFitCsv.length ?? 0) > 0;

  return (
    <div className="space-y-8">
      {/* Encabezado y selector de estrategia */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="royal-heading text-2xl sm:text-3xl font-extrabold text-slate-50">
            Constructor de Mazos Óptimos
          </h1>
          <p className="mt-1 text-sm text-sky-200/75">
            Motor competitivo con sinergias reales, curva de elixir, ROI de mejoras y razonamiento táctico con Gemini IA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#264785] bg-[#08152E] p-1">
          {STRATEGIES.map((st) => {
            const active = optimizerStrategy === st.id;
            return (
              <button
                key={st.id}
                type="button"
                title={st.hint}
                onClick={() => setOptimizerStrategy(st.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-[#FFE066] to-[#D9820B] text-[#1C1203] shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Contexto de fuentes activas */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-sky-200/75 border-b border-[#213F77]/75 pb-4">
        <span>
          Cuenta activa: <strong className="font-mono text-amber-300">{activeAccount?.tag}</strong>
        </span>
        <span className="text-sky-500/45" aria-hidden="true">·</span>
        <span>
          Cartas verificadas:{' '}
          <strong className="font-mono text-slate-100 tabular-nums">{activeAccount?.cards.length ?? 0}</strong>
        </span>
        <span className="text-sky-500/45" aria-hidden="true">·</span>
        <span>
          Mazos Meta (8 cartas):{' '}
          <strong className="font-mono text-slate-100 tabular-nums">{meta.decks.length}</strong>
        </span>
        {(activeAccount?.metaDeckFitCsv.length ?? 0) > 0 && (
          <>
            <span className="text-sky-500/45" aria-hidden="true">·</span>
            <span>
              Filas Deck Fit CSV:{' '}
              <strong className="font-mono text-cyan-300 tabular-nums">{activeAccount?.metaDeckFitCsv.length}</strong>
            </span>
          </>
        )}
      </div>

      {/* Aviso transparente cuando no hay perfil de colección */}
      {hasMetaOrFit && !hasCards && (
        <div className="rounded-xl border border-amber-400/45 bg-[#261B0A]/80 px-4 py-3 text-xs text-amber-100 leading-relaxed">
          Colección de niveles aún sin sincronizar para <span className="font-mono font-bold text-amber-300">{activeAccount?.tag}</span>.
          Las cartas se muestran con estado <strong>Nivel sin verificar</strong> (sin asumir desbloqueo). Sincroniza tu perfil vía API para calcular tu brecha real y el ROI exacto de mejoras.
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
      ) : recommendedDecks.length === 0 ? (
        <EmptyStatePanel
          title="No se encontraron mazos completos de 8 cartas únicas"
          description="El motor exige estrictamente 8 cartas únicas reglamentarias por mazo. Revisa el archivo CSV cargado o vuelve a sincronizar el Meta en vivo."
          expectedFiles={['meta_top_decks.csv', 'player_*_meta_deck_fit.csv']}
          primaryApiLabel="Sincronizar Meta Global vía API"
          onSyncApi={() => void syncMetaFromApi('global')}
          apiLoading={loadingMeta}
          onOpenCsvHub={() => setDataHubOpen(true)}
        />
      ) : (
        <div className="space-y-8">
          {recommendedDecks.map((deck) => {
            const analysisCacheKey = `${activeAccountTag}:${deck.signature}`;
            const aiAnalysis = deckAnalyses[analysisCacheKey];
            const isAnalyzingThis = analyzingDeckKey === analysisCacheKey;

            return (
              <article key={deck.id} className="royal-panel overflow-hidden">
                {/* Cabecera del Mazo Recomendado */}
                <div className="flex flex-col gap-4 border-b border-[#22417A]/80 bg-[#0A1834]/90 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-extrabold text-amber-300">TOP #{deck.rank}</span>
                      <span className="text-sky-500/50" aria-hidden="true">·</span>
                      <span className="text-cyan-300 font-semibold">{deck.archetypeEs}</span>
                      <span className="text-sky-500/50" aria-hidden="true">·</span>
                      <span className="font-mono text-sky-200/80 tabular-nums">
                        Puntaje competitivo: <strong className="text-white">{deck.compositeScore}</strong> / 100
                      </span>
                    </div>
                    <h2 className="royal-heading text-lg sm:text-xl font-extrabold text-slate-50">{deck.nameEs}</h2>
                  </div>

                  {/* 4 métricas clave + botón de análisis IA */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                    <div className="grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-4 text-xs">
                      <div>
                        <div className="text-sky-200/70">Brecha nivel</div>
                        <div
                          className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                            deck.brechaPromedioNivel === null
                              ? 'text-slate-400'
                              : deck.brechaPromedioNivel <= 1
                                ? 'text-emerald-400'
                                : deck.brechaPromedioNivel <= 2
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                          }`}
                        >
                          {deck.brechaPromedioNivel !== null ? `-${deck.brechaPromedioNivel.toFixed(2)}` : 'Sin perfil'}
                        </div>
                      </div>
                      <div>
                        <div className="text-sky-200/70">Maxeadas</div>
                        <div className="mt-0.5 font-mono text-base font-bold text-slate-100 tabular-nums">
                          {deck.hasPlayerCollection ? `${deck.cartasMaxeadas} / 8` : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-sky-200/70">Elixir medio</div>
                        <div className="mt-0.5 font-mono text-base font-bold text-fuchsia-300 tabular-nums">
                          {deck.costeMedioElixir.toFixed(1)}
                        </div>
                      </div>
                      <div>
                        <div className="text-sky-200/70">Winrate Meta</div>
                        <div className="mt-0.5 font-mono text-base font-bold text-emerald-300 tabular-nums">
                          {deck.winrateMeta.toFixed(1)}%
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void analyzeDeckWithAi(deck, activeHardCounters, activeAccount?.profile?.trophies)
                      }
                      disabled={isAnalyzingThis}
                      className="btn-royal-elixir inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs disabled:opacity-65 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isAnalyzingThis ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Brain className="h-4 w-4" />
                      )}
                      <span>
                        {isAnalyzingThis
                          ? 'Analizando...'
                          : aiAnalysis
                            ? 'Regenerar Análisis IA'
                            : 'Análisis Profundo IA'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Cuerpo del Mazo */}
                <div className="px-5 py-5 sm:px-6 space-y-6">
                  {/* Desglose de métricas del nuevo motor competitivo */}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 royal-surface px-4 py-3 text-xs">
                    <div className="font-mono tabular-nums text-sky-200">
                      Sinergia: <strong className="text-cyan-300">{deck.breakdown.synergyScore}/100</strong>
                    </div>
                    <span className="text-sky-500/45" aria-hidden="true">·</span>
                    <div className="font-mono tabular-nums text-sky-200">
                      Curva de elixir: <strong className="text-fuchsia-300">{deck.breakdown.elixirCurveScore}/100</strong>{' '}
                      <span className="text-slate-400">(ciclo 4 cartas: {deck.breakdown.fourCardCycleCost})</span>
                    </div>
                    <span className="text-sky-500/45" aria-hidden="true">·</span>
                    <div className="font-mono tabular-nums text-sky-200">
                      Cobertura: <strong className="text-emerald-300">{deck.breakdown.coverageScore}/100</strong>
                    </div>
                    {deck.breakdown.matchedSynergies.length > 0 && (
                      <>
                        <span className="text-sky-500/45" aria-hidden="true">·</span>
                        <div className="text-amber-200/90">
                          Combos: {deck.breakdown.matchedSynergies.join(' · ')}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Cuadrícula de las 8 Cartas Tácticas */}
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
                        ownershipStatus={card.ownershipStatus}
                        upgradeRoiScore={card.upgradeRoiScore}
                        compact
                      />
                    ))}
                  </div>

                  {/* Dossier Estratégico IA (Gemini o Respaldo Determinista) */}
                  {aiAnalysis && (
                    <section className="rounded-xl border border-fuchsia-400/50 bg-gradient-to-b from-[#1A1742]/95 to-[#0D1A38]/95 p-5 space-y-5 shadow-[inset_0_1px_0_rgba(245,208,254,0.18)]">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-fuchsia-400/25 pb-3.5">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-display font-bold text-fuchsia-300">
                              <Sparkles className="h-3.5 w-3.5" />
                              {aiAnalysis.source === 'gemini'
                                ? `Razonamiento Estratégico Gemini IA (${aiAnalysis.model || 'gemini-helium'})`
                                : 'Análisis Estratégico — Respaldo Determinista'}
                            </span>
                            <span className="text-slate-500" aria-hidden="true">·</span>
                            <span className="text-amber-300 font-semibold">{aiAnalysis.archetypeEs}</span>
                          </div>
                          <p className="text-sm font-semibold text-slate-50 leading-snug">
                            {aiAnalysis.headlineVerdictEs}
                          </p>
                        </div>
                      </div>

                      {aiAnalysis.fallbackNotice && (
                        <div className="rounded-lg border border-amber-400/40 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-200">
                          {aiAnalysis.fallbackNotice}
                        </div>
                      )}

                      {/* Fortalezas & Debilidades */}
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="royal-surface p-4 space-y-2">
                          <div className="text-xs font-bold text-emerald-300">Fortalezas clave</div>
                          <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                            {aiAnalysis.strengthsEs.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-emerald-400 font-bold" aria-hidden="true">+</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="royal-surface p-4 space-y-2">
                          <div className="text-xs font-bold text-rose-300">Debilidades y riesgos</div>
                          <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                            {aiAnalysis.weaknessesEs.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-rose-400 font-bold" aria-hidden="true">−</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Plan de Partida por Fases (incluye Muerte Súbita) */}
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 royal-surface p-4 md:divide-x md:divide-[#213F77]/70">
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-cyan-300">01. Apertura en 1x Elixir</div>
                          <p className="text-xs text-slate-200 leading-relaxed">{aiAnalysis.gameplan.apertura1x}</p>
                        </div>
                        <div className="space-y-1 md:pl-4">
                          <div className="text-xs font-bold text-amber-300">02. Defensa → Contraataque</div>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {aiAnalysis.gameplan.defensaContraataque}
                          </p>
                        </div>
                        <div className="space-y-1 md:pl-4">
                          <div className="text-xs font-bold text-emerald-300">03. 2x Elixir y Muerte Súbita</div>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {aiAnalysis.gameplan.dobleElixirMuerteSubita}
                          </p>
                        </div>
                      </div>

                      {/* Matchups Favorables / Desfavorables */}
                      {aiAnalysis.matchups.length > 0 && (
                        <div className="space-y-2.5">
                          <div className="text-xs font-bold text-sky-200">
                            Matchups competitivos (Favorables y Desfavorables)
                          </div>
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            {aiAnalysis.matchups.map((m, idx) => (
                              <div key={idx} className="royal-surface p-3.5 space-y-1.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-display font-bold text-slate-100">{m.archetypeEs}</span>
                                  <span className={`font-mono font-bold ${VERDICT_STYLES[m.verdict]}`}>
                                    {m.verdict}
                                  </span>
                                </div>
                                {m.keyCardsEs.length > 0 && (
                                  <div className="text-[11px] text-sky-300/80">
                                    Claves rivales: {m.keyCardsEs.join(' · ')}
                                  </div>
                                )}
                                <p className="text-slate-300 leading-relaxed">{m.tipEs}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Priorización Inteligente de Mejoras + Disciplina de Elixir */}
                      {aiAnalysis.upgradePriorities.length > 0 && (
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                            <TrendingUp className="h-3.5 w-3.5" />
                            <span>Priorización inteligente de mejoras (Qué subir primero)</span>
                          </div>
                          <div className="divide-y divide-[#1F3A6E]/70 royal-surface overflow-hidden">
                            {aiAnalysis.upgradePriorities.map((up, idx) => (
                              <div
                                key={`${up.cardNameEs}-${idx}`}
                                className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between px-3.5 py-2.5 text-xs"
                              >
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono font-bold text-amber-300">#{idx + 1}</span>
                                    <span className="font-display font-bold text-slate-100">{up.cardNameEs}</span>
                                    <span className="font-mono text-[11px] text-sky-200/80 tabular-nums">
                                      Nv. {up.currentLevel}/{up.maxLevel}
                                    </span>
                                    <span
                                      className={`font-semibold ${
                                        up.priority === 'Alta'
                                          ? 'text-rose-300'
                                          : up.priority === 'Media'
                                            ? 'text-amber-300'
                                            : 'text-slate-400'
                                      }`}
                                    >
                                      · Prioridad {up.priority}
                                    </span>
                                  </div>
                                  <p className="text-slate-300 leading-relaxed">{up.reasonEs}</p>
                                </div>
                                <div className="font-mono text-xs font-bold text-emerald-300 tabular-nums shrink-0">
                                  ROI {up.roiScore}/100
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {aiAnalysis.elixirDisciplineTipEs && (
                        <div className="text-xs text-fuchsia-200/90 border-t border-fuchsia-400/20 pt-3">
                          <strong className="text-fuchsia-300">Disciplina de elixir:</strong>{' '}
                          {aiAnalysis.elixirDisciplineTipEs}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Hoja de ruta ROI determinista (visible incluso antes de pulsar IA si hay colección) */}
                  {!aiAnalysis && deck.upgradeRoadmap.length > 0 && (
                    <div className="border-t border-[#213F77]/75 pt-4 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                        <TrendingUp className="h-3.5 w-3.5" />
                        <span>Prioridad de mejora por ROI (según tu colección actual)</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                        {deck.upgradeRoadmap.slice(0, 3).map((item, idx) => (
                          <div key={item.cardKey} className="royal-surface p-3 text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-slate-100">
                                {idx + 1}. {item.cardNameEs}
                              </span>
                              <span className="font-mono font-bold text-amber-300 tabular-nums">
                                ROI {item.roiScore}
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-sky-300/80 tabular-nums">
                              Nv. {item.currentLevel}/{item.maxLevel} · Prioridad {item.priority}
                            </div>
                            <p className="text-slate-300 leading-snug">{item.reasonEs}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Auditoría de Fallos Estructurales */}
                  <div className="border-t border-[#213F77]/75 pt-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-200 mb-2.5">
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
                          <span>
                            Auditoría estructural ({deck.flaws.length}{' '}
                            {deck.flaws.length === 1 ? 'alerta' : 'alertas'})
                          </span>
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
                                ? 'border-rose-500/45 bg-rose-950/35 text-rose-100'
                                : 'border-amber-400/40 bg-amber-950/25 text-amber-100'
                            }`}
                          >
                            <AlertTriangle
                              className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                flaw.severity === 'critico' ? 'text-rose-400' : 'text-amber-300'
                              }`}
                            />
                            <div>
                              <div className="font-bold">
                                {flaw.severity === 'critico' ? 'Crítico: ' : 'Aviso: '}
                                {flaw.title}
                              </div>
                              <p className="mt-0.5 text-slate-200/85 leading-relaxed">{flaw.detail}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Tarjeta Táctica Rápida (visible por defecto) */}
                  {!aiAnalysis && (
                    <div className="border-t border-[#213F77]/75 pt-5">
                      <div className="royal-heading text-sm font-bold text-amber-200 mb-3.5">
                        Cómo jugarlo para subir más rápido
                      </div>
                      <div className="grid grid-cols-1 gap-5 md:grid-cols-3 md:divide-x md:divide-[#213F77]/75">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                            <Compass className="h-3.5 w-3.5" />
                            <span>01. Apertura en 1x Elixir</span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-200/90">{deck.guide.apertura1x}</p>
                        </div>

                        <div className="space-y-1.5 md:pl-5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                            <Swords className="h-3.5 w-3.5" />
                            <span>02. Defensa → Contraataque</span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-200/90">{deck.guide.defensaContraataque}</p>
                        </div>

                        <div className="space-y-1.5 md:pl-5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                            <Zap className="h-3.5 w-3.5" />
                            <span>03. Presión en 2x Elixir</span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-200/90">{deck.guide.presion2x}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
