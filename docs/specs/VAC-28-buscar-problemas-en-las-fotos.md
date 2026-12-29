# VAC-28 · Buscar problemas de salud en las fotos

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-28](https://vacapp-uce.atlassian.net/browse/VAC-28) |
| Requisitos | RF-11, RF-13 |
| Pull requests | [PR 63](https://github.com/stevenjm10/VacApp/pull/63) (ficha); implementación en [PR 70](https://github.com/stevenjm10/VacApp/pull/70) (VAC-74) |
| Página del expediente | [08 · Análisis de fotos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/748341) |

## Para qué

Avisar de algo que conviene revisar a partir de 1 a 3 fotos del animal, sin dar un diagnóstico y sin
calcular el peso: el cálculo del peso con una sola foto se descartó en VAC-73 porque fallaba demasiado.
Las señales visibles se complementan con las preguntas cortas de VAC-27.

## Decisión de VAC-73 (cerrada el 28/12/2026)

- **Modelos:** HerdHealthVision y EfficientNet-B3 juntos (MIT y Apache 2.0), convertidos a ONNX.
- **Regla:** si los dos ven algo en la misma foto → «Llama al veterinario»; si lo ve uno → «Conviene
  revisar»; si ninguno → «Sin señales visibles», aclarando que no significa que el animal esté sano.
  Las respuestas de VAC-27 solo pueden subir el nivel, nunca bajarlo.
- **Fotos que se piden:** el animal completo y, si algo llama la atención, esa zona de cerca.
- No se muestra el nombre de la enfermedad ni se calcula peso.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Acepta de 1 a 3 fotos | [PR 70](https://github.com/stevenjm10/VacApp/pull/70): `POST /analisis` con `Field(min_length=1, max_length=3)`, `test_analisis.py` | Cumple en PR 70; pendiente de integrar en `modular/dev` |
| 2 | Informa posibles señales, no un diagnóstico | `MOTIVOS` en `analisis_service.py`: habla de «algo fuera de lo normal», sin nombre de enfermedad ni diagnóstico | Cumple en PR 70 |
| 3 | Uno de tres resultados, con motivo | `NIVELES` = `SIN_SENALES`, `REVISAR`, `VETERINARIO`; cada uno devuelve `motivo` y `test_analisis.py` comprueba la regla de los dos modelos | Cumple en PR 70 |
| 4 | «Sin señales visibles» aclara que no significa que el animal esté sano | `MOTIVOS["SIN_SENALES"]` y `test_sin_senales_aclara_que_no_es_estar_sano` | Cumple en PR 70 |
| 5 | Se anota cuántos problemas encuentra y cuántas falsas alarmas da con fotos de prueba | VAC-73: 84 % de problemas y 5 % de falsas alarmas en 200 fotos; 18 % de falsas alarmas en 143 fotos no descritas como enfermas. PR 70: 50 fotos por la API (de 25 enfermas: 22 veterinario, 2 revisar, 1 sin señales; de 25 sanas: 0 veterinario, 9 revisar, 16 sin señales) | Cumple con las fotos de VAC-73; falta repetir con el conjunto etiquetado de VAC-25 y medir en QA |
| 6 | El resultado queda en la bitácora | `POST /analisis` guarda en `estimaciones` (`tipo='SALUD'`, con `nivel`, `valor`, `modelo`); [PR 71](https://github.com/stevenjm10/VacApp/pull/71) lo añade al historial de la ficha (`CATEGORIAS.analisis`) | Parcial: está en la ficha del animal; la bitácora general de la finca excluye los análisis |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /analisis` | `animal_id` y de 1 a 3 `fotos`; devuelve `nivel`, `motivo`, `modelo`, `analizado_por` |
| `GET /analisis?animal_id=` | Historial de análisis del animal |
| VAC-73 | Decisión de modelos, fotos y licencias; descarta el peso por foto |
| VAC-25 | Fotos etiquetadas de vacas sanas y con problemas (Julián) |
| VAC-27 | Preguntas cortas sobre lo que nota la persona (Julián); pueden subir el nivel |
| VAC-74 | API con los dos modelos y guardado del resultado (Steven, PR 70) |
| VAC-75 | Pantalla «Analizar» y entrada en el historial de la ficha (Steven, PR 71) |

## Cómo está hecho

- Se trabaja desde `modular/dev`, no desde `monolito/dev`.
- La regla de los tres resultados vive en `analisis_service.py` y los modelos en `modelos.py`, dentro de
  `modular/back/app/modulos/vision`; el peso ya no se calcula.
- Resultado y motivo viajan juntos; el texto evita palabras de diagnóstico.
- La integración de los PR 70 y 71 en `modular/dev` completa la implementación de esta tarea.

## Pendiente

- Integrar los PR 70 y 71 en `modular/dev` y comprobar el flujo completo.
- Repetir la medición de problemas y falsas alarmas con las fotos etiquetadas de VAC-25 y en QA.
- Acordar si el análisis debe aparecer también en la bitácora general de la finca (hoy solo va en la ficha).
- Sumar las respuestas de VAC-27, que solo pueden subir el nivel.

## Fuera de esta tarea

- Preparar el conjunto de fotos de prueba (VAC-25, Julián).
- Preguntas cortas sobre lo que nota la persona (VAC-27, Julián).
- Elegir el modelo (VAC-73, Steven) y conectar el análisis con la API (VAC-74, Steven).
