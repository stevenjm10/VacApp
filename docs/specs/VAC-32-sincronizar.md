# VAC-32 · Sincronizar al volver la conexión

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Julián Guevara |
| Revisa | David Chalán |
| Jira | [VAC-32](https://vacapp-uce.atlassian.net/browse/VAC-32) |
| Requisitos | RF-16 |
| Pull requests | [PR 93](https://github.com/stevenjm10/VacApp/pull/93) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Que nada se pierda ni se duplique cuando varias personas trabajan en la misma finca, con o sin señal.
Antes, si dos personas corregían el mismo dato, quedaba el último cambio y nadie se enteraba.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Sube lo pendiente automáticamente | Depende de la cola de VAC-31 ([PR 84](https://github.com/stevenjm10/VacApp/pull/84)) | Falta |
| 2 | Repetir el envío no crea duplicados | Correcciones: `test_correcciones.py`. Bitácoras: depende de VAC-31 | Parcial |
| 3 | Si dos personas cambiaron lo mismo, avisa | `test_correcciones.py`, `Ficha.test.jsx` y dos navegadores a la vez, a 390 y 1440 px | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `visto` en `PATCH /animales/{id}`, `/bitacoras/{id}` y `/tratamientos/{id}` | Lo que decía cada campo al abrirlo, tal como lo dio la API. Es opcional: sin él no se compara |
| Error 412 `DATO_CAMBIADO` | Dice quién cambió lo mismo. No guarda nada |
| «Editar» y «Corregir» en la ficha | Muestran qué dice ahora el dato y dejan decidir |

El detalle de cada campo está en [`openapi.json`](../api/openapi.json).

## Cómo está hecho

- Se compara campo por campo: si una persona cambia el nombre y otra la raza, se guardan los dos.
- La fila queda bloqueada mientras se compara y se guarda, así que dos envíos a la vez no se cruzan.
- Si el dato ya dice lo mismo que se envía, no es un choque: repetir un envío responde bien.
- Al recibir el aviso, la pantalla conserva lo escrito y pone al día lo que la persona no tocó.
- Guardar otra vez deja lo de esa persona. Quién cambió qué queda en la ficha (VAC-33).
- No cambia la base de datos: el nombre sale de la tabla `cambios`.

## Pendiente

- Criterios 1 y 2 completos, cuando VAC-31 esté en `modular/dev`.
- Probar en un teléfono real con QA.

## Fuera de esta tarea

- Corregir registros sin señal: hoy solo se anotan bitácoras nuevas.
- Marcar un recordatorio desde dos teléfonos.
