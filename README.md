# CampoVet

App web (PWA) para que el ganadero y el veterinario lleven la ficha sanitaria de cada animal
(bovino, porcino, ovino y avícola). El ganadero graba un audio con los síntomas, la IA arma un
borrador de ficha y el veterinario la completa por voz o a mano.

Proyecto de Arquitectura de Software, Universidad Central del Ecuador.

## Documentación

Toda la documentación vive en Confluence: [espacio CampoVet](https://altamirano-arq-soft.atlassian.net/wiki/spaces/CAMPOVET)

## Estructura (monolito)

Un solo back en Python (FastAPI) y una sola base de datos PostgreSQL.

```
monolito/
├── back/
│   ├── app/
│   │   ├── database/      → db.py (conexión) y schema.sql (todas las tablas)
│   │   ├── services/      → un archivo por funcionalidad (ver reparto)
│   │   └── main.py        → junta todos los services en una sola API
│   └── requirements.txt
├── front/                 → PWA en React (ganadero y veterinario)
└── docker-compose.yml     → PostgreSQL + back
```

## Reparto del grupo

| Integrante | Service del back | Endpoints | Pantallas |
|---|---|---|---|
| 1 | `animales_service.py` | registrar animal o lote, inventario | Registro e inventario |
| 2 | `consultas_service.py` | consulta por voz, borrador de la IA | Grabar audio y pedir consulta |
| 3 | `fichas_service.py` | firmar ficha (solo veterinario), historial | Ver y firmar la ficha |
| 4 | `controles_service.py` | programar, listar pendientes, marcar hecho | Calendario y avisos |
| 5 | `usuarios_service.py` + `docker-compose.yml` | crear y listar usuarios por rol | Inicio de sesión y menú |

Cada uno trabaja en su rama `feature/<service>` y abre pull request hacia `develop`.
Las tablas nuevas o cambios de columnas se hacen en `schema.sql` y se avisan al grupo.

## Ramas

- `main`: versión estable.
- `develop`: integración del equipo.
- `feature/<tarea>`: una rama por tarea, con pull request hacia `develop`.

## Cómo arrancar el proyecto

Requisitos: Docker Desktop y Git (Python 3.11 y Node.js LTS si quieres correrlo sin Docker).

```
cd monolito
docker compose up -d
```

La API queda en http://localhost:8000 y su documentación interactiva en http://localhost:8000/docs.
