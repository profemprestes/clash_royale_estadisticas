// ./src/pages/MergeTacticsPage.tsx
import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';
import { EmptyStatePanel } from '../components/EmptyStatePanel';
import { useRoyale } from '../hooks/useRoyale';
import type { MergeTacticsUnit } from '../utils/types';

type TierFilter = 'Todos' | 'S' | 'A' | 'B' | 'C';
type SortField = 'tier' | 'nameEs' | 'costeElixir' | 'winRate' | 'pickRate';

const TIER_ORDER: Record<MergeTacticsUnit['tier'], number> = {
  S: 1,
  A: 2,
  B: 3,
  C: 4,
};

const TIER_BADGE_STYLES: Record<MergeTacticsUnit['tier'], string> = {
  S: 'border-amber-300/80 bg-gradient-to-b from-[#FFE066] via-[#F5B014] to-[#C97306] text-[#1C1102] shadow-[0_2px_10px_rgba(245,176,20,0.35)]',
  A: 'border-cyan-300/75 bg-gradient-to-b from-[#22D3EE]/30 to-[#0E7490]/45 text-cyan-200',
  B: 'border-emerald-400/65 bg-gradient-to-b from-[#34D399]/25 to-[#065F46]/45 text-emerald-200',
  C: 'border-slate-500/60 bg-[#112242] text-slate-300',
};

export const MergeTacticsPage: React.FC = () => {
  const { mergeTactics, setDataHubOpen, loadDemoDataset } = useRoyale();

  const [tierFilter, setTierFilter] = useState<TierFilter>('Todos');
  const [rasgoFilter, setRasgoFilter] = useState<string>('Todos');
  const [elixirFilter, setElixirFilter] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('tier');
  const [sortAsc, setSortAsc] = useState(true);

  const uniqueRasgos = useMemo(() => {
    const set = new Set<string>();
    for (const u of mergeTactics) {
      if (u.rasgo1 && u.rasgo1 !== 'Sin rasgo') set.add(u.rasgo1);
      if (u.rasgo2 && u.rasgo2 !== 'Sin rasgo') set.add(u.rasgo2);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [mergeTactics]);

  const uniqueElixirs = useMemo(() => {
    const set = new Set<number>();
    for (const u of mergeTactics) {
      set.add(u.costeElixir);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [mergeTactics]);

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergeTactics
      .filter((u) => {
        if (tierFilter !== 'Todos' && u.tier !== tierFilter) return false;
        if (rasgoFilter !== 'Todos' && u.rasgo1 !== rasgoFilter && u.rasgo2 !== rasgoFilter) return false;
        if (elixirFilter !== 'Todos' && String(u.costeElixir) !== elixirFilter) return false;
        if (q) {
          const hay = `${u.nameEs} ${u.rasgo1} ${u.rasgo2} ${u.roleEs || ''} ${u.notesEs || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'tier') {
          cmp = TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.nameEs.localeCompare(b.nameEs, 'es');
        } else if (sortField === 'nameEs') {
          cmp = a.nameEs.localeCompare(b.nameEs, 'es');
        } else if (sortField === 'costeElixir') {
          cmp = a.costeElixir - b.costeElixir;
        } else if (sortField === 'winRate') {
          cmp = (a.winRate ?? -1) - (b.winRate ?? -1);
        } else if (sortField === 'pickRate') {
          cmp = (a.pickRate ?? -1) - (b.pickRate ?? -1);
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [mergeTactics, tierFilter, rasgoFilter, elixirFilter, searchQuery, sortField, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(field === 'tier' || field === 'nameEs');
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="royal-heading text-2xl sm:text-3xl font-extrabold text-slate-50">
            Merge Tactics
          </h1>
          <p className="mt-1 text-sm text-sky-200/75">
            Tabla táctica interactiva filtrable por Tier (S, A, B, C), Rasgo 1 / Rasgo 2 y coste de elixir.
          </p>
        </div>

        {mergeTactics.length > 0 && (
          <div className="font-mono text-xs text-amber-200/85 tabular-nums">
            Mostrando {filteredUnits.length} de {mergeTactics.length} unidades
          </div>
        )}
      </section>

      {mergeTactics.length === 0 ? (
        <EmptyStatePanel
          title="Sin tabla de Merge Tactics cargada"
          description="Importa tu archivo merge_tactics_strategy_summary.csv generado desde Google Colab para explorar y filtrar todas las unidades por Tier, Rasgo 1, Rasgo 2 y coste de elixir, con traducción automática al español."
          expectedFiles={['merge_tactics_strategy_summary.csv']}
          onOpenCsvHub={() => setDataHubOpen(true)}
          csvButtonLabel="Importar merge_tactics_strategy_summary.csv"
          onLoadDemo={loadDemoDataset}
        />
      ) : (
        <section className="space-y-4">
          {/* Barra de filtros interactivos */}
          <div className="royal-panel flex flex-wrap items-center gap-3 p-4">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#264785] bg-[#08152E] p-1">
              {(['Todos', 'S', 'A', 'B', 'C'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tierFilter === tier
                      ? 'bg-gradient-to-b from-[#FFE066] to-[#D9820B] text-[#1C1203]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tier === 'Todos' ? 'Todos' : `Tier ${tier}`}
                </button>
              ))}
            </div>

            <select
              aria-label="Filtrar por rasgo"
              value={rasgoFilter}
              onChange={(e) => setRasgoFilter(e.target.value)}
              className="min-h-[40px] rounded-lg border border-[#264785] bg-[#08152E] px-3 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-400 focus:outline-none"
            >
              <option value="Todos">Rasgo 1 / Rasgo 2: Todos</option>
              {uniqueRasgos.map((rasgo) => (
                <option key={rasgo} value={rasgo}>
                  {rasgo}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por coste de elixir"
              value={elixirFilter}
              onChange={(e) => setElixirFilter(e.target.value)}
              className="min-h-[40px] rounded-lg border border-[#264785] bg-[#08152E] px-3 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-400 focus:outline-none"
            >
              <option value="Todos">Elixir: Todos</option>
              {uniqueElixirs.map((cost) => (
                <option key={cost} value={String(cost)}>
                  {cost} de elixir
                </option>
              ))}
            </select>

            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sky-300/60" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar unidad, rasgo o nota táctica..."
                className="min-h-[40px] w-full rounded-lg border border-[#264785] bg-[#08152E] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Tabla de alta densidad */}
          <div className="royal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#22417A]/80 bg-[#08152E] text-sky-200/75">
                <tr>
                  <th className="px-4 py-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('tier')}
                      className="inline-flex items-center gap-1 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                    >
                      <span>Tier</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('nameEs')}
                      className="inline-flex items-center gap-1 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                    >
                      <span>Unidad</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold">Rasgo 1</th>
                  <th className="px-4 py-3 font-semibold">Rasgo 2</th>
                  <th className="px-4 py-3 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('costeElixir')}
                      className="inline-flex items-center gap-1 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                    >
                      <span>Elixir</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('winRate')}
                      className="inline-flex items-center gap-1 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                    >
                      <span>Winrate %</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('pickRate')}
                      className="inline-flex items-center gap-1 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                    >
                      <span>Uso %</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold">Notas Estratégicas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D386B]/70">
                {filteredUnits.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-sky-200/70">
                      Ninguna unidad coincide con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  filteredUnits.map((unit) => (
                    <tr key={unit.id} className="hover:bg-[#152B54]/60 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex min-w-[54px] items-center justify-center rounded-md border px-2 py-0.5 font-mono text-xs font-extrabold tracking-wide ${TIER_BADGE_STYLES[unit.tier]}`}
                        >
                          Tier {unit.tier}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-display font-bold text-slate-100">{unit.nameEs}</div>
                        {unit.roleEs && <div className="text-[11px] text-sky-200/60">{unit.roleEs}</div>}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-100">{unit.rasgo1}</td>
                      <td className="px-4 py-3 text-sky-200/80">{unit.rasgo2}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-fuchsia-300 tabular-nums">
                        {unit.costeElixir}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                        {typeof unit.winRate === 'number' ? `${unit.winRate.toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sky-300 tabular-nums">
                        {typeof unit.pickRate === 'number' ? `${unit.pickRate.toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-300 max-w-xs">
                        {unit.notesEs || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
