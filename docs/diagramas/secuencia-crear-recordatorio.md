# Secuencia: crear un recordatorio (VAC-43)

La tabla `recordatorios` ya está en `schema.sql`, pero el componente
`recordatorios_service.py` y las rutas `GET/POST/PATCH /recordatorios` están por crear en
VAC-22/VAC-23 (página 05). Esta secuencia fija los nombres acordados para ese módulo:
`crear_recordatorio`, `listar_recordatorios`, `actualizar_recordatorio`, con las dependencias
`Sesion`, `exigir_animal`, `get_conn` y la tabla `recordatorios`.

```mermaid
sequenceDiagram
    autonumber
    actor P as Dueño o cuidador
    participant W as App web (React PWA)
    participant M as main.py
    participant R as recordatorios_service (por crear)
    participant U as usuarios_service
    participant DB as PostgreSQL

    P->>W: Dice o escribe "vacunar a la Mora cada 15 días"
    W->>W: propone animal, tipo, fecha y repetición
    W-->>P: muestra fecha y repetición antes de guardar (CA-19)
    P->>W: corrige o confirma
    W->>M: POST /recordatorios {animal_id, tipo, descripcion, vence, repeticion, clave_idempotencia}
    M->>R: crear_recordatorio(Recordatorio, sesion)
    R->>U: exigir_animal(cur, animal_id, sesion)
    U->>DB: SELECT 1 FROM animales WHERE id = %s AND finca_id = %s
    DB-->>U: existe
    R->>DB: INSERT INTO recordatorios (animal_id, usuario_id, tipo, descripcion, vence, repeticion, aplicacion_id) ... RETURNING *
    DB-->>R: recordatorio
    R-->>M: recordatorio con su fecha y repetición
    M-->>W: 201 con el recordatorio
    W-->>P: aparece en la sección de recordatorios

    opt La persona lo completa
        P->>W: marca el recordatorio como completado
        W->>M: PATCH /recordatorios/{id} {completado: ahora}
        M->>R: actualizar_recordatorio(id, datos, sesion)
        R->>DB: UPDATE recordatorios ... WHERE id = %s
        R->>DB: si repeticion no es nula, INSERT INTO recordatorios el siguiente (RN-09)
        DB-->>R: recordatorio actualizado y siguiente
        R-->>M: recordatorio actualizado
        M-->>W: 200
        W-->>P: lo marca como completado y muestra el siguiente si toca
    end
```

La lista se lee con `GET /recordatorios` usando `listar_recordatorios(sesion)`, siempre filtrada
por la finca de la sesión y separada en vencidos, de hoy y próximos (CA-20). `Sesion` y
`exigir_animal` son los nombres ya existentes en `usuarios_service.py`.
