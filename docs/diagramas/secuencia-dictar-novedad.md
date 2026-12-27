# Secuencia: dictar una novedad (VAC-43)

Flujo del dictado con los nombres reales del código de `monolito/dev`: `main.py`,
`archivos_service`, `dictados_service`, `voz_service`, `interprete_service`,
`groq_cliente`, `usuarios_service`, `bitacoras_service`, `tratamientos_service` y
`database/db.py`. La app **primero transcribe** (`POST /dictados/transcribir`), después
**interpreta** (`POST /dictados/interpretar`) y, al confirmar cada propuesta, sube el audio a
`POST /archivos`, guarda el dictado con `POST /dictados` y confirma como aplicación o como
novedad de bitácora con foto o `motivo_sin_foto` (RN-05).

```mermaid
sequenceDiagram
    autonumber
    actor P as Dueño o cuidador
    participant W as App web (React PWA)
    participant M as main.py
    participant AR as archivos_service
    participant D as dictados_service
    participant U as usuarios_service
    participant V as voz_service (VAC-20)
    participant IA as interprete_service (VAC-21)
    participant G as groq_cliente
    participant T as tratamientos_service
    participant B as bitacoras_service
    participant DB as PostgreSQL

    P->>W: Graba el dictado
    W->>M: POST /dictados/transcribir (audio)
    M->>U: sesion_actual(credenciales)
    U-->>M: SesionFinca
    M->>D: transcribir(request, sesion)
    D->>V: transcribir(audio, tipo)
    V-->>D: texto
    D-->>M: {texto}
    M-->>W: 200 {texto}
    W-->>P: Muestra el texto para corregirlo

    W->>M: POST /dictados/interpretar {texto, hoy}
    M->>U: sesion_actual(credenciales)
    U-->>M: SesionFinca
    M->>D: interpretar(TextoDictado, sesion)
    D->>IA: extraer(texto)
    IA->>G: pedir("chat/completions", ...)
    G-->>IA: novedades propuestas
    IA-->>D: propuestas
    D->>DB: SELECT id, nombre, arete, lote FROM animales WHERE finca_id = %s
    DB-->>D: animales de la finca
    D->>IA: candidatos(mencion, animales)
    IA-->>D: animal_id y candidatos
    D-->>M: {novedades, recordatorios}
    M-->>W: propuestas por animal
    W-->>P: Muestra cada propuesta para elegir animal, tipo, nota y evidencia

    opt La persona confirma una propuesta
        W->>M: POST /archivos (AUDIO y clave_idempotencia)
        M->>AR: subir_archivo(archivo, clave_idempotencia, sesion)
        AR->>DB: INSERT INTO archivos (tipo='AUDIO', ...)
        DB-->>AR: archivo {id}
        AR-->>M: archivo {id}
        M-->>W: 200 archivo {id} (referencia_audio)

        W->>M: POST /dictados {animal_id, referencia_audio, texto, clave_idempotencia}
        M->>D: crear_dictado(Dictado, sesion)
        D->>U: exigir_animal(cur, animal_id, sesion)
        D->>AR: exigir_archivos(cur, "AUDIO", [referencia_audio], sesion)
        D->>DB: INSERT INTO dictados (estado='TRANSCRITO', ...) RETURNING *
        DB-->>D: dictado {id}
        D-->>M: {dictado, borrador}
        M-->>W: 200 con dictado_id

        alt Adjunta una o varias fotos
            W->>M: POST /archivos (FOTO y clave_idempotencia) por cada foto
            M->>AR: subir_archivo(archivo, clave_idempotencia, sesion)
            AR->>DB: INSERT INTO archivos (tipo='FOTO', ...)
            DB-->>AR: archivo {id}
            AR-->>M: archivo {id}
            M-->>W: 200 archivo {id}
        else No hay foto
            W-->>P: Pide el motivo de que no haya foto
            P-->>W: Escribe motivo_sin_foto
        end

        alt Confirma como aplicación
            W->>M: POST /tratamientos {animal_id, dictado_id, tipo, producto, dosis, fecha_inicio, fotos o motivo_sin_foto}
            M->>T: registrar_tratamiento(Tratamiento, sesion)
            T->>U: exigir_animal(cur, animal_id, sesion)
            T->>AR: exigir_archivos(cur, "FOTO", fotos, sesion)
            T->>DB: SELECT 1 FROM dictados WHERE id = %s AND animal_id = %s
            DB-->>T: dictado del animal
            T->>DB: INSERT INTO aplicaciones y aplicacion_archivos
            DB-->>T: aplicación con foto_pendiente
            T-->>M: aplicación
            M-->>W: 200
        else Confirma como novedad de bitácora
            W->>M: POST /bitacoras {animal_id, dictado_id, nota, fotos o motivo_sin_foto}
            M->>B: escribir_bitacora(Bitacora, sesion)
            B->>U: exigir_animal(cur, animal_id, sesion)
            B->>AR: exigir_archivos(cur, "FOTO", fotos, sesion)
            B->>DB: SELECT 1 FROM dictados d JOIN usuarios u ... (mismo animal y finca)
            DB-->>B: dictado del animal
            B->>DB: INSERT INTO novedades (origen='DICTADO_VOZ', ...) y novedad_archivos
            DB-->>B: novedad con foto_pendiente
            B-->>M: novedad con registrada_por
            M-->>W: 200
        end
        W-->>P: El registro confirmado queda en la ficha del animal
    end
```

Si se descarta el borrador no se llama a `POST /dictados`, `POST /tratamientos` ni
`POST /bitacoras`, y no se guarda ningún registro confirmado (CA-18). Un dictado sin animal
identificable no se adivina: la app lo pregunta antes de enviar `animal_id` (RN-07).

**Por crear (VAC-31):** la cola local en el teléfono (IndexedDB) para guardar audio y registros
sin conexión y reintentarlos al volver la señal con la misma `clave_idempotencia`. Hoy esa cola
todavía no existe.
