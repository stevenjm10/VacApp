# VAC-62 · Actualizar los diagramas UML y documentar la app móvil

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-62](https://vacapp-uce.atlassian.net/browse/VAC-62) |
| Pull requests | [PR 107](https://github.com/stevenjm10/VacApp/pull/107) (VAC-54) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433), [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616), [12 · Actas de reunión](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/458760), [13 · Documentación por tarea](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/2162707) |

## Para qué

Que los diagramas, la documentación de infraestructura y las fichas coincidan con el código modular y con la
forma en que se generan las apps de QA y producción.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Diagramas de clases, secuencia y datos acordes con el código | Fuentes en `docs/diagramas/`: `clases-monolito.md` (con la sección 5 de los servicios del sprint 2), `modelo-datos.md` (sobre `modular/back/app/database/schema.sql`) y tres secuencias nuevas (`secuencia-analisis-fotos.md`, `secuencia-avisos-push.md`, `secuencia-sin-conexion.md`); los PNG 19 a 23 están en la página 05 junto a los del sprint 1 | Cumple |
| 2 | La página 06 explica cómo se genera la app de QA y la de producción | Sección «App Android»: dos APK con Trusted Web Activity, generados y firmados por el CI; clave fuera del repositorio y huella en `assetlinks.json` (VAC-54, PR 107) | Cumple |
| 3 | Reuniones del sprint en Actas de reunión | Cierre del Sprint 2 registrado en la página 12 con el resultado real del tablero | Cumple |
| 4 | Fichas de VAC-24, VAC-28 y VAC-54 | `docs/specs/VAC-24-notificaciones-push.md`, `VAC-28-buscar-problemas-en-las-fotos.md` y `VAC-54-app-android.md` (PR 107), cada una en su archivo y en su página hija de la página 13 | Cumple |
| 5 | Mismo contenido en Git y en la página 13 | Fichas copiadas a sus páginas hijas y filas añadidas al índice de la página 13 y a `docs/specs/README.md` | Cumple |
| 6 | Una ficha por tarea, corta y separada | Cada ficha tiene su propio archivo y página, de unas 50 líneas | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `docs/diagramas/` | Fuentes editables de clases, secuencia y modelo de datos |
| `docs/specs/README.md` | Índice de fichas, una fila por tarea |
| `docs/infraestructura.md` | Fuente editable del diagrama y del flujo de publicación |
| Página 05 | Diagramas de clases, secuencia y datos del código modular |
| Página 06 | Infraestructura, CI/CD y generación de los APK de QA y producción |
| Página 12 | Actas y cierre de sprint |
| Página 13 | Índice y fichas hijas, una por tarea |

## Cómo está hecho

- Se trabaja desde `modular/dev`, sin tocar el código de la app ni de la API.
- Las figuras de la página 05 son las mismas de `docs/diagramas/`: se conservan las del sprint 1 (14 a 18)
  y se añaden las del monolito modular (19 a 23), generadas con Mermaid desde esas fuentes. La fuente
  del modelo de datos es `modular/back/app/database/schema.sql`.
- La app móvil de VAC-54 es una Trusted Web Activity: abre la web publicada con Chrome a pantalla completa,
  así recibe las actualizaciones sin reinstalar y conserva cámara, micrófono, avisos y modo sin señal.
- Los dos APK (QA y producción) los genera y firma el CI; la clave de firma vive en secretos de GitHub y su
  huella en `/.well-known/assetlinks.json`.

## Pendiente

- Terminar de probar los APK en un teléfono real (VAC-54, PR 107).

## Fuera de esta tarea

- Documentar las tres arquitecturas y su comparación (VAC-36, Sprint 3).
