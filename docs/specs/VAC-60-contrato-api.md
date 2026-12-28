# VAC-60 · Contrato de la API entre el back y el front

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | Isis Altamirano |
| Jira | [VAC-60](https://vacapp-uce.atlassian.net/browse/VAC-60) |
| Requisitos | — |
| Pull requests | [PR 15](https://github.com/stevenjm10/VacApp/pull/15) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Que la API y la web trabajen con las mismas rutas y los mismos datos.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Dice qué recibe y qué devuelve cada ruta, y qué errores puede dar | [openapi.json](../api/openapi.json) | Cumple |
| 2 | Todos los errores tienen el mismo formato | Pruebas en [test_contrato.py](../../monolito/back/tests/test_contrato.py) | Cumple |
| 3 | El CI falla si la API cambia y el contrato no | La misma prueba compara el archivo con el código | Cumple |
| 4 | El README explica cómo actualizarlo | Sección «Cambiar una ruta de la API» | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| Error | `{"codigo": "NO_ENCONTRADO", "mensaje": "Animal no encontrado", "campo": null}` |
| `codigo` | Para que el programa decida qué hacer |
| `mensaje` | Se puede mostrar a la persona |
| `campo` | Solo cuando el problema es un campo concreto |

## Cómo está hecho

- El contrato sale del código: no se edita a mano.
- Se genera con `docker compose exec back python -m app.contrato`, en `monolito`.
- Se lee mejor en http://localhost:8000/docs.
