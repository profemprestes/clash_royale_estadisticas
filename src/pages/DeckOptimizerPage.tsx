// ./src/pages/DeckOptimizerPage.tsx
import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  FlaskConical,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DeckAnalysisPanel } from '../components/DeckAnalysisPanel';
import { EmptyStatePanel } from '../components/EmptyStatePanel';
import { CARD_DICTIONARY_BY_KEY, PLAYABLE_CARD_CATALOG } from '../lib/card-translations';
import { useRoyale } from '../hooks/useRoyale';
import type { CardCategory, CardRarity, OptimizerStrategy } from '../utils/types';

const STRATEGIES: { id: OptimizerStrategy; label: string; hint: string }[] = [
  { id: 'equilibrado', label: 'Equilibrado', hint: 'Nivel de tus cartas + Winrate Meta + Sinergia' },
  { id: 'nivel', label: 'Mayor Nivel', hint: 'Prioriza cartas más cerca del máximo' },
  { id: 'winrate', label: 'Winrate Meta', hint: 'Prioriza mazos con mejor rendimiento global' },
  { id: 'ciclo', label: 'Ciclo Rápido', hint: 'Favorece menor coste medio de elixir' },
];

const RARITY_FILTERS: Array<'Todas' | CardRarity> = [
  'Todas',
  'Común',
  'Especial',
  'Épica',
  'Legendaria',
  'Campeón',
];

const CATEGORY_FILTERS: Array<'Todas' | Exclude<CardCategory, 'Tropa de Torre'>> = [
  'Todas',
  'Tropa',
  'Hechizo',
  'Estructura',
];

const QUICK_PRESET_DECK = [
  'hogrider',
  'firecracker',
  'knight',
  'cannon',
  'earthquake',
  'thelog',
  'icespirit',
  'skeletons',
];

export const DeckOptimizerPage: React.FC = () => {
  const {
    activeAccount,
    activeAccountTag,
    activeHardCounters,
    meta,
    recommendedDecks,
    customDeckKeys,
    customDeckEvaluation,
    toggleCustomDeckCard,
    setCustomDeckKeys,
    clearCustomDeck,
    optimizerStrategy,
    setOptimizerStrategy,
    syncMetaFromApi,
    loadingMeta,
    setDataHubOpen,
    loadDemoDataset,
    deckAnalyses,
    analyzingDeckKey,
    analyzeDeckWithAi,
  } = useRoyale();

  const [mode, setMode] = useState<'meta' | 'lab'>('meta');
  const [labSearch, setLabSearch] = useState('');
  const [labRarity, setLabRarity] = useState<'Todas' | CardRarity>('Todas');
  const [labCategory, setLabCategory] = useState<'Todas' | Exclude<CardCategory, 'Tropa de Torre'>>('Todas');
  const [onlyOwnedInLab, setOnlyOwnedInLab] = useState(false);

  const hasCards = (activeAccount?.cards.length ?? 0) > 0;
  const hasMetaOrFit = meta.decks.length > 0 || (activeAccount?.metaDeckFitCsv.length ?? 0) > 0;

  const playerCardMap = useMemo(() => {
    return new Map((activeAccount?.cards || []).map((c) => [c.key, c]));
  }, [activeAccount?.cards]);

  const filteredCatalog = useMemo(() => {
    const q = labSearch.trim().toLowerCase();
    return PLAYABLE_CARD_CATALOG.filter((entry) => {
      if (labRarity !== 'Todas' && entry.rarity !== labRarity) return false;
      if (labCategory !== 'Todas' && entry.category !== labCategory) return false;
      if (onlyOwnedInLab && hasCards && !playerCardMap.has(entry.key)) return false;
      if (q && !entry.es.toLowerCase().includes(q) && !entry.en.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [labSearch, labRarity, labCategory, onlyOwnedInLab, hasCards, playerCardMap]);

  const customAvgElixir = useMemo(() => {
    if (customDeckKeys.length === 0) return 0;
    const total = customDeckKeys.reduce((sum, key) => sum + (CARD_DICTIONARY_BY_KEY[key]?.elixir ?? 3), 0);
    return Number((total / customDeckKeys.length).toFixed(1));
  }, [customDeckKeys]);

  const handleCloneToLab = (cardKeys: string[]) => {
    setCustomDeckKeys(cardKeys);
    setMode('lab');
  };

  return (
    <div className="space-y-8">
      {/* Encabezado y selector de estrategia */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="royal-heading text-2xl sm:text-3xl font-extrabold text-slate-50">
            Constructor de Mazos Óptimos
          </h1>
          <p className="mt-1 text-sm text-sky-200/75">
            Compara el Top 3 del Meta o arma tu propio mazo desde cero con evaluación de sinergias, ROI y análisis IA Gemini.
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
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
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

      {/* Selector de modo: Top 3 del Meta vs Laboratorio de Mazo Propio */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#213F77]/75 pb-4">
        <div
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#264785] bg-[#08152E] p-1"
          role="tablist"
          aria-label="Modo del constructor de mazos"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'meta'}
            onClick={() => setMode('meta')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              mode === 'meta'
                ? 'bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Crown className="h-3.5 w-3.5 text-amber-300" />
            <span>Top 3 del Meta</span>
            <span className="font-mono text-[11px] opacity-85 tabular-nums">({recommendedDecks.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'lab'}
            onClick={() => setMode('lab')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              mode === 'lab'
                ? 'bg-gradient-to-b from-[#E879F9] via-[#C026D3] to-[#9333EA] text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>Laboratorio: Mi Mazo Propio</span>
            <span className="font-mono text-[11px] opacity-90 tabular-nums">({customDeckKeys.length}/8)</span>
          </button>
        </div>

        {/* Contexto de fuentes activas */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-sky-200/75">
          <span>
            Cuenta: <strong className="font-mono text-amber-300">{activeAccount?.tag}</strong>
          </span>
          <span className="text-sky-500/45" aria-hidden="true">·</span>
          <span>
            Cartas verificadas:{' '}
            <strong className="font-mono text-slate-100 tabular-nums">{activeAccount?.cards.length ?? 0}</strong>
          </span>
          <span className="text-sky-500/45" aria-hidden="true">·</span>
          <span>
            Mazos Meta:{' '}
            <strong className="font-mono text-slate-100 tabular-nums">{meta.decks.length}</strong>
          </span>
        </div>
      </div>

      {/* MODO 1: TOP 3 DEL META */}
      {mode === 'meta' && (
        <>
          {hasMetaOrFit && !hasCards && (
            <div className="rounded-xl border border-amber-400/45 bg-[#261B0A]/80 px-4 py-3 text-xs text-amber-100 leading-relaxed">
              Colección de niveles aún sin sincronizar para{' '}
              <span className="font-mono font-bold text-amber-300">{activeAccount?.tag}</span>. Las cartas se muestran
              con estado <strong>Nivel sin verificar</strong> (sin asumir desbloqueo). Sincroniza tu perfil vía API o
              prueba el modo demostración para calcular tu brecha real y el ROI de mejoras.
            </div>
          )}

          {!hasMetaOrFit ? (
            <EmptyStatePanel
              title="Necesitas mazos del Meta o un CSV de Deck Fit para generar el Top 3"
              description="Sincroniza el Meta Global desde la API oficial para cruzarlo con tu colección, importa tus CSV de Google Colab, o entra al Laboratorio para armar tu propio mazo desde cero con análisis IA."
              expectedFiles={['meta_top_decks.csv', 'player_*_meta_deck_fit.csv']}
              primaryApiLabel="Sincronizar Meta Global vía API"
              onSyncApi={() => void syncMetaFromApi('global')}
              apiLoading={loadingMeta}
              onOpenCsvHub={() => setDataHubOpen(true)}
              onLoadDemo={loadDemoDataset}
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
              onLoadDemo={loadDemoDataset}
            />
          ) : (
            <div className="space-y-8">
              {recommendedDecks.map((deck) => {
                const analysisCacheKey = `${activeAccountTag}:${deck.signature}`;
                const aiAnalysis = deckAnalyses[analysisCacheKey];
                const isAnalyzingThis = analyzingDeckKey === analysisCacheKey;

                return (
                  <DeckAnalysisPanel
                    key={deck.id}
                    deck={deck}
                    accountTag={activeAccount?.tag}
                    aiAnalysis={aiAnalysis}
                    isAnalyzing={isAnalyzingThis}
                    onAnalyzeAi={() =>
                      void analyzeDeckWithAi(deck, activeHardCounters, activeAccount?.profile?.trophies)
                    }
                    onCloneToLab={() => handleCloneToLab(deck.cards.map((c) => c.key))}
                  />
                );
              })}
            </div>
          )}
        </>
      )}

      {/* MODO 2: LABORATORIO DE MAZO PROPIO DESDE CERO */}
      {mode === 'lab' && (
        <div className="space-y-6">
          {/* Bandeja de 8 ranuras del mazo propio */}
          <section className="royal-panel p-5 sm:p-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="royal-heading text-lg font-extrabold text-amber-300">
                  Mesa de Armado ({customDeckKeys.length} / 8 cartas)
                </h2>
                <p className="text-xs text-sky-200/75 mt-0.5">
                  Elige exactamente 8 cartas únicas del catálogo en español para evaluar sinergias, detectar fallos y ejecutar Análisis Profundo IA.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {customDeckKeys.length > 0 && (
                  <span className="font-mono text-xs font-bold text-fuchsia-300 tabular-nums px-2.5 py-1 rounded-md border border-fuchsia-400/35 bg-fuchsia-950/35">
                    Elixir: {customAvgElixir.toFixed(1)}
                  </span>
                )}
                {customDeckKeys.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomDeckKeys(QUICK_PRESET_DECK)}
                    className="btn-royal-slate inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    <span>Cargar base Montapuercos</span>
                  </button>
                )}
                {customDeckKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCustomDeck}
                    className="btn-royal-slate inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs text-rose-200 hover:text-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Vaciar mazo</span>
                  </button>
                )}
              </div>
            </div>

            {/* 8 Ranuras visuales */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
              {Array.from({ length: 8 }).map((_, idx) => {
                const key = customDeckKeys[idx];
                const entry = key ? CARD_DICTIONARY_BY_KEY[key] : null;
                const owned = key ? playerCardMap.get(key) : null;

                if (!entry) {
                  return (
                    <div
                      key={`empty-slot-${idx}`}
                      className="flex min-h-[84px] flex-col items-center justify-center rounded-xl border border-dashed border-[#2C4F8F]/80 bg-[#08152E]/65 px-2 py-3 text-center"
                    >
                      <span className="font-mono text-[11px] font-bold text-sky-400/50">#{idx + 1}</span>
                      <span className="mt-0.5 text-[11px] text-slate-500">Ranura libre</span>
                    </div>
                  );
                }

                return (
                  <div
                    key={entry.key}
                    className="relative flex min-h-[84px] flex-col justify-between rounded-xl border border-amber-400/55 bg-gradient-to-b from-[#17305C] to-[#0C1A36] p-2.5"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-mono text-[11px] font-extrabold text-fuchsia-300 tabular-nums">
                        {entry.elixir}⚡
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCustomDeckCard(entry.key)}
                        aria-label={`Quitar ${entry.es} del mazo`}
                        className="rounded p-0.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div>
                      <div className="truncate font-display text-xs font-bold text-slate-50" title={entry.es}>
                        {entry.es}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-sky-200/75 tabular-nums">
                        {owned ? `Nv. ${owned.displayLevel}/${owned.displayMaxLevel}` : entry.rarity}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Evaluación en vivo + Análisis IA cuando el mazo propio tiene 8 cartas */}
          {customDeckEvaluation && (
            <DeckAnalysisPanel
              deck={customDeckEvaluation}
              accountTag={activeAccount?.tag}
              badgeLabel="LABORATORIO · MAZO PROPIO"
              aiAnalysis={deckAnalyses[`${activeAccountTag}:${customDeckEvaluation.signature}`]}
              isAnalyzing={analyzingDeckKey === `${activeAccountTag}:${customDeckEvaluation.signature}`}
              onAnalyzeAi={() =>
                void analyzeDeckWithAi(
                  customDeckEvaluation,
                  activeHardCounters,
                  activeAccount?.profile?.trophies
                )
              }
            />
          )}

          {/* Selector interactivo de cartas del catálogo en español */}
          <section className="royal-panel p-5 sm:p-6 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="royal-heading text-base font-bold text-slate-50">
                  Catálogo de Cartas ({filteredCatalog.length})
                </h2>
                <p className="text-xs text-sky-200/70 mt-0.5">
                  Haz clic en cualquier carta para agregarla o quitarla de tu mazo propio.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sky-300/60" />
                  <input
                    type="text"
                    value={labSearch}
                    onChange={(e) => setLabSearch(e.target.value)}
                    placeholder="Buscar carta (ej. Montapuercos)..."
                    className="min-h-[38px] w-56 rounded-lg border border-[#264785] bg-[#08152E] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <select
                  aria-label="Filtrar por categoría"
                  value={labCategory}
                  onChange={(e) =>
                    setLabCategory(e.target.value as 'Todas' | Exclude<CardCategory, 'Tropa de Torre'>)
                  }
                  className="min-h-[38px] rounded-lg border border-[#264785] bg-[#08152E] px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                >
                  {CATEGORY_FILTERS.map((cat) => (
                    <option key={cat} value={cat}>
                      Categoría: {cat}
                    </option>
                  ))}
                </select>

                {hasCards && (
                  <button
                    type="button"
                    onClick={() => setOnlyOwnedInLab((v) => !v)}
                    className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      onlyOwnedInLab
                        ? 'border-emerald-400/70 bg-emerald-950/45 text-emerald-200'
                        : 'border-[#264785] bg-[#08152E] text-slate-200 hover:border-amber-400/60'
                    }`}
                  >
                    Solo mi colección
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {RARITY_FILTERS.map((rarity) => (
                <button
                  key={rarity}
                  type="button"
                  onClick={() => setLabRarity(rarity)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    labRarity === rarity
                      ? 'bg-gradient-to-b from-[#FFE066] to-[#D9820B] text-[#1C1203] border border-yellow-200/70'
                      : 'bg-[#0C1B38] text-slate-300 border border-[#22417A]/80 hover:border-amber-400/50 hover:text-white'
                  }`}
                >
                  {rarity}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 max-h-[420px] overflow-y-auto pr-1">
              {filteredCatalog.map((card) => {
                const isSelected = customDeckKeys.includes(card.key);
                const isFull = customDeckKeys.length >= 8 && !isSelected;
                const owned = playerCardMap.get(card.key);

                return (
                  <button
                    key={card.key}
                    type="button"
                    disabled={isFull}
                    onClick={() => toggleCustomDeckCard(card.key)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'border-amber-400 bg-gradient-to-b from-[#292312] to-[#131F3D] text-amber-100 shadow-[inset_0_1px_0_rgba(254,240,138,0.25)]'
                        : 'border-[#22417A]/80 bg-[#0B1934] text-slate-100 hover:border-sky-400/70 hover:bg-[#12264C]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-display text-xs font-bold">{card.es}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-sky-200/70">
                        <span className="font-mono font-bold text-fuchsia-300 tabular-nums">{card.elixir}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">
                          {owned ? `Nv.${owned.displayLevel}` : card.rarity}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                        isSelected
                          ? 'border-amber-300/70 bg-amber-400/20 text-amber-300'
                          : 'border-[#2C4F8F] bg-[#08152E] text-sky-300'
                      }`}
                    >
                      {isSelected ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
