# VAC-52 · Crear el entorno de QA en AWS

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-52](https://vacapp-uce.atlassian.net/browse/VAC-52) |
| Requisitos | RNF-01, RNF-03 |
| Pull requests | [PR 8](https://github.com/stevenjm10/VacApp/pull/8), [PR 20](https://github.com/stevenjm10/VacApp/pull/20), [PR 22](https://github.com/stevenjm10/VacApp/pull/22), [PR 27](https://github.com/stevenjm10/VacApp/pull/27), [PR 49](https://github.com/stevenjm10/VacApp/pull/49), [PR 59](https://github.com/stevenjm10/VacApp/pull/59) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Tener dónde probar la app como si fuera real, sin gastar crédito cuando nadie la usa.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Se crea desde archivos del repositorio, no a mano | Creado con [ambiente.sh](../../infra/ambiente.sh) desde CloudShell, 23/12/2026 | Cumple |
| 2 | Usa su propia base y sus propias claves | Base RDS propia; la clave la genera Secrets Manager | Cumple |
| 3 | Se puede apagar para no gastar crédito | Apagado en unos 2 minutos; se quitó el balanceador | Cumple |
| 4 | Al volver a encender se conservan los datos y la dirección | Apagar y encender seguido, 23/12/2026 | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| Dirección de QA | https://0jc4t0ez57.execute-api.us-east-1.amazonaws.com. Solo responde con QA encendido |
| `ambiente.sh encender qa` | Crea o enciende todo. La primera vez tarda unos 15 minutos |
| `ambiente.sh apagar qa` | Borra el balanceador y detiene las instancias y la base |

## Cómo está hecho

- [ambiente.yaml](../../infra/ambiente.yaml) describe API Gateway, balanceador, dos instancias, PostgreSQL en RDS y S3.
- A las instancias solo les llega tráfico del balanceador, y al balanceador solo el de API Gateway.
- Con QA encendido pasaron 13 pruebas de punta a punta: crear cuenta, entrar, registrar un animal y guardar y recuperar una foto, entre otras.
- Si QA se está apagando, el script espera antes de encenderlo ([PR 22](https://github.com/stevenjm10/VacApp/pull/22)).

## Seguridad

| Parte | Cómo está protegida |
|---|---|
| Entrada | Solo por HTTPS, con API Gateway. El balanceador está en la red privada: no tiene dirección en internet |
| Instancias | Sin SSH ni puertos abiertos a internet. Disco cifrado, porque ahí quedan las claves que usa la app |
| Contenedor | Sin permisos de administrador, sin escribir en el disco y con límite de memoria y procesos |
| Base de datos | Privada, cifrada y con copias de 7 días. Solo la alcanzan las instancias, con conexión cifrada |
| Fotos y audios | Privados y cifrados. S3 rechaza lo que no llegue por HTTPS |
| Navegador | Cabeceras que obligan a usar HTTPS, impiden meter la app dentro de otra página y bloquean código de otros sitios |
| Claves | En Secrets Manager y Parameter Store, nunca en el repositorio |

Límites conocidos:

- El laboratorio no deja crear permisos propios: las instancias usan `LabInstanceProfile`, que puede más de lo necesario.
- API Gateway limita las consultas en total (50 por segundo), no por persona. Falta bloquear una cuenta tras varias claves
  equivocadas; eso va en la API.

## Pendiente

- Revisar la base hacia el 31/12/2026: AWS la vuelve a encender sola a los siete días.

## Fuera de esta tarea

- Actualizarse sola (VAC-53).
- Producción (VAC-55).
