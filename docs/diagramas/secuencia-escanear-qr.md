# Secuencia: escanear el QR de un arete (VAC-43, VAC-13)

Recorrido implementado en VAC-13 (PR #45), igual que el diagrama publicado en la página 05 y en
Jira. La ruta `GET /qr/{codigo}` ya existe en `animales_service.router_qr` (`animal_por_qr`), y la
ficha del animal se obtiene en `tratamientos_service.ficha`, no en `animales_service`.

```mermaid
sequenceDiagram
    autonumber
    actor P as Dueño o cuidador
    participant W as App web (React PWA)
    participant L as lector.js (BarcodeDetector o jsqr)
    participant U as usuarios_service
    participant AN as animales_service (router_qr)
    participant T as tratamientos_service
    participant DB as PostgreSQL

    P->>W: Pulsa «Escanear» en Animales
    W-->>P: Explica para qué usa la cámara y pide permiso
    P-->>W: Permite la cámara
    W->>L: Lee el código dentro del recuadro
    L-->>W: texto del QR
    W->>W: Apaga la cámara y descarta QR que no sea de VacApp

    opt Sin sesión al abrir la ficha escaneada
        W-->>P: Ingresa para ver la ficha escaneada
        P->>W: Correo o teléfono y contraseña
        W->>U: POST /sesiones {identificador, password}
        U-->>W: token y sesión
    end

    W->>AN: GET /qr/{codigo} con Authorization: Bearer
    AN->>U: sesion_actual(credenciales)
    alt Sesión vencida
        U-->>AN: 401
        AN-->>W: 401
        W-->>P: Tu sesión venció. Entra otra vez para abrir la ficha
        P->>W: Correo o teléfono y contraseña
        W->>U: POST /sesiones {identificador, password}
        U-->>W: token y sesión
        W->>AN: GET /qr/{codigo} (reintento)
        AN->>U: sesion_actual(credenciales)
        U-->>AN: SesionFinca
    else Sesión válida
        U-->>AN: SesionFinca
    end
    AN->>DB: SELECT * FROM animales WHERE qr = codigo AND finca_id = sesion.finca_id
    DB-->>AN: animal o ningún resultado

    alt QR desconocido o de otra finca
        AN-->>W: 404 «Animal no encontrado» (respuesta igual en ambos casos)
        W-->>P: Aviso: no conocemos este código. Escanear otra vez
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
solo contiene un identificador aleatorio (`animales.qr`); no incluye datos del animal (RN-04). Un
código que no tiene forma de UUID de VacApp se descarta en el teléfono y no se envía al servidor ni
queda en la dirección. Un código desconocido y uno de otra finca devuelven el mismo 404 (CA-07).
