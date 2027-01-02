# VAC-73 · Probar los modelos de fotos y elegir

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-73](https://vacapp-uce.atlassian.net/browse/VAC-73) |
| Pull requests | [PR 62](https://github.com/stevenjm10/VacApp/pull/62) |

## Para qué

Saber, antes de programar, si los modelos públicos sirven para ver problemas de salud en las fotos. De aquí sale VAC-28.

## Decisión

- **Peso (28/12/2026):** no se calcula con fotos. Falla demasiado y una foto no dice el tamaño del animal. El peso de balanza que se dicta o escribe se mantiene.
- **Salud:** la foto busca problemas visibles, sin diagnosticar. Unas preguntas cortas (VAC-27) cubren lo que no se ve.
- **Modelo (aprobado el 28/12/2026):** usar HerdHealthVision y EfficientNet-B3 juntos. Si los dos ven algo, «llama al veterinario»; si lo ve uno, «conviene revisar»; si ninguno, «sin señales visibles». Las respuestas de VAC-27 pueden subir el nivel, nunca bajarlo.
- **Fotos:** el animal completo y, si algo llama la atención, esa zona de cerca.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Se prueban al menos dos modelos de salud con fotos que no usaron para entrenar | Dos modelos con fotos publicadas después que ellos | Cumple |
| 2 | Se anotan los problemas encontrados, las falsas alarmas, la memoria y el tiempo | Sección «Salud» | Cumple |
| 3 | Se decide qué fotos se piden y con qué modelo seguimos, con su licencia | Sección «Decisión» | Cumple |

## Salud

Fotos: [1.683 tomadas en el campo](https://doi.org/10.17632/ggpwpscjvm.1) (CC BY 4.0), 723 de vacas con aftosa o dermatosis nodular y 960 sanas. Ninguna es igual a las de HerdHealthVision. La última columna son otras 143 fotos de vacas que nadie describe como enfermas.

| Modelo | Problemas que encuentra | Falsas alarmas | Falsas alarmas en las 143 | Licencia |
|---|---|---|---|---|
| [HerdHealthVision](https://github.com/harunkor/HerdHealthVision), 1.683 fotos | 90 % | 33 % | 33 % | MIT |
| El mismo, muestra de 200 | 92 % | 31 % | 33 % | MIT |
| [EfficientNet-B3](https://huggingface.co/xprotocol/EfficientNet-B3-Cattle-Disease), muestra de 200 | 88 % | 13 % | 57 % | Apache 2.0 |
| **Los dos de acuerdo**, muestra de 200 | **84 %** | **5 %** | **18 %** | |

Un modelo «ve algo» cuando da menos de 50 % a «sana».

Con esta regla, así quedaría cada foto de la muestra (100 enfermas y 100 sanas):

| Resultado | Enfermas | Sanas |
|---|---|---|
| Llama al veterinario | 84 | 5 |
| Conviene revisar | 12 | 34 |
| Sin señales visibles | 4 | 61 |

- HerdHealthVision tarda 0,3 s por foto y usa 393 MB; EfficientNet-B3, 0,5 s y 894 MB. Medido sin tarjeta gráfica.
- El nombre de la enfermedad no se muestra: HerdHealthVision acierta la dermatosis nodular solo en 293 de 476 fotos.
- No se midieron mastitis, heridas, flacura ni cojera. Para eso están las preguntas.
- Las fotos son de Bangladés; en Ecuador puede cambiar.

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

- Comprobar la memoria antes de publicar (VAC-74): los dos usan cerca de 1,3 GB y cada servidor (t3.small) tiene 2 GB en total.
- Quitar el cálculo del peso de las páginas 05, 07 y 08 (VAC-61 y VAC-63) y de los diagramas UML (VAC-62). Las páginas 02, 03, 10 y 11 ya no lo tienen.
