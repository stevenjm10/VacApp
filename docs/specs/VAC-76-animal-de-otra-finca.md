# VAC-76 · Analizar un animal que no es de la finca

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-76](https://vacapp-uce.atlassian.net/browse/VAC-76) |
| Requisitos | RF-11, RF-13 |
| Pull requests | [72](https://github.com/stevenjm10/VacApp/pull/72) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Evaluar un animal antes de comprarlo.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Se analiza sin registrarlo en el inventario | `test_analisis.py`: el inventario no cambia | Cumple |
| 2 | El análisis se guarda con un nombre o una nota | `test_analisis.py`, `Analizar.test.jsx` y navegador | Cumple |
| 3 | Si se compra, se registra y conserva sus análisis | `test_analisis.py`, `RegistroAnimal.test.jsx` y navegador | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /analisis` | Acepta `nombre` en lugar de `animal_id`, nunca los dos |
| `GET /analisis` | Sin `animal_id` devuelve los de animales que no son de la finca |
| `POST /analisis/compras` | Pasa los análisis guardados con un `nombre` a un animal ya registrado |
| `estimaciones` | `animal_id` puede quedar vacío y hay una columna `nombre` |

## Cómo está hecho

- En «Analizar» se elige «De otra finca». Debajo salen los ya analizados, juntos por nombre.
- «Registrarlo en mi finca» abre el registro con el nombre puesto y al guardar pasa sus análisis.
- Si el animal se guarda pero fallan sus análisis, el reintento no registra otro.

## Límite conocido

- Dos animales de fuera con el mismo nombre se juntan. La pantalla avisa para qué sirve el nombre.
