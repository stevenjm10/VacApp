-- Una sola base de datos para todo el monolito.
-- El único usuario es el ganadero: él compra, aplica y registra todo.

CREATE TABLE IF NOT EXISTS usuarios (
    id        SERIAL PRIMARY KEY,
    nombre    TEXT NOT NULL,
    correo    TEXT NOT NULL UNIQUE,
    telefono  TEXT,
    direccion TEXT,
    ciudad    TEXT
);

-- Datos del carné de cada animal (o lote de aves y cerdos de engorde).
CREATE TABLE IF NOT EXISTS animales (
    id          SERIAL PRIMARY KEY,
    ganadero_id INT  NOT NULL REFERENCES usuarios(id),
    nombre      TEXT,
    especie     TEXT NOT NULL CHECK (especie IN ('bovino', 'porcino', 'ovino', 'avicola')),
    arete       TEXT,
    lote        TEXT,
    raza        TEXT,
    sexo        TEXT,
    nacimiento  DATE
);

-- Audio transcrito: lo que dijo el veterinario (o el ganadero) sobre un animal.
CREATE TABLE IF NOT EXISTS dictados (
    id        SERIAL PRIMARY KEY,
    animal_id INT  NOT NULL REFERENCES animales(id),
    texto     TEXT NOT NULL,
    creado    TIMESTAMP NOT NULL DEFAULT now()
);

-- Cada vacuna o medicamento aplicado: es la ficha/carné del animal.
CREATE TABLE IF NOT EXISTS tratamientos (
    id                  SERIAL PRIMARY KEY,
    animal_id           INT  NOT NULL REFERENCES animales(id),
    dictado_id          INT  REFERENCES dictados(id),  -- NULL si se registró a mano
    tipo                TEXT NOT NULL CHECK (tipo IN ('vacuna', 'medicamento', 'desparasitante', 'vitamina')),
    producto            TEXT NOT NULL,
    dosis               TEXT NOT NULL,                 -- "5 ml", "1 tableta"
    frecuencia_cantidad INT  CHECK (frecuencia_cantidad > 0),
    frecuencia_unidad   TEXT CHECK (frecuencia_unidad IN ('horas', 'dias', 'semanas', 'meses')),
    fecha_inicio        DATE NOT NULL,
    fecha_fin           DATE,                          -- NULL si es una sola aplicación
    indicado_por        TEXT,                          -- veterinario que lo recetó, si se sabe
    notas               TEXT,
    CHECK (fecha_fin IS NULL OR fecha_fin >= fecha_inicio)
);

-- Bitácora diaria del ganadero; animal_id NULL = nota general de la finca.
CREATE TABLE IF NOT EXISTS bitacoras (
    id          SERIAL PRIMARY KEY,
    ganadero_id INT  NOT NULL REFERENCES usuarios(id),
    animal_id   INT  REFERENCES animales(id),
    fecha       DATE NOT NULL DEFAULT CURRENT_DATE,
    nota        TEXT NOT NULL,
    creada      TIMESTAMP NOT NULL DEFAULT now()
);
