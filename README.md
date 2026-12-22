# VacApp

App web (PWA) para que el ganadero lleve el carné sanitario de cada animal (bovino, porcino,
ovino y avícola). El ganadero graba lo que dice el veterinario ("a la Mora se le aplicó
oxitetraciclina 10 ml cada 24 horas por 5 días"), la IA lo convierte en un registro de
tratamiento con dosis, frecuencia y fechas de inicio y fin, y el ganadero lo revisa y guarda.
También escribe bitácoras diarias y saca reportes por periodo para tener una auditoría.

Proyecto de Arquitectura de Software, Universidad Central del Ecuador.

## Documentación

Toda la documentación vive en Confluence: [espacio CampoVet](https://altamirano-arq-soft.atlassian.net/wiki/spaces/CAMPOVET)

## Estructura (monolito)

Un solo back en Python (FastAPI) y una sola base de datos PostgreSQL. El único usuario es el ganadero.

```
monolito/
├── back/
│   ├── app/
│   │   ├── database/      → db.py (conexión) y schema.sql (todas las tablas)
│   │   ├── services/      → un archivo por funcionalidad (ver reparto)
│   │   └── main.py        → junta todos los services en una sola API
│   └── requirements.txt
├── front/                 → PWA en React
└── docker-compose.yml     → PostgreSQL + back
```

## Reparto del grupo

| Integrante | Service del back | Endpoints | Pantallas |
|---|---|---|---|
| 1 | `animales_service.py` | registrar animal o lote, inventario | Registro e inventario |
| 2 | `dictados_service.py` | guardar el audio transcrito y sacar el borrador con la IA | Grabar audio y revisar borrador |
| 3 | `tratamientos_service.py` | registrar vacuna o medicamento, carné del animal, tratamientos activos | Carné del animal y pendientes de hoy |
| 4 | `bitacoras_service.py` | bitácora diaria, reporte por periodo | Bitácora y reportes |
| 5 | `usuarios_service.py` + `docker-compose.yml` | registrar y listar ganaderos | Registro, inicio de sesión y menú |

Flujo del audio: `POST /dictados` devuelve un borrador → el ganadero lo corrige →
`POST /tratamientos` con el `dictado_id`.

Cada uno trabaja en su rama `feature/<service>` y abre pull request hacia `monolito/dev`.
Las tablas nuevas o cambios de columnas se hacen en `schema.sql` y se avisan al grupo.

## Ramas

Cada arquitectura tiene sus propias ramas, para conservar y mostrar cada versión por separado:

| Arquitectura | Desarrollo | Pruebas | Producción |
|---|---|---|---|
| Monolito | `monolito/dev` | `monolito/qa` | `monolito/main` |
| Monolito modular | `modular/dev` | `modular/qa` | `modular/main` |
| Hexagonal | `hexagonal/dev` | `hexagonal/qa` | `hexagonal/main` |
| Microservicios | `microservicios/dev` | `microservicios/qa` | `microservicios/main` |

- Cada tarea sale de la rama `dev` de su arquitectura: `feature/VAC-<n>-<tema>`, y vuelve ahí con un pull request revisado.
- De `dev` pasa a `qa` para probar y, si todo está bien, a `main`.
- Para empezar la siguiente arquitectura, se lleva el `main` de la anterior a su `dev` (por ejemplo, `monolito/main` → `modular/dev`).
- `main` y `develop`, sin prefijo, son las ramas del inicio y ya no reciben trabajo nuevo.

## Cómo arrancar el proyecto

Requisitos: Docker Desktop y Git (Python 3.11 y Node.js LTS si quieres correrlo sin Docker).

```
cd monolito
docker compose up -d
```

La API queda en http://localhost:8000 y su documentación interactiva en http://localhost:8000/docs.
