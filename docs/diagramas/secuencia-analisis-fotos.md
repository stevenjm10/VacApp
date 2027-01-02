# Secuencia: analizar fotos y registrar lo que nota la persona (VAC-74, VAC-27, VAC-62)

Flujo del monolito modular (`modular/back/app/main.py`, `modulos/vision/analisis_service.py`,
`modulos/vision/modelos.py`): se envían de 1 a 3 fotos y, de forma opcional, las señales que marca la
persona (VAC-27). Los dos modelos juntos deciden el nivel; las señales solo pueden subirlo, nunca
bajarlo. El resultado y el motivo se guardan en `estimaciones` y aparecen en la ficha del animal y en
la bitácora general de la finca.

```mermaid
sequenceDiagram
    autonumber
    actor P as Dueño o cuidador
    participant W as App web (Analizar.jsx)
    participant M as main.py
    participant V as vision/analisis_service
    participant MD as vision/modelos
    participant AR as archivos_service
    participant DB as PostgreSQL

    P->>W: Elige 1 a 3 fotos y marca lo que nota
    W->>AR: POST /api/archivos (cada foto)
    AR-->>W: ids de archivos
    W->>M: POST /api/analisis {animal_id, fotos, senales}
    M->>V: analizar(fotos, senales)
    V->>MD: predecir con HerdHealthVision y EfficientNet-B3
    MD-->>V: señales de cada modelo
    V->>V: regla de los tres niveles y subida por señales de VAC-27
    V->>DB: INSERT estimaciones (nivel, motivo, modelo, senales)
    V->>DB: INSERT estimacion_archivos
    V-->>M: {nivel, motivo, modelo, analizado_por}
    M-->>W: 200 con el resultado
    W-->>P: Muestra el nivel y el motivo sin diagnosticar ni calcular peso
    Note over W,DB: La ficha del animal y la bitácora de la finca leen GET /analisis y estimaciones
```
