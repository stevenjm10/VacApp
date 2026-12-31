#!/bin/bash
# Vive dentro de cada instancia. ambiente.sh lo envía una vez, con IMAGEN, TURNO, BASE_HOST, CLAVE,
# ARCHIVOS, APP_URL y AWS_DEFAULT_REGION al principio, y sin argumentos se instala. Desde ahí un reloj lo ejecuta con
# "actualizar" cada cuatro minutos: si la imagen aprobada cambió, la publica; si no responde, vuelve a la anterior.
set -euo pipefail

if [[ "${1:-}" != actualizar ]]; then
  install -m 755 "$0" /usr/local/bin/vacapp-actualizar
  cat > /etc/systemd/system/vacapp.service <<'FIN'
[Unit]
Description=Publica la version aprobada de VacApp
Wants=network-online.target
After=network-online.target docker.service
[Service]
Type=oneshot
ExecStart=/usr/local/bin/vacapp-actualizar actualizar
FIN
  # Cada instancia tiene su turno, para que no cambien las dos a la vez.
  cat > /etc/systemd/system/vacapp.timer <<FIN
[Unit]
Description=Busca una version nueva de VacApp
[Timer]
OnCalendar=*:$TURNO/4
AccuracySec=1s
[Install]
WantedBy=timers.target
FIN
  cat > /etc/systemd/system/vacapp-avisos.service <<'FIN'
[Unit]
Description=Envía los avisos push de los recordatorios vencidos
[Service]
Type=oneshot
ExecStart=/usr/bin/docker exec --env-file /etc/vacapp.env vacapp python -m app.comun.push_service
FIN
  cat > /etc/systemd/system/vacapp-avisos.timer <<'FIN'
[Unit]
Description=Revisa cada minuto los recordatorios vencidos (VAC-24)
[Timer]
OnCalendar=*:0/1
AccuracySec=1s
[Install]
WantedBy=timers.target
FIN
  systemctl daemon-reload
  systemctl enable vacapp.timer vacapp-avisos.timer
  systemctl restart vacapp.timer vacapp-avisos.timer
  rm -f /etc/vacapp.env # al encender se vuelven a leer las claves, aunque la versión sea la misma
  desde=$(date +%s)
  resultado=0
  systemctl start vacapp.service || resultado=1
  journalctl -u vacapp.service --since "@$desde" --no-pager -o cat | tail -40
  exit $resultado
fi

fallida=/run/vacapp-fallida # se borra al reiniciar: entonces se intenta otra vez

sana() {
  for _ in $(seq 25); do
    curl -fsS -m 2 http://localhost/api/health >/dev/null 2>&1 && return 0
    sleep 2
  done
  return 1
}

volver() {
  docker rm -f vacapp >/dev/null 2>&1 || true
  docker container inspect vacapp-anterior >/dev/null 2>&1 || { echo "No hay versión anterior."; return 0; }
  docker rename vacapp-anterior vacapp
  docker start vacapp >/dev/null
  if sana; then echo "Volvió la versión anterior."; fi
}

for _ in $(seq 60); do docker info >/dev/null 2>&1 && break; sleep 2; done # recién creada, aún instala Docker

docker pull -q "$IMAGEN" >/dev/null
nueva=$(docker image inspect -f '{{.Id}}' "$IMAGEN")
actual=$(docker container inspect -f '{{.Image}}' vacapp 2>/dev/null || true)
[[ "$nueva" = "$actual" && -f /etc/vacapp.env ]] && exit 0
[[ "$nueva" = "$(cat "$fallida" 2>/dev/null || true)" ]] && exit 0

clave=$(aws secretsmanager get-secret-value --secret-id "$CLAVE" --query SecretString --output text)
voz=$(aws ssm get-parameter --name /vacapp/voz --with-decryption --query Parameter.Value --output text) ||
  { voz=""; echo "Sin clave de voz: el dictado no funcionará (infra/README.md)."; }
vapid=$(aws secretsmanager get-secret-value --secret-id /vacapp/vapid --query SecretString --output text 2>/dev/null) ||
  { vapid=""; echo "Sin claves de avisos: las notificaciones push no funcionarán (infra/README.md)."; }
correo=$(aws ssm get-parameter --name /vacapp/correo --with-decryption --query Parameter.Value --output text) ||
  { correo=""; echo "Sin cuenta de correo: no se podrá recuperar la contraseña (infra/README.md)."; }
umask 077
cat > /etc/vacapp.env <<FIN
DATABASE_URL=postgresql://vacapp@$BASE_HOST:5432/vacapp
PGPASSWORD=$clave
JWT_SECRET=$(printf 'sesiones:%s' "$clave" | sha256sum | cut -d' ' -f1)
PGSSLMODE=${PGSSLMODE:-require}
PGTZ=America/Guayaquil
ARCHIVOS_S3=$ARCHIVOS
GROQ_API_KEY=$voz
SMTP_HOST=${correo:+smtp.gmail.com}
SMTP_USER=${correo%% *}
SMTP_PASSWORD=$(cut -s -d' ' -f2- <<< "$correo" | tr -d ' ')
APP_URL=$APP_URL
AWS_DEFAULT_REGION=$AWS_DEFAULT_REGION
AMBIENTE=${IMAGEN##*:}
FIN
if [[ -n "$vapid" ]]; then
  VAPID_PUBLIC_KEY=$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("public",""))' <<<"$vapid")
  VAPID_PRIVATE_KEY=$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("private",""))' <<<"$vapid")
  VAPID_SUBJECT=$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("subject",""))' <<<"$vapid")
  printf 'VAPID_PUBLIC_KEY=%s\nVAPID_PRIVATE_KEY=%s\nVAPID_SUBJECT=%s\n' \
    "$VAPID_PUBLIC_KEY" "$VAPID_PRIVATE_KEY" "$VAPID_SUBJECT" >> /etc/vacapp.env
fi
docker run --rm --env-file /etc/vacapp.env "$nueva" python -m app.database.preparar

if [[ -n "$actual" ]]; then
  docker rm -f vacapp-anterior >/dev/null 2>&1 || true
  docker rename vacapp vacapp-anterior
  docker stop vacapp-anterior >/dev/null
fi
# unless-stopped: vuelve sola al reiniciar el laboratorio, y la anterior sigue detenida.
# Sin permisos de administrador ni escritura en el disco: /tmp es para las fotos mientras se suben.
docker run -d --name vacapp --restart unless-stopped --env-file /etc/vacapp.env -p 80:8000 \
  --read-only --tmpfs /tmp:size=256m --cap-drop ALL --security-opt no-new-privileges --pids-limit 256 --memory 1g \
  "$nueva" >/dev/null
if sana; then
  docker image prune -af >/dev/null
  echo "Publicada $IMAGEN ($nueva)"
else
  echo "La versión nueva no responde:"
  docker logs --tail 30 vacapp 2>&1 || true
  echo "$nueva" > "$fallida"
  volver
  exit 1
fi
