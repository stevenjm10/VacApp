# VAC-70 · Ver la bitácora de la finca

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-70](https://vacapp-uce.atlassian.net/browse/VAC-70) |
| Requisitos | RF-05, RNF-09 |
| Pull requests | [PR 67](https://github.com/stevenjm10/VacApp/pull/67) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Lo registrado solo se veía animal por animal. La bitácora lo junta por día para saber qué pasó en toda la finca.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | «Bitácora» está en el menú del teléfono y de la computadora | `Bitacora.test.jsx` y navegador a 320, 375 y 1280 px | Cumple |
| 2 | Muestra los registros por fecha | `Bitacora.test.jsx` | Cumple |
| 3 | Se filtra por animal, tipo y fechas | `Bitacora.test.jsx` | Cumple |
| 4 | Cada registro abre su detalle y lleva a la ficha del animal | `Bitacora.test.jsx` y navegador | Cumple |

## Cómo está hecho

- La pantalla es `Bitacora.jsx`, en `/bitacora`. Usa `GET /reportes`, que ya devuelve novedades y aplicaciones; la API no cambió.
- Al entrar muestra los últimos 30 días.
- Los filtros quedan en la dirección: al volver de una ficha siguen puestos.
- La API cuenta los días en hora UTC. Lo anotado después de las 7 p. m. en Ecuador cae en el día siguiente, así que se pide un día más y se recorta en la pantalla.
- Una aplicación aparece el día en que empezó, no todos los días que dura.
- Una novedad sin animal sale como «Toda la finca».

## Fuera de esta tarea

- Descargar el reporte (VAC-19). Ese reporte necesita el mismo ajuste de hora.
- Corregir un registro: se hace desde la ficha (VAC-69).
