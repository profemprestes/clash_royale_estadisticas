// ./src/components/EmptyStatePanel.tsx
import React from 'react';
import { RefreshCw, Sparkles, Upload } from 'lucide-react';

interface EmptyStatePanelProps {
  title: string;
  description: string;
  expectedFiles?: string[];
  primaryApiLabel?: string;
  onSyncApi?: () => void;
  apiLoading?: boolean;
  onOpenCsvHub: () => void;
  csvButtonLabel?: string;
  onLoadDemo?: () => void;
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
  onLoadDemo,
}) => {
  return (
    <section className="royal-panel p-7 sm:p-10">
      <div className="max-w-2xl space-y-5">
        <div className="space-y-2">
          <h2 className="royal-heading text-xl sm:text-2xl font-extrabold text-amber-300">{title}</h2>
          <p className="text-sm leading-relaxed text-sky-100/80">{description}</p>
        </div>

        {expectedFiles.length > 0 && (
          <div className="border-t border-[#22417A]/70 pt-4">
            <p className="text-xs font-semibold text-sky-200/70 mb-2">
              Archivos CSV de Google Colab compatibles con esta vista:
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-xs text-amber-200/95">
              {expectedFiles.map((file, idx) => (
                <React.Fragment key={file}>
                  {idx > 0 && <span className="text-sky-500/60" aria-hidden="true">·</span>}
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
              className="btn-royal-gold inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2.5 text-sm disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${apiLoading ? 'animate-spin' : ''}`} />
              <span>{apiLoading ? 'Consultando API...' : primaryApiLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCsvHub}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer ${
              onSyncApi && primaryApiLabel ? 'btn-royal-blue' : 'btn-royal-gold'
            }`}
          >
            <Upload className="h-4 w-4" />
            <span>{csvButtonLabel}</span>
          </button>

          {onLoadDemo && (
            <button
              type="button"
              onClick={onLoadDemo}
              className="btn-royal-slate inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span>Probar con datos demo</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};

