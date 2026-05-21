import { FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { LoadedFileInfo } from '../types';

interface LoadedFilesListProps {
  arquivos: LoadedFileInfo[];
}

export function LoadedFilesList({ arquivos }: LoadedFilesListProps) {
  if (arquivos.length === 0) return null;

  const ok = arquivos.filter((a) => !a.erro && a.linhas > 0);
  const falhas = arquivos.filter((a) => a.erro);
  const vazios = arquivos.filter((a) => !a.erro && a.linhas === 0);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-300">
          Planilhas carregadas
        </h3>
        <span className="text-xs text-slate-500">
          {ok.length} de {arquivos.length} com dados
        </span>
      </div>

      <ul className="space-y-1.5 max-h-40 overflow-y-auto">
        {arquivos.map((a) => (
          <li
            key={a.nome}
            className="flex items-start gap-2.5 text-xs py-1.5 px-2 rounded-lg bg-slate-950/50"
          >
            {a.erro ? (
              <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
            ) : a.linhas === 0 ? (
              <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-slate-300 truncate font-medium">{a.nome}</p>
              {a.erro ? (
                <p className="text-red-400/80 mt-0.5 leading-snug">{a.erro}</p>
              ) : (
                <p className="text-slate-500 mt-0.5">
                  {a.linhas.toLocaleString('pt-BR')} linha{a.linhas !== 1 ? 's' : ''} válida{a.linhas !== 1 ? 's' : ''}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {(falhas.length > 0 || vazios.length > 0) && (
        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <FileSpreadsheet className="w-3 h-3" />
          A análise usa apenas planilhas lidas com sucesso.
        </p>
      )}
    </div>
  );
}
