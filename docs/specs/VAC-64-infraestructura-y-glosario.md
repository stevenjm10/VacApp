# VAC-64 · Documentar la infraestructura, los reportes y el glosario

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | Julián Guevara |
| Jira | [VAC-64](https://vacapp-uce.atlassian.net/browse/VAC-64) |
| Pull requests | [74](https://github.com/stevenjm10/VacApp/pull/74), [114](https://github.com/stevenjm10/VacApp/pull/114) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Que lo escrito coincida con lo que hay en el repositorio y en AWS.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | La página 06 y `docs/infraestructura.md` coinciden con AWS para el modular | Se compararon con `infra/` y el CI, y el modular se publicó en QA y en producción | Cumple |
| 2 | El glosario tiene los términos nuevos | Se revisó con las pantallas y las rutas del sprint 2 | Cumple |
| 3 | El README y el índice de fichas están completos | Se comparó el índice con los archivos de `docs/specs`, con las páginas de Confluence y con Jira | Cumple. Faltan las fichas de VAC-61 y VAC-80, de David; la de VAC-62 viene en el PR [108](https://github.com/stevenjm10/VacApp/pull/108) |
| 4 | VAC-19 y VAC-26 tienen ficha | Vienen en los PR [69](https://github.com/stevenjm10/VacApp/pull/69) y [77](https://github.com/stevenjm10/VacApp/pull/77) | Cumple |

## Qué cambió

| Pieza | Cambio |
|---|---|
| `README.md` | Ya no promete el peso por foto. Muestra las carpetas del modular |
| `docs/infraestructura.md` | Explica qué cambia con el modular y desde cuándo está en cada ambiente |
| Fichas | Su estado es el mismo que en Jira |
| `infra/README.md` | Los ambientes se encienden con los archivos de `modular/qa` |
| Página 09 | Términos de análisis, reportes y módulos |
| Páginas 02, 03, 10, 11 y portada | Ya no prometen el peso por foto. RF-12 y RF-17 siguen a VAC-27 y VAC-29 |
| `docs/arquitectura.md` | El diagrama ya no incluye el peso |

## Lo que se probó en QA

El 31 de diciembre de 2026 se integró el PR [97](https://github.com/stevenjm10/VacApp/pull/97) y, al encender QA, las dos instancias pasaron del monolito al modular.

- Las 14 pruebas de punta a punta pasaron contra QA, en tamaño de teléfono y de computadora.
- Un audio real se transcribió en 1 s y se interpretó en 1,9 s.
- La carga está en [VAC-50](VAC-50-prueba-de-carga.md) y el análisis de fotos en [VAC-74](VAC-74-analizar-fotos.md).

## Pendiente

- La clave del correo está en [VAC-84](https://vacapp-uce.atlassian.net/browse/VAC-84) y las de los avisos en [VAC-24](VAC-24-notificaciones-push.md).
