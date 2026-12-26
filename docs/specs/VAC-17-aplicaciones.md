# VAC-17 · Registrar lo que se aplica con foto del medicamento

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Isis Altamirano |
| Revisa | Julián Andrés Guevara Arteaga |
| Jira | [VAC-17](https://vacapp-uce.atlassian.net/browse/VAC-17) |
| Requisitos | RF-07, RN-05 |
| Pull requests | [PR 26](https://github.com/stevenjm10/VacApp/pull/26) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Saber exactamente qué producto se aplicó a cada animal, con foto del envase o el motivo de su falta, y dejarlo en su ficha.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Pide producto, dosis, fecha y foto del envase | `Tratamiento` y `Borrador.jsx` (botón «Foto del envase»); `test_aplicacion_vac17.py` | Cumple |
| 2 | Queda en el carné del animal | `GET /tratamientos/ficha/{animal_id}` devuelve los tratamientos con `fotos` y `foto_pendiente` | Cumple |
| 3 | Si no hay foto, pide el motivo y deja la foto pendiente | `motivo_sin_foto` en `aplicaciones`, `foto_pendiente: true` en la respuesta; 400 si faltan foto y motivo o van ambos | Cumple |
| 4 | Producto y dosis obligatorios | `if not t.producto.strip() or not t.dosis.strip()` → 400 | Cumple |
| 5 | Registro manual y por dictado de voz | `dictado_id` validado contra `dictados` del mismo animal; `BorradorDictado.test.jsx` | Cumple |
| 6 | Tratamiento con frecuencia y sin fecha de fin sale en activos | `GET /tratamientos/activos` incluye `fecha_fin IS NULL AND frecuencia_cantidad IS NOT NULL` | Cumple en CI; falta probar en QA |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /tratamientos` | `animal_id`, `tipo`, `producto`, `dosis`, `fecha_inicio`, `fecha_fin`, `frecuencia_*`, `fotos`, `motivo_sin_foto`, `dictado_id`; devuelve `foto_pendiente` |
| `GET /tratamientos/ficha/{animal_id}`, `/activos`, `/reportes` | Tratamientos con fotos, `motivo_sin_foto` y `foto_pendiente` |
| `Borrador.jsx` | Botón de foto del envase, motivo «Foto pendiente» y enlace al dictado |

## Cómo está hecho

- `schema.sql`: `ALTER TABLE aplicaciones ADD COLUMN IF NOT EXISTS motivo_sin_foto TEXT` (no borra datos).
- `tratamientos_service.py` deduplica fotos, valida RN-05 y producto/dosis, y calcula `foto_pendiente` en las respuestas.
- `exigir_archivos` rechaza fotos ajenas, audios e ids inexistentes con 404.

## Pendiente

- Aprobación ajena del PR 26 y prueba en QA con fotos reales del envase.

## Fuera de esta tarea

- Recordatorios automáticos a partir de la aplicación (VAC-22/VAC-23).
