# VAC-32 · Sincronizar al volver la conexión

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Julián Guevara |
| Revisa | David Chalán |
| Jira | [VAC-32](https://vacapp-uce.atlassian.net/browse/VAC-32) |
| Requisitos | RF-16 |
| Pull requests | [PR 93](https://github.com/stevenjm10/VacApp/pull/93), [PR 104](https://github.com/stevenjm10/VacApp/pull/104) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Que nada se pierda ni se duplique cuando varias personas trabajan en la misma finca, con o sin señal.
Antes, si dos personas corregían el mismo dato, quedaba el último cambio y nadie se enteraba.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Sube lo pendiente automáticamente | `sincronizar.test.jsx`, `App.test.jsx` y el recorrido `sinconexion.e2e.js` contra la app publicada: abre y anota sin señal, y al volver sube sola | Cumple |
| 2 | Repetir el envío no crea duplicados | Correcciones: `test_correcciones.py`. Bitácoras: `sinconexion.e2e.js` pierde la respuesta después de que el servidor guardó, repite y queda una. Con dos pestañas a la vez, también | Cumple |
| 3 | Si dos personas cambiaron lo mismo, avisa | `test_correcciones.py`, `Ficha.test.jsx` y dos navegadores a la vez, a 390 y 1440 px | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `visto` en `PATCH /animales/{id}`, `/bitacoras/{id}` y `/tratamientos/{id}` | Lo que decía cada campo al abrirlo, tal como lo dio la API. Es opcional: sin él no se compara |
| Error 412 `DATO_CAMBIADO` | Dice quién cambió lo mismo. No guarda nada |
| «Editar» y «Corregir» en la ficha | Muestran qué dice ahora el dato y dejan decidir |
| `subirSola` en `sincronizar.js` | Sube la cola de VAC-31 sin que nadie toque nada |

El detalle de cada campo está en [`openapi.json`](../api/openapi.json).

## Cómo está hecho

**Lo pendiente**

- Se intenta al entrar, al guardar, al volver la señal, al volver a la app y cada minuto. El minuto hace falta: con
  señal débil el teléfono cree que hay internet y no avisa cuándo se compone.
- Cada bitácora sube solo con la sesión de quien la escribió. Antes, si Ana salía a media subida y entraba Luis, lo que
  faltaba de Ana quedaba registrado por Luis. Ahora espera a que Ana vuelva a entrar.
- Al reintentar sigue desde la foto que falta.
- Lo que el servidor rechazó no se repite solo: queda en «Por subir» con el motivo, y se puede intentar con el botón.

**Los cambios cruzados**

- Se compara campo por campo: si una persona cambia el nombre y otra la raza, se guardan los dos.
- La fila queda bloqueada mientras se compara y se guarda, así que dos envíos a la vez no se cruzan.
- Si el dato ya dice lo mismo que se envía, no es un choque: repetir un envío responde bien.
- Al recibir el aviso, la pantalla conserva lo escrito y pone al día lo que la persona no tocó.
- Guardar otra vez deja lo de esa persona. Quién cambió qué queda en la ficha (VAC-33).
- No cambia la base de datos: el nombre sale de la tabla `cambios`.

## Pendiente

- Probar en un teléfono real con QA: modo avión y señal débil. Solo se usó Chromium.
- Dejar borrar una bitácora que el servidor rechazó: hoy se queda en «Por subir». Hace falta decidir el botón.

## Fuera de esta tarea

- Subir con la app cerrada: se sube al abrirla.
- Corregir registros sin señal: hoy solo se anotan bitácoras nuevas.
- Marcar un recordatorio desde dos teléfonos.
