// ./src/components/TacticalCardTile.tsx
import React from 'react';
import { Lock, Sparkles, TrendingUp } from 'lucide-react';
import type { CardCategory, CardOwnershipStatus, CardRarity } from '../utils/types';

interface TacticalCardTileProps {
  nameEs: string;
  elixir: number;
  rarity: CardRarity;
  category?: CardCategory;
  level?: number | null;
  maxLevel?: number;
  evolutionLevel?: number;
  owned?: boolean;
  ownershipStatus?: CardOwnershipStatus;
  upgradeRoiScore?: number;
  compact?: boolean;
  sublabel?: string;
}

const RARITY_FRAMES: Record<
  CardRarity,
  {
    frameBorder: string;
    topGlow: string;
    bgGrad: string;
    labelText: string;
    barFill: string;
  }
> = {
  Común: {
    frameBorder: 'border-[#3B598C]/75 hover:border-[#6488C4]',
    topGlow: 'bg-gradient-to-r from-slate-400 via-slate-200 to-slate-400',
    bgGrad: 'from-[#14274A] to-[#0C1A36]',
    labelText: 'text-slate-300',
    barFill: 'bg-gradient-to-r from-sky-400 to-cyan-300',
  },
  Especial: {
    frameBorder: 'border-amber-500/65 hover:border-amber-400',
    topGlow: 'bg-gradient-to-r from-amber-600 via-amber-300 to-amber-600',
    bgGrad: 'from-[#28211B] via-[#17213B] to-[#0D1831]',
    labelText: 'text-amber-300',
    barFill: 'bg-gradient-to-r from-amber-500 to-yellow-300',
  },
  Épica: {
    frameBorder: 'border-fuchsia-500/70 hover:border-fuchsia-400',
    topGlow: 'bg-gradient-to-r from-purple-600 via-fuchsia-400 to-purple-600',
    bgGrad: 'from-[#261844] via-[#161D3D] to-[#0D1730]',
    labelText: 'text-fuchsia-300',
    barFill: 'bg-gradient-to-r from-fuchsia-500 to-pink-400',
  },
  Legendaria: {
    frameBorder: 'border-cyan-400/75 hover:border-cyan-300',
    topGlow: 'bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-amber-300',
    bgGrad: 'from-[#11304C] via-[#162344] to-[#0C1933]',
    labelText: 'text-cyan-300',
    barFill: 'bg-gradient-to-r from-cyan-400 via-sky-300 to-fuchsia-400',
  },
  Campeón: {
    frameBorder: 'border-yellow-400/85 hover:border-yellow-300',
    topGlow: 'bg-gradient-to-r from-amber-500 via-yellow-200 to-amber-500',
    bgGrad: 'from-[#332712] via-[#1A233D] to-[#0E1A33]',
    labelText: 'text-yellow-300',
    barFill: 'bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-200',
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
  ownershipStatus,
  upgradeRoiScore,
  compact = false,
  sublabel,
}) => {
  const frame = RARITY_FRAMES[rarity] || RARITY_FRAMES.Común;
  const resolvedStatus: CardOwnershipStatus =
    ownershipStatus ?? (level === null || level === undefined ? 'sin_coleccion' : owned ? 'verificado' : 'no_desbloqueada');

  const isVerified = resolvedStatus === 'verificado' && typeof level === 'number' && typeof maxLevel === 'number' && maxLevel > 0;
  const isUnowned = resolvedStatus === 'no_desbloqueada';
  const isUnverified = resolvedStatus === 'sin_coleccion';

  const pct = isVerified ? Math.max(0, Math.min(100, (level / maxLevel) * 100)) : 0;
  const isMaxed = isVerified && level >= maxLevel - 1;
  const isUnderleveled = isVerified && maxLevel - level > 2;

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border bg-gradient-to-b shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_18px_-10px_rgba(2,6,23,0.9)] transition-transform duration-150 hover:-translate-y-0.5 ${
        isUnowned
          ? 'border-rose-500/50 from-[#261422] to-[#111525]'
          : evolutionLevel > 0
            ? 'border-cyan-300/80 from-[#162C52] via-[#1C234B] to-[#0D1A35] shadow-[inset_0_1px_0_rgba(165,243,252,0.35),0_0_18px_-6px_rgba(34,211,238,0.45)]'
            : `${frame.frameBorder} ${frame.bgGrad}`
      } ${compact ? 'p-3' : 'p-3.5'}`}
    >
      {/* Rarity beveled crown trim */}
      <div
        className={`absolute inset-x-0 top-0 h-[3px] ${
          evolutionLevel > 0 ? 'bg-gradient-to-r from-fuchsia-400 via-cyan-300 to-fuchsia-400' : frame.topGlow
        }`}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-2 pt-0.5">
        <div className="min-w-0">
          <h4
            className="truncate font-display text-sm font-bold text-slate-50 leading-snug [text-shadow:0_1px_0_rgba(0,0,0,0.7)]"
            title={nameEs}
          >
            {nameEs}
          </h4>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
            <span className={`font-semibold ${frame.labelText}`}>{rarity}</span>
            {category && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="truncate">{category}</span>
              </>
            )}
          </div>
        </div>

        {/* Sculpted Clash Royale Elixir Droplet */}
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#F0ABFC] via-[#C026D3] to-[#86198F] border border-fuchsia-200/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_2px_6px_rgba(192,38,211,0.45)] font-mono text-xs font-extrabold text-white tabular-nums"
          title={`Coste: ${elixir} de elixir`}
        >
          {elixir}
        </div>
      </div>

      {/* Evolution & ROI indicators (visible for all upgradeable cards) */}
      {(evolutionLevel > 0 || (typeof upgradeRoiScore === 'number' && upgradeRoiScore > 0)) && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          {evolutionLevel > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-cyan-200">
              <Sparkles className="h-3.5 w-3.5 text-fuchsia-300 shrink-0" />
              <span>Evo{evolutionLevel > 1 ? ` Nv.${evolutionLevel}` : ''}</span>
            </span>
          )}
          {typeof upgradeRoiScore === 'number' && upgradeRoiScore > 0 && (
            <span
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                upgradeRoiScore >= 72
                  ? 'border-amber-400/50 bg-amber-950/50 text-amber-300'
                  : upgradeRoiScore >= 46
                    ? 'border-cyan-400/45 bg-cyan-950/45 text-cyan-300'
                    : 'border-slate-500/45 bg-slate-900/60 text-slate-300'
              }`}
              title={
                upgradeRoiScore >= 72
                  ? 'Prioridad Alta de mejora según retorno competitivo'
                  : upgradeRoiScore >= 46
                    ? 'Prioridad Media de mejora según retorno competitivo'
                    : 'Prioridad Baja de mejora'
              }
            >
              <TrendingUp className="h-3 w-3 shrink-0" />
              <span>ROI {upgradeRoiScore}</span>
            </span>
          )}
        </div>
      )}

      {/* Level Meter */}
      <div className="mt-3">
        {isVerified ? (
          <div>
            <div className="flex items-center justify-between text-xs">
              <span
                className={`font-mono tabular-nums font-bold ${
                  isMaxed ? 'text-emerald-300' : isUnderleveled ? 'text-amber-300' : 'text-slate-100'
                }`}
              >
                Nv. {level} / {maxLevel}
              </span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {level >= maxLevel! ? 'Élite' : `-${maxLevel! - level}`}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#060E1F] border border-slate-700/70 p-[1px]">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  isMaxed
                    ? 'bg-gradient-to-r from-emerald-500 to-emerald-300'
                    : isUnderleveled
                      ? 'bg-gradient-to-r from-amber-600 to-amber-300'
                      : frame.barFill
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ) : isUnowned ? (
          <div>
            <div className="flex items-center gap-1 text-xs font-semibold text-rose-300">
              <Lock className="h-3 w-3 shrink-0" />
              <span>No desbloqueada</span>
            </div>
            <div className="mt-1.5 h-2 w-full rounded-full bg-rose-950/70 border border-rose-500/35" />
          </div>
        ) : isUnverified ? (
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Nivel sin verificar</span>
              <span className="font-mono text-slate-500">—</span>
            </div>
            <div className="mt-1.5 h-2 w-full rounded-full border border-dashed border-slate-600/70 bg-[#081327]" />
          </div>
        ) : sublabel ? (
          <div className="text-xs font-mono text-slate-400 tabular-nums">{sublabel}</div>
        ) : null}
      </div>
    </div>
  );
};
