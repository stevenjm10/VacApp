--  Schema SQL Completo 
-- Funcionalidades adaptadas al modelo DDD, arquitectura Monolitica.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
--------------------------------------------
-- 1. Organización (Ganadero usuario único)
--------------------------------------------
CREATE TABLE IF NOT EXISTS fincas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre      TEXT NOT NULL,
    nombre_normalizado TEXT NOT NULL,
    ciudad      TEXT,
    direccion   TEXT,
    creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_fincas_nombre_norm
    ON fincas (nombre_normalizado);

CREATE TABLE IF NOT EXISTS usuarios (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    finca_id    UUID NOT NULL REFERENCES fincas(id) ON DELETE RESTRICT,
    nombre      TEXT NOT NULL,
    correo      TEXT,
    telefono    TEXT,
    clave_hash  TEXT NOT NULL,
    creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_usuarios_correo_o_telefono CHECK (
        (correo IS NOT NULL AND BTRIM(correo) <> '')
        OR (telefono IS NOT NULL AND BTRIM(telefono) <> '')
    )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_usuarios_correo_lower
    ON usuarios (LOWER(BTRIM(correo)))
    WHERE correo IS NOT NULL AND BTRIM(correo) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_usuarios_telefono_norm
    ON usuarios (REGEXP_REPLACE(BTRIM(telefono), '[^0-9+]', '', 'g'))
    WHERE telefono IS NOT NULL AND BTRIM(telefono) <> '';

CREATE INDEX IF NOT EXISTS idx_usuarios_finca ON usuarios (finca_id);

CREATE TABLE IF NOT EXISTS cambios (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    entidad     TEXT NOT NULL,
    entidad_id  UUID NOT NULL,
    accion      TEXT NOT NULL CHECK (accion IN ('CREAR', 'ACTUALIZAR', 'ELIMINAR')),
    detalle     JSONB,
    fecha       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cambios_entidad ON cambios (entidad, entidad_id);
CREATE INDEX IF NOT EXISTS idx_cambios_usuario ON cambios (usuario_id, fecha DESC);
-----------------------------------------
-- 2. Ganado (Id= QR en arete y carnet
-----------------------------------------
CREATE TABLE IF NOT EXISTS animales (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    finca_id            UUID NOT NULL REFERENCES fincas(id) ON DELETE RESTRICT,
    usuario_id          UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    nombre              TEXT,
    especie             TEXT NOT NULL DEFAULT 'bovino'
                        CHECK (especie IN ('bovino', 'porcino', 'ovino', 'avicola')),
    arete               TEXT,
    lote                TEXT,
    raza                TEXT,
    sexo                TEXT,
    qr                  TEXT NOT NULL UNIQUE,
    nacimiento          DATE,
    ultimo_peso_real_kg NUMERIC(8,2) CHECK (ultimo_peso_real_kg IS NULL OR ultimo_peso_real_kg > 0),
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- VAC-11: cuántos animales tiene un lote. No borra datos.
ALTER TABLE animales ADD COLUMN IF NOT EXISTS cantidad INT CHECK (cantidad > 0);

CREATE INDEX IF NOT EXISTS idx_animales_finca ON animales (finca_id);
CREATE INDEX IF NOT EXISTS idx_animales_usuario ON animales (usuario_id);
-- Arete único por finca (RN-03): no permiten dos animales con el mismo arete en la finca.
CREATE UNIQUE INDEX IF NOT EXISTS uq_animales_finca_arete
    ON animales (finca_id, UPPER(BTRIM(arete)))
    WHERE arete IS NOT NULL AND BTRIM(arete) <> '';
---------------------------------------------
--3.Dictado por voz (Cola Offline/ApiKey)
---------------------------------------------
CREATE TABLE IF NOT EXISTS dictados (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    animal_id           UUID REFERENCES animales(id) ON DELETE CASCADE,
    usuario_id          UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    referencia_audio    TEXT NOT NULL,
    proveedor_stt       TEXT,
    transcripcion_cruda TEXT,
    campos_extraidos    JSONB,
    confianza_ia        NUMERIC(4,3) CHECK (confianza_ia IS NULL OR (confianza_ia >= 0 AND confianza_ia <= 1)),
    clave_idempotencia  UUID NOT NULL UNIQUE,
    estado_sync         TEXT NOT NULL DEFAULT 'PENDIENTE'
                        CHECK (estado_sync IN ('PENDIENTE', 'SINCRONIZADA', 'EN_CONFLICTO')),
    estado              TEXT NOT NULL DEFAULT 'ENCOLADO'
                        CHECK (estado IN ('ENCOLADO', 'TRANSCRITO', 'CONFIRMADO', 'FALLIDO')),
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dictados_animal ON dictados (animal_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_dictados_usuario ON dictados (usuario_id, creado_en DESC);
------------------------------------------------
--4. Bitácora (Peso Real, Edad, Alimentación)
------------------------------------------------
CREATE TABLE IF NOT EXISTS novedades (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    animal_id           UUID REFERENCES animales(id) ON DELETE CASCADE,
    usuario_id          UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    dictado_id          UUID REFERENCES dictados(id) ON DELETE SET NULL,
    clave_idempotencia  UUID NOT NULL UNIQUE,
    estado_sync         TEXT NOT NULL DEFAULT 'PENDIENTE'
                        CHECK (estado_sync IN ('PENDIENTE', 'SINCRONIZADA', 'EN_CONFLICTO')),
    origen              TEXT NOT NULL DEFAULT 'MANUAL'
                        CHECK (origen IN ('MANUAL', 'DICTADO_VOZ')),
    peso_real_kg        NUMERIC(8,2) CHECK (peso_real_kg IS NULL OR peso_real_kg > 0),
    alimentacion        TEXT,
    fecha               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confirmada_en       TIMESTAMPTZ,
    nota                TEXT NOT NULL,
    motivo_sin_foto     TEXT
);

-- VAC-33: cuándo se anotó (fecha se puede corregir). Las filas anteriores quedan sin este dato.
ALTER TABLE novedades ADD COLUMN IF NOT EXISTS creado_en TIMESTAMPTZ;
ALTER TABLE novedades ALTER COLUMN creado_en SET DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_novedades_animal_fecha ON novedades (animal_id, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_novedades_usuario ON novedades (usuario_id, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_novedades_estado_sync ON novedades (estado_sync) WHERE estado_sync <> 'SINCRONIZADA';
------------------------------------------------
--5. Aplicaciones (Tratamientos/Recordatorios)
------------------------------------------------
CREATE TABLE IF NOT EXISTS aplicaciones (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    animal_id           UUID NOT NULL REFERENCES animales(id) ON DELETE CASCADE,
    usuario_id          UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    dictado_id          UUID REFERENCES dictados(id) ON DELETE SET NULL,
    clave_idempotencia  UUID NOT NULL UNIQUE,
    estado_sync         TEXT NOT NULL DEFAULT 'PENDIENTE'
                        CHECK (estado_sync IN ('PENDIENTE', 'SINCRONIZADA', 'EN_CONFLICTO')),
    tipo                TEXT NOT NULL CHECK (tipo IN ('vacuna', 'medicamento', 'desparasitante', 'vitamina')),
    producto            TEXT NOT NULL,
    dosis               TEXT NOT NULL,
    frecuencia_cantidad INT CHECK (frecuencia_cantidad IS NULL OR frecuencia_cantidad > 0),
    frecuencia_unidad   TEXT CHECK (frecuencia_unidad IS NULL OR frecuencia_unidad IN ('horas', 'dias', 'semanas', 'meses')),
    fecha_inicio        DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_fin           DATE CHECK (fecha_fin IS NULL OR fecha_fin >= fecha_inicio),
    indicado_por        TEXT,
    notas               TEXT,
    motivo_sin_foto     TEXT,
    fecha               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- VAC-17: en bases que ya tenían la tabla, agrega la columna sin borrar datos.
ALTER TABLE aplicaciones ADD COLUMN IF NOT EXISTS motivo_sin_foto TEXT;

CREATE INDEX IF NOT EXISTS idx_aplicaciones_animal_fecha ON aplicaciones (animal_id, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_aplicaciones_usuario ON aplicaciones (usuario_id, fecha DESC);

CREATE TABLE IF NOT EXISTS recordatorios (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    animal_id       UUID NOT NULL REFERENCES animales(id) ON DELETE CASCADE,
    usuario_id      UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    aplicacion_id   UUID REFERENCES aplicaciones(id) ON DELETE SET NULL,
    tipo            TEXT NOT NULL CHECK (tipo IN ('VACUNA', 'DESPARASITANTE', 'REFUERZO', 'OTRO')),
    descripcion     TEXT,
    vence           TIMESTAMPTZ NOT NULL,
    repeticion      TEXT,
    completado      TIMESTAMPTZ,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recordatorios_pendientes ON recordatorios (animal_id, vence) WHERE completado IS NULL;
CREATE INDEX IF NOT EXISTS idx_recordatorios_usuario ON recordatorios (usuario_id, vence);
-----------------------------------------------------------------
--6. Visión, Contraste Peso Real, Retroalimentacion Dataset
----------------------------------------------------------------=
CREATE TABLE IF NOT EXISTS estimaciones (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    animal_id                UUID NOT NULL REFERENCES animales(id) ON DELETE CASCADE,
    usuario_id               UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    novedad_contraste_id     UUID REFERENCES novedades(id) ON DELETE SET NULL,
    tipo                     TEXT NOT NULL CHECK (tipo IN ('PESO', 'SALUD', 'EMOCIONAL')),
    valor                    NUMERIC(8,2) NOT NULL,
    margen                   NUMERIC(8,2),
    peso_real_kg             NUMERIC(8,2) CHECK (peso_real_kg IS NULL OR peso_real_kg > 0),
    error_kg                 NUMERIC(8,2) GENERATED ALWAYS AS (
                                 CASE WHEN peso_real_kg IS NOT NULL THEN peso_real_kg - valor ELSE NULL END
                             ) STORED,
    requiere_reentrenamiento BOOLEAN NOT NULL DEFAULT FALSE,
    modelo                   TEXT NOT NULL,
    creado_en                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- VAC-74: resultado del análisis de fotos. No borra datos.
ALTER TABLE estimaciones ADD COLUMN IF NOT EXISTS nivel TEXT CHECK (nivel IN ('SIN_SENALES', 'REVISAR', 'VETERINARIO'));
ALTER TABLE estimaciones ADD COLUMN IF NOT EXISTS clave_idempotencia UUID UNIQUE;
-- VAC-76: un animal que no es de la finca no tiene ficha; se guarda con un nombre hasta que se registre.
ALTER TABLE estimaciones ALTER COLUMN animal_id DROP NOT NULL;
ALTER TABLE estimaciones ADD COLUMN IF NOT EXISTS nombre TEXT;
-- VAC-27: lo que nota la persona. `nivel`, `valor` y `modelo` son de las fotos: sin ellas quedan vacíos.
ALTER TABLE estimaciones ADD COLUMN IF NOT EXISTS senales TEXT[] NOT NULL DEFAULT '{}'
    CHECK (senales <@ ARRAY['NO_COME', 'BULTOS', 'UBRE_HINCHADA', 'COJEA', 'HERIDAS', 'OJOS_LLOROSOS']);
ALTER TABLE estimaciones ALTER COLUMN valor DROP NOT NULL;
ALTER TABLE estimaciones ALTER COLUMN modelo DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_estimaciones_animal ON estimaciones (animal_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_estimaciones_usuario ON estimaciones (usuario_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_estimaciones_reentrenar ON estimaciones (requiere_reentrenamiento) WHERE requiere_reentrenamiento = TRUE;

----------------------------------------------------------------------------
--7.Archivos Multimedia, Tablas Puente(Evidencia y 4 tomas para inspección)
-----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS archivos (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id          UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    tipo                TEXT NOT NULL CHECK (tipo IN ('FOTO', 'AUDIO')),
    url_almacenamiento  TEXT NOT NULL,
    hash_integridad     TEXT NOT NULL,
    clave_idempotencia  UUID UNIQUE,
    estado_sync         TEXT NOT NULL DEFAULT 'PENDIENTE'
                        CHECK (estado_sync IN ('PENDIENTE', 'SINCRONIZADA', 'EN_CONFLICTO')),
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_archivos_usuario ON archivos (usuario_id, creado_en DESC);

CREATE TABLE IF NOT EXISTS estimacion_archivos (
    estimacion_id   UUID NOT NULL REFERENCES estimaciones(id) ON DELETE CASCADE,
    archivo_id      UUID NOT NULL REFERENCES archivos(id) ON DELETE CASCADE,
    orden_angulo    INT NOT NULL CHECK (orden_angulo BETWEEN 1 AND 4),
    PRIMARY KEY (estimacion_id, archivo_id),
    CONSTRAINT uq_estimacion_angulo UNIQUE (estimacion_id, orden_angulo)
);

CREATE TABLE IF NOT EXISTS novedad_archivos (
    novedad_id  UUID NOT NULL REFERENCES novedades(id) ON DELETE CASCADE,
    archivo_id  UUID NOT NULL REFERENCES archivos(id) ON DELETE CASCADE,
    PRIMARY KEY (novedad_id, archivo_id)
);

CREATE TABLE IF NOT EXISTS aplicacion_archivos (
    aplicacion_id   UUID NOT NULL REFERENCES aplicaciones(id) ON DELETE CASCADE,
    archivo_id      UUID NOT NULL REFERENCES archivos(id) ON DELETE CASCADE,
    PRIMARY KEY (aplicacion_id, archivo_id)
);
