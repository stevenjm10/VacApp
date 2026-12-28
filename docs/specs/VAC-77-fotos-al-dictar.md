# VAC-77 · Agregar fotos al dictar una novedad

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-77](https://vacapp-uce.atlassian.net/browse/VAC-77) |
| Requisitos | RF-05, RF-07, RN-05 |
| Pull requests | [68](https://github.com/stevenjm10/VacApp/pull/68) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Que la bitácora guarde lo dictado y también lo que se ve.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Al revisar el dictado se pueden agregar hasta 3 fotos por animal | `Dictar.test.jsx` y navegador | Cumple |
| 2 | Las fotos son opcionales y se guardan con la novedad | `Dictar.test.jsx` y navegador: la novedad guarda sus 2 fotos | Cumple |
| 3 | Si el animal está identificado, se ofrece analizarlas | Necesita la pantalla de análisis (VAC-75) | Pendiente |

## Cómo está hecho

- Se pueden elegir varias fotos a la vez. Se ven en miniatura y se quitan con un toque.
- El límite suma todas las novedades del mismo animal en ese dictado.
- Mientras una foto sube no se puede guardar, para no perderla.
- La API no cambió: las fotos van a `POST /archivos` y su identificador viaja con el registro.

## Pendiente

- Ofrecer el análisis de las fotos. Se agrega con VAC-75, que crea esa pantalla.
