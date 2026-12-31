// ./src/components/TacticalCardTile.tsx
import React from 'react';
import { Droplet, Sparkles } from 'lucide-react';
import type { CardCategory, CardRarity } from '../utils/types';

interface TacticalCardTileProps {
  nameEs: string;
  elixir: number;
  rarity: CardRarity;
  category?: CardCategory;
  level?: number;
  maxLevel?: number;
  evolutionLevel?: number;
  owned?: boolean;
  compact?: boolean;
  sublabel?: string;
}

const RARITY_STYLES: Record<
  CardRarity,
  { topBar: string; labelText: string; barFill: string }
> = {
  Común: {
    topBar: 'bg-slate-500',
    labelText: 'text-slate-400',
    barFill: 'bg-slate-300',
  },
  Especial: {
    topBar: 'bg-amber-500',
    labelText: 'text-amber-400',
    barFill: 'bg-amber-400',
  },
  Épica: {
    topBar: 'bg-fuchsia-500',
    labelText: 'text-fuchsia-300',
    barFill: 'bg-fuchsia-400',
  },
  Legendaria: {
    topBar: 'bg-cyan-400',
    labelText: 'text-cyan-300',
    barFill: 'bg-cyan-400',
  },
  Campeón: {
    topBar: 'bg-yellow-400',
    labelText: 'text-yellow-300',
    barFill: 'bg-yellow-400',
  },
};

export const TacticalCardTile: React.FC<TacticalCardTileProps> = ({
  nameEs,
  elixir,
  rarity,
  category,
  level,
  maxLevel,
  evolutionLevel = 0,
  owned = true,
  compact = false,
  sublabel,
}) => {
  const style = RARITY_STYLES[rarity] || RARITY_STYLES.Común;
  const hasLevel = typeof level === 'number' && typeof maxLevel === 'number' && maxLevel > 0;
  const pct = hasLevel ? Math.max(0, Math.min(100, (level / maxLevel) * 100)) : 0;
  const isMaxed = hasLevel && level >= maxLevel - 1 && owned;
  const isUnderleveled = hasLevel && owned && maxLevel - level > 2;

  return (
    <div
      className={`relative overflow-hidden rounded-lg border transition-colors ${
        !owned
          ? 'border-rose-500/35 bg-[#121622]'
          : evolutionLevel > 0
            ? 'border-cyan-500/40 bg-[#121c2e] hover:border-cyan-400/60'
            : 'border-slate-800/90 bg-[#111929] hover:border-slate-700'
      } ${compact ? 'p-3' : 'p-3.5'}`}
    >
      {/* Subtle 2px top rarity line */}
      <div className={`absolute inset-x-0 top-0 h-0.5 ${style.topBar}`} aria-hidden="true" />

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="truncate text-sm font-semibold text-slate-100 leading-snug" title={nameEs}>
            {nameEs}
          </h4>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
            <span className={style.labelText}>{rarity}</span>
            {category && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="truncate">{category}</span>
              </>
            )}
          </div>
        </div>

        {/* Elixir cost indicator */}
        <div
          className="flex items-center gap-0.5 font-mono text-xs font-semibold text-fuchsia-300 tabular-nums shrink-0"
          title={`Coste: ${elixir} de elixir`}
        >
          <Droplet className="h-3.5 w-3.5 text-fuchsia-400" />
          <span>{elixir}</span>
        </div>
      </div>

      {/* Evolution & Level status */}
      <div className="mt-3 space-y-1.5">
        {evolutionLevel > 0 && (
          <div className="flex items-center gap-1 text-xs font-medium text-cyan-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            <span>Evolución activa{evolutionLevel > 1 ? ` · Nv. ${evolutionLevel}` : ''}</span>
          </div>
        )}

        {hasLevel ? (
          <div>
            <div className="flex items-center justify-between text-xs">
              <span
                className={`font-mono tabular-nums font-medium ${
                  !owned
                    ? 'text-rose-400'
                    : isMaxed
                      ? 'text-emerald-400'
                      : isUnderleveled
                        ? 'text-amber-400'
                        : 'text-slate-200'
                }`}
              >
                {owned ? `Nv. ${level} / ${maxLevel}` : 'Sin desbloquear'}
              </span>
              {owned && (
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {level >= maxLevel ? 'Máx.' : `-${maxLevel - level}`}
                </span>
              )}
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  !owned
                    ? 'bg-rose-500/60'
                    : isMaxed
                      ? 'bg-emerald-400'
                      : isUnderleveled
                        ? 'bg-amber-400'
                        : style.barFill
                }`}
                style={{ width: `${owned ? pct : 0}%` }}
              />
            </div>
          </div>
        ) : sublabel ? (
          <div className="text-xs font-mono text-slate-400 tabular-nums">{sublabel}</div>
        ) : null}
      </div>
    </div>
  );
};
