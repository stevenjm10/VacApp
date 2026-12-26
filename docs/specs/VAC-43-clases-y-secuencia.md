# VAC-43 · Diagramas UML de clases y secuencia

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-43](https://vacapp-uce.atlassian.net/browse/VAC-43) |
| Requisitos | RNF-09 |
| Pull requests | — |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Acordar los nombres de las clases y las llamadas antes de programar, para que el código, los diagramas y los documentos digan lo mismo.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Clases del monolito del sprint 1 | `docs/diagramas/clases-monolito.md` y `clases-monolito.png` con `bitacoras_service`, `tratamientos_service`, `dictados_service`, `auth_service`, `usuarios_service`, `animales_service`, `archivos_service` y `recordatorios_service`. Adjunto en Jira VAC-43 | Cumple |
| 2 | Secuencias: escanear QR, dictar una novedad y crear un recordatorio | Fuentes `docs/diagramas/secuencia-*.md` y PNGs `secuencia-escanear-qr.png`, `secuencia-dictado.png`, `secuencia-recordatorio.png`; flujo con audio antes de transcribir y foto o `motivo_sin_foto`. Adjuntos en Jira VAC-43 | Cumple |
| 3 | Los nombres coinciden con el código | Revisión contra `app/services/*.py` y `schema.sql` (sin «Políglota», solo PostgreSQL; `Dictado` unido a `Novedad`, no a `Estimación`) | Cumple |
| 4 | Documentación: dejar al día la página 05 con los diagramas | Texto listo para pegar preparado; los PNG están en el repositorio y en Jira, falta publicarlos en la página 05 | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| Página 05 · Arquitectura técnica | Secciones de clases, secuencias y modelo de datos |
| `docs/diagramas/` | Fuentes editables (`.md`) e imágenes (`.png`) de clases y secuencias; mismos PNG adjuntos en Jira VAC-43 |

## Cómo está hecho

- Nombres tomados del código real del monolito, no de propuestas sin implementar.
- El dictado queda unido a `Novedad` y a `Aplicacion` por `dictado_id`; las estimaciones salen de `Animal` (sprint 2).
- La secuencia de dictado muestra el fin sin conexión, la subida del audio antes de transcribir y la foto o el motivo.

## Pendiente

- Publicar los PNG en la página 05 de Confluence y pasar revisión del equipo.

## Fuera de esta tarea

- Diagramas C4 (VAC-45) e infraestructura (VAC-46).
