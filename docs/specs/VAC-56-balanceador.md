# VAC-56 · Balanceador de carga y API Gateway

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-56](https://vacapp-uce.atlassian.net/browse/VAC-56) |
| Requisitos | RNF-06 |
| Pull requests | [PR 8](https://github.com/stevenjm10/VacApp/pull/8) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Una sola entrada para la web y el celular, y que la app siga funcionando si se cae un servidor.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | El balanceador reparte entre al menos dos instancias | Dos instancias EC2 en zonas distintas | Cumple en QA |
| 2 | Si una instancia cae, la app sigue respondiendo | Se apagó una a propósito, 23/12/2026: fallaron 3 de 111 consultas en los primeros 20 segundos y después ninguna | Cumple en QA |
| 3 | API Gateway dirige las llamadas de web y móvil | La dirección HTTPS de QA sirve la web y la API | Cumple en QA |
| 4 | Primero en QA y después en producción | Repetir la prueba en producción | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| API Gateway | Dirección con HTTPS |
| Balanceador | Revisa `/api/health` cada 10 segundos y deja de enviar a la instancia que falla dos veces |

## Cómo está hecho

- Todo sale de [ambiente.yaml](../../infra/ambiente.yaml).
- El balanceador cobra aunque el laboratorio esté cerrado; por eso `apagar` lo borra.

## Pendiente

- Repetirlo en producción cuando exista (VAC-55).
