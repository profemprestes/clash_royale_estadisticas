// ./src/components/ErrorBanner.tsx
import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, Upload, X } from 'lucide-react';
import type { ApiErrorInfo } from '../utils/types';

interface ErrorBannerProps {
  error: ApiErrorInfo;
  onDismiss?: () => void;
  onOpenCsvHub?: () => void;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ error, onDismiss, onOpenCsvHub }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyIp = async () => {
    if (!error.outboundIp) return;
    try {
      await navigator.clipboard.writeText(error.outboundIp);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silencioso
    }
  };

  const isAuthOrIp = error.code === 'FORBIDDEN_IP_OR_KEY' || error.code === 'MISSING_API_KEY';

  return (
    <div
      role="alert"
      className={`rounded-xl border p-4 transition-colors ${
        isAuthOrIp
          ? 'border-amber-500/35 bg-amber-950/20 text-amber-100'
          : 'border-rose-500/35 bg-rose-950/20 text-rose-100'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <AlertTriangle
            className={`mt-0.5 h-5 w-5 shrink-0 ${isAuthOrIp ? 'text-amber-400' : 'text-rose-400'}`}
          />
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              <span>{error.message}</span>
              {error.status > 0 && (
                <span className="font-mono text-xs text-slate-400 tabular-nums">HTTP {error.status}</span>
              )}
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{error.hint}</p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {error.outboundIp && (
                <button
                  type="button"
                  onClick={handleCopyIp}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="font-mono tabular-nums">IP saliente: {error.outboundIp}</span>
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              )}

              {onOpenCsvHub && (
                <button
                  type="button"
                  onClick={onOpenCsvHub}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Usar archivos CSV offline</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar aviso"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800/80 hover:text-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};
