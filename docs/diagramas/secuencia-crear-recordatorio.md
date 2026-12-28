# Secuencia: crear y completar un recordatorio (VAC-43)

El módulo `recordatorios_service.py` y las rutas `GET/POST/PATCH /recordatorios` ya existen en
`monolito/dev` (VAC-22 y VAC-23). Los nombres del código son `crear_recordatorio`,
`listar_recordatorios` y `cambiar_recordatorio`, con las dependencias `Sesion` y `exigir_animal`
de `usuarios_service`, `get_conn` y `fechas.sumar`. La repetición se guarda en
`repetir_cantidad` y `repetir_unidad` (campo `repeticion` de la tabla); no hay
`clave_idempotencia`: el teléfono genera el `id` del recordatorio y reintentar con el mismo `id`
no lo duplica.

```mermaid
sequenceDiagram
    autonumber
    actor P as Dueño o cuidador
    participant W as App web (React PWA)
    participant M as main.py
    participant R as recordatorios_service
    participant U as usuarios_service
    participant F as fechas
    participant DB as PostgreSQL

    P->>W: Dice o escribe "vacunar a la Mora cada 15 días"
    W->>W: interprete_service propone animal, tipo, vence y repetición
    W-->>P: Muestra fecha y repetición antes de guardar (CA-19)
    P->>W: Corrige o confirma
    W->>M: POST /recordatorios {id, animal_id, tipo, descripcion, vence, repetir_cantidad, repetir_unidad}
    M->>U: sesion_actual(credenciales)
    U-->>M: SesionFinca
    M->>R: crear_recordatorio(Recordatorio, sesion)
    R->>U: exigir_animal(cur, animal_id, sesion)
    U->>DB: SELECT 1 FROM animales WHERE id = %s AND finca_id = %s
    DB-->>U: existe
    R->>DB: INSERT INTO recordatorios (id, animal_id, usuario_id, tipo, descripcion, vence, repeticion) ON CONFLICT (id) DO UPDATE ... RETURNING id
    DB-->>R: id
    R-->>M: Recordatorio
    M-->>W: 200 con el recordatorio
    W-->>P: Aparece en la sección de recordatorios

    opt La persona lo completa
        P->>W: Marca el recordatorio como completado
        W->>M: PATCH /recordatorios {id, completado: true, hoy}
        M->>U: sesion_actual(credenciales)
        U-->>M: SesionFinca
        M->>R: cambiar_recordatorio(Cambio, sesion)
        R->>DB: SELECT ... WHERE r.id = %s AND a.finca_id = %s FOR UPDATE OF r
        DB-->>R: recordatorio actual (repetir_cantidad, repetir_unidad, completado)
        R->>DB: UPDATE recordatorios SET completado = CASE WHEN %s THEN COALESCE(completado, now()) END
        alt Es repetitivo y se completa por primera vez
            R->>F: sumar(hoy, repetir_cantidad, repetir_unidad)
            F-->>R: siguiente vence
            R->>DB: INSERT INTO recordatorios (id = uuid5(id, "siguiente"), ...) ON CONFLICT (id) DO NOTHING
            DB-->>R: siguiente recordatorio
        else Se deshace
            R->>DB: DELETE FROM recordatorios WHERE id = uuid5(id, "siguiente")
        end
        R-->>M: EnLista con completado
        M-->>W: 200
        W-->>P: Lo marca como completado y muestra el siguiente si toca
    end

    W->>M: GET /recordatorios
    M->>R: listar_recordatorios(sesion)
    R->>DB: pendientes de la finca y últimos 10 completados
    DB-->>R: filas con animal y repetición
    R-->>M: lista de EnLista
    M-->>W: 200
```

`Sesion` y `exigir_animal` son los nombres existentes en `usuarios_service.py`. El `id` del
siguiente recordatorio se deriva con `uuid5(id, "siguiente")`, de modo que repetir la petición no
lo duplica (RN-09).
