// ./src/hooks/useRoyale.ts
import { useContext, useEffect, useMemo, useState } from 'react';
import { RoyaleContext } from '../context/RoyaleContext';
import { buildOptimalDecks, computeHardCountersFromBattles, evaluateCustomDeck } from '../lib/deck-optimizer';

export function useIsMobile(breakpoint = 640): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);

  return isMobile;
}

export function useRoyale() {
  const ctx = useContext(RoyaleContext);
  if (!ctx) {
    throw new Error('useRoyale debe usarse dentro de RoyaleProvider');
  }

  const activeAccount = useMemo(() => {
    return ctx.accounts.find((a) => a.tag === ctx.activeAccountTag) || ctx.accounts[0];
  }, [ctx.accounts, ctx.activeAccountTag]);

  const activeHardCounters = useMemo(() => {
    if (!activeAccount) return [];
    if (activeAccount.hardCountersOverride.length > 0) {
      return activeAccount.hardCountersOverride;
    }
    return computeHardCountersFromBattles(activeAccount.battlelog, 3);
  }, [activeAccount]);

  const recentBattleStats = useMemo(() => {
    const battles = activeAccount?.battlelog || [];
    if (battles.length === 0) {
      return {
        recentCount: 0,
        recentWins: 0,
        recentLosses: 0,
        recentWinRate: null as number | null,
        streakType: null as 'victoria' | 'derrota' | null,
        streakCount: 0,
        primaryModeEs: null as string | null,
      };
    }

    const sample = battles.slice(0, 25);
    const wins = sample.filter((b) => b.result === 'victoria').length;
    const losses = sample.filter((b) => b.result === 'derrota').length;
    const decided = wins + losses;
    const recentWinRate = decided > 0 ? Number(((wins / decided) * 100).toFixed(1)) : 0;

    const firstDecided = sample.find((b) => b.result !== 'empate');
    let streakCount = 0;
    const streakType = firstDecided ? (firstDecided.result as 'victoria' | 'derrota') : null;
    if (streakType) {
      for (const b of sample) {
        if (b.result === 'empate') continue;
        if (b.result === streakType) streakCount += 1;
        else break;
      }
    }

    const modeCounts = new Map<string, number>();
    for (const b of sample) {
      modeCounts.set(b.gameModeEs, (modeCounts.get(b.gameModeEs) || 0) + 1);
    }
    let primaryModeEs: string | null = null;
    let bestModeCount = 0;
    for (const [mode, count] of modeCounts.entries()) {
      if (count > bestModeCount) {
        bestModeCount = count;
        primaryModeEs = mode;
      }
    }

    return {
      recentCount: sample.length,
      recentWins: wins,
      recentLosses: losses,
      recentWinRate,
      streakType,
      streakCount,
      primaryModeEs,
    };
  }, [activeAccount]);

  const historicalWinRate = useMemo(() => {
    const p = activeAccount?.profile;
    if (!p) return null;
    const decided = p.wins + p.losses;
    if (decided <= 0) return null;
    return Number(((p.wins / decided) * 100).toFixed(1));
  }, [activeAccount]);

  const recommendedDecks = useMemo(() => {
    if (!activeAccount) return [];
    const hasSources = ctx.meta.decks.length > 0 || activeAccount.metaDeckFitCsv.length > 0;
    if (!hasSources) return [];
    return buildOptimalDecks({
      playerCards: activeAccount.cards,
      metaDecks: ctx.meta.decks,
      metaCards: ctx.meta.cards,
      metaSynergies: ctx.meta.synergies,
      csvDeckFits: activeAccount.metaDeckFitCsv,
      strategy: ctx.optimizerStrategy,
      topN: 3,
    });
  }, [activeAccount, ctx.meta.decks, ctx.meta.cards, ctx.meta.synergies, ctx.optimizerStrategy]);

  const customDeckEvaluation = useMemo(() => {
    if (!activeAccount || ctx.customDeckKeys.length !== 8) return null;
    return evaluateCustomDeck({
      cardKeys: ctx.customDeckKeys,
      playerCards: activeAccount.cards,
      metaCards: ctx.meta.cards,
      metaSynergies: ctx.meta.synergies,
      strategy: ctx.optimizerStrategy,
    });
  }, [activeAccount, ctx.customDeckKeys, ctx.meta.cards, ctx.meta.synergies, ctx.optimizerStrategy]);

  return {
    ...ctx,
    activeAccount,
    activeHardCounters,
    recentBattleStats,
    historicalWinRate,
    recommendedDecks,
    customDeckEvaluation,
  };
}
