#!/usr/bin/env bash
# Revisa el camino de las ramas y la clave de Jira de un pull request.
# Uso: revisar-pr.sh <rama de origen> <rama de destino> <título>   |   revisar-pr.sh --probar

revisar() {
  local origen=$1 destino=$2 titulo=$3 arquitectura=${2%/*}
  case $destino in
    */main) [[ $origen == "$arquitectura/qa" ]] || { echo "A $destino solo se llega desde $arquitectura/qa."; return 1; } ;;
    */qa) [[ $origen == "$arquitectura/dev" ]] || { echo "A $destino solo se llega desde $arquitectura/dev."; return 1; } ;;
    */dev)
      [[ $origen == dependabot/* ]] && return 0 # actualizaciones automáticas, sin clave de Jira
      [[ $origen == */main && $origen != "$arquitectura/main" ]] && return 0 # empieza la siguiente arquitectura
      [[ $origen =~ ^feature/(VAC-[0-9]+)-[a-z0-9-]+$ ]] ||
        { echo "La rama «$origen» debe llamarse como feature/VAC-12-qr-arete."; return 1; }
      local clave=${BASH_REMATCH[1]}
      [[ $titulo =~ (^|[^A-Za-z0-9])$clave([^0-9]|$) ]] ||
        { echo "El título debe llevar la clave de la rama, por ejemplo: feat($clave): qué cambia."; return 1; }
      ;;
  esac
}

probar() {
  local fallos=0
  pasa() { revisar "$@" >/dev/null || { echo "Debía pasar: $*"; fallos=1; }; }
  falla() { ! revisar "$@" >/dev/null || { echo "Debía fallar: $*"; fallos=1; }; }
  pasa feature/VAC-12-qr-arete monolito/dev 'feat(VAC-12): generar el QR'
  pasa feature/VAC-45-46-diagramas monolito/dev 'docs(VAC-45, VAC-46): diagramas'
  pasa monolito/main modular/dev 'Empezar el modular'
  pasa modular/main hexagonal/dev 'Empezar el hexagonal'
  pasa dependabot/npm/monolito/front/vite-9 monolito/dev 'Bump vite'
  pasa monolito/dev monolito/qa 'Pasar a pruebas'
  pasa monolito/qa monolito/main 'Publicar'
  falla feature/qr-arete monolito/dev 'feat(VAC-12): generar el QR'
  falla feature/VAC-12-qr-arete monolito/dev 'generar el QR'
  falla feature/VAC-1-cuenta monolito/dev 'feat(VAC-12): generar el QR'
  falla feature/VAC-12-qr-arete monolito/qa 'feat(VAC-12): generar el QR'
  falla dependabot/npm/monolito/front/vite-9 monolito/main 'Bump vite'
  falla monolito/dev monolito/main 'Publicar'
  falla modular/dev monolito/qa 'Pasar a pruebas'
  return $fallos
}

if [[ $1 == --probar ]]; then probar; else revisar "$@"; fi
