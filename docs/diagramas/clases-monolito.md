# Diagramas de clases del monolito modular (VAC-43, VAC-62)

Fuente editable. Las secciones 1 a 3 describen las clases del sprint 1 y la sección 4 añade los
servicios del sprint 2 en `modular/back/app` y `modular/front/src`: análisis de fotos, avisos push,
recuperación de clave, autenticación y trabajo sin conexión. Los nombres y campos salen del código
de `modular/dev` y de [`schema.sql`](../../modular/back/app/database/schema.sql).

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

## 3. Animales, archivos, bitácora, aplicaciones, dictados y recordatorios: módulos y clases del código

Cada módulo de servicio conserva su nombre de archivo. Las rutas canónicas de aplicaciones son
`/aplicaciones*` y sus alias `/tratamientos*`; la lógica vive en `tratamientos_service.py` con la
clase `Tratamiento`. La validación de fotos o motivo (RN-05) vive en
`archivos_service.exigir_archivos` y en los propios servicios.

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
        +router
        +Sesion
        +sesion_actual(credenciales)
        +exigir_animal(cur, animal_id, sesion)
        +crear_cuenta(c: CuentaNueva)
        +entrar(a: Acceso)
        +personas_de_la_finca(sesion)
    }

    class animales_service {
        <<módulo>>
        +router
        +Especie
        +registrar_animal(a: Animal, sesion)
        +inventario(sesion, especie)
    }

    class Animal {
        +String nombre
        +Especie especie
        +String arete
        +String lote
        +String raza
        +String sexo
        +Date nacimiento
        +String qr
        +Integer cantidad
    }

    class archivos_service {
        <<módulo>>
        +router
        +MAXIMO_MB
        +FORMATOS
        +reconocer(datos)
        +exigir_archivos(cur, tipo, ids, sesion)
        +subir_archivo(archivo, clave_idempotencia, sesion)
        +ver_archivo(archivo_id, sesion)
    }

    class Archivo {
        +UUID id
        +Literal tipo
        +datetime creado_en
    }

    class bitacoras_service {
        <<módulo>>
        +router
        +escribir_bitacora(b: Bitacora, sesion)
        +leer_bitacoras(sesion, desde, hasta, animal_id)
        +reporte(sesion, desde, hasta)
    }

    class Bitacora {
        +UUID animal_id
        +UUID dictado_id
        +Date fecha
        +String nota
        +Float peso_real_kg
        +String alimentacion
        +List~UUID~ fotos
        +String motivo_sin_foto
        +UUID clave_idempotencia
    }

    class tratamientos_service {
        <<módulo>>
        +router
        +Tipo
        +FOTOS
        +Unidad
        +registrar_tratamiento(t: Tratamiento, sesion)
        +ficha(animal_id, sesion)
        +tratamientos_activos(sesion)
    }

    class Tratamiento {
        +UUID animal_id
        +UUID dictado_id
        +Tipo tipo
        +String producto
        +String dosis
        +Integer frecuencia_cantidad
        +Unidad frecuencia_unidad
        +Date fecha_inicio
        +Date fecha_fin
        +String indicado_por
        +String notas
        +List~UUID~ fotos
        +String motivo_sin_foto
        +UUID clave_idempotencia
    }

    class dictados_service {
        <<módulo>>
        +router
        +transcribir(request, sesion)
        +interpretar(d: TextoDictado, sesion)
        +crear_dictado(d: Dictado, sesion)
        +extraer_tratamiento(texto)
    }

    class voz_service {
        <<módulo>>
        +_formulario(tipo)
        +transcribir(audio, tipo)
    }

    class interprete_service {
        <<módulo>>
        +MODELO
        +extraer(texto)
        +candidatos(mencion, animales)
    }

    class groq_cliente {
        <<módulo>>
        +pedir(ruta, cuerpo, tipo, fallo)
    }

    class recordatorios_service {
        <<módulo>>
        +router
        +crear_recordatorio(r: Recordatorio, sesion)
        +listar_recordatorios(sesion)
        +cambiar_recordatorio(c: Cambio, sesion)
    }

    class Recordatorio {
        +UUID id
        +UUID animal_id
        +TipoRecordatorio tipo
        +String descripcion
        +Date vence
        +Integer repetir_cantidad
        +UnidadRepeticion repetir_unidad
    }

    class fechas {
        <<módulo>>
        +sumar(hoy, cantidad, unidad)
        +vencimiento(texto, hoy)
    }

    main --> usuarios_service : incluye router
    main --> animales_service : incluye router
    main --> archivos_service : incluye router
    main --> dictados_service : incluye router
    main --> tratamientos_service : incluye router
    main --> bitacoras_service : incluye router
    main --> recordatorios_service : incluye router
    main --> db : get_conn
    animales_service --> Animal : recibe
    animales_service --> usuarios_service : Sesion
    archivos_service --> Archivo : devuelve
    archivos_service --> usuarios_service : Sesion
    bitacoras_service --> Bitacora : recibe
    bitacoras_service --> archivos_service : exigir_archivos
    bitacoras_service --> usuarios_service : Sesion y exigir_animal
    tratamientos_service --> Tratamiento : recibe
    tratamientos_service --> archivos_service : exigir_archivos
    tratamientos_service --> usuarios_service : Sesion y exigir_animal
    dictados_service --> voz_service : transcribir
    dictados_service --> interprete_service : extraer y candidatos
    interprete_service --> groq_cliente : pedir
    dictados_service --> archivos_service : exigir_archivos
    dictados_service --> usuarios_service : Sesion y exigir_animal
    recordatorios_service --> Recordatorio : recibe
    recordatorios_service --> fechas : sumar y vencimiento
    recordatorios_service --> usuarios_service : Sesion y exigir_animal

    note for usuarios_service "Sesion = Annotated[SesionFinca, Depends(sesion_actual)]"
    note for dictados_service "POST /dictados/transcribir y POST /dictados/interpretar no guardan nada"
    note for recordatorios_service "PATCH /recordatorios lleva el id en el cuerpo y llama a cambiar_recordatorio"
```

`dictados_service.extraer_tratamiento` sigue siendo el marcador de posición documentado en el
código para el borrador del tratamiento; la interpretación con IA vive en `interprete_service`.

## 4. Visión, estimaciones y fotos: monolito modular

En el sprint 2 los servicios de análisis ya están implementados y los campos nuevos están en `schema.sql`. Una estimación
sale de un `Animal` y puede llevar una o varias fotos en `EstimacionArchivo` (filas de la tabla
puente); la clase no declara cuatro fotos fijas. Los campos son los que ya están en
`schema.sql`:

```mermaid
classDiagram
    direction LR

    class Estimacion {
        +UUID id
        +UUID animal_id (nullable desde VAC-76)
        +String nombre (animal de fuera)
        +UUID clave_idempotencia
        +String nivel (SIN_SENALES, REVISAR, VETERINARIO)
        +String[] senales (VAC-27)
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

## 5. Servicios y módulos añadidos en el monolito modular (sprint 2)

Los módulos añadidos del sprint 2 viven en `modular/back/app/comun` y `modular/back/app/modulos/vision`,
con su interfaz pública en cada `__init__.py`, y en `modular/front/src` para la PWA y el modo sin señal.

```mermaid
classDiagram
    direction LR

    class analisis_service {
        +POST /analisis
        +GET /analisis?animal_id=
        +analizar(fotos, senales)
        +regla_de_tres_niveles()
    }
    class modelos {
        +HerdHealthVision.onnx
        +EfficientNet-B3.onnx
        +predecir(foto)
    }
    class push_service {
        +GET /push/config
        +POST /push/suscripciones
        +DELETE /push/suscripciones
        +enviar_avisi()
    }
    class recuperacion_service {
        +POST /recuperar/enlace
        +POST /recuperar/clave
    }
    class auth_service {
        +INTENTOS_MAXIMOS = 5
        +ESPERA_SEGUNDOS = 900
        +login(identificador, password)
        +resolver_sesion(token)
    }
    class voz_recordatorios {
        +recordatorios_vencidos()
        +ventana_de_1_dia()
    }
    class offline {
        +cambiarPendientes(cambio)
        +pendientes()
        +guardarAnimales(lista)
        +leerFoto(archivo)
    }
    class sincronizar {
        +subirPendiente(clave, usuarioId)
        +subirTodo(usuarioId)
        +estaSubiendo(clave)
    }
    class sw {
        +install: cache BASE
        +fetch: red primero en páginas
        +push: muestra aviso
        +notificationclick: abre /recordatorios?ver=id
    }

    analisis_service --> modelos : usa los dos modelos
    analisis_service --> Estimacion : guarda nivel, motivo y senales
    push_service --> voz_recordatorios : recordatorios_vencidos()
    push_service --> Cambio : entidad=push y avisos_push
    push_service ..> sw : Web Push
    recuperacion_service --> Cambio : enlace de un solo uso
    auth_service --> usuarios_service : SesionFinca
    offline --> sincronizar : cola transaccional en IndexedDB
    sincronizar --> Novedad : POST /api/bitacoras
    sincronizar --> Archivo : POST /api/archivos (clave por foto)
    sw --> offline : PWA sin señal
```
