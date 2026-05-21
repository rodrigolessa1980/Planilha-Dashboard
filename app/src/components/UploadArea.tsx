import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileSpreadsheet, AlertCircle } from 'lucide-react';

interface UploadAreaProps {
  onFiles: (files: File[]) => void;
  loading: boolean;
  error: string | null;
  /** Quantidade de arquivos sendo processados (feedback visual) */
  processingCount?: number;
}

const ACCEPTED = {
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.ms-excel': ['.xls'],
  'application/vnd.ms-excel.sheet.binary.macroEnabled.12': ['.xlsb'],
};

export function UploadArea({ onFiles, loading, error, processingCount = 0 }: UploadAreaProps) {
  const onDrop = useCallback(
    (accepted: File[]) => {
      if (accepted.length > 0) onFiles(accepted);
    },
    [onFiles]
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: ACCEPTED,
    multiple: true,
    disabled: loading,
  });

  const borderColor = isDragReject
    ? 'border-red-500'
    : isDragActive
    ? 'border-blue-400'
    : 'border-slate-700';

  const bgColor = isDragReject
    ? 'bg-red-500/5'
    : isDragActive
    ? 'bg-blue-500/5'
    : 'bg-slate-900/60';

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        {...getRootProps()}
        className={`
          relative border-2 border-dashed rounded-xl px-8 py-12 text-center
          transition-all duration-200 cursor-pointer select-none
          ${borderColor} ${bgColor}
          ${loading ? 'opacity-60 cursor-not-allowed' : 'hover:border-blue-500 hover:bg-blue-500/5'}
        `}
      >
        <input {...getInputProps()} />

        <div className="flex flex-col items-center gap-4">
          {loading ? (
            <div className="w-12 h-12 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-slate-800 flex items-center justify-center">
              <FileSpreadsheet className="w-7 h-7 text-blue-400" />
            </div>
          )}

          {loading ? (
            <p className="text-slate-300 text-sm font-medium">
              {processingCount > 1
                ? `Processando ${processingCount} planilhas...`
                : 'Processando planilha...'}
            </p>
          ) : isDragActive ? (
            <p className="text-blue-400 font-medium">Solte os arquivos aqui</p>
          ) : (
            <>
              <div>
                <p className="text-slate-200 font-medium mb-1">
                  Arraste uma ou mais planilhas ou{' '}
                  <span className="text-blue-400 underline underline-offset-2">clique para selecionar</span>
                </p>
                <p className="text-slate-500 text-sm">
                  Suporta .xlsx, .xls e .xlsb — múltiplos arquivos são consolidados automaticamente
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-600 mt-1">
                <Upload className="w-3.5 h-3.5" />
                <span>Nenhum dado é enviado para servidores — processamento 100% local</span>
              </div>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2.5 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-400">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
