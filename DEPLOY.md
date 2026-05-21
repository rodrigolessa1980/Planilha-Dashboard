# Deploy (Docker + GitHub Actions)

A aplicação sobe em **http://SEU_IP:7391** via nginx dentro do container.

## Pré-requisitos no servidor (143.198.155.216)

1. **Docker** e **Docker Compose** (plugin `docker compose` ou binário `docker-compose`)
2. Porta **7391** liberada no firewall (UFW, cloud firewall, etc.)

```bash
# Exemplo Ubuntu — instalar Docker
curl -fsSL https://get.docker.com | sh
systemctl enable --now docker
```

Teste local no servidor (opcional):

```bash
cd /opt/planilha-dashboard
docker compose up -d --build
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:7391
```

## Secrets no GitHub

Em **Settings → Secrets and variables → Actions**, crie:

| Secret | Valor |
|--------|--------|
| `SERVER_HOST` | `143.198.155.216` |
| `SERVER_USER` | `root` |
| `SERVER_PASSWORD` | senha SSH do usuário `root` |

O workflow usa autenticação por **senha**. Para usar **chave SSH** em vez de senha, adicione o secret `SERVER_SSH_KEY` no GitHub e inclua `key: ${{ secrets.SERVER_SSH_KEY }}` nos steps `appleboy/scp-action` e `appleboy/ssh-action` (remova `password` nesse caso).

## Fluxo CI/CD

1. Push na branch `main` → job **Build e lint** (`npm ci`, `build`, `lint` em `app/`)
2. Se passar → job **Deploy**: copia arquivos para `/opt/planilha-dashboard` e executa `docker compose up -d --build`

Pull requests só rodam o job de CI (sem deploy).

## Acesso

Após o deploy: **http://143.198.155.216:7391**
