# Modelo de datos PostgreSQL (VAC-44)

Fuente única: [`modular/back/app/database/schema.sql`](../modular/back/app/database/schema.sql).
Este documento y el diagrama se actualizan cuando cambia `schema.sql`. Los identificadores son
UUID generados con `gen_random_uuid()` (excepto los que crea el teléfono antes de sincronizar,
como `clave_idempotencia`).

## Diagrama entidad-relación

```mermaid
erDiagram
    FINCAS ||--o{ USUARIOS : "tiene"
    FINCAS ||--o{ ANIMALES : "tiene"
    USUARIOS ||--o{ CAMBIOS : "registra"
    USUARIOS ||--o{ ANIMALES : "registra"
    USUARIOS ||--o{ DICTADOS : "registra"
    USUARIOS ||--o{ NOVEDADES : "registra"
    USUARIOS ||--o{ APLICACIONES : "registra"
    USUARIOS ||--o{ RECORDATORIOS : "crea"
    USUARIOS ||--o{ ESTIMACIONES : "registra"
    USUARIOS ||--o{ ARCHIVOS : "sube"
    ANIMALES |o--o{ DICTADOS : "origina"
    ANIMALES |o--o{ NOVEDADES : "recibe"
    ANIMALES ||--o{ APLICACIONES : "recibe"
    ANIMALES ||--o{ RECORDATORIOS : "tiene"
    ANIMALES ||--o{ ESTIMACIONES : "tiene"
    DICTADOS |o--o{ NOVEDADES : "origina"
    DICTADOS |o--o{ APLICACIONES : "origina"
    NOVEDADES |o--o{ ESTIMACIONES : "contrasta"
    APLICACIONES |o--o{ RECORDATORIOS : "origina"
    NOVEDADES ||--o{ NOVEDAD_ARCHIVOS : "adjunta"
    ARCHIVOS ||--o{ NOVEDAD_ARCHIVOS : "es"
    APLICACIONES ||--o{ APLICACION_ARCHIVOS : "adjunta"
    ARCHIVOS ||--o{ APLICACION_ARCHIVOS : "es"
    ESTIMACIONES ||--o{ ESTIMACION_ARCHIVOS : "adjunta"
    ARCHIVOS ||--o{ ESTIMACION_ARCHIVOS : "es"

    FINCAS {
        uuid id PK
        text nombre
        text nombre_normalizado UK
        text ciudad
        text direccion
        timestamptz creado_en
    }

    USUARIOS {
        uuid id PK
        uuid finca_id FK
        text nombre
        text correo
        text telefono
        text clave_hash
        timestamptz creado_en
    }

    CAMBIOS {
        uuid id PK
        uuid usuario_id FK
        text entidad
        uuid entidad_id
        text accion
        jsonb detalle
        timestamptz fecha
    }

    ANIMALES {
        uuid id PK
        uuid finca_id FK
        uuid usuario_id FK
        text nombre
        text especie
        text arete
        text lote
        int cantidad
        text raza
        text sexo
        text qr UK
        date nacimiento
        numeric ultimo_peso_real_kg
        timestamptz creado_en
    }

    DICTADOS {
        uuid id PK
        uuid animal_id FK
        uuid usuario_id FK
        text referencia_audio
        text proveedor_stt
        text transcripcion_cruda
        jsonb campos_extraidos
        numeric confianza_ia
        uuid clave_idempotencia UK
        text estado_sync
        text estado
        timestamptz creado_en
    }

    NOVEDADES {
        uuid id PK
        uuid animal_id FK
        uuid usuario_id FK
        uuid dictado_id FK
        uuid clave_idempotencia UK
        text estado_sync
        text origen
        numeric peso_real_kg
        text alimentacion
        timestamptz fecha
        timestamptz confirmada_en
        text nota
        text motivo_sin_foto
    }

    APLICACIONES {
        uuid id PK
        uuid animal_id FK
        uuid usuario_id FK
        uuid dictado_id FK
        uuid clave_idempotencia UK
        text estado_sync
        text tipo
        text producto
        text dosis
        int frecuencia_cantidad
        text frecuencia_unidad
        date fecha_inicio
        date fecha_fin
        text indicado_por
        text notas
        text motivo_sin_foto
        timestamptz fecha
    }

    RECORDATORIOS {
        uuid id PK
        uuid animal_id FK
        uuid usuario_id FK
        uuid aplicacion_id FK
        text tipo
        text descripcion
        timestamptz vence
        text repeticion
        timestamptz completado
        timestamptz creado_en
    }

    ESTIMACIONES {
        uuid id PK
        uuid animal_id FK
        uuid usuario_id FK
        uuid novedad_contraste_id FK
        text tipo
        numeric valor
        numeric margen
        numeric peso_real_kg
        numeric error_kg
        boolean requiere_reentrenamiento
        text modelo
        text nivel
        text nombre
        text[] senales
        uuid clave_idempotencia UK
        timestamptz creado_en
    }

    ARCHIVOS {
        uuid id PK
        uuid usuario_id FK
        text tipo
        text url_almacenamiento
        text hash_integridad
        uuid clave_idempotencia UK
        text estado_sync
        timestamptz creado_en
    }

    ESTIMACION_ARCHIVOS {
        uuid estimacion_id PK, FK
        uuid archivo_id PK, FK
        int orden_angulo UK
    }

    NOVEDAD_ARCHIVOS {
        uuid novedad_id PK, FK
        uuid archivo_id PK, FK
    }

    APLICACION_ARCHIVOS {
        uuid aplicacion_id PK, FK
        uuid archivo_id PK, FK
    }
```

`CAMBIOS.entidad_id` es polimórfica (`entidad` dice de qué tabla es el id) y por eso no tiene una
clave foránea física. Las relaciones con cardinalidad opcional (`|o`) reflejan claves foráneas
nullable: `animales` ausente en `dictados` o `novedades`, `dictados` ausente en `novedades` o
`aplicaciones`, `novedades` ausente en `estimaciones` y `aplicaciones` ausente en `recordatorios`.

`Dictado` se une a `Novedad` y a `Aplicacion` por `dictado_id`; no tiene relación con
`Estimacion`. Las estimaciones salen de `Animal` (`estimaciones.animal_id`), y el contraste con
una novedad es opcional (`novedad_contraste_id`). `Archivo` se une a `EstimacionArchivo`,
`NovedadArchivo` y `AplicacionArchivo`; `Aplicacion` se une a `AplicacionArchivo`.

## Tablas, claves y reglas

| Tabla | Clave primaria | Claves foráneas y unicidad | Reglas que viven en la base |
|---|---|---|---|
| `fincas` | `id` | `nombre_normalizado` único | Nombre normalizado sin repetir: una finca no se confunde con otra. |
| `usuarios` | `id` | `finca_id → fincas.id`; `correo` único sin distinguir mayúsculas (parcial); `telefono` único normalizado (parcial) | `CHECK` pide correo o teléfono no vacío; la clave se guarda como `clave_hash`, nunca en claro. |
| `cambios` | `id` | `usuario_id → usuarios.id` | `accion` solo `CREAR`, `ACTUALIZAR` o `ELIMINAR`; auditoría de quién, qué y cuándo. |
| `animales` | `id` | `finca_id → fincas.id`; `usuario_id → usuarios.id`; `qr` único; índice único parcial `(finca_id, UPPER(BTRIM(arete)))` | `especie` en `bovino/porcino/ovino/avicola`; `cantidad >= 1` (1 para animal individual, N para lote); `ultimo_peso_real_kg > 0`; RN-03: el arete no se repite dentro de la finca. |
| `dictados` | `id` | `animal_id → animales.id`; `usuario_id → usuarios.id`; `clave_idempotencia` única | `confianza_ia` entre 0 y 1; `estado_sync` en `PENDIENTE/SINCRONIZADA/EN_CONFLICTO`; `estado` en `ENCOLADO/TRANSCRITO/CONFIRMADO/FALLIDO`. |
| `novedades` | `id` | `animal_id → animales.id`; `usuario_id → usuarios.id`; `dictado_id → dictados.id`; `clave_idempotencia` única | `nota` obligatoria; `motivo_sin_foto` guarda por qué falta la foto (RN-05); `origen` `MANUAL/DICTADO_VOZ`; `peso_real_kg > 0`; `estado_sync` válido. |
| `aplicaciones` | `id` | `animal_id → animales.id`; `usuario_id → usuarios.id`; `dictado_id → dictados.id`; `clave_idempotencia` única | `tipo` en `vacuna/medicamento/desparasitante/vitamina`; `producto` y `dosis` obligatorios; `motivo_sin_foto` guarda por qué falta la foto del envase (RN-05); `frecuencia_cantidad > 0`; `frecuencia_unidad` en `horas/dias/semanas/meses`; `fecha_fin >= fecha_inicio`. |
| `recordatorios` | `id` | `animal_id → animales.id`; `usuario_id → usuarios.id`; `aplicacion_id → aplicaciones.id` | `tipo` en `VACUNA/DESPARASITANTE/REFUERZO/OTRO`; `vence` y `creado_en` con zona horaria; `completado` nulo mientras está pendiente. |
| `estimaciones` | `id` | `animal_id → animales.id`; `usuario_id → usuarios.id`; `novedad_contraste_id → novedades.id` | `tipo` en `PESO/SALUD/EMOCIONAL`; `error_kg` es columna generada `peso_real_kg - valor`; `requiere_reentrenamiento` booleana. Hoy solo se guarda `SALUD` (VAC-74): `nivel` en `SIN_SENALES/REVISAR/VETERINARIO`, `valor` es la seguridad en % y `clave_idempotencia` es única. Con `animal_id` vacío, `nombre` identifica a un animal que no es de la finca (VAC-76). `senales` guarda lo que nota la persona (VAC-27); `nivel`, `valor` y `modelo` son de las fotos y quedan vacíos sin ellas. |
| `archivos` | `id` | `usuario_id → usuarios.id`; `clave_idempotencia` única | `tipo` en `FOTO/AUDIO`; `url_almacenamiento` y `hash_integridad` obligatorios; `estado_sync` válido. |
| `estimacion_archivos` | `(estimacion_id, archivo_id)` | `estimacion_id → estimaciones.id`; `archivo_id → archivos.id`; único `(estimacion_id, orden_angulo)` | `orden_angulo` entre 1 y 4 según el `CHECK` del esquema actual; una estimación puede tener una o varias fotos en esta tabla puente, sin cuatro columnas fijas. |
| `novedad_archivos` | `(novedad_id, archivo_id)` | `novedad_id → novedades.id`; `archivo_id → archivos.id` | Une una novedad con sus fotos; si no hay filas y `motivo_sin_foto` no es nulo, la foto queda pendiente. |
| `aplicacion_archivos` | `(aplicacion_id, archivo_id)` | `aplicacion_id → aplicaciones.id`; `archivo_id → archivos.id` | Une una aplicación con las fotos del envase; si no hay filas y `motivo_sin_foto` no es nulo, la foto queda pendiente. |

## Índices de consulta

- `idx_usuarios_finca`
- `idx_cambios_entidad (entidad, entidad_id)` e `idx_cambios_usuario (usuario_id, fecha DESC)`
- `idx_animales_finca` e `idx_animales_usuario`
- `idx_dictados_animal (animal_id, creado_en DESC)` e `idx_dictados_usuario (usuario_id, creado_en DESC)`
- `idx_novedades_animal_fecha (animal_id, fecha DESC)`, `idx_novedades_usuario (usuario_id, fecha DESC)` e `idx_novedades_estado_sync` parcial
- `idx_aplicaciones_animal_fecha (animal_id, fecha DESC)` e `idx_aplicaciones_usuario (usuario_id, fecha DESC)`
- `idx_recordatorios_pendientes (animal_id, vence)` parcial (solo `completado IS NULL`) e `idx_recordatorios_usuario (usuario_id, vence)`
- `idx_estimaciones_animal (animal_id, creado_en DESC)`, `idx_estimaciones_usuario (usuario_id, creado_en DESC)` e `idx_estimaciones_reentrenar` parcial
- `idx_archivos_usuario (usuario_id, creado_en DESC)`

## Notas de integridad que no son restricciones SQL

- `POST /animales` exige especie, nombre, arete, sexo y fecha de nacimiento para un animal
  individual; para un lote sin arete exige `lote` y `cantidad`. El índice único parcial de
  `animales` es la última defensa contra aretes repetidos en la misma finca (RN-03).
- `POST /bitacoras` y `POST /aplicaciones` exigen al menos una foto (`novedad_archivos` o
  `aplicacion_archivos`) o `motivo_sin_foto`; nunca ambos (RN-05). La validación vive en
  `archivos_service.exigir_archivos`, llamada desde `bitacoras_service` y
  `tratamientos_service`, y la base guarda el motivo en la propia fila.
- `trigger` no se usa para las reglas de negocio del sprint 1: viven en los servicios para
  devolver mensajes claros; las restricciones `CHECK`, `UNIQUE`, `FOREIGN KEY` e índices parciales
  del `schema.sql` son la red de seguridad.
