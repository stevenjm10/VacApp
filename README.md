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
- **Fotos:** señales de que un bovino puede estar enfermo. No es un diagnóstico.
- **Sin conexión:** se registra en el campo y se sincroniza al volver la señal.

La usan dueños y cuidadores, cada uno con su cuenta. Dentro de una finca todos ven y hacen lo mismo.

**Hoy** se crean cuentas por finca, se registran animales con su QR y se dictan novedades, que la persona revisa
antes de guardar. También hay ficha con historial, inventario y recordatorios. Lo que falta está en Jira.

## Empezar

Necesitas [Git](https://git-scm.com/) y [Docker Desktop](https://www.docker.com/products/docker-desktop/) abierto.

```
git clone https://github.com/stevenjm10/VacApp.git
cd VacApp
git switch hexagonal/dev
cd hexagonal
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

Casi toda la API pide una sesión: crea tu cuenta con `POST /usuarios` y, en `/docs`, pega el `token` en
**Authorize**. Quien estrena una finca escribe `finca_nombre`; los demás entran con `codigo_finca`, que es
el `finca_id` que ve cualquier persona de esa finca al entrar.

| Si pasa esto | Haz esto |
|---|---|
| Cambió `schema.sql` | `docker compose down -v` y vuelve a arrancar. **Borra los datos de tu base local.** |
| Cambió `requirements.txt` o `package.json` | `docker compose up --build` |
| Un puerto está ocupado | Cierra el programa que lo usa, por ejemplo otro PostgreSQL |
| Quieres apagar todo | `docker compose down`. Los datos se conservan. |

## Estructura

```
hexagonal/
├── back/                  → API en Python (FastAPI)
│   └── app/
│       ├── database/      → conexión, transacciones y schema.sql con todas las tablas
│       ├── comun/         → cuentas, archivos y registro de cambios
│       ├── modulos/       → animales, voz_recordatorios y vision, cada uno con sus límites
│       └── main.py        → elige los adaptadores y junta los módulos en una sola API
├── front/                 → app web en React (Vite)
└── docker-compose.yml     → PostgreSQL, API y web
```

La app web llama a la API con rutas que empiezan en `/api`; por ejemplo, `/api/animales`.

`comun` y cada módulo tienen dos carpetas. En `nucleo` están las reglas, que no saben de FastAPI, PostgreSQL ni la IA;
en `adaptadores`, lo que las une con el exterior.

| Si cambias | Va en |
|---|---|
| Una regla o un mensaje de error | `nucleo/*_service.py` |
| Lo que recibe o devuelve una ruta | `adaptadores/rutas.py` |
| Una consulta SQL | `adaptadores/postgres.py`. Si es nueva, su firma va en `nucleo/puertos.py` |
| El servicio de voz, la IA o los modelos de fotos | `adaptadores/groq_*.py` o `adaptadores/modelos.py` |

Si el núcleo importa algo que no debe, falla `tests/test_arquitectura.py`.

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
   git switch hexagonal/dev
   git pull
   git switch -c feature/VAC-12-qr-arete
   ```
3. Pon la clave en cada commit: `feat(VAC-12): generar el QR del arete`.
4. Abre el pull request hacia `hexagonal/dev`, con la clave en el título.
5. Espera a que el CI termine en verde e intégralo tú. Pasa la tarea a «En revisión».
6. Escribe la ficha de la tarea en [`docs/specs`](docs/specs/README.md), en el mismo pull request, y deja la misma
   en Confluence. Actualiza también la página que indica la tarea.
7. La tarea pasa a «Listo» cuando QA la prueba en `hexagonal/qa`.

## Si el CI falla

GitHub comprueba cada pull request. Si algo sale en rojo, abre «Details», corrige en la misma rama
y vuelve a subir: se revisa solo.

| Comprobación | Qué revisa | Cómo repetirla en tu computadora |
|---|---|---|
| Clave de Jira y ramas | Rama `feature/VAC-12-tema`, la misma clave en el título, y el camino dev → qa → main | Cambia el título en GitHub o renombra la rama |
| API | Pruebas de `back/tests` con un PostgreSQL real | Con la app encendida, en `hexagonal/back`: `pip install -r requirements-dev.txt` y `python -m pytest` |
| Núcleo sin base de datos | Las reglas, sin PostgreSQL, Groq ni modelos | En `hexagonal/back`: `python -m pytest tests/nucleo` |
| Web | Pruebas `*.test.jsx` y compilación | En `hexagonal/front`: `npm ci`, `npm test` y `npm run build` |
| Arranca con Docker | La app levanta completa y la web llega a la API | En `hexagonal`: `docker compose up --build` |
| Dependencias | `npm audit` se detiene si hay algo crítico; `pip-audit` solo avisa | En `hexagonal/front`: `npm audit` |
| Trivy (dentro de «Arranca con Docker») | Fallos críticos con solución en las imágenes | Actualiza la imagen base o la dependencia que indique |
| SonarCloud | Errores, seguridad y cobertura del código nuevo; por ahora solo informa | Se ve en el pull request |

Las pruebas de la API crean su propia base y la borran al terminar; tus datos no cambian. Si tu tarea
cambia una ruta o una pantalla, cambia también su prueba.

«Arranca con Docker» también recorre la app como una persona, en tamaño teléfono y computadora. Para repetirlo, con la
app encendida, en `hexagonal/front`: `npm ci`, `npx playwright install chromium` la primera vez y `npm run e2e`.

### Cambiar una ruta de la API

[`docs/api/openapi.json`](docs/api/openapi.json) es el contrato entre la API y la app: qué recibe y qué
devuelve cada ruta, y qué errores puede dar. Se lee mejor en http://localhost:8000/docs. Sale del código,
así que no se edita a mano. Si cambias la API, con la app encendida, en hexagonal:

```
docker compose exec back python -m app.contrato
```

Sube el archivo en el mismo pull request y avisa a quien lleve la web. Si se olvida, falla «API» en el CI.
Todos los errores llegan igual: `{"codigo": "NO_ENCONTRADO", "mensaje": "Animal no encontrado", "campo": null}`.

### Guardar una foto o un audio

Primero se sube el archivo con `POST /archivos` y luego se envía su `id` con el registro: en `fotos` para una
bitácora o un tratamiento, y en `referencia_audio` para un dictado. Se aceptan JPG, PNG, WebP, WebM, OGG, M4A,
MP3 y WAV de hasta 8 MB. Para verlo, `GET /archivos/{id}` pide la sesión, así que en la web se descarga con
`fetch`; un `<img src>` directo no la envía. En la computadora quedan en el volumen `archivos` de Docker; en
AWS, en S3.

### Añadir o cambiar una dependencia de Python

Se edita `requirements.in` (o `requirements-dev.in` si es solo para pruebas). Los `.txt` no se tocan a
mano: guardan todas las versiones con su huella. Para generarlos, en `hexagonal/back`:

```
pip install uv
uv pip compile --universal --python-version 3.11 --generate-hashes requirements.in -o requirements.txt
uv pip compile --universal --python-version 3.11 --generate-hashes requirements-dev.in -o requirements-dev.txt
```

Se suben los cuatro archivos.
