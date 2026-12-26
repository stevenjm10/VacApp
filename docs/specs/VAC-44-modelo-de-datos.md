# VAC-44 · Modelo de datos

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-44](https://vacapp-uce.atlassian.net/browse/VAC-44) |
| Requisitos | RNF-04 |
| Pull requests | [PR 14](https://github.com/stevenjm10/VacApp/pull/14), [PR 25](https://github.com/stevenjm10/VacApp/pull/25), [PR 26](https://github.com/stevenjm10/VacApp/pull/26) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Tener un solo modelo PostgreSQL con las tablas, claves y reglas del dominio, sin «Políglota» y sin relaciones inventadas.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Fuente única `monolito/back/app/database/schema.sql` | `conftest.py` carga ese archivo en una base nueva en cada ejecución de pytest; 78 pruebas pasan en VAC-17 | Cumple |
| 2 | `Dictado` unido a `Novedad` y `Aplicacion`, no a `Estimacion` | `novedades.dictado_id` y `aplicaciones.dictado_id`; `estimaciones.animal_id` sale de `Animal` | Cumple |
| 3 | Relaciones de evidencia con tablas puente | `novedad_archivos`, `aplicacion_archivos` y `estimacion_archivos` (una o varias fotos, sin cuatro columnas fijas) | Cumple |
| 4 | Arete único por finca y lote con cantidad | `uq_animales_finca_arete` y `animales.cantidad CHECK (cantidad > 0)` | Cumple |
| 5 | Motivo y foto pendiente en bitácora y aplicaciones | `motivo_sin_foto` en `novedades` y `aplicaciones`; API responde 400 si faltan ambos | Cumple |
| 6 | Diagrama entidad-relación al día en la página 05 | `docs/diagramas/modelo-datos.md` y `ModeloDeDatos.png` en el repositorio; el PNG y `schema.sql` están adjuntos en Jira VAC-44; falta publicar el PNG en Confluence | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| 13 tablas | `fincas`, `usuarios`, `cambios`, `animales`, `dictados`, `novedades`, `aplicaciones`, `recordatorios`, `estimaciones`, `archivos`, `estimacion_archivos`, `novedad_archivos`, `aplicacion_archivos` |
| `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` | `animales.cantidad` y `aplicaciones.motivo_sin_foto` se agregan sin borrar datos |
| Reglas en la base | `CHECK`, `UNIQUE`, `FOREIGN KEY` e índices parciales como red de seguridad; las reglas con mensajes claros viven en los servicios |

## Cómo está hecho

- Identificadores UUID con `gen_random_uuid()`, salvo los que crea el teléfono antes de sincronizar (`clave_idempotencia`).
- `cambios.entidad_id` es polimórfica (`entidad` indica la tabla) y por eso no tiene foreign key física.
- `estimaciones.error_kg` es columna generada `peso_real_kg - valor`.

## Pendiente

- Publicar `ModeloDeDatos.png` en la página 05 de Confluence.

## Fuera de esta tarea

- Modelo de la versión modular y hexagonal (VAC-34, VAC-35).
