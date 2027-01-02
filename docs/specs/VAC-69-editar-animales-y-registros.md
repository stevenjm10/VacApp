# VAC-69 · Editar animales y corregir registros

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-69](https://vacapp-uce.atlassian.net/browse/VAC-69) |
| Requisitos | RF-02, RF-05, RN-06 |
| Pull requests | [PR 52](https://github.com/stevenjm10/VacApp/pull/52), [PR 65](https://github.com/stevenjm10/VacApp/pull/65) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Que un dato mal escrito o mal dictado se pueda corregir sin perder lo que decía antes. Antes la app solo permitía crear.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | La ficha tiene «Editar» para nombre, arete, raza, sexo y nacimiento | `Ficha.test.jsx`, `test_correcciones.py` y navegador | Cumple |
| 2 | Se puede corregir una novedad o una aplicación ya guardada | `Ficha.test.jsx`, `test_correcciones.py` y navegador | Cumple |
| 3 | El arete sigue sin repetirse en la finca | `test_el_arete_sigue_sin_repetirse` | Cumple |
| 4 | Queda guardado quién lo cambió, cuándo y qué decía antes | Las pruebas leen la tabla `cambios` | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `PATCH /animales/{id}` | Corrige los datos del animal o del lote |
| `PATCH /bitacoras/{id}` | Corrige nota, fecha, peso y alimentación |
| `PATCH /tratamientos/{id}` | Corrige tipo, producto, dosis, frecuencia, fechas, quién lo indicó y notas |
| Tabla `cambios` | `entidad` dice la tabla; `detalle` lleva `antes` y `despues`. VAC-33 la mostrará en la ficha |

El detalle de cada campo está en [`openapi.json`](../api/openapi.json).

## Cómo está hecho

- La pantalla es un solo formulario, `Corregir.jsx`, para el animal, las novedades y las aplicaciones. Envía solo lo que cambió.
- Solo cambia lo que se envía. Un dato vacío se borra, salvo los obligatorios.
- Valen las mismas reglas que al crear.
- El cambio y su historial se guardan juntos: si uno falla, no queda ninguno.
- Reenviar lo mismo no deja historial.
- Al corregir un peso o su fecha, la ficha vuelve a mostrar el pesaje más reciente.
- Corrige cualquier persona de la finca, porque no hay roles. Desde otra finca responde 404.
- Quien escribió el registro no cambia. Las fotos tampoco se cambian aquí.

## Fuera de esta tarea

- Ver el historial de cambios en la ficha (VAC-33).
- Borrar registros.
