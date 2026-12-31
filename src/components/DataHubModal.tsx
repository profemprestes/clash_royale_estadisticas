// ./src/components/DataHubModal.tsx
import React, { useRef, useState } from 'react';
import {
  Brain,
  Check,
  Copy,
  FileSpreadsheet,
  Globe,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRoyale } from '../hooks/useRoyale';
import type { CsvFileKind } from '../utils/types';

const CSV_KIND_LABELS: Record<CsvFileKind, string> = {
  meta_cards_analysis: 'Análisis de Cartas del Meta',
  meta_top_decks: 'Top Mazos del Meta',
  player_battlelog: 'Historial de Batallas del Jugador',
  player_hard_counters: 'Hard Counters del Jugador',
  player_meta_deck_fit: 'Ajuste de Mazos Meta (Deck Fit)',
  merge_tactics_strategy_summary: 'Resumen Estratégico Merge Tactics',
};

export const DataHubModal: React.FC = () => {
  const {
    isDataHubOpen,
    setDataHubOpen,
    health,
    loadingHealth,
    checkServerHealth,
    accounts,
    activeAccountTag,
    importedFiles,
    importCsvFiles,
    removeImportedFile,
    clearAllData,
    syncAccountFromApi,
    syncMetaFromApi,
    loadingPlayerTag,
    loadingMeta,
    loadDemoDataset,
    isDemoMode,
  } = useRoyale();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetTag, setTargetTag] = useState<string>(activeAccountTag);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedIp, setCopiedIp] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isDataHubOpen) return null;

  const handleCopyIp = async () => {
    if (!health?.outboundIp) return;
    try {
      await navigator.clipboard.writeText(health.outboundIp);
      setCopiedIp(true);
      window.setTimeout(() => setCopiedIp(false), 2000);
    } catch {
      // Fallback silencioso
    }
  };

  const handleFilesSelected = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setImportErrors([]);
    const res = await importCsvFiles(files, targetTag || activeAccountTag);
    if (res.errors.length > 0) {
      setImportErrors(res.errors);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFilesSelected(e.dataTransfer.files);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#020816]/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-hub-title"
    >
      <div className="royal-panel relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#22417A]/80 bg-[#0A1834] px-6 py-4">
          <div>
            <h2 id="data-hub-title" className="royal-heading text-lg font-extrabold text-amber-300">
              Centro de Datos Híbrido (API en Vivo y CSV Offline)
            </h2>
            <p className="text-xs text-sky-200/70">
              Verifica la IP pública del servidor para Clash Royale API o carga tus archivos CSV de Google Colab.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDataHubOpen(false)}
            aria-label="Cerrar centro de datos"
            className="rounded-lg p-2 text-slate-300 hover:bg-[#162D5B] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 py-5 space-y-6">
          {/* 1. API Health, IP Whitelisting & Gemini Status */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Globe className="h-4 w-4 text-amber-400" />
                <span>Estado del Servidor e IP Whitelisting</span>
              </div>
              <button
                type="button"
                onClick={() => void checkServerHealth()}
                disabled={loadingHealth}
                className="btn-royal-slate inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingHealth ? 'animate-spin' : ''}`} />
                <span>Actualizar IP</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 royal-surface p-4">
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-sky-200/70">IP pública saliente</div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                    {loadingHealth ? 'Consultando...' : health?.outboundIp || 'No disponible'}
                  </span>
                  {health?.outboundIp && (
                    <button
                      type="button"
                      onClick={handleCopyIp}
                      className="btn-royal-slate inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] cursor-pointer"
                    >
                      {copiedIp ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedIp ? 'Copiada' : 'Copiar'}</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Autorízala en <span className="font-mono text-slate-200">developer.clashroyale.com</span>.
                </p>
              </div>

              <div className="space-y-1 border-t border-[#1E3A6D]/70 pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
                <div className="text-[11px] font-medium text-sky-200/70">API Oficial Clash Royale</div>
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <ShieldCheck
                    className={`h-4 w-4 shrink-0 ${health?.apiKeyConfigured ? 'text-emerald-400' : 'text-amber-400'}`}
                  />
                  <span className={health?.apiKeyConfigured ? 'text-emerald-300' : 'text-amber-300'}>
                    {health?.apiKeyConfigured ? 'Clave configurada' : 'Clave pendiente'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate" title={health?.baseUrl}>
                  {health?.baseUrl || 'https://api.clashroyale.com/v1'}
                </p>
              </div>

              <div className="space-y-1 border-t border-[#1E3A6D]/70 pt-3 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
                <div className="text-[11px] font-medium text-sky-200/70">Motor IA Gemini</div>
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Brain
                    className={`h-4 w-4 shrink-0 ${health?.geminiConfigured ? 'text-fuchsia-300' : 'text-sky-300'}`}
                  />
                  <span className={health?.geminiConfigured ? 'text-fuchsia-200' : 'text-sky-200'}>
                    {health?.geminiConfigured ? 'Gemini activo' : 'Respaldo determinista'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {health?.geminiConfigured
                    ? 'Análisis profundo JSON en servidor'
                    : 'Degradación elegante automática'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void syncAccountFromApi(activeAccountTag)}
                disabled={loadingPlayerTag !== null}
                className="btn-royal-gold inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingPlayerTag ? 'animate-spin' : ''}`} />
                <span>Sincronizar cuenta {activeAccountTag}</span>
              </button>

              <button
                type="button"
                onClick={() => void syncMetaFromApi('global')}
                disabled={loadingMeta}
                className="btn-royal-blue inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingMeta ? 'animate-spin' : ''}`} />
                <span>Sincronizar Meta Global</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  loadDemoDataset();
                  setDataHubOpen(false);
                }}
                className="btn-royal-slate inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>{isDemoMode ? 'Recargar datos demo' : 'Cargar datos de demostración'}</span>
              </button>
            </div>
          </section>

          {/* 2. CSV Importer */}
          <section className="space-y-3 border-t border-[#1E3A6D]/75 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <FileSpreadsheet className="h-4 w-4 text-amber-400" />
                <span>Modo Offline — Importar CSV de Google Colab</span>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="csv-target-account" className="text-sky-200/75 whitespace-nowrap">
                  Cuenta destino:
                </label>
                <select
                  id="csv-target-account"
                  value={targetTag}
                  onChange={(e) => setTargetTag(e.target.value)}
                  className="rounded-lg border border-[#2B4E8E] bg-[#08152E] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                >
                  {accounts.map((acc) => (
                    <option key={acc.tag} value={acc.tag}>
                      {acc.alias} ({acc.tag})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
                isDragging
                  ? 'border-amber-400 bg-amber-500/10'
                  : 'border-[#2E5499] bg-[#08152E]/85 hover:border-amber-400/70'
              }`}
            >
              <Upload className="h-7 w-7 text-amber-400 mb-2.5" />
              <p className="text-sm font-bold text-slate-100">
                Arrastra aquí uno o varios archivos .csv o haz clic para seleccionarlos
              </p>
              <p className="mt-1.5 max-w-xl text-xs text-sky-200/70 leading-relaxed">
                Autodetección precisa y traducción EN → ES para{' '}
                <span className="font-mono text-amber-200">meta_cards_analysis.csv</span>,{' '}
                <span className="font-mono text-amber-200">meta_top_decks.csv</span>,{' '}
                <span className="font-mono text-amber-200">player_*_battlelog.csv</span>,{' '}
                <span className="font-mono text-amber-200">player_*_hard_counters.csv</span>,{' '}
                <span className="font-mono text-amber-200">player_*_meta_deck_fit.csv</span> y{' '}
                <span className="font-mono text-amber-200">merge_tactics_strategy_summary.csv</span>.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                multiple
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>

            {importErrors.length > 0 && (
              <div className="rounded-lg border border-rose-500/45 bg-rose-950/35 p-3 text-xs text-rose-200 space-y-1">
                {importErrors.map((err, i) => (
                  <div key={i}>{err}</div>
                ))}
              </div>
            )}

            {importedFiles.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-sky-200/75">
                  Archivos cargados localmente ({importedFiles.length})
                </div>
                <div className="divide-y divide-[#1D386B]/75 royal-surface overflow-hidden">
                  {importedFiles.map((file) => (
                    <div key={file.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-mono font-semibold text-slate-100">{file.fileName}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-slate-400">
                          <span>{CSV_KIND_LABELS[file.kind]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{file.rowCount} filas</span>
                          {file.targetAccountTag && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-amber-300">{file.targetAccountTag}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeImportedFile(file.id)}
                        aria-label={`Eliminar ${file.fileName}`}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-[#17305C] hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#22417A]/80 bg-[#08152E] px-6 py-3.5">
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="text-xs font-medium text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
            >
              Restablecer datos locales
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-rose-300 font-semibold">¿Borrar datos guardados?</span>
              <button
                type="button"
                onClick={() => {
                  clearAllData();
                  setConfirmClear(false);
                }}
                className="rounded-md bg-rose-600 px-2.5 py-1 font-bold text-white hover:bg-rose-500 cursor-pointer"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="btn-royal-slate rounded-md px-2.5 py-1 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDataHubOpen(false)}
            className="btn-royal-slate rounded-lg px-4 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
