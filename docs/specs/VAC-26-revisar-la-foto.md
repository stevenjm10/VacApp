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
| 1 | Detecta si hay un solo bovino completo | `test_analisis.py` y 143 fotos de campo, abajo | Cumple en parte: acepta algunos acercamientos |
| 2 | Si no sirve, explica cómo repetir la foto | `test_analisis.py`: responde 422, dice qué pasó y no guarda nada | Cumple |

## Qué ve la persona

| Caso | Aviso |
|---|---|
| No hay un bovino | No se ve ningún bovino. |
| Hay varios de tamaño parecido | Se ven varios animales. Acércate a uno solo. |
| El animal toca el borde | El animal sale cortado o muy justo. Aléjate un poco. |
| El animal registrado no es bovino | El análisis de fotos solo sirve para bovinos por ahora. |

Después de cada aviso: «Agrega una foto de lado, con el animal completo, a 2 o 3 metros y con buena luz». Si ya hay 3 fotos, pide cambiar una por otra.

## Cómo está hecho

- `modelos.animales` busca los animales con YOLOX-Tiny (Apache 2.0). `analisis_service.py` decide si la foto sirve.
- Basta con que una de las fotos muestre al animal completo. Las otras son acercamientos y ahí es normal no reconocerlo.
- Los animales que se ven a menos de la mitad del tamaño del principal no estorban.
- Caballo y oveja cuentan como ganado: de espaldas, el detector confunde la vaca con un caballo.

## Medidas

En una computadora, con un solo núcleo. Las 143 fotos son de [71 vacas pesadas en balanza](https://doi.org/10.17632/h2s22wr5py.3), las mismas de VAC-73: 71 de lado y 72 de espaldas.

| Medida | Resultado |
|---|---|
| 71 fotos de lado, animal completo | Acepta 69 |
| 72 fotos de espaldas | Acepta 62 |
| 36 fotos de lado recortadas para quitar un cuarto del animal | Detecta el corte en 22 |
| Las mismas, sin la mitad del animal | Rechaza 34 |
| Las mismas, sin las patas | Rechaza 35 |
| Tiempo por foto | 0,36 s |
| Memoria con los tres modelos | 262 MB como máximo |

## Acercamientos

Julián probó el filtro con las fotos de VAC-25 y contó a ojo. De las 49 fotos que acepta del grupo «HEALTHY FMD», 41 muestran solo la cabeza o las patas. Una foto de las patas de un animal con dermatosis quedó como «Sin señales visibles».

Alejar más el límite del borde no lo arregla: con 0,03 todavía pasan 16 de esas 49, y se pierden 171 de las 469 aceptadas en «HEALTHY LSD». Hace falta reconocer las partes del animal. Queda para otra tarea.

## Límites

- Acepta algunas fotos donde solo se ve la cabeza o las patas.
- Rechaza algunas vacas enteras que salen muy justas en la foto.
- Si falta solo un pedazo del animal, a veces no lo nota.
- En la foto no distingue una vaca de un caballo o una oveja. Por eso se revisa la especie registrada; con un animal de otra finca no se puede.
- No revisa si la foto está borrosa u oscura.
- Falta medirlo en QA.
