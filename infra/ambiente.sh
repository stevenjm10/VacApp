#!/usr/bin/env bash
# Enciende o apaga un ambiente de AWS. Se ejecuta en CloudShell, dentro del laboratorio (infra/README.md).
# Uso: ambiente.sh encender|apagar <qa|produccion>
set -euo pipefail
cd "$(dirname "$0")"
export AWS_DEFAULT_REGION=us-east-1 AWS_PAGER=""
accion=${1:-} ambiente=${2:-}
[[ $ambiente = qa || $ambiente = produccion ]] || { echo "Uso: ambiente.sh encender|apagar qa|produccion"; exit 2; }
imagen="ghcr.io/stevenjm10/vacapp:$ambiente" # la versión aprobada para este ambiente; la marca ci.yml
stack="vacapp-$ambiente"

aws sts get-caller-identity >/dev/null || {
  echo "ERROR: AWS no reconoce la sesión. Inicia el laboratorio y ejecuta esto en CloudShell."
  exit 1
}

salida() {
  aws cloudformation describe-stacks --stack-name "$stack" --output text \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue"
}

estado_base() {
  aws rds describe-db-instances --db-instance-identifier "$(salida BaseId)" --output text \
    --query 'DBInstances[0].DBInstanceStatus'
}

existe() { aws cloudformation describe-stacks --stack-name "$stack" >/dev/null 2>&1; }

case $(aws cloudformation describe-stacks --stack-name "$stack" --query 'Stacks[0].StackStatus' --output text 2>/dev/null || true) in
  *_IN_PROGRESS) echo "AWS todavía está trabajando en $stack. Espera unos minutos y repite."; exit 1 ;;
  ROLLBACK_COMPLETE)
    echo "La primera creación falló. Mira el motivo en CloudFormation → $stack → Events. Para repetirla, borra antes lo que quedó:"
    echo "aws cloudformation delete-stack --stack-name $stack"
    exit 1
    ;;
esac

deteniendo() {
  # shellcheck disable=SC2046 # son dos identificadores separados por un espacio
  aws ec2 describe-instances --instance-ids $(salida Instancias) --filters Name=instance-state-name,Values=stopping \
    --query 'Reservations[].Instances[].InstanceId' --output text
}

despertar() {
  # Lo que todavía se está deteniendo no se puede encender: sin esta espera, encender tras apagar falla.
  while [[ -n "$(deteniendo)" || "$(estado_base)" = stopping ]]; do
    echo "Terminando de apagarse..."
    sleep 20
  done
  # shellcheck disable=SC2046
  aws ec2 start-instances --instance-ids $(salida Instancias) >/dev/null
  if [[ "$(estado_base)" = stopped ]]; then
    aws rds start-db-instance --db-instance-identifier "$(salida BaseId)" >/dev/null
  fi
  aws rds wait db-instance-available --db-instance-identifier "$(salida BaseId)"
}

plantilla() { # $1: si o no
  local vpc subredes
  vpc=$(aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)
  # shellcheck disable=SC2016 # las comillas invertidas son de la consulta, no del shell
  subredes=$(aws ec2 describe-subnets --output text --query 'join(`,`, sort_by(Subnets,&AvailabilityZone)[].SubnetId)' \
    --filters "Name=vpc-id,Values=$vpc" Name=default-for-az,Values=true Name=availability-zone,Values=us-east-1a,us-east-1b)
  aws cloudformation deploy --stack-name "$stack" --template-file ambiente.yaml --no-fail-on-empty-changeset \
    --parameter-overrides "Ambiente=$ambiente" "Encendido=$1" "Vpc=$vpc" "Subredes=$subredes"
}

instalar() { # $1: instancia, $2: minuto en que le toca buscar versiones
  local id estado parametros
  for _ in $(seq 60); do
    [[ "$(aws ssm describe-instance-information --filters "Key=InstanceIds,Values=$1" --output text \
      --query 'InstanceInformationList[0].PingStatus')" = Online ]] && break
    sleep 5
  done
  parametros=$({
    printf 'export IMAGEN=%q TURNO=%q BASE_HOST=%q CLAVE=%q ARCHIVOS=%q APP_URL=%q AWS_DEFAULT_REGION=%q\n' \
      "$imagen" "$2" "$(salida BaseHost)" "$(salida Clave)" "$(salida Archivos)" "$(salida Url)" "$AWS_DEFAULT_REGION"
    cat en-instancia.sh
  } | jq -Rs '{commands: [("#!/bin/bash\n" + .)]}') || return 1
  id=$(aws ssm send-command --instance-ids "$1" --document-name AWS-RunShellScript \
    --parameters "$parametros" --query Command.CommandId --output text) || return 1
  for _ in $(seq 120); do
    sleep 5
    estado=$(aws ssm get-command-invocation --command-id "$id" --instance-id "$1" --query Status --output text 2>/dev/null || true)
    case $estado in Success | Failed | Cancelled | TimedOut) break ;; esac
  done
  aws ssm get-command-invocation --command-id "$id" --instance-id "$1" --output text \
    --query '[StandardOutputContent, StandardErrorContent]'
  [[ "$estado" = Success ]]
}

case $accion in
  encender)
    if existe; then despertar; fi
    plantilla si
    turno=0
    for i in $(salida Instancias); do
      echo "Preparando $i"
      instalar "$i" "$turno" || { echo "ERROR: $i no pudo publicar la versión aprobada. El detalle está arriba."; exit 1; }
      turno=$((turno + 2))
    done
    url=$(salida Url)
    curl -fsS --retry 30 --retry-all-errors --retry-delay 4 "$url/api/health"
    echo
    echo "VacApp ($ambiente): $url"
    ;;
  apagar)
    plantilla no
    # shellcheck disable=SC2046
    aws ec2 stop-instances --instance-ids $(salida Instancias) >/dev/null
    if [[ "$(estado_base)" = available ]]; then
      aws rds stop-db-instance --db-instance-identifier "$(salida BaseId)" >/dev/null
    fi
    echo "$ambiente apagado. Los datos se conservan."
    ;;
  *) echo "Acción desconocida: $accion"; exit 2 ;;
esac
