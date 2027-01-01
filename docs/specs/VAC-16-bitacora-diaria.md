# VAC-16 · Escribir la bitácora diaria con foto

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Isis Altamirano |
| Revisa | Julián Andrés Guevara Arteaga |
| Jira | [VAC-16](https://vacapp-uce.atlassian.net/browse/VAC-16) |
| Requisitos | RF-06, RN-05 |
| Pull requests | [PR 25](https://github.com/stevenjm10/VacApp/pull/25) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Dejar constancia de cómo está el animal cada día, con texto, fecha, quién lo registró y evidencia en foto, o el motivo por el que la foto falta.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Guarda texto, fecha, quién lo registró y al menos una foto | `POST /bitacoras` guarda `nota`, `fecha`, `usuario_id` y `novedad_archivos`; devuelve `registrada_por`; `test_bitacora_vac16.py` | Cumple |
| 2 | Si no hay foto, pide el motivo y deja la foto pendiente | `motivo_sin_foto`, `foto_pendiente: true`; la pantalla no deja confirmar sin foto ni motivo y pide escribirlo | Cumple |
| 3 | API responde 400 si faltan foto y motivo, o si se envían ambos | `test_bitacora_vac16.py` y `test_api.py` | Cumple |
| 4 | Registro manual y por dictado de voz | `dictado_id` validado (mismo animal y finca); `origen = DICTADO_VOZ` cuando hay dictado, `MANUAL` si no; `Dictar.test.jsx` | Cumple |
| 5 | Peso real y alimentación opcionales | `peso_real_kg > 0`, `alimentacion` en `novedades`; `test_guarda_peso_y_alimentacion` | Cumple |
| 6 | Botón para tomar o elegir foto y subirla a `/api/archivos` | `Propuesta.jsx` (`image/jpeg,image/png,image/webp`), `Dictar.test.jsx` | Cumple en CI; falta prueba en teléfono |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /bitacoras` | `nota`, `fecha`, `animal_id`, `dictado_id`, `fotos`, `motivo_sin_foto`, `peso_real_kg`, `alimentacion`; devuelve `registrada_por`, `foto_pendiente` y `origen` |
| `GET /bitacoras`, `/reportes` | Incluyen `registrada_por`, `fotos`, `motivo_sin_foto` y `foto_pendiente` |
| `Propuesta.jsx` | Botón de foto (cámara o galería), motivo si no hay foto y enlace al dictado |

## Cómo está hecho

- `bitacoras_service.py` aplica RN-05 antes de insertar, deduplica fotos y guarda `motivo_sin_foto` en `novedades`; `peso_real_kg` se limita a `<= 99999` y actualiza `animales.ultimo_peso_real_kg` con el pesaje más reciente.
- `exigir_archivos` comprueba que cada foto exista, sea `FOTO` y pertenezca a la finca (404 si no).
- Idempotencia con `clave_idempotencia`; reintentar no duplica la bitácora ni sus fotos.
- `Dictar.jsx` congela `referencia_audio` y `texto` en cada propuesta y reemplaza el audio anterior al terminar una grabación nueva.

## Pendiente

- Aprobación de otro compañero en el PR 25 (GitHub no permite autoaprobación).
- Probar en QA la cámara del teléfono y la subida real de fotos.

## Fuera de esta tarea

- Preguntas sobre lo que se nota en el animal (VAC-27). El peso ya no se estima con fotos (VAC-73).
