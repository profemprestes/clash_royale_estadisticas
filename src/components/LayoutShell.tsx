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
  Trophy,
  X,
} from 'lucide-react';
import { useRoyale } from '../hooks/useRoyale';
import type { ActiveNavSection } from '../utils/types';

interface LayoutShellProps {
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: ActiveNavSection;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'cuentas',
    label: 'Mis Cuentas y Diagnóstico',
    shortDesc: 'KPIs, cofres y hard counters',
    icon: Shield,
  },
  {
    id: 'constructor',
    label: 'Constructor de Mazos',
    shortDesc: 'Top 3, ROI y análisis IA',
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
    shortDesc: 'Tiers, rasgos y coste elixir',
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
    isDemoMode,
    clearAllData,
    toasts,
    dismissToast,
  } = useRoyale();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  const dataOriginSummary = (() => {
    if (isDemoMode) return 'Modo Demostración';
    const hasApi = activeAccount?.profile?.source === 'api' || meta.source === 'api';
    const hasCsv = importedFiles.length > 0;
    if (hasApi && hasCsv) return 'Modo Híbrido (API + CSV)';
    if (hasApi) return 'API oficial en vivo';
    if (hasCsv) return `${importedFiles.length} CSV cargados`;
    return 'Esperando API o CSV';
  })();

  const handleNavClick = (id: ActiveNavSection) => {
    setActiveNav(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0A1935] via-[#08142C] to-[#060F22] border-r border-[#213E75]/80">
      {/* Arena Brand Crest */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-[#1E3A6D]/75">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-b from-[#FFE066] via-[#F5B014] to-[#C97506] border border-yellow-200/80 border-b-[3px] border-b-[#8A4A03] text-[#1D1203] shadow-[0_4px_14px_rgba(245,176,20,0.35)] shrink-0">
            <Crown className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="royal-heading text-lg font-extrabold text-amber-300 leading-none whitespace-nowrap">
              RoyaleStrat
            </div>
            <div className="text-[11px] font-medium text-sky-200/70 mt-1 truncate">
              Arena Analítica Competitiva
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Cerrar menú"
          className="lg:hidden rounded-lg p-1.5 text-slate-300 hover:bg-[#142952] hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 space-y-1.5 px-3 py-4 overflow-y-auto" aria-label="Módulos principales">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-all duration-150 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#19376D] to-[#122954] text-white border border-amber-400/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_12px_rgba(2,6,23,0.45)]'
                  : 'text-slate-300 border border-transparent hover:bg-[#112447]/80 hover:text-white'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  active ? 'text-amber-300' : 'text-sky-300/60 group-hover:text-amber-300'
                }`}
              />
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold leading-tight">{item.label}</div>
                <div className={`truncate text-[11px] mt-0.5 ${active ? 'text-sky-200/80' : 'text-slate-400'}`}>
                  {item.shortDesc}
                </div>
              </div>
            </button>
          );
        })}

        {/* Saved Accounts Quick Switcher */}
        <div className="pt-6 px-1.5">
          <div className="text-xs font-semibold text-sky-200/65 mb-2.5 px-1">Cuentas guardadas</div>
          <div className="space-y-1.5">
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
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#132B56] text-amber-200 border border-amber-400/50 shadow-[inset_0_1px_0_rgba(254,240,138,0.18)]'
                      : 'bg-[#091731]/70 text-slate-300 border border-[#1B3566]/60 hover:border-[#345BA1] hover:text-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{acc.profile?.name || acc.alias}</div>
                    <div className="font-mono text-[11px] text-sky-300/75 tabular-nums">{acc.tag}</div>
                  </div>
                  {acc.profile && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-300 tabular-nums shrink-0">
                      <Trophy className="h-3 w-3 text-amber-400" />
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
      <div className="border-t border-[#1E3A6D]/75 bg-[#071227] px-4 py-3.5 text-xs">
        <div className="text-sky-200/60">Almacenamiento local</div>
        <div className="mt-0.5 font-medium text-slate-200">{dataOriginSummary}</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#020816]/80 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 w-72 max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: 3 clean zones separated by gap-6 */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 sm:gap-8 border-b border-[#224078]/80 bg-[#08142C]/92 px-4 sm:px-6 lg:px-8 py-3.5 backdrop-blur-md">
          {/* Zone 1: Menu toggle (mobile) + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegación"
              className="lg:hidden btn-royal-slate rounded-lg p-2 cursor-pointer shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline font-display font-bold text-amber-300 whitespace-nowrap">
                RoyaleStrat
              </span>
              <span className="hidden sm:inline text-sky-400/40" aria-hidden="true">/</span>
              <span className="royal-heading font-bold text-slate-50 truncate">
                {currentNavMeta.label}
              </span>
            </div>
          </div>

          {/* Zone 2: Clean unboxed metadata */}
          <div className="hidden md:flex items-center gap-2 text-xs text-sky-200/75 whitespace-nowrap shrink-0">
            <span className="font-mono font-semibold text-amber-300 tabular-nums">{activeAccount?.tag}</span>
            <span className="text-sky-500/50" aria-hidden="true">·</span>
            <span>{dataOriginSummary}</span>
          </div>

          {/* Zone 3: 1 primary beveled gold action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setDataHubOpen(true)}
              className="btn-royal-gold inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Conectar API / CSV</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {isDemoMode && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/50 bg-[#241A09]/85 px-4 py-2.5 text-xs text-amber-100">
              <span>
                <strong className="text-amber-300">Modo Demostración activo:</strong> estás explorando un dataset de
                ejemplo en español. Conecta tu API o importa un CSV para reemplazarlo por tus datos reales.
              </span>
              <button
                type="button"
                onClick={clearAllData}
                className="btn-royal-slate rounded-md px-3 py-1 text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Salir y limpiar demo
              </button>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-xl ${
                toast.tone === 'exito'
                  ? 'border-emerald-400/50 bg-[#0B2922] text-emerald-100'
                  : toast.tone === 'error'
                    ? 'border-rose-400/50 bg-[#2D101B] text-rose-100'
                    : 'border-sky-400/50 bg-[#0D2144] text-sky-100'
              }`}
            >
              <span className="leading-snug">{toast.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Descartar notificación"
                className="text-slate-300 hover:text-white cursor-pointer shrink-0"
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
