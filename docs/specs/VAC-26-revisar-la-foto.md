# VAC-26 · Revisar que la foto sirva

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | Julián Guevara |
| Jira | [VAC-26](https://vacapp-uce.atlassian.net/browse/VAC-26) |
| Requisitos | RF-11, RF-13 |
| Pull requests | [77](https://github.com/stevenjm10/VacApp/pull/77) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

No analizar fotos malas. Los modelos de salud responden siempre, aunque en la foto no haya un animal.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Detecta si hay un solo bovino completo | `test_analisis.py` y 143 fotos de campo, abajo | Cumple, con los límites de abajo |
| 2 | Si no sirve, explica cómo repetir la foto | `test_analisis.py`: responde 422, dice qué pasó y no guarda nada | Cumple |

## Qué ve la persona

| Caso | Aviso |
|---|---|
| No hay un bovino | No se ve ningún bovino. El análisis todavía no sirve para otras especies. |
| Hay varios de tamaño parecido | Se ven varios animales. Acércate a uno solo. |
| El animal toca el borde | El animal sale cortado. |

Después de cada aviso: «Agrega una foto de lado, con el animal completo, a 2 o 3 metros y con buena luz».

## Cómo está hecho

- `modelos.animales` busca los animales con YOLOX-Tiny (Apache 2.0). `analisis_service.py` decide si la foto sirve.
- Basta con que una de las fotos muestre al animal completo. Las otras son acercamientos y ahí es normal no reconocerlo.
- Los animales que se ven a menos de la mitad del tamaño del principal no estorban.
- Caballo y oveja cuentan como ganado: de espaldas, el detector confunde la vaca con un caballo.

## Medidas

En una computadora, con un solo núcleo:

| Medida | Resultado |
|---|---|
| 71 fotos de lado, animal completo | Acepta 69 |
| 72 fotos de espaldas | Acepta 62 |
| 36 fotos de lado recortadas para quitar un cuarto del animal | Detecta el corte en 22 |
| Las mismas, sin la mitad del animal | Rechaza 34 |
| Las mismas, sin las patas | Rechaza 35 |
| Tiempo por foto | 0,36 s |
| Memoria con los tres modelos | 262 MB como máximo |

## Límites

- Si falta solo un pedazo del animal, a veces no lo nota.
- No distingue una vaca de un caballo o una oveja.
- No revisa si la foto está borrosa u oscura.
- Falta medirlo en QA.
