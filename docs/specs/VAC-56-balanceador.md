# VAC-56 · Balanceador de carga y API Gateway

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-56](https://vacapp-uce.atlassian.net/browse/VAC-56) |
| Requisitos | RNF-06 |
| Pull requests | [PR 8](https://github.com/stevenjm10/VacApp/pull/8), [PR 30](https://github.com/stevenjm10/VacApp/pull/30) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Una sola entrada para la web y el celular, y que la app siga funcionando si se cae un servidor.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | El balanceador reparte entre al menos dos instancias | Producción, 24/12/2026: de 100 consultas, una instancia atendió 46 y la otra 54. Están en zonas distintas | Cumple |
| 2 | Si una instancia cae, la app sigue respondiendo | Se apagó una a propósito, primero en QA y después en producción | Cumple, con fallos al principio |
| 3 | API Gateway dirige las llamadas de web y móvil | La dirección HTTPS de cada ambiente sirve la web y la API. Pasaron 13 pruebas de punta a punta en cada uno | Cumple |
| 4 | Primero en QA y después en producción | QA el 23/12/2026 y producción el 24/12/2026 | Cumple |

### Qué pasa al caer una instancia

| Ambiente | Consultas | Fallaron | Cuándo |
|---|---|---|---|
| QA | 111 | 3 | En los primeros 20 segundos |
| Producción | 377 | 21 | En los primeros 25 segundos |

Después no falló ninguna. Al volver a encenderla, la instancia entró sola al reparto en menos de dos minutos.

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| API Gateway | Dirección con HTTPS, una por ambiente |
| Balanceador | Revisa `/api/health` cada 10 segundos y deja de enviar a la instancia que falla dos veces |

## Cómo está hecho

- Todo sale de [ambiente.yaml](../../infra/ambiente.yaml), igual para QA y producción.
- El balanceador cobra aunque el laboratorio esté cerrado; por eso `apagar` lo borra.
- La prueba de producción usó la versión que ya había pasado por QA, no la versión final.

## Pendiente

- Si hace falta cortar menos tiempo al caer una instancia, revisar `/api/health` más seguido.
