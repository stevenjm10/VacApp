# Secuencia: registrar sin conexión y subir al volver la señal (VAC-31, VAC-32, VAC-62)

La cola vive en IndexedDB (`modular/front/src/offline.js`): `cambiarPendientes` lee y escribe en una
misma transacción para no perder notas mientras se sube. Cada pendiente guarda `usuario_id` y
`clave_idempotencia`; cada foto lleva su propia clave para no duplicarse al reintentar.

```mermaid
sequenceDiagram
    autonumber
    actor P as Dueño o cuidador
    participant W as SinConexion.jsx
    participant O as offline.js (IndexedDB)
    participant S as sincronizar.js
    participant AR as /api/archivos
    participant B as /api/bitacoras

    P->>W: Escribe la nota y elige hasta 3 fotos (< 8 MB)
    W->>O: cambiarPendientes(lista => [...lista, entrada])
    O-->>W: guardada con usuario_id y clave
    Note over W,O: Si no puede guardar, avisa y conserva lo escrito
    W-->>P: «Qué falta por subir» muestra la pendiente

    P->>W: Vuelve la señal o toca «Subir ahora» / «Subir todo»
    W->>S: subirTodo(usuario_id)
    S->>O: pendientes() filtradas por usuario_id
    loop cada pendiente propia (enCurso evita repetir)
        S->>AR: POST /api/archivos (clave estable por foto)
        AR-->>S: ids de fotos
        S->>B: POST /api/bitacoras (clave_idempotencia)
        B-->>S: 200 guardada
        S->>O: cambiarPendientes(lista => lista sin esa clave)
    end
    S-->>W: evento pendientes-cambiados
    W-->>P: Actualiza el contador «Por subir»
```
