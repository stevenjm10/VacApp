# VAC-75 · Analizar un animal desde el menú y desde su ficha

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-75](https://vacapp-uce.atlassian.net/browse/VAC-75) |
| Requisitos | RF-11, RF-13, RNF-09 |
| Pull requests | [71](https://github.com/stevenjm10/VacApp/pull/71) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Ver cómo está un animal con unas fotos, sin escribir nada.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | «Analizar» está en el menú, debajo de «Animales», en celular y computadora | Navegador a 320, 375 y 1280 px | Cumple |
| 2 | La ficha tiene el botón «Analizar», también al llegar por el QR | `Ficha.test.jsx`; el QR abre esa misma ficha | Cumple |
| 3 | Guía cada foto: el animal completo y la zona del problema de cerca | `Analizar.test.jsx` y navegador | Cumple |
| 4 | Muestra las señales por revisar, sin dar un diagnóstico | `Analizar.test.jsx` y navegador, con la foto de una vaca enferma | Cumple |
| 5 | El resultado queda en el historial del animal | `Ficha.test.jsx` y navegador | Cumple |

## Cómo está hecho

- Pantalla `Analizar.jsx` en `/analizar` y `/animales/:id/analizar`. Usa `POST /analisis` (VAC-74).
- Solo la primera foto es obligatoria. Las otras dos se piden si algo llama la atención.
- Si falla, las fotos siguen ahí y el reintento usa la misma clave: no se guarda dos veces.
- Al guardar un dictado se ofrece analizar las fotos del animal (VAC-77). Las del envase no.
- El menú del celular pasó de cuatro a cinco destinos. Para que quepan, su letra bajó a 14 px.

## Fuera de esta tarea

- Mostrar los análisis en la bitácora de la finca: hoy salen en la ficha.
- Las preguntas sobre lo que se nota en el animal (VAC-27).
