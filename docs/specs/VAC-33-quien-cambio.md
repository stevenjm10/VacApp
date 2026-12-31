# VAC-33 · Ver quién registró o cambió cada dato

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | David Chalán |
| Revisa | Steven Morales |
| Jira | [VAC-33](https://vacapp-uce.atlassian.net/browse/VAC-33) |
| Pull requests | [82](https://github.com/stevenjm10/VacApp/pull/82) |

## Para qué

No hay roles, pero debe saberse quién hizo qué en cada animal.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Guarda persona, fecha y cambio | `test_quien_cambio.py` | Cumple |
| 2 | Se puede consultar desde la ficha | `Cambios.test.jsx` y navegador: corregir un nombre | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `GET /animales/{animal_id}/cambios` | Registros y correcciones, del más nuevo al más antiguo |
| Ficha del animal | Botón «Quién registró y cambió» |
| `novedades.creado_en` | Cuándo se anotó la novedad |

## Cómo está hecho

- Las correcciones salen de la tabla `cambios`, que escribe `comun/cambios.py`.
- El registro sale de `usuario_id` en el animal, sus novedades y sus aplicaciones.
- La lista se pide al tocar el botón, para gastar menos datos.
- En una base local ya creada: `docker compose exec back python -m app.database.preparar`.

## Pendiente

- Probar en el navegador las correcciones de novedades y aplicaciones.

## Fuera de esta tarea

- Cambios en recordatorios.
- Las novedades anteriores no tienen `creado_en` y muestran la fecha de la novedad.
