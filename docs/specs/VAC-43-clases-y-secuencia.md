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
| 1 | Clases del monolito del sprint 1 | Borrador en `docs/diagramas/clases-monolito.md` con `bitacoras_service`, `tratamientos_service`, `dictados_service`, `auth_service`, `usuarios_service`, `animales_service`, `archivos_service` y `recordatorios_service` | Pendiente de subir al repositorio y revisar |
| 2 | Secuencias: escanear QR, dictar una novedad y crear un recordatorio | Borradores en `docs/diagramas/secuencia-*.md`; flujo de dictado con audio antes de transcribir y foto o `motivo_sin_foto` | Pendiente de subir y revisar |
| 3 | Los nombres coinciden con el código | Revisión contra `app/services/*.py` y `schema.sql` (sin «Políglota», solo PostgreSQL; `Dictado` unido a `Novedad`, no a `Estimación`) | Cumple en el borrador; pendiente confirmación del equipo |
| 4 | Documentación: dejar al día la página 05 con los diagramas | Texto listo para pegar preparado; los PNG aún no se han publicado en la página | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| Página 05 · Arquitectura técnica | Secciones de clases, secuencias y modelo de datos |
| `docs/diagramas/` | Fuentes editables de los diagramas |

## Cómo está hecho

- Nombres tomados del código real del monolito, no de propuestas sin implementar.
- El dictado queda unido a `Novedad` y a `Aplicacion` por `dictado_id`; las estimaciones salen de `Animal` (sprint 2).
- La secuencia de dictado muestra el fin sin conexión, la subida del audio antes de transcribir y la foto o el motivo.

## Pendiente

- Subir las fuentes y los PNG al repositorio, publicarlos en la página 05 y pasar revisión del equipo.

## Fuera de esta tarea

- Diagramas C4 (VAC-45) e infraestructura (VAC-46).
