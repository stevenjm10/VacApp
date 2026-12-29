# VAC-24 · Recibir notificaciones push

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-24](https://vacapp-uce.atlassian.net/browse/VAC-24) |
| Requisitos | RF-09, RF-16 |
| Pull requests | — |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Enterarse de un recordatorio aunque la app esté cerrada, y al tocar el aviso abrir ese recordatorio.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Llega un aviso a la hora del recordatorio | Base lista: `GET /push/config`, `POST/DELETE /push/suscripciones`, manifest y `sw.js` con manejador `push` y pruebas `test_push.py` / `push.test.jsx`. Falta el despachador y las claves VAPID | Pendiente |
| 2 | Al tocarlo se abre ese recordatorio | `sw.js` abre `/recordatorios?ver=<id>`, que ya muestra el detalle del recordatorio; pendiente de probar en el teléfono | Pendiente |
| 3 | Se prueba en Android; en iPhone, con la app añadida a la pantalla de inicio | Pendiente de publicar en QA y probar con un teléfono real | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `GET /push/config` | La clave pública VAPID; 503 si el servidor aún no la tiene configurada |
| `POST /push/suscripciones` | Guarda `endpoint`, `p256dh` y `auth` de este teléfono en `cambios` (`entidad='push'`) |
| `DELETE /push/suscripciones` | Quita la suscripción al desactivar los avisos |
| `manifest.webmanifest` y `sw.js` | PWA instalable y manejadores `push` y `notificationclick` |
| AvisosPush | Botón «Activar avisos» / «Avisos activados» en Recordatorios |

## Cómo está hecho

- Se trabaja desde `modular/dev`.
- Las suscripciones se guardan en `cambios` con `entidad='push'`, sin añadir tablas al modelo de datos.
- El botón pide permiso, registra el service worker, se suscribe con la clave VAPID y envía la suscripción
  a la API; al desactivar, la borra del servidor y se da de baja.
- Antes de tocar `modulos/animales` o `modulos/voz_recordatorios` se avisó a David (VAC-34), que está
  reordenando las consultas entre módulos.

## Pendiente

- Configurar las claves VAPID en AWS (`infra/en-instancia.sh`, Secrets Manager) y añadir la librería de envío
  Web Push con sus hashes en `requirements.txt`.
- Avisar a David antes de añadir el enganche en `modulos/voz_recordatorios` y implementar el despachador que
  envía el aviso a la hora de `recordatorios.vence` con `?ver=<id>`.
- Probar en Android y en iPhone añadida a la pantalla de inicio con QA encendido.

## Fuera de esta tarea

- Reordenar las consultas entre módulos (VAC-34, David).
- Fichas de arquitecturas y diagramas (VAC-36, VAC-62), en espera de que terminen los demás.
