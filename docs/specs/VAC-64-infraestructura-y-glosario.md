# VAC-64 · Documentar la infraestructura, los reportes y el glosario

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Steven Morales |
| Revisa | Julián Guevara |
| Jira | [VAC-64](https://vacapp-uce.atlassian.net/browse/VAC-64) |
| Pull requests | [74](https://github.com/stevenjm10/VacApp/pull/74) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Que lo escrito coincida con lo que hay en el repositorio y en AWS.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | La página 06 y `docs/infraestructura.md` coinciden con AWS para el modular | Se compararon con `infra/` y el CI. El modular aún no se publica | Pendiente |
| 2 | El glosario tiene los términos nuevos | Se revisó con las pantallas y las rutas del sprint 2 | Cumple |
| 3 | El README y el índice de fichas están completos | Se comparó el índice con los archivos de `docs/specs` | Pendiente |
| 4 | VAC-19 y VAC-26 tienen ficha | Vienen en los PR [69](https://github.com/stevenjm10/VacApp/pull/69) y [77](https://github.com/stevenjm10/VacApp/pull/77) | Cumple |

## Qué cambió

| Pieza | Cambio |
|---|---|
| `README.md` | Ya no promete el peso por foto. Muestra las carpetas del modular |
| `docs/infraestructura.md` | Explica qué cambia con el modular y qué falta publicar |
| `infra/README.md` | Los ambientes se encienden con los archivos de `modular/qa` |
| Página 09 | Términos de análisis, reportes y módulos |
| Páginas 02, 03, 10, 11 y portada | Ya no prometen el peso por foto. RF-12 y RF-17 siguen a VAC-27 y VAC-29 |
| `docs/arquitectura.md` | El diagrama ya no incluye el peso |

## Pendiente

- Publicar el modular en QA y anotar lo que se probó.
- Revisar el índice cuando se integren los pull requests abiertos: cada uno trae su fila.
