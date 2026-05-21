import { useState, useCallback } from 'react';
import { FileSpreadsheet, RotateCcw, ChevronDown, ChevronUp, Filter } from 'lucide-react';
import { UploadArea } from './components/UploadArea';
import { LoadedFilesList } from './components/LoadedFilesList';
import { StatsCards } from './components/StatsCards';
import { TravelTable } from './components/TravelTable';
import { TravelChart, DailyAverageChart } from './components/TravelChart';
import { readExcelFiles, processData, STATUS_PADRAO } from './utils/excelParser';
import type { AnalysisResult, RawTravelRow, LoadedFileInfo } from './types';

function buildExportName(arquivos: LoadedFileInfo[]): string {
  const ok = arquivos.filter((a) => !a.erro && a.linhas > 0);
  if (ok.length === 0) return 'resumo-viagens';
  if (ok.length === 1) return ok[0].nome.replace(/\.[^.]+$/, '');
  return 'resumo-viagens-consolidado';
}

export default function App() {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [rawRows, setRawRows] = useState<RawTravelRow[]>([]);
  const [arquivosCarregados, setArquivosCarregados] = useState<LoadedFileInfo[]>([]);
  const [statusFiltro, setStatusFiltro] = useState<string | null>(STATUS_PADRAO);
  const [loading, setLoading] = useState(false);
  const [processingCount, setProcessingCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showCharts, setShowCharts] = useState(true);

  const exportName = buildExportName(arquivosCarregados);

  const handleFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return;

    setLoading(true);
    setProcessingCount(files.length);
    setError(null);
    setResult(null);

    try {
      const { rows, arquivos } = await readExcelFiles(files);
      setArquivosCarregados(arquivos);

      const comErro = arquivos.filter((a) => a.erro);
      const comDados = arquivos.filter((a) => !a.erro && a.linhas > 0);
      const vazios = arquivos.filter((a) => !a.erro && a.linhas === 0);

      if (rows.length === 0) {
        if (comErro.length === arquivos.length) {
          setError(
            comErro.length === 1
              ? comErro[0].erro!
              : `Nenhuma planilha pôde ser lida. ${comErro.length} arquivo(s) com erro.`
          );
        } else {
          setError(
            'Nenhuma linha válida encontrada nas planilhas. Verifique se a aba "Viagens" está preenchida.'
          );
        }
        return;
      }

      if (comErro.length > 0 || vazios.length > 0) {
        const partes: string[] = [];
        if (comErro.length > 0) partes.push(`${comErro.length} com erro`);
        if (vazios.length > 0) partes.push(`${vazios.length} sem dados`);
        setError(
          `Análise consolidada com ${comDados.length} planilha(s). Ignorado(s): ${partes.join(', ')}.`
        );
      }

      setRawRows(rows);
      const analysis = {
        ...processData(rows, STATUS_PADRAO),
        arquivosCarregados: arquivos,
      };
      setResult(analysis);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido ao processar os arquivos.';
      setError(msg);
    } finally {
      setLoading(false);
      setProcessingCount(0);
    }
  }, []);

  function handleStatusChange(novo: string | null) {
    setStatusFiltro(novo);
    if (rawRows.length > 0) {
      setResult({
        ...processData(rawRows, novo),
        arquivosCarregados,
      });
    }
  }

  function handleReset() {
    setResult(null);
    setRawRows([]);
    setArquivosCarregados([]);
    setError(null);
    setStatusFiltro(STATUS_PADRAO);
  }

  const arquivosOk = arquivosCarregados.filter((a) => !a.erro && a.linhas > 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-slate-100 leading-tight">
                Média de Viagens
              </h1>
              <p className="text-xs text-slate-500 leading-tight">Análise por placa e período</p>
            </div>
          </div>

          {result && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 hidden sm:block truncate max-w-[240px]">
                {arquivosOk.length === 1
                  ? arquivosOk[0].nome
                  : `${arquivosOk.length} planilhas consolidadas`}
              </span>
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 border border-slate-700 hover:border-slate-600 rounded-lg px-3 py-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Nova análise
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {!result && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-bold text-slate-100">
                Análise de Viagens por Placa
              </h2>
              <p className="text-slate-400 max-w-lg mx-auto text-sm leading-relaxed">
                Faça o upload de uma ou mais planilhas Excel com a aba{' '}
                <span className="text-blue-400 font-mono text-xs bg-blue-500/10 px-1.5 py-0.5 rounded">
                  Viagens
                </span>
                . Os dados de todos os arquivos são consolidados e processados no navegador.
              </p>
            </div>

            <UploadArea
              onFiles={handleFiles}
              loading={loading}
              error={error}
              processingCount={processingCount}
            />

            <div className="flex flex-wrap justify-center gap-4 text-xs text-slate-600">
              <span>Detecção automática de colunas (Placa, Data, Peso, Status)</span>
              <span>·</span>
              <span>Layouts Abril e Março suportados</span>
            </div>
          </div>
        )}

        {result && (
          <>
            {arquivosCarregados.length > 0 && (
              <section>
                <LoadedFilesList arquivos={arquivosCarregados} />
              </section>
            )}

            {error && (
              <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3 text-sm text-amber-300">
                <span>{error}</span>
              </div>
            )}

            <section>
              <StatsCards result={result} />
            </section>

            <section>
              <button
                onClick={() => setShowCharts((v) => !v)}
                className="flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-slate-100 mb-4 transition-colors"
              >
                {showCharts ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                Gráficos
              </button>

              {showCharts && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <TravelChart result={result} />
                  <DailyAverageChart result={result} />
                </div>
              )}
            </section>

            <section>
              <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-300">Tabela de Viagens por Placa</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {result.totalPlacas} placas · {result.totalDias} dias ·{' '}
                    {result.totalViagens.toLocaleString('pt-BR')} viagens
                    {arquivosOk.length > 1 && (
                      <span className="ml-1">· {arquivosOk.length} planilhas</span>
                    )}
                    {statusFiltro && <span className="ml-1 text-blue-400">({statusFiltro})</span>}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="text-xs text-slate-500">Status:</span>
                  {[
                    { label: 'Todos', value: null },
                    ...result.statusBreakdown.map((s) => ({
                      label: `${s.status} (${s.count})`,
                      value: s.status,
                    })),
                  ].map(({ label, value }) => (
                    <button
                      key={label}
                      onClick={() => handleStatusChange(value)}
                      className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                        statusFiltro === value
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <TravelTable result={result} exportName={exportName} />
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-800/50 mt-16 py-6 text-center text-xs text-slate-600">
        100% front-end · Processamento local · Nenhum dado enviado para servidores
      </footer>
    </div>
  );
}
