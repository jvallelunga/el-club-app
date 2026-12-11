#!/usr/bin/env bash
# Aplica en el Supabase de DESARROLLO (el-club-app-desarrollo) las migraciones
# de supabase/migrations/ que todavía no se aplicaron, en orden, y las anota en
# interno.migracion_aplicada. Producción nunca: el ref está fijo.
#
# Uso (desde la raíz del repo):
#   bash scripts/aplicar-migraciones-desarrollo.sh                    # aplica las pendientes
#   bash scripts/aplicar-migraciones-desarrollo.sh --pendientes       # solo las lista
#   bash scripts/aplicar-migraciones-desarrollo.sh --marcar-aplicadas # anota todas sin correrlas
#
# Token: SUPABASE_ACCESS_TOKEN (token personal de Supabase). En el CI sale del
# secreto del repo. En una sesión de Claude en la nube lo pone el proxy de red y
# la variable puede quedar vacía.

set -euo pipefail

REF="paacpcdurdcmbamdhcmt"
MGMT="https://api.supabase.com/v1/projects/${REF}"
API="${MGMT}/database/query"
DIR="supabase/migrations"
DASHBOARD="https://supabase.com/dashboard/project/${REF}"

modo="aplicar"
case "${1:-}" in
  "") ;;
  --pendientes) modo="listar" ;;
  --marcar-aplicadas) modo="marcar" ;;
  *) echo "Opción desconocida: $1" >&2; exit 2 ;;
esac

if [ -n "${GITHUB_ACTIONS:-}" ] && [ -z "${SUPABASE_ACCESS_TOKEN:-}" ]; then
  echo "Falta el secreto SUPABASE_ACCESS_TOKEN en GitHub (Settings → Secrets and variables → Actions)." >&2
  exit 1
fi
# Sin variable, el proxy de la sesión reemplaza este valor por el token guardado.
TOKEN="${SUPABASE_ACCESS_TOKEN:-proxy-injected}"

# GET/POST a la Management API. Imprime el body en stdout si el HTTP es 2xx;
# si no, deja status + body en stderr y sale 1 (sin tragar el cuerpo).
mgmt() {
  local method="$1" url="$2"
  local tmp http body
  tmp="$(mktemp)"
  if [ "$method" = POST ] && [ "${3:-}" = "--json-stdin" ]; then
    http="$(curl -sS -o "$tmp" -w '%{http_code}' -X POST "$url" \
      -H "Authorization: Bearer ${TOKEN}" \
      -H "Content-Type: application/json" \
      --data-binary @-)" || true
  else
    http="$(curl -sS -o "$tmp" -w '%{http_code}' -X "$method" "$url" \
      -H "Authorization: Bearer ${TOKEN}")" || true
  fi
  body="$(cat "$tmp")"
  rm -f "$tmp"
  case "$http" in
    2??) printf '%s' "$body" ;;
    *)
      echo "Management API ${method} ${url} → HTTP ${http}" >&2
      if [ -n "$body" ]; then
        echo "$body" >&2
      fi
      return 1
      ;;
  esac
}

aviso_pausado() {
  local status="${1:-desconocido}"
  cat >&2 <<EOF
El proyecto de desarrollo (${REF}) no está activo (status=${status}).
En el plan free Supabase lo pausa por inactividad: database/query responde 400 y el host ${REF}.supabase.co puede no resolver.
Restaurar: ${DASHBOARD} → Resume / Restore project
(o POST ${MGMT}/restore con el mismo token).
Después reintentá este script o el workflow «Migraciones en desarrollo».
EOF
}

# ACTIVE_HEALTHY = listo. INACTIVE = pausado. Solo afirmamos pause con status del GET.
asegurar_proyecto_activo() {
  local err info status
  err="$(mktemp)"
  if info="$(mgmt GET "$MGMT" 2>"$err")"; then
    rm -f "$err"
    status="$(jq -r '.status // empty' <<<"$info")"
    case "$status" in
      ACTIVE_HEALTHY) return 0 ;;
      INACTIVE|PAUSING|PAUSE_FAILED)
        aviso_pausado "$status"
        exit 1
        ;;
      COMING_UP|RESTORING|RESTARTING|ACTIVE_UNHEALTHY)
        echo "El proyecto de desarrollo está en ${status}; esperá a ACTIVE_HEALTHY y reintentá. Dashboard: ${DASHBOARD}" >&2
        exit 1
        ;;
      "")
        echo "GET proyecto sin campo status: ${info}" >&2
        exit 1
        ;;
      *)
        echo "Status inesperado del proyecto de desarrollo: ${status}. Dashboard: ${DASHBOARD}" >&2
        exit 1
        ;;
    esac
  fi
  # Falló el GET: el token de Actions a menudo puede database/query pero no
  # project_admin_read. Avisamos y seguimos; si el proyecto está pausado,
  # database/query fallará después con un error más claro.
  cat "$err" >&2 || true
  rm -f "$err"
  cat >&2 <<EOF
No se pudo verificar el status del proyecto (seguimos con database/query).
Si el apply falla: token (SUPABASE_ACCESS_TOKEN) o proyecto pausado → ${DASHBOARD}.
EOF
}

consulta() {
  jq -n --arg q "$1" '{query: $q}' | mgmt POST "$API" --json-stdin
}

asegurar_proyecto_activo

consulta "create table if not exists interno.migracion_aplicada (
  nombre text primary key,
  aplicada_en timestamptz not null default now()
);
comment on table interno.migracion_aplicada is
  'Migraciones de supabase/migrations/ ya aplicadas en este proyecto. La escribe scripts/aplicar-migraciones-desarrollo.sh.';
revoke all on table interno.migracion_aplicada from public, anon, authenticated;" >/dev/null

aplicadas="$(consulta "select nombre from interno.migracion_aplicada" | jq -r '.[].nombre')"

pendientes=0
for archivo in $(ls "$DIR"/*.sql | sort); do
  nombre="$(basename "$archivo" .sql)"
  if ! [[ "$nombre" =~ ^[0-9]{14}_[a-z0-9_]+$ ]]; then
    echo "Nombre de migración inesperado: ${nombre}" >&2
    exit 1
  fi
  if grep -qxF "$nombre" <<<"$aplicadas"; then
    continue
  fi
  pendientes=$((pendientes + 1))
  case "$modo" in
    listar)
      echo "pendiente: ${nombre}"
      ;;
    marcar)
      consulta "insert into interno.migracion_aplicada (nombre) values ('${nombre}') on conflict do nothing" >/dev/null
      echo "marcada: ${nombre}"
      ;;
    aplicar)
      echo "aplicando: ${nombre}"
      if ! consulta "$(cat "$archivo")" >/dev/null; then
        echo "Falló ${nombre}: no se aplicaron las siguientes." >&2
        exit 1
      fi
      consulta "insert into interno.migracion_aplicada (nombre) values ('${nombre}') on conflict do nothing" >/dev/null
      ;;
  esac
done

echo "Listo (${modo}): ${pendientes} migración(es) pendiente(s) al empezar."
