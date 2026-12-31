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

const TIER_TEXT_COLOR: Record<MergeTacticsUnit['tier'], string> = {
  S: 'text-amber-400',
  A: 'text-cyan-300',
  B: 'text-emerald-300',
  C: 'text-slate-400',
};

export const MergeTacticsPage: React.FC = () => {
  const { mergeTactics, setDataHubOpen } = useRoyale();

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
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            Merge Tactics
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Tabla táctica interactiva filtrable por Tier (S, A, B, C), Rasgo 1 / Rasgo 2 y coste de elixir.
          </p>
        </div>

        {mergeTactics.length > 0 && (
          <div className="font-mono text-xs text-slate-400 tabular-nums">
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
        />
      ) : (
        <section className="space-y-4">
          {/* Barra de filtros interactivos */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800/90 bg-[#101726] p-4">
            {/* Filtro Tier */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B111E] p-0.5">
              {(['Todos', 'S', 'A', 'B', 'C'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tierFilter === tier
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tier === 'Todos' ? 'Todos' : `Tier ${tier}`}
                </button>
              ))}
            </div>

            {/* Filtro Rasgo 1 / Rasgo 2 */}
            <select
              aria-label="Filtrar por rasgo"
              value={rasgoFilter}
              onChange={(e) => setRasgoFilter(e.target.value)}
              className="rounded-lg border border-slate-800 bg-[#0B111E] px-3 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="Todos">Rasgo 1 / Rasgo 2: Todos</option>
              {uniqueRasgos.map((rasgo) => (
                <option key={rasgo} value={rasgo}>
                  {rasgo}
                </option>
              ))}
            </select>

            {/* Filtro Coste Elixir */}
            <select
              aria-label="Filtrar por coste de elixir"
              value={elixirFilter}
              onChange={(e) => setElixirFilter(e.target.value)}
              className="rounded-lg border border-slate-800 bg-[#0B111E] px-3 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="Todos">Elixir: Todos</option>
              {uniqueElixirs.map((cost) => (
                <option key={cost} value={String(cost)}>
                  {cost} de elixir
                </option>
              ))}
            </select>

            {/* Búsqueda */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar unidad, rasgo o nota táctica..."
                className="w-full rounded-lg border border-slate-800 bg-[#0B111E] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Tabla de alta densidad */}
          <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-[#101726]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#0D1422] text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('tier')}
                      className="inline-flex items-center gap-1 hover:text-slate-100 cursor-pointer whitespace-nowrap"
                    >
                      <span>Tier</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('nameEs')}
                      className="inline-flex items-center gap-1 hover:text-slate-100 cursor-pointer whitespace-nowrap"
                    >
                      <span>Unidad</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">Rasgo 1</th>
                  <th className="px-4 py-3 font-medium">Rasgo 2</th>
                  <th className="px-4 py-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('costeElixir')}
                      className="inline-flex items-center gap-1 hover:text-slate-100 cursor-pointer whitespace-nowrap"
                    >
                      <span>Elixir</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('winRate')}
                      className="inline-flex items-center gap-1 hover:text-slate-100 cursor-pointer whitespace-nowrap"
                    >
                      <span>Winrate %</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('pickRate')}
                      className="inline-flex items-center gap-1 hover:text-slate-100 cursor-pointer whitespace-nowrap"
                    >
                      <span>Uso %</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">Notas Estratégicas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredUnits.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                      Ninguna unidad coincide con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  filteredUnits.map((unit) => (
                    <tr key={unit.id} className="hover:bg-slate-800/35 transition-colors">
                      <td className={`px-4 py-3 font-mono font-bold ${TIER_TEXT_COLOR[unit.tier]}`}>
                        {unit.tier}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-100">{unit.nameEs}</div>
                        {unit.roleEs && <div className="text-[11px] text-slate-500">{unit.roleEs}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-200">{unit.rasgo1}</td>
                      <td className="px-4 py-3 text-slate-300">{unit.rasgo2}</td>
                      <td className="px-4 py-3 text-right font-mono text-fuchsia-300 tabular-nums">
                        {unit.costeElixir}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-400 tabular-nums">
                        {typeof unit.winRate === 'number' ? `${unit.winRate.toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-cyan-300 tabular-nums">
                        {typeof unit.pickRate === 'number' ? `${unit.pickRate.toFixed(1)}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-400 max-w-xs">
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
