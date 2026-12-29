# VAC-79 · Frenar intentos de contraseña y cerrar la documentación en producción

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-79](https://vacapp-uce.atlassian.net/browse/VAC-79) |
| Requisitos | RNF-01 |
| Pull requests | — |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Hoy se puede probar contraseñas sin límite por cuenta, y la documentación de la API se sirve también en
producción. Esta tarea cierra ambos huecos sin revelar si un correo tiene cuenta.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Tras varios intentos fallidos hay que esperar | `test_cuentas.py`: 5 claves malas seguidas responden 401 y la sexta 429 «Demasiados intentos…»; el contador se guarda por identificador y se reinicia al entrar bien | Cumple |
| 2 | El mensaje no dice si el correo existe | `test_cuentas.py`: la respuesta 429 es idéntica para un correo registrado y uno inexistente; el mensaje no nombra el correo | Cumple |
| 3 | Hay pruebas del límite y de que después se puede entrar | `test_cuentas.py`: vencida la espera, la clave correcta abre sesión y limpia el contador | Cumple |
| 4 | La documentación de la API no se ve en producción; en QA sí | `test_publicada.py`: `/api/docs`, `/api/redoc` y `/api/openapi.json` dan 200 con `AMBIENTE=qa` y 404 con `AMBIENTE=produccion` o sin la variable | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /sesiones` | 401 «Credenciales invalidas.» hasta cinco fallos; 429 «Demasiados intentos. Espera 15 minutos…» al bloquearse; 429 codificado como `DEMASIADOS_INTENTOS` |
| `app/comun/auth_service.py` | Contador por hash del identificador normalizado, 5 intentos / 15 minutos, reinicio al entrar bien |
| `app/publicada.py` | Bloquea las rutas de documentación salvo `AMBIENTE=qa` |
| `infra/en-instancia.sh` | Pasa `AMBIENTE` a `/etc/vacapp.env` según la etiqueta de la imagen (`qa` o `produccion`) |

## Cómo está hecho

- El contador vive en `auth_service` en memoria, con un cerrojo y un tope de 10 000 claves para no crecer sin
  límite. No guarda correos ni teléfonos: solo el SHA-256 del identificador normalizado.
- Se trabajó solo en `app/comun`, `app/publicada.py`, `app/errores.py`, `infra/` y pruebas: **no se tocaron**
  `modulos/animales` ni `modulos/voz_recordatorios`, que David está reordenando (VAC-34).
- La misma imagen se publica en QA y producción; `en-instancia.sh` conoce el ambiente por la etiqueta de la
  imagen y lo pasa a la app.

## Pendiente

- Si se quiere que el bloqueo sobreviva a reinicios o se comparta entre las dos instancias, mover el contador a
  una tabla o a Redis y actualizar el modelo de datos.

## Fuera de esta tarea

- Reordenar las consultas entre módulos (VAC-34, David).
- Recuperar la contraseña por correo (VAC-72, Steven).
