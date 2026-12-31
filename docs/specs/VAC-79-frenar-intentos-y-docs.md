# VAC-79 · Frenar intentos de contraseña y cerrar la documentación en producción

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-79](https://vacapp-uce.atlassian.net/browse/VAC-79) |
| Requisitos | RNF-01 |
| Pull requests | [PR 79](https://github.com/stevenjm10/VacApp/pull/79) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Hoy se puede probar contraseñas sin límite por cuenta, y la documentación de la API se sirve también en
producción. Esta tarea cierra ambos huecos sin revelar si un correo tiene cuenta.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Tras varios intentos fallidos hay que esperar | `test_cuentas.py`: 5 claves malas seguidas responden 401 y la sexta 429 «Demasiados intentos…» con `Retry-After: 900`; el contador se guarda por hash del identificador y se reinicia al entrar bien | Cumple |
| 2 | El mensaje no dice si el correo existe | `test_cuentas.py`: la respuesta 429 es idéntica para un correo registrado y uno inexistente; el mensaje no nombra el correo | Cumple |
| 3 | Hay pruebas del límite y de que después se puede entrar | `test_cuentas.py`: vencida la espera, la clave correcta abre sesión y limpia el contador; un solo fallo tras la espera no vuelve a bloquear (nueva ventana de 5 intentos) | Cumple |
| 4 | La documentación de la API no se ve en producción; en QA sí | `test_publicada.py`: `/api/docs`, `/api/redoc` y `/api/openapi.json` dan 200 con `AMBIENTE=qa` o, en instancias ya instaladas sin `AMBIENTE`, cuando `ARCHIVOS_S3` o `DATABASE_URL` llevan la pila `vacapp-qa`; 404 con `AMBIENTE=produccion`, pila `vacapp-produccion` o sin señal del ambiente | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /sesiones` | 401 «Credenciales invalidas.» hasta cinco fallos; 429 «Demasiados intentos. Espera 15 minutos…» con cabecera `Retry-After: 900`; 429 codificado como `DEMASIADOS_PEDIDOS` (línea de David en `errores.py`) |
| `app/comun/auth_service.py` | Contador por hash del identificador normalizado, 5 intentos / 15 minutos, nueva ventana al cumplirse la espera y reinicio al entrar bien |
| `app/publicada.py` | Bloquea las rutas de documentación salvo `AMBIENTE=qa` o, si la instancia aún no tiene `AMBIENTE`, pila `vacapp-qa` en `ARCHIVOS_S3` / `DATABASE_URL` |
| `infra/en-instancia.sh` | Pasa `AMBIENTE` a `/etc/vacapp.env` según la etiqueta de la imagen (`qa` o `produccion`) |

## Cómo está hecho

- El contador vive en `auth_service` en memoria, con un cerrojo y un tope de 10 000 claves para no crecer sin
  límite. No guarda correos ni teléfonos: solo el SHA-256 del identificador normalizado.
- Se trabajó solo en `app/comun`, `app/publicada.py`, `app/errores.py`, `infra/` y pruebas: **no se tocaron**
  `modulos/animales` ni `modulos/voz_recordatorios`, que David está reordenando (VAC-34).
- La misma imagen se publica en QA y producción; `en-instancia.sh` conoce el ambiente por la etiqueta de la
  imagen y lo pasa a la app. Las instancias ya instaladas que aún no recibieron ese script tienen en
  `/etc/vacapp.env` los nombres que genera CloudFormation (`ARCHIVOS_S3` y `DATABASE_URL`), que llevan el
  nombre de la pila `vacapp-qa` o `vacapp-produccion`; la app los usa para decidir sin `APP_URL` (API Gateway)
  ni reinstalar el reloj.
- Al fusionar se resolvieron los conflictos de `errores.py` (conservando el 429 de David) y
  `docs/specs/README.md` (conservando todas las filas).

## Pendiente

- Si se quiere que el bloqueo sobreviva a reinicios o se comparta entre las dos instancias, mover el contador a
  una tabla o a Redis y actualizar el modelo de datos.

## Fuera de esta tarea

- Reordenar las consultas entre módulos (VAC-34, David).
- Recuperar la contraseña por correo (VAC-72, Steven).
