#!/usr/bin/env bash
# Enciende, publica o apaga un ambiente de AWS. Lo ejecuta .github/workflows/aws.yml.
# Uso: ambiente.sh encender|publicar <qa|produccion> <imagen>
#      ambiente.sh apagar <qa|produccion>
set -euo pipefail
cd "$(dirname "$0")"
export AWS_DEFAULT_REGION=us-east-1 AWS_PAGER=""
accion=$1 ambiente=$2 imagen=${3:-}
stack="vacapp-$ambiente"

aws sts get-caller-identity >/dev/null || {
  echo "::error::AWS no aceptó las credenciales. Vencen con cada sesión: inicia el laboratorio y copia las nuevas en GitHub (infra/README.md)."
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

despertar() {
  # shellcheck disable=SC2046 # son dos identificadores separados por un espacio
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

en_instancia() { # $1: instancia, $2: publicar o volver
  local id estado parametros
  for _ in $(seq 60); do
    [[ "$(aws ssm describe-instance-information --filters "Key=InstanceIds,Values=$1" --output text \
      --query 'InstanceInformationList[0].PingStatus')" = Online ]] && break
    sleep 5
  done
  parametros=$({
    printf 'export ACCION=%q IMAGEN=%q BASE_HOST=%q CLAVE=%q AWS_DEFAULT_REGION=%q\n' \
      "$2" "$imagen" "$(salida BaseHost)" "$(salida Clave)" "$AWS_DEFAULT_REGION"
    cat en-instancia.sh
  } | jq -Rs '{commands: [("#!/bin/bash\n" + .)]}')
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

publicar() {
  local url listas=() i j
  # De una en una: mientras cambia una, responde la otra.
  for i in $(salida Instancias); do
    echo "Publicando en $i"
    if ! en_instancia "$i" publicar; then
      for j in "${listas[@]}"; do en_instancia "$j" volver; done
      echo "::error::La versión nueva falló. Si había una anterior, sigue publicada."
      exit 1
    fi
    listas+=("$i")
  done
  url=$(salida Url)
  curl -fsS --retry 30 --retry-all-errors --retry-delay 4 "$url/api/health"
  echo
  echo "VacApp ($ambiente): $url" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
}

case $accion in
  encender)
    if existe; then despertar; fi
    plantilla si
    publicar
    ;;
  publicar)
    existe || { echo "::error::El ambiente no existe. Ejecuta primero la acción encender."; exit 1; }
    publicar
    ;;
  apagar)
    plantilla no
    # shellcheck disable=SC2046
    aws ec2 stop-instances --instance-ids $(salida Instancias) >/dev/null
    if [[ "$(estado_base)" = available ]]; then
      aws rds stop-db-instance --db-instance-identifier "$(salida BaseId)" >/dev/null
    fi
    echo "$ambiente apagado. Los datos se conservan." | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
    ;;
  *) echo "Acción desconocida: $accion"; exit 2 ;;
esac
