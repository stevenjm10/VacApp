# Secuencia: escanear el QR de un arete (VAC-43)

Recorrido acordado con Julián (VAC-13), igual que el diagrama publicado en la página 05 y en
Jira. La ficha del animal está en `tratamientos_service.ficha`, no en `animales_service`.
La ruta `GET /qr/{codigo}` está **por crear** en `animales_service` (VAC-13); la imagen PNG
mantiene esa etiqueta hasta integrarla en `dev`.

```mermaid
sequenceDiagram
    autonumber
    actor P as Dueño o cuidador
    participant W as App web (React PWA)
    participant U as usuarios_service
    participant AN as animales_service
    participant T as tratamientos_service
    participant DB as PostgreSQL

    P->>W: Escanea el arete con la cámara
    W->>W: Lee el código del QR

    opt Sin sesión
        W-->>P: Pide entrar
        P->>W: Correo o teléfono y contraseña
        W->>U: POST /sesiones {identificador, password}
        U-->>W: token y sesión
    end

    W->>AN: GET /qr/{codigo} «por crear» con Authorization: Bearer
    AN->>U: sesion_actual(credenciales)
    U-->>AN: SesionFinca
    AN->>DB: SELECT animales WHERE qr = codigo AND finca_id = sesion.finca_id
    DB-->>AN: animal o ningún resultado

    alt QR desconocido o de otra finca
        AN-->>W: 404
        W-->>P: Aviso: no se reconoce este QR
    else Animal encontrado
        AN-->>W: animal_id
        W->>T: GET /tratamientos/ficha/{animal_id}
        T->>DB: animal, finca, aplicaciones y fotos
        DB-->>T: registros
        T-->>W: ficha
        W-->>P: Muestra la ficha del animal
    end
```

Sin sesión válida, `sesion_actual` corta el flujo con 401 antes de consultar el QR (CA-06). El QR
solo contiene un identificador aleatorio (`animales.qr`); no incluye datos del animal (RN-04).
