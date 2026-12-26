# Diagramas de clases del monolito (VAC-43)

Fuente editable. Los nombres de módulos, clases, funciones y campos son los del código del
sprint 1 en `monolito/back/app`; los campos de las entidades salen de
[`schema.sql`](../../monolito/back/app/database/schema.sql). Las fotos de visión y estimación
quedan para el sprint 2 (ver la sección 4).

## 1. Entidades del sprint 1

Tablas del esquema que ya usan los servicios del monolito. `Cambio` es polimórfica (`entidad` +
`entidad_id`) y por eso no tiene una relación física única.

```mermaid
classDiagram
    direction LR

    class Finca {
        +UUID id
        +String nombre
        +String nombre_normalizado
        +String ciudad
        +String direccion
        +Timestamp creado_en
    }

    class Usuario {
        +UUID id
        +UUID finca_id
        +String nombre
        +String correo
        +String telefono
        +String clave_hash
        +Timestamp creado_en
    }

    class Cambio {
        +UUID id
        +UUID usuario_id
        +String entidad
        +UUID entidad_id
        +String accion
        +JSON detalle
        +Timestamp fecha
    }

    class Animal {
        +UUID id
        +UUID finca_id
        +UUID usuario_id
        +String nombre
        +String especie
        +String arete
        +String lote
        +Integer cantidad
        +String raza
        +String sexo
        +String qr
        +Date nacimiento
        +Decimal ultimo_peso_real_kg
        +Timestamp creado_en
    }

    class Dictado {
        +UUID id
        +UUID animal_id
        +UUID usuario_id
        +String referencia_audio
        +String proveedor_stt
        +String transcripcion_cruda
        +JSON campos_extraidos
        +Decimal confianza_ia
        +UUID clave_idempotencia
        +String estado_sync
        +String estado
        +Timestamp creado_en
    }

    class Novedad {
        +UUID id
        +UUID animal_id
        +UUID usuario_id
        +UUID dictado_id
        +UUID clave_idempotencia
        +String estado_sync
        +String origen
        +Decimal peso_real_kg
        +String alimentacion
        +Timestamp fecha
        +Timestamp confirmada_en
        +String nota
        +String motivo_sin_foto
    }

    class Aplicacion {
        +UUID id
        +UUID animal_id
        +UUID usuario_id
        +UUID dictado_id
        +UUID clave_idempotencia
        +String estado_sync
        +String tipo
        +String producto
        +String dosis
        +Integer frecuencia_cantidad
        +String frecuencia_unidad
        +Date fecha_inicio
        +Date fecha_fin
        +String indicado_por
        +String notas
        +String motivo_sin_foto
        +Timestamp fecha
    }

    class Recordatorio {
        +UUID id
        +UUID animal_id
        +UUID usuario_id
        +UUID aplicacion_id
        +String tipo
        +String descripcion
        +Timestamp vence
        +String repeticion
        +Timestamp completado
        +Timestamp creado_en
    }

    class Archivo {
        +UUID id
        +UUID usuario_id
        +String tipo
        +String url_almacenamiento
        +String hash_integridad
        +UUID clave_idempotencia
        +String estado_sync
        +Timestamp creado_en
    }

    class NovedadArchivo {
        +UUID novedad_id
        +UUID archivo_id
    }

    class AplicacionArchivo {
        +UUID aplicacion_id
        +UUID archivo_id
    }

    Finca "1" --> "0..*" Usuario : tiene
    Finca "1" --> "0..*" Animal : tiene
    Usuario "1" --> "0..*" Cambio : registra
    Usuario "1" --> "0..*" Animal : registra
    Usuario "1" --> "0..*" Dictado : registra
    Usuario "1" --> "0..*" Novedad : registra
    Usuario "1" --> "0..*" Aplicacion : registra
    Usuario "1" --> "0..*" Recordatorio : crea
    Usuario "1" --> "0..*" Archivo : sube
    Animal "0..1" --> "0..*" Dictado : origina
    Animal "0..1" --> "0..*" Novedad : recibe
    Animal "1" --> "0..*" Aplicacion : recibe
    Animal "1" --> "0..*" Recordatorio : tiene
    Dictado "0..1" --> "0..*" Novedad : origina
    Dictado "0..1" --> "0..*" Aplicacion : origina
    Aplicacion "0..1" --> "0..*" Recordatorio : origina
    Novedad "1" --> "0..*" NovedadArchivo : adjunta
    Archivo "1" --> "0..*" NovedadArchivo : aparece_en
    Aplicacion "1" --> "0..*" AplicacionArchivo : adjunta
    Archivo "1" --> "0..*" AplicacionArchivo : aparece_en
```

## 2. Cuentas y acceso: módulos y clases del código

Nombres reales de módulos y clases: `auth_service`, `usuarios_service`,
`database/auth_repository.py`, `database/db.py` y `main.py`. Las funciones y métodos son los
que existen en el código.

```mermaid
classDiagram
    direction LR

    class main {
        <<módulo>>
        +app
    }

    class db {
        <<módulo>>
        +DATABASE_URL
        +get_conn()
    }

    class auth_service {
        <<módulo>>
        +JWT_SECRET
        +normalizar_finca(nombre)
        +normalizar_correo(correo)
        +normalizar_telefono(telefono)
        +_hash_password(password)
        +_verify_password(password, clave_hash)
    }

    class AuthService {
        -repo
        +jwt_ttl_horas
        +registrar(...)
        +login(identificador, password)
        +resolver_sesion(token)
        +validar_pertenencia_finca(sesion, entidad_finca_id)
        +_buscar_usuario_por_identificador(raw)
        +_emitir_token(sesion)
    }

    class SesionFinca {
        +UUID usuario_id
        +UUID finca_id
        +String nombre
        +String finca_nombre
        +String correo
        +String telefono
    }

    class AuthError {
        <<exception>>
    }

    class AuthRepository {
        <<Protocol>>
        +get_finca_by_id(finca_id)
        +get_finca_by_nombre_normalizado(nombre_normalizado)
        +create_finca(...)
        +get_usuario_by_correo(correo_norm)
        +get_usuario_by_telefono(telefono_norm)
        +get_usuario_by_id(usuario_id)
        +create_usuario(...)
        +registrar_cambio(...)
    }

    class AuthRepositoryPg {
        -cur
        +_uno(sql, params)
        +get_finca_by_id(finca_id)
        +get_finca_by_nombre_normalizado(nombre_normalizado)
        +create_finca(...)
        +get_usuario_by_correo(correo_norm)
        +get_usuario_by_telefono(telefono_norm)
        +get_usuario_by_id(usuario_id)
        +create_usuario(...)
        +registrar_cambio(...)
    }

    class usuarios_service {
        <<módulo>>
        +router
        +Sesion
        +sesion_actual(credenciales)
        +exigir_animal(cur, animal_id, sesion)
        +crear_cuenta(c: CuentaNueva)
        +entrar(a: Acceso)
        +personas_de_la_finca(sesion)
    }

    class CuentaNueva {
        +String finca_nombre
        +UUID codigo_finca
        +String nombre
        +String correo
        +String telefono
        +String password
        +String ciudad
        +String direccion
    }

    class Acceso {
        +String identificador
        +String password
    }

    main --> usuarios_service : incluye router
    main --> db : usa get_conn
    usuarios_service --> AuthService : usa
    usuarios_service --> AuthRepositoryPg : construye
    usuarios_service --> SesionFinca : devuelve
    usuarios_service --> CuentaNueva : recibe
    usuarios_service --> Acceso : recibe
    usuarios_service --> AuthError : captura
    usuarios_service --> db : get_conn
    auth_service --> AuthService : define
    auth_service --> SesionFinca : define
    auth_service --> AuthError : define
    auth_service --> AuthRepository : define
    AuthService o--> AuthRepository : repo
    AuthRepositoryPg ..|> AuthRepository : implementa
    AuthService --> SesionFinca : construye
    AuthService --> AuthError : lanza
```

## 3. Animales, bitácora, aplicaciones y dictados: módulos y clases del código

Cada módulo de servicio conserva su nombre de archivo. `Aplicacion` tiene el alias
`Tratamiento = Aplicacion` y las rutas `/tratamientos*` como compatibilidad de nombres
anteriores; la lógica vive en `aplicaciones_service.py`.

```mermaid
classDiagram
    direction LR

    class main {
        <<módulo>>
        +app
    }

    class db {
        <<módulo>>
        +DATABASE_URL
        +get_conn()
    }

    class usuarios_service {
        <<módulo>>
        +Sesion
        +sesion_actual(credenciales)
        +exigir_animal(cur, animal_id, sesion)
    }

    class evidencia {
        <<módulo>>
        +normalizar_evidencia(fotos, motivo_sin_foto)
        +exigir_fotos(cur, fotos, sesion)
    }

    class animales_service {
        <<módulo>>
        +router
        +ESPECIES
        +_texto(valor)
        +_datos_validados(a: Animal)
        +_buscar_por_arete(cur, finca_id, arete)
        +_error_arete_repetido(arete, existente)
        +registrar_animal(a: Animal, sesion)
        +inventario(sesion, especie)
    }

    class Animal {
        +String nombre
        +String especie
        +String arete
        +String lote
        +Integer cantidad
        +String raza
        +String sexo
        +Date nacimiento
    }

    class bitacoras_service {
        <<módulo>>
        +router
        +_leer_novedad(cur, novedad_id, finca_id)
        +_listar_novedades(cur, finca_id, desde, hasta, animal_id)
        +novedades_de_animal(cur, animal_id, finca_id)
        +escribir_bitacora(b: Bitacora, sesion)
        +leer_bitacoras(sesion, desde, hasta, animal_id)
        +reporte(sesion, desde, hasta)
    }

    class Bitacora {
        +UUID animal_id
        +UUID dictado_id
        +Date fecha
        +String nota
        +List~UUID~ fotos
        +String motivo_sin_foto
        +UUID clave_idempotencia
    }

    class aplicaciones_service {
        <<módulo>>
        +router
        +TIPOS
        +UNIDADES_FRECUENCIA
        +_texto(valor)
        +_datos_validados(a: Aplicacion)
        +_leer_aplicacion(cur, aplicacion_id, finca_id)
        +registrar_aplicacion(t: Aplicacion, sesion)
        +ficha(animal_id, sesion)
        +aplicaciones_activas(sesion)
    }

    class Aplicacion {
        +UUID animal_id
        +UUID dictado_id
        +String tipo
        +String producto
        +String dosis
        +Date fecha
        +Date fecha_inicio
        +Date fecha_fin
        +Integer frecuencia_cantidad
        +String frecuencia_unidad
        +String indicado_por
        +String notas
        +List~UUID~ fotos
        +String motivo_sin_foto
        +UUID clave_idempotencia
    }

    class dictados_service {
        <<módulo>>
        +router
        +extraer_tratamiento(texto)
        +crear_dictado(d: Dictado, sesion)
    }

    class Dictado {
        +UUID animal_id
        +String referencia_audio
        +String texto
        +UUID clave_idempotencia
    }

    main --> animales_service : incluye router
    main --> dictados_service : incluye router
    main --> aplicaciones_service : incluye router
    main --> bitacoras_service : incluye router
    main --> usuarios_service : sesión
    main --> db : get_conn
    animales_service --> Animal : recibe
    animales_service --> usuarios_service : Sesion y exigir_animal
    animales_service --> db : get_conn
    bitacoras_service --> Bitacora : recibe
    bitacoras_service --> usuarios_service : Sesion y exigir_animal
    bitacoras_service --> evidencia : valida fotos o motivo
    bitacoras_service --> db : get_conn
    aplicaciones_service --> Aplicacion : recibe
    aplicaciones_service --> usuarios_service : Sesion y exigir_animal
    aplicaciones_service --> evidencia : valida fotos o motivo
    aplicaciones_service --> bitacoras_service : novedades_de_animal
    aplicaciones_service --> db : get_conn
    dictados_service --> Dictado : recibe
    dictados_service --> usuarios_service : Sesion y exigir_animal
    dictados_service --> db : get_conn

    note for usuarios_service "Sesion = Annotated[SesionFinca, Depends(sesion_actual)]"
    note for aplicaciones_service "También expone registrar_tratamiento y tratamientos_activos como alias"
    note for bitacoras_service "reporte() devuelve aplicaciones y tratamientos; ficha() devuelve ambas vistas"
```

`tratamientos_service.py` solo reexporta los nombres de `aplicaciones_service.py` para no romper
importaciones anteriores; no tiene lógica propia. `evidencia.py` concentra la regla RN-05 para
novedades y aplicaciones. `dictados_service.extraer_tratamiento` sigue siendo el marcador de
posición documentado en el código hasta conectar el servicio de IA (VAC-20/VAC-21).

## 4. Visión, estimaciones y fotos: sprint 2

El esquema ya reserva las tablas de visión, pero sus servicios son del sprint 2. Una estimación
sale de un `Animal` y puede llevar una o varias fotos en `EstimacionArchivo` (filas de la tabla
puente); la clase no declara cuatro fotos fijas. Los campos son los que ya están en
`schema.sql`:

```mermaid
classDiagram
    direction LR

    class Estimacion {
        +UUID id
        +UUID animal_id
        +UUID usuario_id
        +UUID novedad_contraste_id
        +String tipo
        +Decimal valor
        +Decimal margen
        +Decimal peso_real_kg
        +Decimal error_kg
        +Boolean requiere_reentrenamiento
        +String modelo
        +Timestamp creado_en
    }

    class EstimacionArchivo {
        +UUID estimacion_id
        +UUID archivo_id
        +Integer orden_angulo
    }

    class Archivo {
        +UUID id
        +UUID usuario_id
        +String tipo
        +String url_almacenamiento
        +String hash_integridad
        +UUID clave_idempotencia
        +String estado_sync
        +Timestamp creado_en
    }

    Animal "1" --> "0..*" Estimacion : origina
    Estimacion "1" --> "1..*" EstimacionArchivo : adjunta
    Archivo "1" --> "0..*" EstimacionArchivo : es
    Novedad "0..1" --> "0..*" Estimacion : contrasta
```

`Animal` y `Novedad` son las clases de las secciones 1 y 3. En el sprint 1 solo se guarda la
evidencia de una novedad o aplicación (una o varias fotos, o el motivo de que no haya). El modelo
de datos completo, con todas las tablas y claves foráneas, está en
[`modelo-datos.md`](../modelo-datos.md).
