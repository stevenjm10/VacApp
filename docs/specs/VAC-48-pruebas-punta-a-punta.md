# VAC-48 · Pruebas de la API y de punta a punta

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Julián Guevara |
| Revisa | David Chalán |
| Jira | [VAC-48](https://vacapp-uce.atlassian.net/browse/VAC-48) |
| Requisitos | RF-01, RF-03, RF-06, RF-07, RF-08, RF-09, RF-14 |
| Pull requests | [PR 86](https://github.com/stevenjm10/VacApp/pull/86) |
| Página del expediente | [07 · Plan de pruebas y QA](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/819201) |

## Para qué

Que un cambio no rompa lo que ya funcionaba sin que nadie lo note antes de publicar.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Pruebas de la API con PostgreSQL real | 136 pruebas en verde. Ya existían; se añadieron los casos CP-09 y CP-17, que no tenían la suya | Cumple |
| 2 | Playwright en tamaño móvil y escritorio: entrar, QR, bitácora y recordatorios | 7 flujos en dos tamaños, repetidos 3 veces contra la imagen que se publica: 42 de 42. Se rompieron a propósito el lector, las fotos y «Deshacer», y las tres roturas se detectaron | Cumple |
| 3 | Si algo falla, no se publica | Van dentro de «Arranca con Docker», que «Imagen» necesita para ejecutarse y que GitHub exige para integrar en `qa` y `main` | Cumple |

## Qué recorren

| Archivo | Flujo | Casos |
|---|---|---|
| [acceso](../../modular/front/e2e/acceso.e2e.js) | Crear cuenta, salir, clave equivocada y volver a entrar. Sin sesión, pide entrar y abre la pantalla pedida | CP-01 |
| [qr](../../modular/front/e2e/qr.e2e.js) | Registrar, descargar el QR y escanearlo con la cámara. Código sin sesión y código desconocido | CP-04, CP-05 |
| [bitacora](../../modular/front/e2e/bitacora.e2e.js) | Grabar con el micrófono, foto o motivo, guardar y ver la foto en la ficha. Nombre repetido y descartar | CP-08, CP-10, CP-11 |
| [recordatorios](../../modular/front/e2e/recordatorios.e2e.js) | «Cada 15 días»: completar crea el siguiente y deshacer lo quita | CP-12 |
| [sinconexion](../../modular/front/e2e/sinconexion.e2e.js) | Abrir y anotar sin señal, y que suba sola al volver. Perder la respuesta y repetir sin duplicar | CP-19 |
| [analizar](../../modular/front/e2e/analizar.e2e.js) | Rechazar una foto sin animal, con los modelos de verdad. Sin fotos, marcar «No come» y ver el resultado en la bitácora y en la ficha | CP-14, CP-15 |

## Cómo está hecho

- Cada prueba crea su finca, así que corren a la vez y no ven tus datos.
- La cámara del navegador muestra la etiqueta recién descargada, y la app la lee con su propio lector.
- **La voz y el dictado se simulan.** Groq cobra, tiene límite y no responde siempre igual. Todo lo demás es real: grabación, archivos, modelos de fotos, API y base.
- En el CI usan la imagen que se publica, con sus permisos de navegador, y no el servidor de desarrollo.
- Si algo falla, el CI guarda el archivo `punta-a-punta` con las pantallas y los pasos.

En tu computadora, con la app encendida y en `modular/front`: `npm ci`, `npx playwright install chromium` la primera vez y `npm run e2e`.
Quedan fincas de prueba en tu base local.

## Pendiente

- Probar en QA con un teléfono: solo se usó Chromium, con cámara y micrófono simulados.

## Fuera de esta tarea

- Acierto de la IA al interpretar un dictado (VAC-20, VAC-21) y de los modelos de fotos (VAC-28).
- Carga con 20 usuarios (VAC-50).
