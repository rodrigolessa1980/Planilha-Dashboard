import * as XLSX from 'xlsx';
import { format, isValid, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { RawTravelRow, AnalysisResult, TravelSummary, ToneladasMes, StatusBreakdown, LoadedFileInfo } from '../types';

const SHEET_NAME = 'Viagens';

/** Detecta os índices de colunas relevantes a partir do cabeçalho da planilha */
function detectColumns(header: unknown[]): {
  colPlaca: number; colData: number; colToneladas: number; colStatus: number;
} {
  const h = header.map((v) => String(v ?? '').trim());

  // "Total Peso Liq." — coluna de toneladas
  const colToneladas = h.findIndex((v) => v.toLowerCase().includes('peso liq'));

  // "Aprovação NFe" — coluna de data
  const colData = h.findIndex((v) => v.toLowerCase().includes('aprovação nfe') || v.toLowerCase().includes('aprovacao nfe'));

  // "Conf / Descarga" ou "Descarga" — coluna de status
  const colStatus = h.findIndex((v) => v.toLowerCase().includes('descarga'));

  // Placa = ÚLTIMO índice com cabeçalho exato "Nome"
  // (cada planilha pode ter várias colunas "Nome"; a última é sempre a placa)
  const nomeIdxs = h.reduce<number[]>((acc, v, i) => {
    if (v === 'Nome') acc.push(i);
    return acc;
  }, []);
  const colPlaca = nomeIdxs.length > 0 ? nomeIdxs[nomeIdxs.length - 1] : -1;

  return { colPlaca, colData, colToneladas, colStatus };
}

/** Status padrão considerado como "viagem confirmada" */
export const STATUS_PADRAO = 'RECEBIDO';

/** Tarifa por tonelada (R$/t) — faturamento recebido */
export const TARIFA_TONELADA = 23.14;

/** Expressão para validar placas no formato Mercosul ou antigo */
const PLACA_REGEX = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$|^[A-Z]{3}[0-9]{4}$/i;

/** Tenta converter um valor de célula Excel em Date */
function parseCellDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;

  // Número serial do Excel (mais comum)
  if (typeof value === 'number') {
    const d = XLSX.SSF.parse_date_code(value);
    if (!d) return null;
    const date = new Date(d.y, d.m - 1, d.d);
    return isValid(date) ? date : null;
  }

  // Objeto Date direto
  if (value instanceof Date) {
    return isValid(value) ? value : null;
  }

  // String — tenta vários formatos comuns
  if (typeof value === 'string') {
    const str = value.trim();
    if (!str) return null;

    const formats = [
      'dd/MM/yyyy',
      'dd/MM/yyyy HH:mm:ss',
      'dd/MM/yyyy HH:mm',
      'yyyy-MM-dd',
      'MM/dd/yyyy',
      'd/M/yyyy',
    ];

    for (const fmt of formats) {
      const d = parse(str, fmt, new Date());
      if (isValid(d)) return d;
    }

    // Fallback para Date nativo
    const d = new Date(str);
    return isValid(d) ? d : null;
  }

  return null;
}

/** Normaliza e valida a string da placa */
function parsePlaca(value: unknown): string | null {
  if (!value || typeof value !== 'string') {
    if (typeof value === 'number') return null;
    return null;
  }

  const normalized = String(value).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.length < 6 || normalized.length > 7) return null;
  if (!PLACA_REGEX.test(normalized)) {
    // Aceita qualquer string com 6-8 chars alfanuméricos (flexível para frotas internas)
    if (normalized.length >= 5 && normalized.length <= 10) return normalized;
    return null;
  }

  return normalized;
}

/** Lê o arquivo Excel e retorna as linhas brutas da aba "Viagens" */
export async function readExcelFile(file: File): Promise<RawTravelRow[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const workbook = XLSX.read(data, {
          type: 'array',
          cellDates: false,
          dense: false,
        });

        // Procura aba "Viagens" (case-insensitive)
        const sheetKey = workbook.SheetNames.find(
          (n) => n.trim().toLowerCase() === SHEET_NAME.toLowerCase()
        );

        if (!sheetKey) {
          reject(
            new Error(
              `Aba "${SHEET_NAME}" não encontrada. Abas disponíveis: ${workbook.SheetNames.join(', ')}`
            )
          );
          return;
        }

        const sheet = workbook.Sheets[sheetKey];
        // Converte para array de arrays para acesso por índice de coluna
        const rows: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
          header: 1,
          defval: null,
          raw: true,
        });

        if (rows.length === 0) { resolve([]); return; }

        // Detecta colunas pelo cabeçalho — funciona com qualquer layout
        const { colPlaca, colData, colToneladas, colStatus } = detectColumns(rows[0]);

        if (colPlaca < 0 || colData < 0) {
          reject(new Error(
            `Não foi possível detectar as colunas de Placa ("Nome") ou Data ("Aprovação NFe") ` +
            `na aba "${sheetKey}". Cabeçalho encontrado: ${JSON.stringify(rows[0])}`
          ));
          return;
        }

        const result: RawTravelRow[] = [];

        // Pula linha 0 (cabeçalho)
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i];
          if (!row || row.length === 0) continue;

          const rawPlaca = row[colPlaca];
          const rawData  = row[colData];

          const placa = parsePlaca(rawPlaca);
          const data  = parseCellDate(rawData);
          const rawTon = colToneladas >= 0 ? row[colToneladas] : null;
          const toneladas = typeof rawTon === 'number' && rawTon > 0 ? rawTon : 0;
          const status = colStatus >= 0
            ? (String(row[colStatus] ?? '').trim().toUpperCase() || 'SEM STATUS')
            : 'SEM STATUS';

          if (!placa || !data) continue;

          result.push({ placa, data, toneladas, status });
        }

        resolve(result);
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = () => reject(new Error('Erro ao ler o arquivo'));
    reader.readAsArrayBuffer(file);
  });
}

/** Resultado da leitura de múltiplas planilhas */
export interface ReadExcelBatchResult {
  rows: RawTravelRow[];
  arquivos: LoadedFileInfo[];
}
/**
 * Lê várias planilhas em paralelo e consolida todas as linhas da aba "Viagens".
 * Arquivos com erro são registrados em `arquivos` sem interromper os demais.
 */
export async function readExcelFiles(files: File[]): Promise<ReadExcelBatchResult> {
  const arquivos: LoadedFileInfo[] = [];
  const rows: RawTravelRow[] = [];

  const results = await Promise.allSettled(
    files.map(async (file) => {
      const fileRows = await readExcelFile(file);
      return { file, fileRows };
    })
  );

  for (let i = 0; i < results.length; i++) {
    const file = files[i];
    const outcome = results[i];

    if (outcome.status === 'fulfilled') {
      const { fileRows } = outcome.value;
      arquivos.push({ nome: file.name, linhas: fileRows.length });
      rows.push(...fileRows);
    } else {
      const msg =
        outcome.reason instanceof Error
          ? outcome.reason.message
          : 'Erro desconhecido ao ler o arquivo';
      arquivos.push({ nome: file.name, linhas: 0, erro: msg });
    }
  }

  return { rows, arquivos };
}

/**
 * Processa as linhas brutas e gera o resumo analítico.
 * @param statusFiltro Se informado, considera apenas linhas com esse status.
 *                     Use null para incluir todas. Default: "RECEBIDO".
 */
export function processData(
  rows: RawTravelRow[],
  statusFiltro: string | null = STATUS_PADRAO
): AnalysisResult {
  // Calcula breakdown por status (todas as linhas lidas, sem filtro)
  const breakdownMap: Record<string, { count: number; toneladas: number }> = {};
  for (const row of rows) {
    const s = row.status;
    if (!breakdownMap[s]) breakdownMap[s] = { count: 0, toneladas: 0 };
    breakdownMap[s].count += 1;
    breakdownMap[s].toneladas += row.toneladas;
  }
  const statusBreakdown: StatusBreakdown[] = Object.entries(breakdownMap)
    .map(([status, { count, toneladas }]) => ({ status, count, toneladas }))
    .sort((a, b) => b.count - a.count);

  // Filtra linhas pelo status desejado
  const rowsFiltrados = statusFiltro
    ? rows.filter((r) => r.status === statusFiltro.toUpperCase())
    : rows;

  // Agrupa: placa → dia → contagem
  const grouped: Record<string, Record<string, number>> = {};
  // Agrupa toneladas por mês "MM/yyyy"
  const toneladasMesMap: Record<string, number> = {};

  for (const { placa, data, toneladas } of rowsFiltrados) {
    const diaKey = format(data, 'dd/MM/yyyy');
    const mesKey = format(data, 'MM/yyyy');

    if (!grouped[placa]) grouped[placa] = {};
    grouped[placa][diaKey] = (grouped[placa][diaKey] ?? 0) + 1;

    toneladasMesMap[mesKey] = (toneladasMesMap[mesKey] ?? 0) + toneladas;
  }

  // Coleta todas as datas únicas e ordena cronologicamente
  const datasSet = new Set<string>();
  for (const dias of Object.values(grouped)) {
    for (const dia of Object.keys(dias)) datasSet.add(dia);
  }

  const datas = Array.from(datasSet).sort((a, b) => {
    const [da, ma, ya] = a.split('/').map(Number);
    const [db, mb, yb] = b.split('/').map(Number);
    return new Date(ya, ma - 1, da).getTime() - new Date(yb, mb - 1, db).getTime();
  });

  // Monta o resumo por placa
  const placas: TravelSummary[] = Object.entries(grouped)
    .map(([placa, porDia]) => {
      const valores = datas.map((d) => porDia[d] ?? 0);
      const diasComViagem = valores.filter((v) => v > 0);
      const totalViagens = valores.reduce((s, v) => s + v, 0);
      const mediaPlaca =
        diasComViagem.length > 0
          ? totalViagens / diasComViagem.length
          : 0;

      return { placa, porDia, mediaPlaca, totalViagens };
    })
    .sort((a, b) => a.placa.localeCompare(b.placa));

  // Média por dia (entre as placas que tiveram viagens naquele dia)
  const mediaPorDia: Record<string, number> = {};
  for (const dia of datas) {
    const valores = placas.map((p) => p.porDia[dia] ?? 0).filter((v) => v > 0);
    mediaPorDia[dia] =
      valores.length > 0 ? valores.reduce((s, v) => s + v, 0) / valores.length : 0;
  }

  const totalViagens = rowsFiltrados.length;
  const totalPlacas = placas.length;
  const totalDias = datas.length;
  const mediaGeralPorPlaca =
    totalPlacas > 0
      ? placas.reduce((s, p) => s + p.mediaPlaca, 0) / totalPlacas
      : 0;

  // Calcula toneladas por mês ordenadas cronologicamente
  const toneladasPorMes: ToneladasMes[] = Object.entries(toneladasMesMap)
    .sort(([a], [b]) => {
      const [ma, ya] = a.split('/').map(Number);
      const [mb, yb] = b.split('/').map(Number);
      return new Date(ya, ma - 1).getTime() - new Date(yb, mb - 1).getTime();
    })
    .map(([mes, total]) => {
      const [mm, yyyy] = mes.split('/').map(Number);
      const mesLabel = format(new Date(yyyy, mm - 1), 'MMM/yyyy', { locale: ptBR });
      return {
        mes,
        mesLabel: mesLabel.charAt(0).toUpperCase() + mesLabel.slice(1),
        total,
        valor: total * TARIFA_TONELADA,
      };
    });

  // Total de toneladas = soma dos meses (garante consistência com o detalhamento do card)
  const totalToneladas = Object.values(toneladasMesMap).reduce((s, v) => s + v, 0);
  const valorRecebido = totalToneladas * TARIFA_TONELADA;
  const valorRecebidoPorPlaca = totalPlacas > 0 ? valorRecebido / totalPlacas : 0;
  const mediaMensalToneladas =
    toneladasPorMes.length > 0 ? totalToneladas / toneladasPorMes.length : 0;

  const mediaPesoViagem = totalViagens > 0 ? totalToneladas / totalViagens : 0;
  const mediaToneladasDia = totalDias > 0 ? totalToneladas / totalDias : 0;

  return {
    placas, datas, mediaPorDia,
    totalViagens, totalPlacas, totalDias, mediaGeralPorPlaca,
    totalToneladas, mediaMensalToneladas, toneladasPorMes,
    tarifaTonelada: TARIFA_TONELADA, valorRecebido, valorRecebidoPorPlaca,
    mediaPesoViagem, mediaToneladasDia,
    statusBreakdown, statusFiltro,
  };
}

// ─── helpers de estilo ───────────────────────────────────────────────────────

function cell(v: string | number, bold = false, bg?: string, align?: string) {
  const s: Record<string, unknown> = {
    font: { bold, name: 'Calibri', sz: 10 },
    alignment: { horizontal: align ?? 'center', vertical: 'center', wrapText: true },
  };
  if (bg) s.fill = { fgColor: { rgb: bg }, patternType: 'solid' };
  return { v, t: typeof v === 'number' ? 'n' : 's', s };
}

function n2(v: number) { return Number(v.toFixed(2)); }

// ─── Aba 1: Viagens por Placa ────────────────────────────────────────────────

function buildSheetViagens(
  placas: AnalysisResult['placas'],
  datas: string[],
  mediaPorDia: Record<string, number>
) {
  const BG_HEADER  = '1E3A5F';
  const BG_MEDIA   = '0F2A4A';
  const BG_TOTAL   = '162B45';
  const FG_HEAD    = 'FFFFFF';

  // linha de cabeçalho
  const header = [
    cell('PLACAS', true, BG_HEADER),
    ...datas.map((d) => cell(d.substring(0, 5), true, BG_HEADER)),
    cell('Média Placa', true, BG_HEADER),
    cell('Total Viagens', true, BG_HEADER),
  ];

  // linhas de placas
  const dataRows = placas.map((p) => {
    const counts = datas.map((d) => {
      const v = p.porDia[d] ?? 0;
      return { v, t: 'n' as const, s: { font: { name: 'Calibri', sz: 10 }, alignment: { horizontal: 'center' } } };
    });
    return [
      cell(p.placa, true, undefined, 'left'),
      ...counts,
      { v: n2(p.mediaPlaca), t: 'n' as const, s: { font: { bold: true, name: 'Calibri', sz: 10, color: { rgb: '2563EB' } }, alignment: { horizontal: 'center' } } },
      { v: p.totalViagens, t: 'n' as const, s: { font: { bold: true, name: 'Calibri', sz: 10 }, alignment: { horizontal: 'center' } } },
    ];
  });

  // linha de médias diárias
  const mediaRow = [
    cell('Média dia', true, BG_MEDIA),
    ...datas.map((d) => cell(n2(mediaPorDia[d] ?? 0), true, BG_MEDIA)),
    cell('', false, BG_MEDIA),
    cell('', false, BG_MEDIA),
  ];

  // linha de totais por dia
  const totalDiaRow = [
    cell('Total dia', true, BG_TOTAL),
    ...datas.map((d) => {
      const soma = placas.reduce((s, p) => s + (p.porDia[d] ?? 0), 0);
      return cell(soma, true, BG_TOTAL);
    }),
    cell('', false, BG_TOTAL),
    cell('', false, BG_TOTAL),
  ];

  // Aplica cor branca no texto das linhas especiais
  [mediaRow, totalDiaRow].forEach((row) => {
    row.forEach((c: Record<string, unknown>) => {
      const s = c.s as Record<string, unknown>;
      const font = s.font as Record<string, unknown>;
      font.color = { rgb: FG_HEAD };
    });
  });

  const sheetData = [header, ...dataRows, mediaRow, totalDiaRow];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  ws['!cols'] = [
    { wch: 13 },
    ...datas.map(() => ({ wch: 8 })),
    { wch: 13 },
    { wch: 14 },
  ];
  ws['!rows'] = [{ hpt: 28 }];

  return ws;
}

// ─── Aba 2: Indicadores ──────────────────────────────────────────────────────

function buildSheetIndicadores(result: AnalysisResult) {
  const {
    totalPlacas, totalViagens, totalDias, mediaGeralPorPlaca,
    totalToneladas, mediaPesoViagem, mediaToneladasDia,
    mediaMensalToneladas, toneladasPorMes,
    statusBreakdown, statusFiltro, arquivosCarregados,
  } = result;

  const BG_TITLE = '1E3A5F';
  const BG_SUB   = '2D4A6B';
  const fmt = (n: number, dec = 2) => Number(n.toFixed(dec));

  const rows: unknown[][] = [
    // Título
    [{ v: 'INDICADORES GERAIS', t: 's', s: { font: { bold: true, sz: 12, color: { rgb: 'FFFFFF' }, name: 'Calibri' }, fill: { fgColor: { rgb: BG_TITLE }, patternType: 'solid' }, alignment: { horizontal: 'center' } } }, '', ''],

    // Espaço
    ['', '', ''],

    // Cabeçalho da seção
    [
      { v: 'Indicador',   t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' }, alignment: { horizontal: 'left' } } },
      { v: 'Valor',       t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
      { v: 'Unidade',     t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    ],

    // Dados
    ['Total de Placas',            totalPlacas,                          'placas'],
    ['Total de Viagens',           totalViagens,                         'viagens'],
    ['Dias Analisados',            totalDias,                            'dias'],
    ['Média de Viagens por Placa', fmt(mediaGeralPorPlaca),              'viagens/dia'],
    ['Média de Peso por Viagem',   fmt(mediaPesoViagem),                 't/viagem'],
    ['Total de Toneladas',         fmt(totalToneladas),                  't'],
    ['Tarifa por Tonelada',        fmt(result.tarifaTonelada),           'R$/t'],
    ['Valor Recebido',             fmt(result.valorRecebido),            'R$'],
    ['Valor Recebido / Placa',     fmt(result.valorRecebidoPorPlaca),   'R$/placa'],
    ['Média de Toneladas por Dia', fmt(mediaToneladasDia),               't/dia'],
    ['Média Mensal de Toneladas',  fmt(mediaMensalToneladas),            't/mês'],
    ['Filtro de Status',           statusFiltro ?? 'Todos',              ''],

    ['', '', ''],

    ...(arquivosCarregados && arquivosCarregados.length > 0
      ? [
          [{ v: 'PLANILHAS CARREGADAS', t: 's', s: { font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' }, name: 'Calibri' }, fill: { fgColor: { rgb: BG_TITLE }, patternType: 'solid' }, alignment: { horizontal: 'center' } } }, '', ''],
          [
            { v: 'Arquivo', t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' } } },
            { v: 'Linhas', t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
            { v: 'Observação', t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
          ],
          ...arquivosCarregados.map((a) => [
            a.nome,
            a.linhas,
            a.erro ?? (a.linhas === 0 ? 'Sem dados válidos' : 'OK'),
          ]),
          ['', '', ''],
        ]
      : []),

    // Status breakdown
    [{ v: 'DETALHAMENTO POR STATUS', t: 's', s: { font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' }, name: 'Calibri' }, fill: { fgColor: { rgb: BG_TITLE }, patternType: 'solid' }, alignment: { horizontal: 'center' } } }, '', ''],
    [
      { v: 'Status',     t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' } } },
      { v: 'Viagens',    t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
      { v: 'Toneladas',  t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    ],
    ...statusBreakdown.map((s) => [s.status, s.count, fmt(s.toneladas)]),

    ['', '', ''],

    // Toneladas por mês
    [{ v: 'TONELADAS POR MÊS', t: 's', s: { font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' }, name: 'Calibri' }, fill: { fgColor: { rgb: BG_TITLE }, patternType: 'solid' }, alignment: { horizontal: 'center' } } }, '', ''],
    [
      { v: 'Mês',        t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' } } },
      { v: 'Toneladas',  t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
      { v: 'Viagens',    t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_SUB }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    ],
    ...toneladasPorMes.map((m) => [m.mesLabel, fmt(m.total), '']),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 30 }, { wch: 18 }, { wch: 16 }];

  // Merge da célula de título (A1:C1)
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
  ];

  return ws;
}

// ─── Aba 3: Resumo por Placa ─────────────────────────────────────────────────

function buildSheetResumoPorPlaca(placas: AnalysisResult['placas'], datas: string[]) {
  const BG_HEADER = '1E3A5F';
  const BG_TOTAL  = '0F2A4A';

  const header = [
    { v: 'Placa',         t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_HEADER }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    { v: 'Total Viagens', t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_HEADER }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    { v: 'Média/Dia',     t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_HEADER }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    { v: 'Dias Ativos',   t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_HEADER }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    { v: '% Dias Ativos', t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_HEADER }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
  ];

  const dataRows = placas.map((p) => {
    const diasAtivos = datas.filter((d) => (p.porDia[d] ?? 0) > 0).length;
    const pct = datas.length > 0 ? Number(((diasAtivos / datas.length) * 100).toFixed(1)) : 0;
    return [p.placa, p.totalViagens, Number(p.mediaPlaca.toFixed(2)), diasAtivos, pct];
  });

  // Linha de totais
  const totalViagens = placas.reduce((s, p) => s + p.totalViagens, 0);
  const totalRow = [
    { v: 'TOTAL / MÉDIA', t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_TOTAL }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    { v: totalViagens, t: 'n', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_TOTAL }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    { v: Number((totalViagens / Math.max(datas.length, 1) / Math.max(placas.length, 1)).toFixed(2)), t: 'n', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 10 }, fill: { fgColor: { rgb: BG_TOTAL }, patternType: 'solid' }, alignment: { horizontal: 'center' } } },
    '', '',
  ];

  const ws = XLSX.utils.aoa_to_sheet([header, ...dataRows, totalRow]);
  ws['!cols'] = [{ wch: 13 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 14 }];
  return ws;
}

// ─── Exportação principal ────────────────────────────────────────────────────

/** Exporta todas as informações do resultado em um arquivo .xlsx com 3 abas */
export function exportToExcel(result: AnalysisResult, fileName = 'resumo-viagens'): void {
  const { placas, datas, mediaPorDia } = result;

  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(wb, buildSheetViagens(placas, datas, mediaPorDia), 'Viagens por Placa');
  XLSX.utils.book_append_sheet(wb, buildSheetResumoPorPlaca(placas, datas), 'Resumo por Placa');
  XLSX.utils.book_append_sheet(wb, buildSheetIndicadores(result), 'Indicadores');

  XLSX.writeFile(wb, `${fileName}.xlsx`);
}
