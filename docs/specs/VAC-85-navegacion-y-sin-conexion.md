# VAC-85 · Usar la app con el servidor apagado y simplificar el menú

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-85](https://vacapp-uce.atlassian.net/browse/VAC-85) |
| Requisitos | RF-16 |
| Pull requests | [113](https://github.com/stevenjm10/VacApp/pull/113) |

## Para qué

Con AWS apagado, la app mostraba `{"message":"Internal Server Error"}` en lugar de abrir: API Gateway contesta un
500 y la app lo tomaba por una respuesta válida. Ahora se trata como falta de conexión: se ve lo último descargado y lo
que se registra espera en el teléfono. Además el menú del teléfono baja de seis a cuatro opciones y hay una pantalla Cuenta.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Con el servidor apagado la app abre y muestra lo descargado | `sinconexion.e2e.js`: todas las respuestas son el 500 de API Gateway | Cumple en navegador. Falta en un teléfono real |
| 2 | Registrar un animal, completar un recordatorio y anotar lo aplicado quedan por subir, y suben solos al volver | `App.test.jsx`, `sincronizar.test.jsx` y `sinconexion.e2e.js` | Cumple |
| 3 | Sin conexión se escanea un QR, se abre la ficha y se graba para ese animal, aunque nunca se haya abierto | `qr.e2e.js`, con la cámara y el micrófono simulados; `Dictar.test.jsx` | Cumple en navegador. Falta en un teléfono real |
| 4 | La grabación no se guarda en la finca sin revisarla (RN-08) | `Dictar.test.jsx` y `qr.e2e.js` | Cumple |
| 5 | El menú del teléfono tiene Inicio, Bitácora, Recordatorios y Cuenta; Inicio suma Animales | Navegador a 320, 390 y 1280 px | Cumple |
| 6 | Cerrar sesión se encuentra en Cuenta y pide confirmar | `App.test.jsx` y `acceso.e2e.js` | Cumple |
| 7 | El botón de fotos y los desplegables tienen el estilo de la app | Navegador, con ratón y teclado | Cumple en Chrome. Donde no se admite, el desplegable es el del sistema |

## Qué ve el resto del sistema

No cambia la API.

| Pieza | Qué ofrece |
|---|---|
| `sinConexion` en los errores de `pedir` | También es verdadero con un 5xx sin `mensaje`: no contestó la API sino lo que está delante. Un fallo propio de la API sí lleva `mensaje`, salvo que no responda la base |
| `pedir(…, 'GET')` | Guarda la última respuesta y la devuelve sin conexión |
| `pedirODejar` | Envía un registro o lo deja por subir |
| `dejarGrabacion` | Guarda un audio para revisarlo después |
| `/cuenta` | Nombre, código para invitar, lo que falta subir, avisos y cerrar sesión |

## Cómo está hecho

- El service worker usa la página guardada si la red falla o contesta 5xx. También guarda el lector de QR, que antes solo se descargaba al usarlo.
- Al cerrar sesión se borra lo descargado. Lo que falta subir se queda y sube cuando vuelve a entrar quien lo registró.
- Registrar un animal no lleva clave de idempotencia. Antes de subir uno que esperaba se revisa si ya está, por si solo se perdió la respuesta.
- Dos lotes distintos pueden tener los mismos datos. Si ya hay uno igual, no se sube ni se borra: la app avisa y la persona elige «Subir ahora» o «Descartar».
- Un registro que el servidor rechaza, por ejemplo por un arete repetido, se puede descartar.
- La fecha con la que se entiende «hoy» en una grabación es la del día en que se grabó.
- Los desplegables siguen siendo `<select>`, con `appearance: base-select`: conservan el teclado y el lector de pantalla.

## Pendiente

- Probar en un teléfono, con el servidor encendido la primera vez y apagado después. La app instalada recibe el cambio cuando se publique.
- Pasar el menú y la pantalla Cuenta a Figma.

## Fuera de esta tarea

- Entrar por primera vez, entender un dictado y analizar fotos necesitan el servidor.
- Un animal registrado sin conexión no se puede elegir para anotar hasta que suba.
- Editar la ficha y corregir registros sin conexión.
- El calendario de los campos de fecha es el del sistema.
