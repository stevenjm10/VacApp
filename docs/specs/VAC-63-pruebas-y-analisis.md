# VAC-63 · Documentar las pruebas y el análisis de fotos

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Julián Guevara |
| Revisa | David Chalán |
| Jira | [VAC-63](https://vacapp-uce.atlassian.net/browse/VAC-63) |
| Requisitos | RF-11, RF-12, RF-13 |
| Pull requests | [PR 88](https://github.com/stevenjm10/VacApp/pull/88) |
| Página del expediente | [07 · Plan de pruebas y QA](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/819201) y [08 · Análisis de fotos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/851969) |

## Para qué

Que cualquiera del equipo sepa qué se probó, con qué resultado y cuánto se equivocan los modelos de fotos.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | La página 07 tiene los resultados de la API y de punta a punta | Tabla de los 20 casos con su resultado y el total de cada nivel | Cumple |
| 2 | La página 08 explica los datos, los modelos y su margen de error | Datos de VAC-25, los dos modelos, la regla y lo medido con 1.314 fotos | Cumple |
| 3 | Las páginas 02 y 03 coinciden con la app | Comparadas con el código: sin peso por foto, con lo que nota la persona y con los dos diagramas de casos de uso cambiados | Cumple |
| 4 | Tienen ficha VAC-25, VAC-27 y VAC-48, aquí y en la página 13 | Páginas hijas con el mismo texto que la ficha, añadidas a la tabla de la página 13 | Cumple |

## Pruebas automáticas al 30/12/2026

Con VAC-27 y VAC-48 unidas a `modular/dev`:

| Nivel | Pruebas | Resultado |
|---|---|---|
| API, con PostgreSQL real | 149 | Todas en verde |
| Web | 130 | Todas en verde |
| Punta a punta, en tamaño teléfono y computadora | 14 | Todas en verde |

## Cuánto se equivocan los modelos

Se analizaron una por una las 1.314 fotos válidas de VAC-25 (524 con problemas y 790 sanas) con los modelos y la regla que usa la app. Entre paréntesis, el margen de error al 95 %.

| Qué ve | Problemas que encuentra | Falsas alarmas |
|---|---|---|
| HerdHealthVision | 90 % (87 a 92) | 32 % (29 a 36) |
| EfficientNet-B3 | 82 % (78 a 85) | 7 % (5 a 9) |
| **Los dos: «Llama al veterinario»** | **76 % (72 a 79)** | **4 % (3 a 6)** |
| Al menos uno | 96 % (94 a 98) | 35 % (32 a 38) |

- **Es menos que en [VAC-73](VAC-73-prueba-de-modelos.md):** con 200 fotos, los dos juntos encontraban el 84 %. Vale esta medida, que usa más fotos y no repite escenas.
- **Se escapan 20 de 524.** Por eso «Sin señales visibles» no significa que el animal esté sano.
- **En una finca habrá más falsas alarmas.** Si 5 de cada 100 animales estuvieran enfermos, la mitad de los «Llama al veterinario» serían falsos.
- Solo cubre aftosa y dermatosis nodular, con fotos de Bangladés. Para lo demás están las preguntas de VAC-27.

## Pendiente

- Pasar a «Aprobado» los casos de VAC-24, VAC-26, VAC-31 y VAC-32 cuando se integren.
- Probar en QA con un teléfono: cámara, micrófono y avisos.
- Integrar este PR al final: agrega las filas del índice donde otros PR abiertos ponen las suyas. Si cambia una ficha, cambiar también su copia en Confluence.

## Fuera de esta tarea

- Medir en QA el tiempo y la memoria de los modelos (VAC-74).
