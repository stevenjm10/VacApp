#!/usr/bin/env bash
# Espera a que las instancias se actualicen solas y comprueba qué versión responde. Lo ejecuta ci.yml.
# Uso: comprobar.sh <dirección del ambiente> <versión>
set -euo pipefail
url=${1:-} version=$2
resumen() { # avisa en la ejecución y lo deja en el resumen, sin la marca ::error::
  echo "$*"
  echo "${*#::*::}" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
}

if [[ -z "$url" ]]; then
  resumen "::warning::Versión aprobada, sin comprobar: falta la variable URL en el entorno de GitHub (infra/README.md)."
  exit 0
fi
seguidas=0 respondio=no
for intento in $(seq 60); do
  publicada=$(curl -fsS -m 5 "$url/version.txt" 2>/dev/null) || publicada=""
  if [[ -n "$publicada" ]]; then respondio=si; fi
  if [[ "$publicada" = "$version" ]]; then
    # Detrás hay dos instancias: varias respuestas seguidas indican que cambiaron las dos.
    seguidas=$((seguidas + 1))
    if ((seguidas == 6)); then
      resumen "Publicado: $url"
      exit 0
    fi
    sleep 1
    continue
  fi
  seguidas=0
  if [[ $respondio = no ]] && ((intento >= 12)); then
    resumen "::warning::El ambiente está apagado. La versión se instalará sola al encenderlo."
    exit 0
  fi
  sleep 10
done
resumen "::error::Sigue respondiendo otra versión. Si la nueva falló, las instancias volvieron a la anterior."
exit 1
