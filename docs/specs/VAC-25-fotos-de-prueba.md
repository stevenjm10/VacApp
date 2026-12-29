# VAC-25 · Preparar las fotos de prueba

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Julián Guevara |
| Revisa | Isis Altamirano |
| Jira | [VAC-25](https://vacapp-uce.atlassian.net/browse/VAC-25) |
| Requisitos | RF-13 |
| Pull requests | [PR 81](https://github.com/stevenjm10/VacApp/pull/81) |
| Página del expediente | [08 · Análisis de fotos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/851969) |

## Para qué

Medir si los modelos de VAC-28 encuentran problemas y cuántas falsas alarmas dan. No tenemos vacas enfermas, por eso se usan fotos públicas.

**Para medir, usar solo las 1.314 fotos con `usar` = `si` en la [lista](../datos/VAC-25-fotos-de-prueba.csv).**

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Se anota origen y licencia de cada conjunto | Ficha de Mendeley Data y huella del ZIP | Cumple, con una reserva: hay fotos que parecen de terceros |
| 2 | Hay fotos sanas y con problemas, y cada una dice cuál es | Lista de las 1.683 fotos, según la carpeta de los autores | Cumple |
| 3 | No se usaron para entrenar los modelos | Comparación visual con las 5.154 fotos de aftosa, dermatosis y sanas de HerdHealthVision, que incluyen las de EfficientNet-B3 | Cumple en las 1.314. Seis del conjunto original sí se usaron y quedan fuera |

La comparación reconoce copias giradas, estiradas, recortadas o aclaradas: encontró 149 de 150 copias de control. Las coincidencias dudosas se miraron una a una. No se comparó con las fotos de mastitis, porque este conjunto no las tiene.

## Origen

[A Field-Oriented Benchmark Dataset for FMD–LSD Differential Diagnosis](https://doi.org/10.17632/ggpwpscjvm.1), de Audity Rani Paul y Susmoy Biswas, Mendeley Data, versión 1, 7 de octubre de 2026. Licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): hay que citar a los autores.

`FMD_LSD.zip`, 467.523.974 bytes, SHA-256 `f296b2548cca807b4a7fe662823cdd9d0ae41b4f5f1fd2d4cc17aea25d810fcf`. Las fotos no se suben al repositorio: en algunas se ven personas.

| Estado | Problema | Fotos | Para usar |
|---|---|---|---|
| Sana | — | 960 | 790 |
| Con problema | Dermatosis nodular | 476 | 361 |
| Con problema | Aftosa | 247 | 163 |

## Por qué se descartan 369

Una foto puede tener más de un motivo.

| Motivo | Fotos |
|---|---|
| Repite la escena de otra; se deja una por escena | 321 |
| Su fecha interna no cuadra con la recolección | 30 |
| Formato WebP o PNG, que no sale de WhatsApp | 17 |
| Está en los datos de entrenamiento de los dos modelos: FMD-7, 8, 10, 48, 49 y 50 | 6 |
| La misma foto está como aftosa (FMD-273) y como sana (H_FMD 122) | 2 |

## Lo que hay que saber

- **El origen declarado no se cumple del todo.** Los autores dicen que tomaron las fotos entre junio y diciembre de 2025. Hay fechas internas desde 2000 y fechas impresas de marzo a mayo de 2026.
- **Sanas y enfermas se fotografiaron distinto.** Las de aftosa son casi todas pezuñas y bocas de cerca; las sanas, cabezas o animales enteros. Un modelo puede acertar por el encuadre, así que los aciertos medidos pueden verse mejor de lo que son.
- **Muchas sanas son recortes.** Al menos 119 de las 268 de `HEALTHY FMD` salen de la misma escena que una de `HEALTHY LSD`.
- **Hay etiquetas dudosas.** FMD-7 y FMD-8 figuran en el entrenamiento como «bvd-md», sigla de diarrea viral bovina. Ningún veterinario del equipo revisó las etiquetas.
- **Solo cubren aftosa y dermatosis nodular.** No sirven para mastitis, heridas ni cojera.

## Pendiente

- Repetir la medida de [VAC-73](VAC-73-prueba-de-modelos.md) con las 1.314 fotos: se hizo con las 1.683 y una muestra de 200.
- Conseguir fotos sanas de pezuñas y bocas de cerca.
- Pasar esta ficha y los datos a Confluence (páginas 08 y 13).

## Fuera de esta tarea

- Medir los modelos (VAC-28) y elegirlos (VAC-73).
