#!/bin/bash
# Se ejecuta dentro de cada instancia (lo envía ambiente.sh). Recibe por variables:
# ACCION (publicar o volver), IMAGEN, BASE_HOST, CLAVE y AWS_DEFAULT_REGION.
set -euo pipefail

sana() {
  for _ in $(seq 30); do
    curl -fsS -m 3 http://localhost/api/health >/dev/null 2>&1 && return 0
    sleep 2
  done
  return 1
}

volver() {
  docker container inspect vacapp-anterior >/dev/null 2>&1 || { echo "No hay versión anterior."; return 0; }
  docker rm -f vacapp >/dev/null 2>&1 || true
  docker rename vacapp-anterior vacapp
  docker start vacapp >/dev/null
  sana && echo "Volvió la versión anterior."
}

[[ "$ACCION" = volver ]] && { volver; exit; }

for _ in $(seq 60); do docker info >/dev/null 2>&1 && break; sleep 2; done # recién creada, aún instala Docker

clave=$(aws secretsmanager get-secret-value --secret-id "$CLAVE" --query SecretString --output text)
umask 077
cat > /etc/vacapp.env <<FIN
DATABASE_URL=postgresql://vacapp@$BASE_HOST:5432/vacapp
PGPASSWORD=$clave
PGSSLMODE=${PGSSLMODE:-require}
PGTZ=America/Guayaquil
FIN

docker pull -q "$IMAGEN"
docker run --rm --env-file /etc/vacapp.env "$IMAGEN" python -m app.database.preparar

docker rm -f vacapp-anterior >/dev/null 2>&1 || true
if docker container inspect vacapp >/dev/null 2>&1; then
  docker rename vacapp vacapp-anterior
  docker stop vacapp-anterior >/dev/null
fi
# unless-stopped: vuelve sola al reiniciar el laboratorio, y la anterior sigue detenida.
docker run -d --name vacapp --restart unless-stopped --env-file /etc/vacapp.env -p 80:8000 "$IMAGEN" >/dev/null
if sana; then
  docker image prune -af >/dev/null
  echo "Publicada $IMAGEN"
else
  echo "La versión nueva no responde:"
  docker logs --tail 30 vacapp 2>&1 || true
  volver
  exit 1
fi
