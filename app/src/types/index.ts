/** Representa uma linha bruta lida da aba "Viagens" */
export interface RawTravelRow {
  placa: string;
  data: Date;
  /** Peso líquido em toneladas (coluna C "Total Peso Liq.") */
  toneladas: number;
  /** Status da entrega — coluna L "Conf / Descarga" (ex: RECEBIDO, DEVOLUÇÃO, NÃO RECEBIDA) */
  status: string;
}

/** Status possíveis de entrega na coluna "Conf / Descarga" */
export type DeliveryStatus = 'RECEBIDO' | 'DEVOLUÇÃO' | 'NÃO RECEBIDA' | string;

/** Resultado processado: cada placa com contagem por dia */
export interface TravelSummary {
  placa: string;
  /** Mapa de "dd/MM/yyyy" → contagem de viagens */
  porDia: Record<string, number>;
  mediaPlaca: number;
  totalViagens: number;
}

/** Toneladas agrupadas por mês "MM/yyyy" */
export interface ToneladasMes {
  mes: string;        // "MM/yyyy"
  mesLabel: string;   // "Abr/2026"
  total: number;
  /** Valor faturado no mês (toneladas × tarifa) */
  valor: number;
}

/** Contagem de linhas por status antes da filtragem */
export interface StatusBreakdown {
  status: string;
  count: number;
  toneladas: number;
}

/** Resumo de cada planilha carregada */
export interface LoadedFileInfo {
  nome: string;
  linhas: number;
  erro?: string;
}

/** Estrutura completa do resultado da análise */
export interface AnalysisResult {
  /** Detalhamento por status (RECEBIDO, DEVOLUÇÃO, etc.) — todas as linhas lidas */
  statusBreakdown: StatusBreakdown[];
  /** Status ativo no momento do processamento */
  statusFiltro: string | null;
  /** Média de peso por viagem (totalToneladas / totalViagens) */
  mediaPesoViagem: number;
  /** Média de toneladas por dia */
  mediaToneladasDia: number;
  placas: TravelSummary[];
  /** Datas ordenadas no formato "dd/MM/yyyy" */
  datas: string[];
  /** Média de viagens por dia (entre todas as placas) */
  mediaPorDia: Record<string, number>;
  totalViagens: number;
  totalPlacas: number;
  totalDias: number;
  mediaGeralPorPlaca: number;
  /** Total geral de toneladas */
  totalToneladas: number;
  /** Média mensal de toneladas */
  mediaMensalToneladas: number;
  /** Detalhamento por mês */
  toneladasPorMes: ToneladasMes[];
  /** Tarifa por tonelada (R$/t) */
  tarifaTonelada: number;
  /** Valor recebido = totalToneladas × tarifaTonelada */
  valorRecebido: number;
  /** Valor recebido médio por placa = valorRecebido ÷ totalPlacas */
  valorRecebidoPorPlaca: number;
  /** Planilhas usadas na análise consolidada */
  arquivosCarregados?: LoadedFileInfo[];
}

export type SortField = 'placa' | 'total' | 'media';
export type SortOrder = 'asc' | 'desc';
