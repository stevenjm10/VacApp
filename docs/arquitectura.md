# Diagramas C4 (VAC-45)

Fuente editable. La explicación está en
[05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433).

Línea punteada: todavía no existe en el código.

## Nivel 1 · Contexto

```mermaid
flowchart LR
  P["<b>Dueño o cuidador</b><br/>[Persona]<br/>Registra, consulta y confirma"]
  Q["<b>Arete con QR</b><br/>[Objeto físico]<br/>Identifica al animal"]
  V["<b>VacApp</b><br/>[Sistema]<br/>Sigue a cada animal desde que nace:<br/>bitácora, dictado, fotos y recordatorios"]
  T["<b>Servicio de voz</b><br/>[Sistema externo]<br/>Convierte audio en texto"]
  I["<b>Servicio de IA</b><br/>[Sistema externo]<br/>Saca los datos del texto"]
  N["<b>Servicio de notificaciones</b><br/>[Sistema externo]<br/>Web Push del navegador"]
  P -->|"usa"| V
  P -.->|"escanea"| Q
  Q -.->|"abre la ficha en"| V
  V -->|"envía el audio"| T
  V -->|"envía el texto"| I
  V -.->|"pide el aviso"| N
  N -.->|"avisa al teléfono"| P
  classDef persona fill:#164B35,stroke:#164B35,color:#fff
  classDef sistema fill:#1F845A,stroke:#164B35,color:#fff
  classDef externo fill:#F1F2F4,stroke:#626F86,color:#172B4D
  class P persona
  class V sistema
  class Q,T,I,N externo
```

## Nivel 2 · Contenedores

```mermaid
flowchart TB
  P["<b>Dueño o cuidador</b><br/>[Persona]"]
  subgraph V["VacApp"]
    direction TB
    W["<b>App</b><br/>[React y Vite, PWA]<br/>Pantallas, cámara, micrófono y QR"]
    X[("<b>Datos en el teléfono</b><br/>[IndexedDB]<br/>Sprint 3")]
    A["<b>API</b><br/>[Python, FastAPI]<br/>Reglas, acceso y coordinación"]
    M["<b>Modelos de visión</b><br/>[Python]<br/>Calidad de foto y salud<br/>Sprint 2"]
    B[("<b>Base de datos</b><br/>[PostgreSQL 16]<br/>Fincas, animales y registros")]
    F[("<b>Archivos</b><br/>[Carpeta local, S3 en AWS]<br/>Fotos y audios")]
  end
  T["<b>Voz</b><br/>[Sistema externo]"]
  I["<b>IA</b><br/>[Sistema externo]"]
  N["<b>Notificaciones</b><br/>[Sistema externo, sprint 2]"]
  P -->|"usa"| W
  W -.->|"guarda sin conexión"| X
  W -->|"JSON por HTTPS"| A
  A -->|"SQL"| B
  A -->|"guarda y lee"| F
  A -.->|"pide el análisis"| M
  A -->|"audio"| T
  A -->|"texto"| I
  A -.->|"aviso"| N
  classDef persona fill:#164B35,stroke:#164B35,color:#fff
  classDef parte fill:#E3FCEF,stroke:#1F845A,color:#172B4D
  classDef futuro fill:#fff,stroke:#1F845A,color:#172B4D,stroke-dasharray:5 4
  classDef externo fill:#F1F2F4,stroke:#626F86,color:#172B4D
  class P persona
  class W,A,B,F parte
  class X,M futuro
  class T,I,N externo
```

## Nivel 3 · Módulos de la API (monolito modular)

La API es un solo programa con una sola base de datos, dividido en módulos dentro de `modular/back/app/modulos`.

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 80, "rankSpacing": 90}}}%%
flowchart TB
    R["<b>main.py</b><br/>Junta las rutas y conecta los módulos"]

    subgraph MOD["Módulos (app/modulos)"]
        direction LR
        VR["<b>voz_recordatorios</b><br/>Dictado y recordatorios"]
        AN["<b>animales</b><br/>Registro, QR, bitácora,<br/>tratamientos, reportes e historial"]
        VI["<b>vision</b><br/>Análisis de fotos"]
        SI["<b>sincronizacion</b><br/>Sin código todavía"]

        VR -- "interfaz pública" --> AN
        AN -. "funciones vía main.py" .-> VR
        VI -- "interfaz pública" --> AN
        AN ~~~ SI
    end

    C["<b>comun</b><br/>Cuentas, sesión, archivos y cambios"]
    DB[("<b>PostgreSQL</b><br/>Una sola base de datos")]

    R --> MOD
    R --> C
    MOD --> C
    MOD --> DB
    C --> DB

    classDef parte fill:#E3FCEF,stroke:#1F845A,color:#172B4D
    classDef futuro fill:#fff,stroke:#1F845A,color:#172B4D,stroke-dasharray:5 4
    class R,VR,AN,VI,C,DB parte
    class SI futuro
```

### Cómo se comunican

| Quién | Necesita | Cómo lo obtiene |
|---|---|---|
| `voz_recordatorios` | Comprobar y listar animales, tipos de aplicación | Importa la interfaz pública de `animales` |
| `vision` | Comprobar que el animal es de la finca | `exigir_animal`, de la interfaz pública de `animales` |
| `animales` | Comprobar dictados y saber las tareas cumplidas | `main.py` le pasa las funciones de `voz_recordatorios` (`animales/dependencias.py`) |

La flecha punteada es en tiempo de ejecución: `animales` no importa `voz_recordatorios`.

### Reglas

- Un módulo usa de otro solo lo que publica en el `__all__` de su `__init__.py`.
- Sin dependencias circulares entre módulos.
- Un módulo no lee las tablas de otro.

Las dos primeras las comprueba `modular/back/tests/test_modulos.py`. La tercera no la comprueba ninguna prueba: hay que revisarla en el código.

## Nivel 3 · Componentes de la API hexagonal

Los adaptadores conocen al núcleo y él a ellos no (VAC-35): solo sabe de sus puertos. Al arrancar, `main.py`
entrega a cada servicio los adaptadores que los cumplen.

```mermaid
flowchart LR
  W["<b>App</b><br/>[React y Vite, PWA]"]
  subgraph API["API · hexagonal"]
    R["<b>adaptadores/rutas.py</b><br/>[FastAPI]<br/>Qué se recibe y se devuelve"]
    subgraph N["nucleo · solo Python"]
      S["<b>*_service.py</b><br/>Las reglas"]
      P["<b>puertos.py</b><br/>Lo que se necesita<br/>de afuera"]
      S --> P
    end
    PG["<b>adaptadores/postgres.py</b><br/>[psycopg2]<br/>Transaccion y repositorios"]
    G["<b>adaptadores/groq_*.py</b><br/>Transcriptor e Interprete"]
    M["<b>adaptadores/modelos.py</b><br/>[ONNX]<br/>Modelos"]
    AL["<b>database/almacen.py</b><br/>Almacen"]
    C["<b>adaptadores/correo.py</b><br/>Correo"]
    AV["<b>comun/push_service.py</b><br/>[pywebpush]<br/>Mensajero"]
  end
  B[("<b>PostgreSQL</b>")]
  E["<b>Groq</b><br/>[Voz e IA]"]
  F[("<b>Archivos</b><br/>[Carpeta o S3]")]
  K["<b>Servidor de correo</b><br/>[SMTP]"]
  T["<b>Teléfono</b><br/>[Web Push]"]
  W --> R --> S
  P ---|"lo cumple"| PG & G & M & AL & C & AV
  PG --> B
  G --> E
  AL --> F
  C --> K
  AV --> T
  classDef nucleo fill:#164B35,stroke:#164B35,color:#fff
  classDef parte fill:#E3FCEF,stroke:#1F845A,color:#172B4D
  classDef externo fill:#F1F2F4,stroke:#626F86,color:#172B4D
  class S,P nucleo
  class R,PG,G,M,AL,C,AV,B,F parte
  class W,E,K,T externo
```
