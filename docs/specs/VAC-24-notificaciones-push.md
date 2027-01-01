# VAC-24 · Recibir notificaciones push

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-24](https://vacapp-uce.atlassian.net/browse/VAC-24) |
| Requisitos | RF-09, RF-16 |
| Pull requests | [PR 80](https://github.com/stevenjm10/VacApp/pull/80), [PR 100](https://github.com/stevenjm10/VacApp/pull/100), [PR 101](https://github.com/stevenjm10/VacApp/pull/101), [PR 102](https://github.com/stevenjm10/VacApp/pull/102) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Enterarse de un recordatorio aunque la app esté cerrada, y al tocar el aviso abrir ese recordatorio.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Llega un aviso a la hora del recordatorio | `python -m app.comun.push_service` (timer cada minuto) envía Web Push con `pywebpush` a los recordatorios vencidos en las últimas 24 horas (`AND r.vence > now() - interval '1 day'`), una vez por fecha, usando `modulos/voz_recordatorios.recordatorios_vencidos` (interfaz pública tras VAC-34); `test_push.py` con el envío simulado, incluido un vencido antiguo que no avisa | Cumple en código; falta el secreto VAPID en AWS |
| 2 | Al tocarlo se abre ese recordatorio | `sw.js` abre `/recordatorios?ver=<id>`, que ya muestra el detalle; `test_push.py` comprueba que el aviso lleva esa dirección | Cumple en código; falta probar en el teléfono |
| 3 | Se prueba en Android; en iPhone, con la app añadida a la pantalla de inicio | Pendiente de publicar en QA y probar con un teléfono real | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `GET /push/config` | La clave pública VAPID; 503 si el servidor aún no la tiene configurada |
| `POST /push/suscripciones` | Guarda `endpoint`, `p256dh` y `auth` de este teléfono en `cambios` (`entidad='push'`) |
| `DELETE /push/suscripciones` | Quita la suscripción al desactivar los avisos |
| `manifest.webmanifest` y `sw.js` | PWA instalable, caché de la app para abrir sin señal y manejadores `push` y `notificationclick` |
| AvisosPush | Botón «Activar avisos» / «Avisos activados» en Recordatorios |
| `python -m app.comun.push_service` | Despachador que lee `recordatorios_vencidos()` y envía un aviso por teléfono, una vez por fecha, con `/recordatorios?ver=<id>` |

## Cómo está hecho

- Se trabaja desde `modular/dev`.
- Las suscripciones y los avisos ya enviados se guardan en `cambios` (`entidad='push'` y
  `entidad='avisos_push'`), sin añadir tablas al modelo de datos.
- El botón pide permiso, registra el service worker, se suscribe con la clave VAPID y envía la suscripción
  a la API; al desactivar, la borra del servidor y se da de baja. Si la API no la guarda, también se da de baja,
  para que el botón no diga «Avisos activados» sin estarlo.
- El navegador guarda una sola suscripción para todas las cuentas. Al salir se da de baja, para que quien entre
  después no reciba los avisos de otra persona; sin señal también, y el servidor la borra cuando el siguiente
  aviso falle. Si la sesión vence (cada 24 horas) se conserva, y solo se quita si entra otra persona.
- El envío usa `timeout=10` y captura tanto `WebPushException` como `RequestException`, para que un fallo
  de red no tire el despachador; las suscripciones caídas (404/410) se borran.
- Solo se avisa a los servidores push de Chrome, Firefox, Safari y Edge, y no se siguen redirecciones. Así una
  cuenta no puede hacer que el servidor llame a otra dirección. Si un navegador usa otro servidor, se añade a
  `SERVICIO_PUSH`.
- Solo se avisan recordatorios vencidos en el último día: un recordatorio olvidado de semanas atrás no
  genera un aviso sorpresa al arrancar el timer.
- Se avisó a David antes de tocar sus módulos; con **VAC-34 ya Listo**, el despachador usa solo la interfaz
  pública `recordatorios_vencidos()` de `modulos/voz_recordatorios` y `listar_animales_finca()` de
  `modulos/animales`, sin consultas directas a sus tablas.
- `pywebpush==2.5.0` quedó compilado con hashes en `requirements.txt`; `infra/en-instancia.sh` prepara un
  timer `vacapp-avisos.timer` que ejecuta el despachador cada minuto y lee `/vacapp/vapid` si existe.

## Pendiente

- Crear el secreto `/vacapp/vapid` en AWS con `public`, `private` y `subject` (`mailto:…`); el paso está en
  `infra/README.md` («Solo la primera vez», punto 5). Falta ejecutarlo en CloudShell y probar el aviso en un teléfono.
- Publicar en QA y probar en Android y en iPhone añadida a la pantalla de inicio.

## Fuera de esta tarea

- Reordenar las consultas entre módulos (VAC-34, David).
- Fichas de arquitecturas y diagramas (VAC-36, VAC-62), en espera de que terminen los demás.
