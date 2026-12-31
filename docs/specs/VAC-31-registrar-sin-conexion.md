# VAC-31 · Registrar sin conexión

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Isis Altamirano |
| Revisa | Julián Guevara |
| Jira | [VAC-31](https://vacapp-uce.atlassian.net/browse/VAC-31) |
| Requisitos | RF-16 |
| Pull requests | [PR 84](https://github.com/stevenjm10/VacApp/pull/84) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Trabajar en el campo sin señal: abrir la app con los animales ya descargados, anotar la bitácora con
fotos en el teléfono y subir todo al volver la conexión sin perder ni duplicar registros.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | La app abre y muestra los animales ya descargados | `useAnimales` y `Inventario` leen la caché de `offline.js` cuando `/api/animales` falla; `SinConexion.test.jsx` | Cumple |
| 2 | La bitácora y sus fotos se guardan en el teléfono | `offline.js` guarda las entradas y las fotos como datos en IndexedDB (o localStorage si no hay IndexedDB); si el teléfono no puede guardar, avisa y conserva lo escrito; `SinConexion.test.jsx` | Cumple |
| 3 | Se ve qué falta por subir | Pantalla `/sin-conexion` («Por subir» en el menú, con contador) lista cada pendiente, el número de fotos y el error si la subida falló; `SinConexion.test.jsx` | Cumple |
| 4 | Sin perder ni trabar registros, y sin duplicar fotos | `cambiarPendientes` lee y escribe en una sola transacción de IndexedDB para no pisar notas escritas mientras se sube; cada pendiente y cada foto llevan su clave estable; reintenta las que quedaron a medias al cerrar la app; `SinConexion.test.jsx` | Cumple |
| 5 | Cada persona ve y sube solo lo suyo | Cada pendiente guarda `usuario_id`; la lista, el contador «Por subir» y `subirTodo` filtran por la sesión; `salir()` borra los animales guardados; `SinConexion.test.jsx` y `App.test.jsx` | Cumple |
| 6 | La app abre sin señal | `sw.js` (de VAC-24) guarda la página y los archivos de la app; para abrir páginas pide primero la red y usa la guardada solo si falla; `main.jsx` registra el service worker en producción | Cumple |
| 7 | Fotos y menú en teléfonos angostos | `elegirFotos` rechaza fotos de más de 8 MB antes de guardarlas (con su prueba); `.navegacion` cabe a 360 px con seis destinos | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `offline.js` | Caché de `animales` y cola `pendientes` en IndexedDB con respaldo en localStorage; `cambiarPendientes` transaccional; `leerFoto` y `fotoDeDatos` |
| `/sin-conexion` | Formulario de bitácora sin señal, lista de pendientes y botones «Subir ahora» / «Subir todo» |
| `sincronizar.js` | Sube las fotos a `POST /api/archivos` y la bitácora a `POST /api/bitacoras` con la misma `clave_idempotencia`; al volver `online` intenta subir todo |
| Navegacion | Enlace «Por subir» con contador de pendientes |

## Cómo está hecho

- Se trabaja desde `modular/dev`.
- Cada bitácora lleva una `clave_idempotencia` creada en el teléfono y cada foto otra clave propia:
  reintentar tras un fallo no duplica ni el registro ni las fotos en la API.
- La subida es de una en una: si una falla, las demás se intentan igual y la fallida queda en la lista con
  el mensaje de error para volver a intentarla. El estado «subiendo» solo se considera en curso mientras la
  app está abierta, así que si se cierra a medias el registro se puede reintentar al volver.
- `useAnimales()` devuelve los animales como objeto por id; `SinConexion` recibe ese objeto y el `usuario_id`
  de la sesión.
- Al subir con éxito se descarta la entrada local y se avisa con el evento `pendientes-cambiados`.
- Las fotos se limitan a 3 por registro y a 8 MB cada una, igual que en el dictado, y se guardan como datos
  para que sobrevivan a recargar la página.
- Si el teléfono no puede escribir en el almacenamiento, `cambiarPendientes` falla y el formulario avisa sin
  vaciar lo escrito.

## Pendiente

- Probar en un teléfono real con modo avión y con el service worker de VAC-24 publicado en QA.
- Ampliar la cola a dictados y tratamientos si el equipo lo pide (hoy cubre bitácora y fotos, que es lo que
  pide VAC-31).

## Fuera de esta tarea

- Notificaciones push (VAC-24).
- Fichas de arquitecturas y diagramas (VAC-36, VAC-62), en espera de que terminen los demás.
