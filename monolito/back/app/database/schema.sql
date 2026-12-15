-- Una sola base de datos para todo el monolito.
CREATE TABLE IF NOT EXISTS usuarios (
    id      SERIAL PRIMARY KEY,
    nombre  TEXT NOT NULL,
    correo  TEXT NOT NULL UNIQUE,
    rol     TEXT NOT NULL CHECK (rol IN ('ganadero', 'veterinario', 'clinica'))
);

CREATE TABLE IF NOT EXISTS animales (
    id          SERIAL PRIMARY KEY,
    ganadero_id INT  NOT NULL REFERENCES usuarios(id),
    especie     TEXT NOT NULL CHECK (especie IN ('bovino', 'porcino', 'ovino', 'avicola')),
    arete       TEXT,               -- animal individual
    lote        TEXT,               -- aves o cerdos de engorde
    raza        TEXT,
    sexo        TEXT,
    nacimiento  DATE
);

CREATE TABLE IF NOT EXISTS consultas (
    id          SERIAL PRIMARY KEY,
    animal_id   INT  NOT NULL REFERENCES animales(id),
    sintomas    TEXT NOT NULL,      -- transcripción del audio del ganadero
    borrador_ia TEXT,
    estado      TEXT NOT NULL DEFAULT 'pendiente',
    creada      TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fichas (
    id             SERIAL PRIMARY KEY,
    consulta_id    INT  NOT NULL REFERENCES consultas(id),
    veterinario_id INT  NOT NULL REFERENCES usuarios(id),
    examen         TEXT,
    diagnostico    TEXT NOT NULL,
    tratamiento    TEXT,
    firmada        TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS controles (
    id        SERIAL PRIMARY KEY,
    animal_id INT  NOT NULL REFERENCES animales(id),
    motivo    TEXT NOT NULL,        -- vacuna, desparasitación, revisión
    fecha     DATE NOT NULL,
    hecho     BOOLEAN NOT NULL DEFAULT false
);
