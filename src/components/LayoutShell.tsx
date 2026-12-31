// ./src/components/LayoutShell.tsx
import React, { useState } from 'react';
import {
  BarChart3,
  Crown,
  Database,
  Layers,
  Menu,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { useRoyale } from '../hooks/useRoyale';
import type { ActiveNavSection } from '../utils/types';

interface LayoutShellProps {
  children: React.ReactNode;
}

const NAV_ITEMS: { id: ActiveNavSection; label: string; shortDesc: string; icon: React.ComponentType<{ className?: string }> }[] = [
  {
    id: 'cuentas',
    label: 'Mis Cuentas y Diagnóstico',
    shortDesc: 'KPIs, cofres y hard counters',
    icon: Shield,
  },
  {
    id: 'constructor',
    label: 'Constructor de Mazos',
    shortDesc: 'Top 3 óptimos y guía táctica',
    icon: Sparkles,
  },
  {
    id: 'meta',
    label: 'Meta Global y Regional',
    shortDesc: 'Uso %, winrate y sinergias',
    icon: BarChart3,
  },
  {
    id: 'merge',
    label: 'Merge Tactics',
    shortDesc: 'Tiers, rasgos y coste de elixir',
    icon: Layers,
  },
];

export const LayoutShell: React.FC<LayoutShellProps> = ({ children }) => {
  const {
    activeNav,
    setActiveNav,
    accounts,
    activeAccount,
    selectAccount,
    setDataHubOpen,
    importedFiles,
    meta,
    toasts,
    dismissToast,
  } = useRoyale();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  const dataOriginSummary = (() => {
    const hasApi = activeAccount?.profile?.source === 'api' || meta.source === 'api';
    const hasCsv = importedFiles.length > 0;
    if (hasApi && hasCsv) return 'Modo Híbrido (API + CSV)';
    if (hasApi) return 'API en vivo';
    if (hasCsv) return `${importedFiles.length} CSV cargados`;
    return 'Sin datos cargados';
  })();

  const handleNavClick = (id: ActiveNavSection) => {
    setActiveNav(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0C1220] border-r border-slate-800/90">
      {/* Brand mark */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-400 shrink-0">
            <Crown className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base font-bold tracking-tight text-slate-50 whitespace-nowrap">
              RoyaleStrat
            </div>
            <div className="text-xs text-slate-400 truncate">Analizador Estratégico</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Cerrar menú"
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto" aria-label="Módulos principales">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-800/90 text-slate-50 border border-slate-700/80'
                  : 'text-slate-400 border border-transparent hover:bg-slate-900/70 hover:text-slate-200'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  active ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'
                }`}
              />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium leading-tight">{item.label}</div>
                <div className="truncate text-xs text-slate-500 mt-0.5">{item.shortDesc}</div>
              </div>
            </button>
          );
        })}

        {/* Saved accounts quick switcher */}
        <div className="pt-6 px-2">
          <div className="text-xs font-medium text-slate-500 mb-2.5">Cuentas guardadas</div>
          <div className="space-y-1">
            {accounts.map((acc) => {
              const selected = acc.tag === activeAccount?.tag;
              return (
                <button
                  key={acc.tag}
                  type="button"
                  onClick={() => {
                    selectAccount(acc.tag);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'bg-cyan-950/40 text-cyan-200 border border-cyan-500/35'
                      : 'text-slate-400 border border-transparent hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{acc.profile?.name || acc.alias}</div>
                    <div className="font-mono text-[11px] text-slate-500 tabular-nums">{acc.tag}</div>
                  </div>
                  {acc.profile && (
                    <span className="font-mono text-[11px] text-amber-400 tabular-nums shrink-0">
                      {acc.profile.trophies.toLocaleString('es-ES')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Bottom local workspace note */}
      <div className="border-t border-slate-800/80 px-4 py-3.5 text-xs text-slate-500">
        <div>Guardado local en navegador</div>
        <div className="mt-0.5 text-slate-400">{dataOriginSummary}</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/75"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 w-72 max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-6 border-b border-slate-800/90 bg-[#090D16]/95 px-4 sm:px-6 lg:px-8 py-3.5 backdrop-blur-sm">
          {/* Zone 1: Menu toggle (mobile) + Active view breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegación"
              className="lg:hidden rounded-lg border border-slate-800 p-2 text-slate-300 hover:bg-slate-900 cursor-pointer shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">RoyaleStrat</span>
              <span className="hidden sm:inline text-slate-700" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-slate-100 truncate">
                {currentNavMeta.label}
              </span>
            </div>
          </div>

          {/* Zone 2: Clean unboxed metadata (active account & source) */}
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap shrink-0">
            <span className="font-mono text-slate-200 tabular-nums">{activeAccount?.tag}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>{dataOriginSummary}</span>
          </div>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setDataHubOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Conectar API / CSV</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium shadow-lg ${
                toast.tone === 'exito'
                  ? 'border-emerald-500/40 bg-[#0F1F1D] text-emerald-100'
                  : toast.tone === 'error'
                    ? 'border-rose-500/40 bg-[#231218] text-rose-100'
                    : 'border-cyan-500/40 bg-[#0E1B29] text-cyan-100'
              }`}
            >
              <span className="leading-snug">{toast.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Descartar notificación"
                className="text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
