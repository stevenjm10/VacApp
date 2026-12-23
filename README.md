# VacApp

App para que las haciendas sigan a cada animal desde que nace. La persona escanea el QR del
arete, cuenta en voz alta lo que pasó, toma una foto y revisa lo que entendió la IA antes de
guardar. Funciona en el celular y en la computadora.

Proyecto de Arquitectura de Software, Universidad Central del Ecuador.

## Enlaces

- **Documentación:** [Confluence](https://vacapp-uce.atlassian.net/wiki/spaces/V/overview)
- **Tareas:** [Jira](https://vacapp-uce.atlassian.net/jira/software/projects/VAC/boards/1)
- **Diseño:** [Figma](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp)

## Qué hará

- **Animales:** registro, QR del arete, ficha e inventario de bovinos, ovinos, porcinos y aves.
- **Bitácora:** novedades y medicamentos, con foto.
- **Voz:** un dictado se convierte en registros y recordatorios que la persona confirma.
- **Fotos:** estimación de peso y señales de salud, empezando por bovinos.
- **Sin conexión:** se registra en el campo y se sincroniza al volver la señal.

La usan dueños y cuidadores, cada uno con su cuenta. Dentro de una finca todos ven y hacen lo mismo.

**Hoy** hay una base que arranca: la web comprueba la conexión con la API, y la API y las tablas
todavía son las de la idea anterior. Se adaptan en el sprint 1.

## Empezar

Necesitas [Git](https://git-scm.com/) y [Docker Desktop](https://www.docker.com/products/docker-desktop/) abierto.

```
git clone https://github.com/stevenjm10/VacApp.git
cd VacApp
git switch monolito/dev
cd monolito
docker compose up --build
```

La primera vez tarda unos minutos. Cuando termine:

| Qué | Dónde |
|---|---|
| App web | http://localhost:5173 |
| API | http://localhost:8000 |
| Documentación de la API | http://localhost:8000/docs |
| PostgreSQL | `localhost:5432`, base, usuario y clave `vacapp` |

Los cambios en `back/app` y `front/src` se ven sin reiniciar.

| Si pasa esto | Haz esto |
|---|---|
| Cambió `schema.sql` | `docker compose down -v` y vuelve a arrancar. **Borra los datos de tu base local.** |
| Cambió `requirements.txt` o `package.json` | `docker compose up --build` |
| Un puerto está ocupado | Cierra el programa que lo usa, por ejemplo otro PostgreSQL |
| Quieres apagar todo | `docker compose down`. Los datos se conservan. |

## Estructura

```
monolito/
├── back/                  → API en Python (FastAPI)
│   └── app/
│       ├── database/      → conexión y schema.sql con todas las tablas
│       ├── services/      → un archivo por funcionalidad
│       └── main.py        → junta los services en una sola API
├── front/                 → app web en React (Vite)
└── docker-compose.yml     → PostgreSQL, API y web
```

La app web llama a la API con rutas que empiezan en `/api`; por ejemplo, `/api/animales`.

## Ramas

Cada arquitectura tiene sus propias ramas, para conservar y mostrar cada versión por separado:

| Arquitectura | Desarrollo | Pruebas | Producción |
|---|---|---|---|
| Monolito | `monolito/dev` | `monolito/qa` | `monolito/main` |
| Monolito modular | `modular/dev` | `modular/qa` | `modular/main` |
| Hexagonal | `hexagonal/dev` | `hexagonal/qa` | `hexagonal/main` |
| Microservicios | `microservicios/dev` | `microservicios/qa` | `microservicios/main` |

- **A `dev`** integra cada quien su tarea, sin esperar aprobación.
- **De `dev` a `qa`** se pasa con un pull request que revisa el Tech Lead.
- **De `qa` a `main`** se pasa al final del sprint: QA prueba y aprueba, y DevOps integra y pone la etiqueta.
- Para empezar la siguiente arquitectura, se lleva el `main` de la anterior a su `dev`
  (por ejemplo, `monolito/main` → `modular/dev`).
- `main` y `develop`, sin prefijo, son las ramas del inicio y ya no reciben trabajo nuevo.

## Trabajar una tarea

1. En Jira, pasa la tarea a «En curso».
2. Crea tu rama desde la `dev` del sprint:
   ```
   git switch monolito/dev
   git pull
   git switch -c feature/VAC-12-qr-arete
   ```
3. Pon la clave en cada commit: `feat(VAC-12): generar el QR del arete`.
4. Abre el pull request hacia `monolito/dev`, con la clave en el título.
5. Comprueba que la app arranca e intégralo tú. Pasa la tarea a «En revisión».
6. Deja al día la página de Confluence que indica la tarea.
7. La tarea pasa a «Listo» cuando QA la prueba en `monolito/qa`.
