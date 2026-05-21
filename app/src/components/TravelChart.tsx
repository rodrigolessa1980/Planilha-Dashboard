import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { AnalysisResult } from '../types';

interface TravelChartProps {
  result: AnalysisResult;
}

const COLORS = [
  '#3b82f6', '#60a5fa', '#93c5fd', '#2563eb', '#1d4ed8',
  '#38bdf8', '#0ea5e9', '#7dd3fc', '#0284c7', '#0369a1',
];

/** Gráfico de barras: viagens totais por placa */
export function TravelChart({ result }: TravelChartProps) {
  const data = result.placas
    .map((p) => ({ placa: p.placa, viagens: p.totalViagens, media: p.mediaPlaca }))
    .sort((a, b) => b.viagens - a.viagens)
    .slice(0, 20); // Top 20 para legibilidade

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-slate-300 mb-1">
        Total de Viagens por Placa
      </h3>
      <p className="text-xs text-slate-500 mb-5">
        {data.length < result.placas.length
          ? `Top ${data.length} de ${result.placas.length} placas`
          : `${data.length} placas`}
      </p>

      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis
            dataKey="placa"
            tick={{ fontSize: 10, fill: '#94a3b8' }}
            tickLine={false}
            axisLine={false}
            interval={0}
            angle={data.length > 10 ? -45 : 0}
            textAnchor={data.length > 10 ? 'end' : 'middle'}
            height={data.length > 10 ? 56 : 30}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#94a3b8' }}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: 8,
              color: '#e2e8f0',
              fontSize: 12,
            }}
            formatter={(value) => [Number(value), 'Viagens']}
            labelFormatter={(label) => `Placa: ${label}`}
          />
          <Bar dataKey="viagens" radius={[4, 4, 0, 0]}>
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} fillOpacity={0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Gráfico de linha: média de viagens por dia */
export function DailyAverageChart({ result }: TravelChartProps) {
  const { datas, mediaPorDia } = result;

  const data = datas.map((d) => ({
    dia: d.substring(0, 5), // "dd/MM"
    media: Number((mediaPorDia[d] ?? 0).toFixed(2)),
  }));

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-slate-300 mb-1">
        Média de Viagens por Dia
      </h3>
      <p className="text-xs text-slate-500 mb-5">
        Média entre todas as placas ativas no dia
      </p>

      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis
            dataKey="dia"
            tick={{ fontSize: 10, fill: '#94a3b8' }}
            tickLine={false}
            axisLine={false}
            interval={Math.floor(data.length / 10)}
          />
          <YAxis
            tick={{ fontSize: 10, fill: '#94a3b8' }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: 8,
              color: '#e2e8f0',
              fontSize: 12,
            }}
            formatter={(value) => [Number(value).toFixed(2), 'Média']}
            labelFormatter={(label) => `Data: ${label}`}
          />
          <Bar dataKey="media" fill="#3b82f6" fillOpacity={0.8} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
