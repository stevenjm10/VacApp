# Infraestructura en AWS (VAC-46)

Fuente editable. Los costos y lo que permite la cuenta están en
[06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616).

Es una propuesta: todavía no hay nada creado en AWS. Línea punteada: opcional.

```mermaid
flowchart TB
  U["<b>Web y app Android</b>"]
  D["<b>Dominio propio</b><br/>Opcional, VAC-57"]
  G["<b>GitHub Actions</b><br/>Construye y despliega"]
  U -->|"HTTPS"| PG & QG
  D -.-> PG
  subgraph AWS["AWS Academy · us-east-1"]
    direction LR
    subgraph PROD["Producción · sprint 3"]
      direction TB
      PG["<b>API Gateway</b><br/>Dirección con HTTPS"]
      PL["<b>Balanceador</b><br/>Application Load Balancer"]
      P1["<b>Instancia 1</b><br/>EC2 t3.small, Docker<br/>web y API"]
      P2["<b>Instancia 2</b><br/>EC2 t3.small, Docker<br/>web y API"]
      PD[("<b>PostgreSQL</b><br/>RDS db.t3.micro")]
      PS[("<b>Fotos y audios</b><br/>S3")]
      PG --> PL --> P1 & P2
      P1 & P2 --> PD & PS
    end
    subgraph QA["QA · sprint 2"]
      direction TB
      QG["<b>API Gateway</b><br/>Dirección con HTTPS"]
      QL["<b>Balanceador</b><br/>Application Load Balancer"]
      Q1["<b>Instancia 1</b><br/>EC2 t3.small, Docker<br/>web y API"]
      Q2["<b>Instancia 2</b><br/>EC2 t3.small, Docker<br/>web y API"]
      QD[("<b>PostgreSQL</b><br/>RDS db.t3.micro")]
      QS[("<b>Fotos y audios</b><br/>S3")]
      QG --> QL --> Q1 & Q2
      Q1 & Q2 --> QD & QS
    end
  end
  G -->|"rama qa"| QA
  G -->|"rama main"| PROD
  classDef parte fill:#E3FCEF,stroke:#1F845A,color:#172B4D
  classDef futuro fill:#fff,stroke:#626F86,color:#172B4D,stroke-dasharray:5 4
  classDef externo fill:#F1F2F4,stroke:#626F86,color:#172B4D
  class PG,PL,P1,P2,PD,PS,QG,QL,Q1,Q2,QD,QS parte
  class D futuro
  class U,G externo
```
