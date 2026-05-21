import { useState, useMemo } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Search, X, Download, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import type { AnalysisResult, SortField, SortOrder, TravelSummary } from '../types';
import { exportToExcel } from '../utils/excelParser';
import { exportToPDF } from '../utils/pdfExporter';

interface TravelTableProps {
  result: AnalysisResult;
  exportName: string;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

function fmt(n: number): string {
  return n === 0 ? '—' : n.toLocaleString('pt-BR');
}

function fmtAvg(n: number): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

interface SortButtonProps {
  field: SortField;
  current: SortField;
  order: SortOrder;
  onChange: (f: SortField) => void;
  children: React.ReactNode;
}

function SortButton({ field, current, order, onChange, children }: SortButtonProps) {
  const active = current === field;
  return (
    <button
      onClick={() => onChange(field)}
      className={`flex items-center gap-1 text-xs font-semibold uppercase tracking-wide transition-colors ${
        active ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
      }`}
    >
      {children}
      {active ? (
        order === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
      ) : (
        <ArrowUpDown className="w-3 h-3 opacity-40" />
      )}
    </button>
  );
}

export function TravelTable({ result, exportName }: TravelTableProps) {
  const { placas, datas } = result;

  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('placa');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Filtra datas pelo intervalo selecionado
  const filteredDatas = useMemo(() => {
    if (!startDate && !endDate) return datas;
    return datas.filter((d) => {
      const [dd, mm, yyyy] = d.split('/').map(Number);
      const dt = new Date(yyyy, mm - 1, dd);
      if (startDate) {
        const s = new Date(startDate);
        if (dt < s) return false;
      }
      if (endDate) {
        const e = new Date(endDate);
        if (dt > e) return false;
      }
      return true;
    });
  }, [datas, startDate, endDate]);

  // Filtra e ordena placas
  const filteredPlacas = useMemo(() => {
    let list: TravelSummary[] = placas.filter((p) =>
      p.placa.toLowerCase().includes(search.toLowerCase())
    );

    // Recalcula média para o intervalo de datas filtrado
    list = list.map((p) => {
      const vals = filteredDatas.map((d) => p.porDia[d] ?? 0);
      const nonZero = vals.filter((v) => v > 0);
      const total = vals.reduce((s, v) => s + v, 0);
      const media = nonZero.length > 0 ? total / nonZero.length : 0;
      return { ...p, totalViagens: total, mediaPlaca: media };
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'placa') cmp = a.placa.localeCompare(b.placa);
      else if (sortField === 'total') cmp = a.totalViagens - b.totalViagens;
      else if (sortField === 'media') cmp = a.mediaPlaca - b.mediaPlaca;
      return sortOrder === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [placas, search, sortField, sortOrder, filteredDatas]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(filteredPlacas.length / pageSize));
  const paginated = filteredPlacas.slice((page - 1) * pageSize, page * pageSize);

  function handleSort(field: SortField) {
    if (field === sortField) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'placa' ? 'asc' : 'desc');
    }
    setPage(1);
  }

  function handleSearch(v: string) {
    setSearch(v);
    setPage(1);
  }

  // Recalcula mediaPorDia para o intervalo filtrado
  const filteredMediaPorDia = useMemo(() => {
    const m: Record<string, number> = {};
    for (const dia of filteredDatas) {
      const vals = filteredPlacas
        .map((p) => p.porDia[dia] ?? 0)
        .filter((v) => v > 0);
      m[dia] = vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
    }
    return m;
  }, [filteredDatas, filteredPlacas]);

  // Número de colunas de datas para calcular colspan
  const hasFilters = search || startDate || endDate;

  const exportPayload = () => ({
    ...result,
    placas: filteredPlacas,
    datas: filteredDatas,
    mediaPorDia: filteredMediaPorDia,
  });

  const baseName = exportName || 'resumo-viagens';

  function handleExportExcel() {
    exportToExcel(exportPayload(), baseName);
  }

  function handleExportPDF() {
    exportToPDF(exportPayload(), baseName);
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Busca por placa */}
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Filtrar placa..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-8 py-2 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-blue-500 transition-colors"
          />
          {search && (
            <button
              onClick={() => handleSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filtro de datas */}
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 whitespace-nowrap">De</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
          />
          <label className="text-xs text-slate-500">até</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
          />
          {(startDate || endDate) && (
            <button
              onClick={() => { setStartDate(''); setEndDate(''); setPage(1); }}
              className="text-slate-500 hover:text-slate-300"
              title="Limpar filtro de datas"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {/* Info de resultados */}
          {hasFilters && (
            <span className="text-xs text-slate-500">
              {filteredPlacas.length} placa{filteredPlacas.length !== 1 ? 's' : ''} · {filteredDatas.length} dia{filteredDatas.length !== 1 ? 's' : ''}
            </span>
          )}

          {/* Exportar Excel */}
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" />
            Excel
          </button>

          {/* Exportar PDF */}
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            <FileText className="w-4 h-4" />
            PDF
          </button>
        </div>
      </div>

      {/* Tabela */}
      <div className="table-scroll rounded-xl border border-slate-800">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-slate-900/80 border-b border-slate-800">
              <th className="sticky left-0 bg-slate-900 z-10 px-4 py-3 text-left min-w-[130px]">
                <SortButton field="placa" current={sortField} order={sortOrder} onChange={handleSort}>
                  Placas
                </SortButton>
              </th>
              {filteredDatas.map((d) => (
                <th key={d} className="px-3 py-3 text-center text-xs font-semibold text-slate-400 uppercase tracking-wide whitespace-nowrap min-w-[80px]">
                  {d.substring(0, 5)}
                </th>
              ))}
              <th className="px-4 py-3 text-center min-w-[100px]">
                <SortButton field="media" current={sortField} order={sortOrder} onChange={handleSort}>
                  Média Placa
                </SortButton>
              </th>
              <th className="px-4 py-3 text-center min-w-[90px]">
                <SortButton field="total" current={sortField} order={sortOrder} onChange={handleSort}>
                  Total
                </SortButton>
              </th>
            </tr>
          </thead>

          <tbody>
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={filteredDatas.length + 3} className="text-center py-12 text-slate-500 text-sm">
                  Nenhuma placa encontrada com os filtros aplicados.
                </td>
              </tr>
            ) : (
              paginated.map((p, idx) => (
                <tr
                  key={p.placa}
                  className={`border-b border-slate-800/60 transition-colors hover:bg-slate-800/40 ${
                    idx % 2 === 0 ? '' : 'bg-slate-900/30'
                  }`}
                >
                  <td className="sticky left-0 bg-inherit px-4 py-2.5 font-mono font-semibold text-slate-200 text-xs tracking-wider">
                    {p.placa}
                  </td>
                  {filteredDatas.map((d) => {
                    const val = p.porDia[d] ?? 0;
                    return (
                      <td key={d} className="px-3 py-2.5 text-center">
                        {val === 0 ? (
                          <span className="text-slate-700">—</span>
                        ) : (
                          <span className={`font-medium ${val >= 5 ? 'text-blue-400' : 'text-slate-300'}`}>
                            {val}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-4 py-2.5 text-center font-semibold text-blue-300">
                    {fmtAvg(p.mediaPlaca)}
                  </td>
                  <td className="px-4 py-2.5 text-center text-slate-400 font-medium">
                    {fmt(p.totalViagens)}
                  </td>
                </tr>
              ))
            )}
          </tbody>

          {/* Linha Média dia */}
          <tfoot>
            <tr className="bg-slate-900 border-t-2 border-slate-700">
              <td className="sticky left-0 bg-slate-900 px-4 py-3 font-semibold text-slate-300 text-xs uppercase tracking-wide">
                Média dia
              </td>
              {filteredDatas.map((d) => (
                <td key={d} className="px-3 py-3 text-center text-xs font-semibold text-slate-400">
                  {(filteredMediaPorDia[d] ?? 0) === 0
                    ? '—'
                    : fmtAvg(filteredMediaPorDia[d])}
                </td>
              ))}
              <td className="px-4 py-3" />
              <td className="px-4 py-3" />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Paginação */}
      <div className="flex items-center justify-between text-sm text-slate-400">
        <div className="flex items-center gap-2">
          <span className="text-xs">Linhas por página:</span>
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none"
          >
            {PAGE_SIZE_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-xs mr-2">
            {Math.min((page - 1) * pageSize + 1, filteredPlacas.length)}–
            {Math.min(page * pageSize, filteredPlacas.length)} de {filteredPlacas.length}
          </span>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
