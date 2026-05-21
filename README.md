# Planilha-Dashboard

Aplicação **100% front-end** para análise de viagens por placa a partir de planilhas Excel.

## Funcionalidades

- Upload de múltiplas planilhas (`.xlsx`, `.xls`, `.xlsb`)
- Detecção automática da aba **Viagens** e das colunas (placa, data, peso, status)
- Tabela dinâmica: placas × dias com médias
- Indicadores: viagens, toneladas, valor recebido (R$ 23,14/t)
- Gráficos, filtros e exportação **Excel** e **PDF**
- Processamento local — nenhum dado enviado para servidores

## Como executar

```bash
cd app
npm install
npm run dev
```

Acesse `http://localhost:5173`

## Build para produção

```bash
cd app
npm run build
```

## Estrutura

```
app/          → Código React + TypeScript (Vite)
planilhas/    → Planilhas de exemplo para testes
```

## Deploy (Docker + CI/CD)

Deploy automático na porta **7391** via GitHub Actions. Detalhes: [DEPLOY.md](./DEPLOY.md).

## Stack

- React, TypeScript, Tailwind CSS
- SheetJS (xlsx), jsPDF, Recharts
- react-dropzone, TanStack Table, date-fns
