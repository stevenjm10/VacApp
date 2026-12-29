# VAC-19 · Sacar reportes por animal y por finca

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-19](https://vacapp-uce.atlassian.net/browse/VAC-19) |
| Requisitos | RF-05 |
| Pull requests | [69](https://github.com/stevenjm10/VacApp/pull/69) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Revisar lo hecho en un período, de toda la finca o de un solo animal, y poder llevárselo en un archivo.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Filtra por fechas, animal y tipo de registro | `Bitacora.test.jsx` y navegador | Cumple |
| 2 | Incluye las tareas cumplidas | `test_recordatorios.py`: solo las de la finca y del período | Cumple |
| 3 | Se puede descargar | `Bitacora.test.jsx`: el archivo trae solo lo que se ve | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `GET /reportes` | Agrega `tareas` y su total en `resumen`; lo anterior no cambia |
| `voz_recordatorios.tareas_cumplidas` | Las tareas completadas de una finca en un período. `main.py` se la entrega a `animales`, que no importa este módulo |

## Cómo está hecho

- Usa la pantalla de la bitácora (VAC-70), que ya tenía los filtros, en vez de crear otra.
- El archivo es CSV separado por punto y coma, para abrirlo en Excel en español.
- Un texto dictado que empieza con «=» se guarda como texto y no como fórmula.
- La API cuenta los días en hora UTC. La pantalla pide un día más y recorta con la hora del teléfono.

## Fuera de esta tarea

- Descargar en PDF: desde el navegador se puede imprimir la bitácora.
