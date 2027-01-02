# Infraestructura en AWS (VAC-46)

Fuente editable. Los costos y lo que permite la cuenta están en
[06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616).

Los ambientes se crean con los archivos de [`infra/`](../infra/README.md). Los dos ya existen y están
apagados: se encienden solo para usarlos, y mientras tanto sus direcciones no responden. Línea punteada: es opcional, o todavía no se ha usado.

**Monolito modular.** Usa los mismos ambientes, sin piezas nuevas: sigue siendo un solo contenedor con la web y la
API. Está en QA desde el 31 de diciembre de 2026 y en producción desde el 1 de enero de 2027. La base anterior de
producción quedó guardada en RDS como `antes-modular-20270101`.

**Hexagonal.** Tampoco añade piezas. Se publica al integrar en `hexagonal/qa` y `hexagonal/main`.

```mermaid
flowchart TB
  U["<b>Web y app Android</b>"]
  D["<b>Dominio propio</b><br/>Opcional, VAC-57"]
  G["<b>GitHub</b><br/>Construye la imagen y<br/>marca la versión aprobada"]
  U -->|"HTTPS"| QG
  U -->|"HTTPS"| PG
  D -.-> PG
  subgraph AWS["AWS Academy · us-east-1"]
    direction LR
    subgraph PROD["Producción · monolito modular, apagada"]
      direction TB
      PG["<b>API Gateway</b><br/>Dirección con HTTPS"]
      PL["<b>Balanceador</b><br/>Application Load Balancer<br/>red privada"]
      P1["<b>Instancia 1</b><br/>EC2 t3.small, Docker<br/>web y API"]
      P2["<b>Instancia 2</b><br/>EC2 t3.small, Docker<br/>web y API"]
      PD[("<b>PostgreSQL</b><br/>RDS db.t3.micro")]
      PS[("<b>Fotos y audios</b><br/>S3")]
      PG --> PL --> P1 & P2
      P1 & P2 --> PD & PS
    end
    subgraph QA["QA · monolito modular, apagada"]
      direction TB
      QG["<b>API Gateway</b><br/>Dirección con HTTPS"]
      QL["<b>Balanceador</b><br/>Application Load Balancer<br/>red privada"]
      Q1["<b>Instancia 1</b><br/>EC2 t3.small, Docker<br/>web y API"]
      Q2["<b>Instancia 2</b><br/>EC2 t3.small, Docker<br/>web y API"]
      QD[("<b>PostgreSQL</b><br/>RDS db.t3.micro")]
      QS[("<b>Fotos y audios</b><br/>S3")]
      QG --> QL --> Q1 & Q2
      Q1 & Q2 --> QD & QS
    end
  end
  G -->|"imagen de la rama qa"| QA
  G -->|"imagen de la rama main"| PROD
  classDef parte fill:#E3FCEF,stroke:#1F845A,color:#172B4D
  classDef futuro fill:#fff,stroke:#626F86,color:#172B4D,stroke-dasharray:5 4
  classDef externo fill:#F1F2F4,stroke:#626F86,color:#172B4D
  class QG,QL,Q1,Q2,QD,QS,PG,PL,P1,P2,PD,PS parte
  class D futuro
  class U,G externo
```

## Del cambio a la publicación

```mermaid
flowchart LR
  subgraph A["1 · Revisar"]
    direction TB
    F["Rama feature/VAC-n"] --> PR["Pull request a la rama dev de la arquitectura"] --> C["CI compila, prueba y analiza"] --> O["Quien hizo la tarea la integra"]
  end
  subgraph B["2 · Probar en QA"]
    direction TB
    Q["El Tech Lead aprueba el paso a la rama qa"] --> DQ["GitHub construye y marca la imagen"] --> H["Las instancias la instalan y revisan /health"] --> K["Lista de QA completa"]
  end
  subgraph D["3 · Publicar"]
    direction TB
    M["QA aprueba y DevOps integra en la rama main"] --> DP["Producción instala la misma imagen"] --> V["Etiqueta de la versión"]
  end
  A ==>|"todo pasa"| B ==>|"sin errores críticos"| D
  B & D -.->|"falla /health"| R["Vuelve a la<br/>versión anterior"]
```
