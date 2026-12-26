# Secuencia: escanear el QR de un arete (VAC-43)

Flujo de la app web con la API del monolito. Los nombres de los componentes y funciones ya
existentes son los del código (`main.py`, `usuarios_service.sesion_actual`,
`auth_service.AuthService.resolver_sesion`, `AuthRepositoryPg.get_usuario_by_id`,
`aplicaciones_service.ficha`). La ruta `GET /qr/{codigo}` es el contrato acordado en la página
05 para VAC-12/VAC-13; su implementación en `animales_service` todavía está pendiente.

```mermaid
sequenceDiagram
    autonumber
    actor P as Dueño o cuidador
    participant W as App web (React PWA)
    participant M as main.py
    participant U as usuarios_service
    participant AS as AuthService
    participant AR as AuthRepositoryPg
    participant DB as PostgreSQL
    participant AN as animales_service
    participant AP as aplicaciones_service

    P->>W: Escanea el QR impreso en el arete
    W->>M: GET /qr/{codigo} con Authorization: Bearer
    M->>U: sesion_actual(credenciales)
    U->>AS: resolver_sesion(token)
    AS->>AR: get_usuario_by_id(usuario_id)
    AR->>DB: SELECT usuario y su finca
    DB-->>AR: usuario
    AR-->>AS: usuario
    AS-->>U: SesionFinca(usuario_id, finca_id)
    U-->>M: sesion
    M->>AN: buscar el QR dentro de la finca
    AN->>DB: SELECT * FROM animales WHERE qr = %s AND finca_id = %s
    DB-->>AN: animal o ningún resultado

    alt QR desconocido o de otra finca
        AN-->>M: 404
        M-->>W: aviso sin revelar datos del animal
        W-->>P: muestra el aviso
    else QR de la propia finca
        AN->>AP: ficha(animal_id, sesion)
        AP->>DB: animal, aplicaciones, novedades y fotos
        DB-->>AP: registros
        AP-->>AN: ficha
        AN-->>M: ficha
        M-->>W: 200 con la ficha
        W-->>P: abre la ficha del animal
    end
```

Sin sesión válida, `sesion_actual` corta el flujo con 401 antes de consultar el QR (CA-06). El QR
solo contiene un identificador aleatorio (`animales.qr`); no incluye datos del animal (RN-04).
