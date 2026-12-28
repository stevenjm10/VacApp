# VAC-73 · Probar los modelos de fotos y elegir

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-73](https://vacapp-uce.atlassian.net/browse/VAC-73) |
| Pull requests | [PR 62](https://github.com/stevenjm10/VacApp/pull/62) |

## Para qué

Saber, antes de programar, si los modelos públicos sirven para ver problemas de salud en las fotos. De aquí sale VAC-28.

## Decisión

- **Peso (28/12/2026):** no se calcula con fotos. Falla demasiado y una foto no dice el tamaño del animal. El peso de balanza que se dicta o escribe se mantiene.
- **Salud:** la foto busca problemas visibles, sin diagnosticar. Unas preguntas cortas (VAC-27) cubren lo que no se ve.
- **EfficientNet-B3:** no se usa, por sus falsas alarmas.
- **Modelo de salud:** por elegir, después de la prueba pendiente.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Se prueban al menos dos modelos de salud con fotos que no usaron para entrenar | EfficientNet-B3 con 143 fotos de otro conjunto | **En parte.** Falta el segundo |
| 2 | Se anotan los problemas encontrados, las falsas alarmas, la memoria y el tiempo | Sección «Salud» | **En parte.** Faltan fotos de vacas con problemas |
| 3 | Se decide qué fotos se piden y con qué modelo seguimos, con su licencia | | Pendiente |

## Salud

EfficientNet-B3 marcó dermatosis nodular en 79 de 143 fotos (55 %) de vacas que el conjunto no describe como enfermas. Tarda 0,5 s por foto y usa 894 MB, medido en una computadora sin tarjeta gráfica.

Lo que falta comparar. Los aciertos son los que publica cada autor, no los nuestros:

| Modelo | Qué reconoce | Acierto según el autor | Licencia |
|---|---|---|---|
| [HerdHealthVision](https://github.com/harunkor/HerdHealthVision) | Aftosa, dermatosis nodular, mastitis y sana | 89,4 % | MIT |
| IA general de imágenes en [Groq](https://console.groq.com/docs/vision) | Lo que se le pida describir | Sin dato | Servicio externo, el mismo de los dictados |

Fotos para la prueba: [1.683 fotos de campo](https://doi.org/10.17632/ggpwpscjvm.1), con 723 de vacas enfermas (aftosa y dermatosis nodular) y 960 sanas. Licencia CC BY 4.0. Hay que confirmar que HerdHealthVision no se entrenó con ellas.

## Por qué se descartó el peso

Se probó [VETRA](https://github.com/rupeshbharambe24/VETRA---App) con [fotos de 71 vacas pesadas en balanza](https://doi.org/10.17632/h2s22wr5py.3).

| Con qué | Error medio |
|---|---|
| Decir siempre el promedio | 73 kg |
| VETRA solo | 74 kg |
| VETRA y la distancia medida por el celular (simulada) | 52 a 57 kg |
| Medidas perfectas con cinta | 23 kg |

Además, VETRA ya conocía esas fotos: 37 de 48 muestras de su entrenamiento coinciden. Con vacas nuevas sería peor.

## Pendiente

- Comparar los dos modelos con las mismas fotos y elegir.
- Quitar el cálculo del peso de los requisitos (RF-12 y RF-17), del alcance y de los diagramas.
