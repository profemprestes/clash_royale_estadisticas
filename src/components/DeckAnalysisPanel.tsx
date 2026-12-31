// ./src/components/DeckAnalysisPanel.tsx
import React, { useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  FlaskConical,
  Loader2,
  ShieldAlert,
  Sparkles,
  Swords,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { TacticalCardTile } from './TacticalCardTile';
import { downloadTacticalReportMarkdown, formatDeckForClipboard } from '../utils/deckExport';
import type { DeckRecommendation, DeckTacticalAnalysis } from '../utils/types';

interface DeckAnalysisPanelProps {
  deck: DeckRecommendation;
  accountTag?: string;
  aiAnalysis?: DeckTacticalAnalysis;
  isAnalyzing: boolean;
  onAnalyzeAi: () => void;
  onCloneToLab?: () => void;
  badgeLabel?: string;
}

export const DeckAnalysisPanel: React.FC<DeckAnalysisPanelProps> = ({
  deck,
  accountTag,
  aiAnalysis,
  isAnalyzing,
  onAnalyzeAi,
  onCloneToLab,
  badgeLabel,
}) => {
  const [copiedState, setCopiedState] = useState<'idle' | 'copied_link' | 'copied_text'>('idle');

  const handleCopyDeck = async () => {
    const { text, hasOfficialLink } = formatDeckForClipboard(deck);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState(hasOfficialLink ? 'copied_link' : 'copied_text');
      window.setTimeout(() => setCopiedState('idle'), 2400);
    } catch {
      // Fallback silencioso si el navegador bloquea el portapapeles
    }
  };

  const handleExportReport = () => {
    downloadTacticalReportMarkdown({
      deck,
      analysis: aiAnalysis,
      accountTag,
    });
  };

  return (
    <article className="royal-panel overflow-hidden">
      {/* Cabecera del Mazo */}
      <div className="flex flex-col gap-4 border-b border-[#22417A]/80 bg-[#0A1834]/90 px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-extrabold text-amber-300">
                {badgeLabel || (deck.rank > 0 ? `TOP #${deck.rank}` : 'MAZO PROPIO')}
              </span>
              <span className="text-sky-500/50" aria-hidden="true">·</span>
              <span className="text-cyan-300 font-semibold">{deck.archetypeEs}</span>
              <span className="text-sky-500/50" aria-hidden="true">·</span>
              <span className="font-mono text-sky-200/80 tabular-nums">
                Puntaje competitivo: <strong className="text-white">{deck.compositeScore}</strong> / 100
              </span>
            </div>
            <h2 className="royal-heading text-lg sm:text-xl font-extrabold text-slate-50 truncate">
              {deck.nameEs}
            </h2>
          </div>

          {/* 4 métricas clave */}
          <div className="grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-4 text-xs shrink-0">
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
              <div className="text-sky-200/70">
                {deck.source === 'custom' ? 'WR estimado' : 'Winrate Meta'}
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-emerald-300 tabular-nums">
                {deck.winrateMeta.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        {/* Barra de acciones tácticas (IA, Copiar mazo Clash Royale, Exportar .md, Clonar al Lab) */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#1C3668]/70">
          <button
            type="button"
            onClick={onAnalyzeAi}
            disabled={isAnalyzing}
            className="btn-royal-elixir inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs disabled:opacity-65 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}
            <span>
              {isAnalyzing
                ? 'Analizando...'
                : aiAnalysis
                  ? 'Regenerar Análisis IA'
                  : 'Análisis Profundo IA'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyDeck()}
            className="btn-royal-slate inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedState !== 'idle' ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-amber-300" />
            )}
            <span>
              {copiedState === 'copied_link'
                ? '¡Enlace CR copiado!'
                : copiedState === 'copied_text'
                  ? '¡Mazo copiado!'
                  : 'Copiar mazo CR'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportReport}
            className="btn-royal-slate inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-cyan-300" />
            <span>Exportar análisis (.md)</span>
          </button>

          {onCloneToLab && (
            <button
              type="button"
              onClick={onCloneToLab}
              className="btn-royal-slate inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5 text-fuchsia-300" />
              <span>Editar en Laboratorio</span>
            </button>
          )}
        </div>
      </div>

      {/* Cuerpo del Mazo */}
      <div className="px-5 py-5 sm:px-6 space-y-6">
        {/* Desglose técnico del motor competitivo */}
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

        {/* Dossier Estratégico IA (IA Gemini o Análisis Determinista) */}
        {aiAnalysis && (
          <section className="rounded-xl border border-fuchsia-400/50 bg-gradient-to-b from-[#1A1742]/95 to-[#0D1A38]/95 p-5 space-y-5 shadow-[inset_0_1px_0_rgba(245,208,254,0.18)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-fuchsia-400/25 pb-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold tracking-wide ${
                    aiAnalysis.source === 'gemini'
                      ? 'border-fuchsia-400/70 bg-fuchsia-950/60 text-fuchsia-200'
                      : 'border-amber-400/60 bg-amber-950/50 text-amber-200'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{aiAnalysis.source === 'gemini' ? 'IA Gemini' : 'Análisis Determinista'}</span>
                </span>
                <span className="text-xs font-semibold text-sky-200/80">
                  {deck.archetypeEs} · Ciclo 4 cartas: {deck.breakdown.fourCardCycleCost} elixir
                </span>
              </div>
              {aiAnalysis.model && aiAnalysis.source === 'gemini' && (
                <span className="font-mono text-[11px] text-fuchsia-300/80">{aiAnalysis.model}</span>
              )}
            </div>

            {aiAnalysis.fallbackNotice && (
              <div className="rounded-lg border border-amber-400/40 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-100">
                {aiAnalysis.fallbackNotice}
              </div>
            )}

            {/* Fortalezas & Debilidades */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="royal-surface p-4 space-y-2">
                <div className="text-xs font-bold text-emerald-300">Fortalezas clave</div>
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  {aiAnalysis.fortalezas.map((item, idx) => (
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
                  {aiAnalysis.debilidades.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-rose-400 font-bold" aria-hidden="true">−</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Plan de Partida por Fases */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 royal-surface p-4 md:divide-x md:divide-[#213F77]/70">
              <div className="space-y-1">
                <div className="text-xs font-bold text-cyan-300">01. Apertura en 1x Elixir</div>
                <p className="text-xs text-slate-200 leading-relaxed">{aiAnalysis.planFases.apertura1x}</p>
              </div>
              <div className="space-y-1 md:pl-4">
                <div className="text-xs font-bold text-amber-300">02. Defensa → Contraataque</div>
                <p className="text-xs text-slate-200 leading-relaxed">{aiAnalysis.planFases.defensaContraataque}</p>
              </div>
              <div className="space-y-1 md:pl-4">
                <div className="text-xs font-bold text-emerald-300">03. Presión en 2x Elixir</div>
                <p className="text-xs text-slate-200 leading-relaxed">{aiAnalysis.planFases.presion2x}</p>
              </div>
            </div>

            {/* Matchups Favorables / Desfavorables */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="royal-surface p-4 space-y-2">
                <div className="text-xs font-bold text-emerald-300">Matchups favorables</div>
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  {aiAnalysis.matchups.favorables.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-emerald-400 font-bold" aria-hidden="true">▲</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="royal-surface p-4 space-y-2">
                <div className="text-xs font-bold text-rose-300">Matchups desfavorables</div>
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  {aiAnalysis.matchups.desfavorables.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-rose-400 font-bold" aria-hidden="true">▼</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Prioridad de Mejoras con ROI */}
            {aiAnalysis.prioridadMejoras.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Prioridad de mejoras con ROI (Qué carta subir primero)</span>
                </div>
                <div className="divide-y divide-[#1F3A6E]/70 royal-surface overflow-hidden">
                  {aiAnalysis.prioridadMejoras.map((up, idx) => (
                    <div
                      key={`${up.carta}-${idx}`}
                      className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between px-3.5 py-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-amber-300 tabular-nums">#{idx + 1}</span>
                          <span className="font-display font-bold text-slate-100">{up.carta}</span>
                        </div>
                        <p className="text-slate-300 leading-relaxed">{up.motivo}</p>
                      </div>
                      <div className="font-mono text-xs font-bold text-emerald-300 tabular-nums shrink-0">
                        ROI {up.roi}/100
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Hoja de ruta ROI determinista (visible antes de pulsar IA si hay colección) */}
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
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        item.priority === 'Alta'
                          ? 'text-amber-300'
                          : item.priority === 'Media'
                            ? 'text-cyan-300'
                            : 'text-slate-300'
                      }`}
                    >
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

        {/* Tarjeta Táctica Rápida (visible por defecto antes de IA) */}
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
};
