// ./src/components/EmptyStatePanel.tsx
import React from 'react';
import { RefreshCw, Upload } from 'lucide-react';

interface EmptyStatePanelProps {
  title: string;
  description: string;
  expectedFiles?: string[];
  primaryApiLabel?: string;
  onSyncApi?: () => void;
  apiLoading?: boolean;
  onOpenCsvHub: () => void;
  csvButtonLabel?: string;
}

export const EmptyStatePanel: React.FC<EmptyStatePanelProps> = ({
  title,
  description,
  expectedFiles = [],
  primaryApiLabel,
  onSyncApi,
  apiLoading = false,
  onOpenCsvHub,
  csvButtonLabel = 'Importar archivos CSV',
}) => {
  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#101726] p-8 md:p-10">
      <div className="max-w-2xl space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight text-slate-50">{title}</h2>
          <p className="text-sm leading-relaxed text-slate-400">{description}</p>
        </div>

        {expectedFiles.length > 0 && (
          <div className="border-t border-slate-800/80 pt-4">
            <p className="text-xs font-medium text-slate-400 mb-2">
              Archivos CSV de Google Colab compatibles con esta vista:
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-xs text-cyan-300/90">
              {expectedFiles.map((file, idx) => (
                <React.Fragment key={file}>
                  {idx > 0 && <span className="text-slate-600" aria-hidden="true">·</span>}
                  <span>{file}</span>
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {onSyncApi && primaryApiLabel && (
            <button
              type="button"
              onClick={onSyncApi}
              disabled={apiLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${apiLoading ? 'animate-spin' : ''}`} />
              <span>{apiLoading ? 'Consultando API...' : primaryApiLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCsvHub}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              onSyncApi && primaryApiLabel
                ? 'border border-slate-700 bg-slate-900 text-slate-100 hover:border-cyan-500/60 hover:text-cyan-200'
                : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            }`}
          >
            <Upload className="h-4 w-4" />
            <span>{csvButtonLabel}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
