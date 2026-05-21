import { useState } from 'react';
import { Truck, Calendar, Route, TrendingUp, Weight, Scale, DollarSign, BadgeDollarSign, ChevronDown, ChevronUp } from 'lucide-react';
import type { AnalysisResult } from '../types';

interface StatsCardsProps {
  result: AnalysisResult;
}

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  children?: React.ReactNode;
}

function StatCard({ icon, label, value, sub, accent, children }: StatCardProps) {
  const [open, setOpen] = useState(false);
  const hasDetail = !!children;

  return (
    <div className={`rounded-xl border px-5 py-4 ${accent ? 'bg-blue-600/10 border-blue-500/30' : 'bg-slate-900 border-slate-800'}`}>
      <div className="flex items-start gap-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${accent ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-800 text-slate-400'}`}>
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-slate-500 font-medium uppercase tracking-wide mb-0.5">{label}</p>
          <p className={`text-2xl font-bold ${accent ? 'text-blue-300' : 'text-slate-100'}`}>{value}</p>
          {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
        </div>
        {hasDetail && (
          <button
            onClick={() => setOpen((v) => !v)}
            className="text-slate-600 hover:text-slate-400 transition-colors mt-1 shrink-0"
          >
            {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        )}
      </div>

      {hasDetail && open && (
        <div className="mt-3 pt-3 border-t border-slate-800/60 space-y-1.5">
          {children}
        </div>
      )}
    </div>
  );
}

export function StatsCards({ result }: StatsCardsProps) {
  const {
    totalPlacas, totalViagens, totalDias, mediaGeralPorPlaca,
    mediaPesoViagem, mediaToneladasDia, totalToneladas, toneladasPorMes,
    tarifaTonelada, valorRecebido, valorRecebidoPorPlaca,
  } = result;

  const fmtTon = (n: number) =>
    n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmtMoney = (n: number) =>
    n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const fmtTarifa = tarifaTonelada.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Conferência: soma dos meses deve bater com o total exibido no card
  const somaMeses = toneladasPorMes.reduce((s, m) => s + m.total, 0);

  const subTotalTon =
    toneladasPorMes.length === 1
      ? `${fmtTon(mediaToneladasDia)} t/dia · ${totalViagens.toLocaleString('pt-BR')} viagens`
      : `${toneladasPorMes.length} meses · ${fmtTon(mediaToneladasDia)} t/dia`;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
      <StatCard
        icon={<Truck className="w-5 h-5" />}
        label="Total de Placas"
        value={String(totalPlacas)}
        sub="veículos identificados"
      />
      <StatCard
        icon={<Route className="w-5 h-5" />}
        label="Total de Viagens"
        value={totalViagens.toLocaleString('pt-BR')}
        sub="registros processados"
      />
      <StatCard
        icon={<Calendar className="w-5 h-5" />}
        label="Dias Analisados"
        value={String(totalDias)}
        sub="dias com registros"
      />
      <StatCard
        icon={<TrendingUp className="w-5 h-5" />}
        label="Média por Placa"
        value={mediaGeralPorPlaca.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
        sub="viagens/dia (média geral)"
        accent
      />

      {/* Totalizador de toneladas */}
      <StatCard
        icon={<Scale className="w-5 h-5" />}
        label="Total de Toneladas"
        value={`${fmtTon(totalToneladas)} t`}
        sub={subTotalTon}
        accent
      >
        {toneladasPorMes.map((m) => (
          <div key={m.mes} className="flex items-center justify-between text-xs">
            <span className="text-slate-400 capitalize">{m.mesLabel}</span>
            <span className="font-semibold text-blue-300">{fmtTon(m.total)} t</span>
          </div>
        ))}
        {toneladasPorMes.length > 1 && (
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/60">
            <span className="text-slate-500 font-medium">Total (soma dos meses)</span>
            <span className="font-bold text-blue-300">{fmtTon(somaMeses)} t</span>
          </div>
        )}
        <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/60 mt-1">
          <span className="text-slate-500">Média por viagem</span>
          <span className="font-bold text-slate-200">{fmtTon(mediaPesoViagem)} t</span>
        </div>
      </StatCard>

      {/* Valor recebido (toneladas × tarifa) */}
      <StatCard
        icon={<DollarSign className="w-5 h-5" />}
        label="Valor Recebido"
        value={fmtMoney(valorRecebido)}
        sub={`${fmtTon(totalToneladas)} t × R$ ${fmtTarifa}/t`}
        accent
      >
        {toneladasPorMes.map((m) => (
          <div key={m.mes} className="flex items-center justify-between text-xs gap-2">
            <span className="text-slate-400 capitalize shrink-0">{m.mesLabel}</span>
            <span className="text-slate-500 truncate">{fmtTon(m.total)} t</span>
            <span className="font-semibold text-blue-300 shrink-0">{fmtMoney(m.valor)}</span>
          </div>
        ))}
        {toneladasPorMes.length > 1 && (
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/60">
            <span className="text-slate-500 font-medium">Total recebido</span>
            <span className="font-bold text-blue-300">{fmtMoney(valorRecebido)}</span>
          </div>
        )}
      </StatCard>

      {/* Valor recebido por placa (média) */}
      <StatCard
        icon={<BadgeDollarSign className="w-5 h-5" />}
        label="Valor Recebido / Placa"
        value={fmtMoney(valorRecebidoPorPlaca)}
        sub={`${fmtMoney(valorRecebido)} ÷ ${totalPlacas} placas`}
        accent
      />

      {/* Média de peso por viagem */}
      <StatCard
        icon={<Weight className="w-5 h-5" />}
        label="Média de Peso/Viagem"
        value={`${fmtTon(mediaPesoViagem)} t`}
        sub="peso médio carregado"
      />
    </div>
  );
}
