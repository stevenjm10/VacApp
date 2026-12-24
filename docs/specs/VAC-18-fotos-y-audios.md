# VAC-18 · Guardar fotos y audios

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | Isis Altamirano |
| Jira | [VAC-18](https://vacapp-uce.atlassian.net/browse/VAC-18) |
| Requisitos | — |
| Pull requests | [PR 16](https://github.com/stevenjm10/VacApp/pull/16) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Conservar los archivos que respaldan cada registro: la foto de una novedad o el audio de un dictado.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | El archivo queda unido a su registro | Pruebas de la API en [test_archivos.py](../../monolito/back/tests/test_archivos.py) | Cumple |
| 2 | Valida tipo y tamaño | Pruebas de la API | Cumple |
| 3 | Los archivos siguen ahí al reiniciar los contenedores | Volumen `archivos` de Docker | Cumple |
| 4 | Funciona con S3 | Guardar y recuperar una foto en QA, 23/12/2026 | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /archivos` | Recibe el archivo y una `clave_idempotencia`. Devuelve `id`, `tipo` y `creado_en` |
| `GET /archivos/{id}` | Devuelve el archivo. Pide sesión y solo muestra los de la propia finca |
| Errores | 409 clave ya usada, 413 más de 8 MB, 415 formato no aceptado |

## Cómo está hecho

- Primero se sube el archivo; luego se envía su `id` en `fotos` o en `referencia_audio`.
- El formato se reconoce por el contenido, porque el nombre se puede falsear: JPG, PNG, WebP, WebM, OGG, M4A, MP3 y WAV.
- El límite es 8 MB porque API Gateway no deja pasar más de 10.
- Repetir la subida con la misma clave no duplica el archivo.
- En la computadora se guardan en una carpeta; en AWS, en S3. Lo decide la variable `ARCHIVOS_S3`.

## Fuera de esta tarea

- Analizar las fotos (sprint 2).
- Subir sin conexión (sprint 3).
