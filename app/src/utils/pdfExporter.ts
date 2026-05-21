import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AnalysisResult } from '../types';

const AZUL = [30, 58, 95] as [number, number, number];
const AZUL_CLARO = [45, 74, 107] as [number, number, number];
const BRANCO = [255, 255, 255] as [number, number, number];
const CINZA = [240, 243, 247] as [number, number, number];
const TEXTO = [30, 40, 55] as [number, number, number];

const MARGIN = { top: 22, left: 10, right: 10, bottom: 12 };
const HEADER_H = 18;
const FOOTER_H = 8;

type DocWithTable = jsPDF & { lastAutoTable: { finalY: number } };

function fmt2(n: number) {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmt1(n: number) {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
function fmtMoney(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  if (arr.length === 0) return [];
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

/** Quantas colunas de data cabem legíveis em uma página paisagem A4 */
function getDatesPerPage(pageWidth: number): number {
  const colPlaca = 24;
  const colMedia = 15;
  const colTotal = 13;
  const colDateMin = 9;
  const available = pageWidth - MARGIN.left - MARGIN.right - colPlaca - colMedia - colTotal;
  return Math.max(6, Math.floor(available / colDateMin));
}

function drawHeader(doc: jsPDF, title: string, subtitle: string) {
  const pw = doc.internal.pageSize.getWidth();

  doc.setFillColor(...AZUL);
  doc.rect(0, 0, pw, HEADER_H, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...BRANCO);
  doc.text(title, MARGIN.left, 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(180, 200, 220);
  doc.text(subtitle, MARGIN.left, 13);

  const now = new Date().toLocaleString('pt-BR');
  doc.text(`Gerado em ${now}`, pw - MARGIN.right, 13, { align: 'right' });
}

function drawFooter(doc: jsPDF) {
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const pages = doc.getNumberOfPages();

  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFillColor(...AZUL);
    doc.rect(0, ph - FOOTER_H, pw, FOOTER_H, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...BRANCO);
    doc.text('Análise de Viagens por Placa — 100% local, nenhum dado enviado para servidores', MARGIN.left, ph - 3);
    doc.text(`${i} / ${pages}`, pw - MARGIN.right, ph - 3, { align: 'right' });
  }
}

function kpiBlock(
  doc: jsPDF,
  x: number, y: number, w: number, h: number,
  label: string, value: string, unit: string
) {
  doc.setFillColor(...AZUL_CLARO);
  doc.roundedRect(x, y, w, h, 2, 2, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(160, 185, 215);
  doc.text(label.toUpperCase(), x + w / 2, y + 4.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...BRANCO);
  doc.text(value, x + w / 2, y + 11, { align: 'center' });

  if (unit) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(140, 170, 205);
    doc.text(unit, x + w / 2, y + 15.5, { align: 'center' });
  }
}

// ─── Página 1: Indicadores ───────────────────────────────────────────────────

function addPageIndicadores(doc: jsPDF, result: AnalysisResult, subtitle: string) {
  const {
    totalPlacas, totalViagens, totalDias, mediaGeralPorPlaca,
    totalToneladas, mediaPesoViagem, mediaToneladasDia,
    valorRecebido, tarifaTonelada,
    statusBreakdown, statusFiltro, toneladasPorMes,
  } = result;

  drawHeader(doc, 'Indicadores Gerais', subtitle);

  const pw = doc.internal.pageSize.getWidth();
  const kW = (pw - MARGIN.left - MARGIN.right - 16) / 5;
  const kH = 20;
  const kY = 24;
  const gap = 4;

  const kpis = [
    { label: 'Total de Placas', value: String(totalPlacas), unit: 'veículos' },
    { label: 'Total de Viagens', value: totalViagens.toLocaleString('pt-BR'), unit: statusFiltro ?? 'todos os status' },
    { label: 'Dias Analisados', value: String(totalDias), unit: 'dias com registros' },
    { label: 'Média Viagens/Placa', value: fmt1(mediaGeralPorPlaca), unit: 'viagens/dia' },
    { label: 'Média Peso/Viagem', value: `${fmt2(mediaPesoViagem)} t`, unit: 't por viagem' },
    { label: 'Total Toneladas', value: `${fmt2(totalToneladas)} t`, unit: 'toneladas totais' },
    { label: 'Valor Recebido', value: fmtMoney(valorRecebido), unit: `R$ ${fmt2(tarifaTonelada)}/t` },
    { label: 'Média Toneladas/Dia', value: `${fmt2(mediaToneladasDia)} t`, unit: 't por dia' },
  ];

  kpis.slice(0, 5).forEach((k, i) => {
    kpiBlock(doc, MARGIN.left + i * (kW + gap), kY, kW, kH, k.label, k.value, k.unit);
  });
  const kW3 = (pw - MARGIN.left - MARGIN.right - gap * 2) / 3;
  kpis.slice(5).forEach((k, i) => {
    kpiBlock(doc, MARGIN.left + i * (kW3 + gap), kY + kH + gap, kW3, kH, k.label, k.value, k.unit);
  });

  let curY = kY + kH * 2 + gap * 2 + 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...AZUL);
  doc.text('Detalhamento por Status', MARGIN.left, curY);
  curY += 3;

  autoTable(doc, {
    startY: curY,
    head: [['Status', 'Viagens', 'Toneladas (t)', '% Viagens']],
    body: statusBreakdown.map((s) => [
      s.status,
      s.count.toLocaleString('pt-BR'),
      fmt2(s.toneladas),
      `${((s.count / (statusBreakdown.reduce((a, b) => a + b.count, 0))) * 100).toFixed(1)}%`,
    ]),
    headStyles: { fillColor: AZUL, textColor: BRANCO, fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: TEXTO },
    alternateRowStyles: { fillColor: CINZA },
    margin: { left: MARGIN.left, right: MARGIN.right },
    tableLineColor: [200, 210, 225],
    tableLineWidth: 0.1,
  });

  curY = (doc as DocWithTable).lastAutoTable.finalY + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...AZUL);
  doc.text('Toneladas por Mês', MARGIN.left, curY);
  curY += 3;

  autoTable(doc, {
    startY: curY,
    head: [['Mês', 'Toneladas (t)']],
    body: toneladasPorMes.map((m) => [m.mesLabel, fmt2(m.total)]),
    headStyles: { fillColor: AZUL, textColor: BRANCO, fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: TEXTO },
    alternateRowStyles: { fillColor: CINZA },
    margin: { left: MARGIN.left, right: MARGIN.right },
    tableWidth: 80,
    tableLineColor: [200, 210, 225],
    tableLineWidth: 0.1,
  });
}

// ─── Tabela Viagens por Placa (dividida por blocos de datas) ─────────────────

function renderViagensChunk(
  doc: jsPDF,
  result: AnalysisResult,
  subtitle: string,
  datasChunk: string[],
  chunkIndex: number,
  totalChunks: number
) {
  const { placas, mediaPorDia } = result;
  const pw = doc.internal.pageSize.getWidth();

  const periodo =
    datasChunk.length === 1
      ? datasChunk[0]
      : `${datasChunk[0]} a ${datasChunk[datasChunk.length - 1]}`;

  const title =
    totalChunks > 1
      ? `Tabela de Viagens por Placa (${chunkIndex + 1}/${totalChunks})`
      : 'Tabela de Viagens por Placa';

  const chunkSubtitle = `${subtitle}  ·  Período: ${periodo}`;

  doc.addPage('a4', 'landscape');
  drawHeader(doc, title, chunkSubtitle);

  const tableStartY = MARGIN.top + 4;

  const colPlaca = 24;
  const colMedia = 15;
  const colTotal = 13;
  const usableWidth = pw - MARGIN.left - MARGIN.right - colPlaca - colMedia - colTotal;
  const colDate = Math.min(12, usableWidth / Math.max(datasChunk.length, 1));

  const head = [
    [
      'PLACAS',
      ...datasChunk.map((d) => d.substring(0, 5)),
      'Média\nPlaca',
      'Total',
    ],
  ];

  const body = placas.map((p) => [
    p.placa,
    ...datasChunk.map((d) => {
      const v = p.porDia[d] ?? 0;
      return v === 0 ? '—' : String(v);
    }),
    fmt2(p.mediaPlaca),
    String(p.totalViagens),
  ]);

  // Linha Média dia (apenas datas deste bloco)
  body.push([
    'Média dia',
    ...datasChunk.map((d) => fmt2(mediaPorDia[d] ?? 0)),
    '',
    '',
  ]);

  // Linha Total dia (soma das placas no dia)
  body.push([
    'Total dia',
    ...datasChunk.map((d) => {
      const soma = placas.reduce((s, p) => s + (p.porDia[d] ?? 0), 0);
      return String(soma);
    }),
    '',
    '',
  ]);

  const mediaRowIdx = placas.length;
  const totalRowIdx = placas.length + 1;

  autoTable(doc, {
    startY: tableStartY,
    head,
    body,
    showHead: 'everyPage',
    headStyles: {
      fillColor: AZUL,
      textColor: BRANCO,
      fontStyle: 'bold',
      fontSize: 7,
      halign: 'center',
      valign: 'middle',
      minCellHeight: 10,
    },
    bodyStyles: {
      fontSize: 7,
      textColor: TEXTO,
      halign: 'center',
      valign: 'middle',
      minCellHeight: 6,
    },
    alternateRowStyles: { fillColor: CINZA },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold', cellWidth: colPlaca },
      [datasChunk.length + 1]: {
        fontStyle: 'bold',
        cellWidth: colMedia,
        textColor: [37, 99, 235],
      },
      [datasChunk.length + 2]: { fontStyle: 'bold', cellWidth: colTotal },
      ...Object.fromEntries(
        datasChunk.map((_, i) => [i + 1, { cellWidth: colDate }])
      ),
    },
    didParseCell: (data) => {
      if (data.row.index === mediaRowIdx) {
        data.cell.styles.fillColor = AZUL_CLARO;
        data.cell.styles.textColor = BRANCO;
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.row.index === totalRowIdx) {
        data.cell.styles.fillColor = AZUL;
        data.cell.styles.textColor = BRANCO;
        data.cell.styles.fontStyle = 'bold';
      }
    },
    margin: {
      top: tableStartY,
      left: MARGIN.left,
      right: MARGIN.right,
      bottom: FOOTER_H + 4,
    },
    tableLineColor: [200, 210, 225],
    tableLineWidth: 0.1,
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawHeader(doc, `${title} (cont.)`, chunkSubtitle);
      }
    },
  });
}

function addPagesViagens(doc: jsPDF, result: AnalysisResult, subtitle: string) {
  const { datas } = result;

  if (datas.length === 0) return;

  // Pré-calcula em página paisagem
  const landscapeW = 297;
  const datesPerPage = getDatesPerPage(landscapeW);
  const dateChunks = chunkArray(datas, datesPerPage);

  dateChunks.forEach((chunk, i) => {
    renderViagensChunk(doc, result, subtitle, chunk, i, dateChunks.length);
  });
}

// ─── Resumo por Placa ────────────────────────────────────────────────────────

function addPageResumoPorPlaca(doc: jsPDF, result: AnalysisResult, subtitle: string) {
  const { placas, datas } = result;

  doc.addPage('a4', 'portrait');
  drawHeader(doc, 'Resumo por Placa', subtitle);

  const totalViagens = placas.reduce((s, p) => s + p.totalViagens, 0);

  const body = placas.map((p) => {
    const diasAtivos = datas.filter((d) => (p.porDia[d] ?? 0) > 0).length;
    const pct = datas.length > 0 ? `${((diasAtivos / datas.length) * 100).toFixed(0)}%` : '—';
    return [p.placa, p.totalViagens.toLocaleString('pt-BR'), fmt2(p.mediaPlaca), String(diasAtivos), pct];
  });

  body.push(['TOTAL', totalViagens.toLocaleString('pt-BR'), '', '', '']);

  autoTable(doc, {
    startY: MARGIN.top,
    head: [['Placa', 'Total Viagens', 'Média/Dia', 'Dias Ativos', '% Dias Ativos']],
    body,
    showHead: 'everyPage',
    headStyles: { fillColor: AZUL, textColor: BRANCO, fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: TEXTO },
    alternateRowStyles: { fillColor: CINZA },
    didParseCell: (data) => {
      if (data.row.index === placas.length) {
        data.cell.styles.fillColor = AZUL;
        data.cell.styles.textColor = BRANCO;
        data.cell.styles.fontStyle = 'bold';
      }
    },
    margin: { top: MARGIN.top, left: MARGIN.left, right: MARGIN.right, bottom: FOOTER_H + 4 },
    tableLineColor: [200, 210, 225],
    tableLineWidth: 0.1,
  });
}

// ─── Exportação principal ────────────────────────────────────────────────────

export function exportToPDF(result: AnalysisResult, fileName = 'resumo-viagens'): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const meses = result.toneladasPorMes.map((m) => m.mesLabel).join(', ') || 'período analisado';
  const nArquivos = result.arquivosCarregados?.filter((a) => !a.erro && a.linhas > 0).length ?? 0;
  const arquivosLabel = nArquivos > 1 ? `${nArquivos} planilhas  ·  ` : '';
  const subtitle = `${arquivosLabel}${meses}  ·  Filtro: ${result.statusFiltro ?? 'Todos'}  ·  ${result.totalPlacas} placas  ·  ${result.totalViagens.toLocaleString('pt-BR')} viagens`;

  addPageIndicadores(doc, result, subtitle);
  addPagesViagens(doc, result, subtitle);
  addPageResumoPorPlaca(doc, result, subtitle);

  drawFooter(doc);

  doc.save(`${fileName.replace(/\.[^.]+$/, '')}.pdf`);
}
