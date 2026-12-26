# Variables Vercel · Academia + FestCup

Proyecto: `acctkd-administracion-an52` · dominio `festcup2026.com`.

En **Vercel → Settings → Environment Variables**, copia desde `.env.local` (Production y Preview):

| Variable | Uso |
|----------|-----|
| `NEXT_PUBLIC_SUPABASE_URL` | Cliente Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Lecturas RLS en navegador |
| `SUPABASE_SERVICE_ROLE_KEY` | APIs servidor (fotos, apoderado, auditoría) |
| `SESSION_SECRET` | Tokens admin y portal apoderados |
| `CRON_SECRET` | Cron backup |
| `ACCTKD_OPS_KEY` | Scripts ops (opcional) |

Sincronizar desde terminal (no sube valores al chat):

```bash
node scripts/vercel-env-push-hint.mjs
```

Tras cambiar variables: **Deployments → Redeploy** sin caché de build.

Si la web muestra “Supabase no configurado”, el build embebió anon vacía: redeploy con las claves arriba.