# Secuencia: dictar una novedad (VAC-43)

Flujo del dictado con los nombres actuales del código (`main.py`, `archivos_service`,
`dictados_service`, `usuarios_service`, `bitacoras_service`, `aplicaciones_service`,
`evidencia`, `database/db.py`). El audio se guarda en `archivos` antes de transcribirlo; luego
se guarda el dictado, se revisa el borrador y se confirma como aplicación o como novedad de
bitácora, con una o varias fotos o con el motivo de que no haya (RN-05).

`POST /archivos` (multipart con el archivo y `clave_idempotencia`),
`archivos_service.subir_archivo` y `referencia_audio` como UUID del archivo están en la tarea
VAC-18. El servicio de voz (VAC-20) y la extracción con IA (VAC-21) son los componentes externos
que se muestran; `dictados_service.crear_dictado` ya recibe el texto transcrito y
`dictados_service.extraer_tratamiento` devuelve el borrador.

```mermaid
sequenceDiagram
    autonumber
    actor P as Dueño o cuidador
    participant W as App web (React PWA)
    participant Q as Cola local (IndexedDB)
    participant M as main.py
    participant AR as archivos_service (VAC-18)
    participant D as dictados_service
    participant U as usuarios_service
    participant T as Servicio de voz (VAC-20)
    participant B as bitacoras_service
    participant AP as aplicaciones_service
    participant E as evidencia
    participant DB as PostgreSQL

    P->>W: Escanea el QR y dicta una novedad
    W->>W: Graba el audio
    alt Sin conexión
        W->>Q: Guarda audio, animal_id, datos y clave_idempotencia (estado PENDIENTE)
        W-->>P: Muestra «Pendiente»
    else Con conexión
        Note over W: Continúa con el guardado del audio
    end
    opt Vuelve la señal y había un pendiente
        Q-->>W: Entrega el audio y los datos con la misma clave_idempotencia
    end

    W->>M: POST /archivos (AUDIO y clave_idempotencia) con Authorization: Bearer
    M->>U: sesion_actual(credenciales)
    U-->>M: SesionFinca
    M->>AR: subir_archivo(archivo, clave_idempotencia, sesion)
    AR->>DB: INSERT INTO archivos (tipo='AUDIO', ...) RETURNING *
    DB-->>AR: archivo
    AR-->>M: archivo {id}
    M-->>W: 200 archivo {id} (referencia_audio)

    W->>T: Transcribe el audio con referencia_audio
    T-->>W: texto
    W->>M: POST /dictados {animal_id, referencia_audio, texto, clave_idempotencia}
    M->>D: crear_dictado(Dictado, sesion)
    D->>U: exigir_animal(cur, animal_id, sesion)
    U->>DB: SELECT 1 FROM animales WHERE id = %s AND finca_id = %s
    DB-->>U: existe
    D->>DB: INSERT INTO dictados ... RETURNING *
    DB-->>D: dictado
    D->>D: extraer_tratamiento(texto)
    D-->>M: {dictado, borrador}
    M-->>W: 200 con dictado y borrador
    W-->>P: Muestra transcripción y borrador para editar o confirmar

    opt La persona confirma el borrador
        alt Adjunta una o varias fotos
            W->>M: POST /archivos (FOTO y clave_idempotencia) por cada foto
            M->>AR: subir_archivo(archivo, clave_idempotencia, sesion)
            AR->>DB: INSERT INTO archivos (tipo='FOTO', ...) RETURNING *
            DB-->>AR: archivo
            AR-->>M: archivo {id}
            M-->>W: 200 archivo {id}
        else No hay foto
            W-->>P: Pide el motivo de que no haya foto
            P-->>W: Escribe motivo_sin_foto
        end

        alt Confirma como aplicación
            W->>M: POST /aplicaciones {dictado_id, tipo, producto, dosis, fecha, fotos o motivo_sin_foto}
            M->>AP: registrar_aplicacion(Aplicacion, sesion)
            AP->>U: exigir_animal(cur, animal_id, sesion)
            AP->>DB: SELECT 1 FROM dictados WHERE id = %s AND animal_id = %s
            DB-->>AP: dictado del animal
            AP->>E: normalizar_evidencia(fotos, motivo_sin_foto) y exigir_fotos
            AP->>DB: INSERT INTO aplicaciones y aplicacion_archivos
            DB-->>AP: aplicación
            AP-->>M: aplicación con autor y fotos
            M-->>W: 200
        else Confirma como novedad de bitácora
            W->>M: POST /bitacoras {animal_id, dictado_id, nota, fotos o motivo_sin_foto}
            M->>B: escribir_bitacora(Bitacora, sesion)
            B->>U: exigir_animal(cur, animal_id, sesion)
            B->>DB: SELECT 1 FROM dictados WHERE id = %s AND animal_id = %s
            DB-->>B: dictado del animal
            B->>E: normalizar_evidencia(fotos, motivo_sin_foto) y exigir_fotos
            B->>DB: INSERT INTO novedades y novedad_archivos
            DB-->>B: novedad
            B-->>M: novedad con autor y fotos
            M-->>W: 200
        end
        W-->>P: El registro confirmado queda en la ficha del animal
    end
```

Si se descarta el borrador no se llama a `POST /aplicaciones` ni a `POST /bitacoras` y no se
guarda ningún registro confirmado (CA-18). Un dictado sin animal identificable no se adivina:
la app lo pregunta antes de enviar `animal_id` (RN-07). Mientras no hay conexión el registro
queda en la cola local como «Pendiente»; al volver la señal se reintenta con la misma clave de
idempotencia, sin duplicar el audio ni el registro.
