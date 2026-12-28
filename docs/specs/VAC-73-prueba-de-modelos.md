# VAC-73 · Probar los modelos de fotos y elegir

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-73](https://vacapp-uce.atlassian.net/browse/VAC-73) |
| Pull requests | [PR 62](https://github.com/stevenjm10/VacApp/pull/62) |

## Para qué

Saber, antes de programar, si los modelos públicos sirven para estimar el peso y ver señales en la piel. De aquí salen VAC-26, VAC-27, VAC-28 y VAC-82.

## Decisión

- **Peso:** seguimos con VETRA, solo con la foto de lado y sumando la distancia que mide el celular (VAC-82). No se pide tarjeta, hoja ni cinta.
- **Foto:** de lado, vaca completa, entre 2 y 3 metros. La de atrás es opcional: mejora poco.
- **Resultado:** siempre «peso aproximado», con un rango. Nunca un número exacto.
- **Piel:** no usamos EfficientNet-B3. VAC-28 empieza con una revisión guiada por preguntas.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Se prueban VETRA y EfficientNet-B3 con fotos que no usaron para entrenar | 143 fotos de 72 vacas con peso de balanza. Se compararon 48 muestras del entrenamiento de VETRA con ellas | **En parte.** VETRA ya conocía estas fotos: 37 de 48 muestras coinciden. EfficientNet-B3 usó otro conjunto |
| 2 | Se anotan el error del peso, el acierto en piel, la memoria y el tiempo | Tablas de abajo | **En parte.** No hay fotos de vacas enfermas para medir cuántas detecta |
| 3 | Se decide qué fotos se piden y con qué modelos seguimos, con sus licencias | Decisión y licencias | Cumple |

## Error del peso

Son 71 vacas. Cada una se calcula con una fórmula ajustada con las demás. La distancia es simulada: sale de la altura real de la vaca, con un error añadido.

| Con qué | Error medio | 9 de 10 vacas, dentro de |
|---|---|---|
| Decir siempre el promedio | 73 kg | 135 kg |
| VETRA sin distancia | 74 kg | 134 kg |
| VETRA y distancia a ojo, con 10 % de error | 65 kg | 120 kg |
| VETRA y distancia del celular, con 5 % de error | 57 kg | 107 kg |
| Lo mismo, promediando 3 tomas | 52 kg | 96 kg |
| VETRA y distancia del celular, con 3 % de error | 52 kg | 96 kg |

- El promedio de 3 tomas solo ayuda si el error cambia de una toma a otra.
- Con vacas nuevas será algo peor: moviendo los puntos un 4 %, 52 kg pasan a 58.
- Sumar la foto de atrás baja el error entre 3 y 5 kg.

## Piel, tiempo y memoria

- EfficientNet-B3 marcó dermatosis nodular en 79 de 143 fotos (55 %) de vacas que el conjunto no describe como enfermas.

| Modelo | Tiempo por foto | Memoria |
|---|---|---|
| VETRA de lado y de atrás, en ONNX | 0,07 s | 164 MB |
| EfficientNet-B3, en PyTorch | 0,5 s | 894 MB |

Medido en una computadora, sin tarjeta gráfica. Falta medirlo en el servidor.

## Licencias

| Pieza | Licencia | Qué implica |
|---|---|---|
| [VETRA](https://github.com/rupeshbharambe24/VETRA---App) | MIT | Citar al autor. Él aclara que es un prototipo y que no comparó sus medidas con una cinta |
| Ultralytics, con lo que se entrenó VETRA | AGPL-3.0 | Obliga a publicar el código que la use. Hay que revisar si alcanza al modelo exportado |
| [EfficientNet-B3](https://huggingface.co/xprotocol/EfficientNet-B3-Cattle-Disease) | Apache-2.0 | No se usa |
| [Fotos con peso real](https://doi.org/10.17632/h2s22wr5py.3) | CC BY 4.0 | Citar a los autores |

## Pendiente

- Probar VETRA con fotos nuevas. Bastan unas 10 vacas, mejor si se conoce algún peso.
- Medir con un metro cuánto se equivoca la distancia en un celular real (VAC-82).
- La fórmula sale de vacas adultas: no vale para terneros ni otras especies.
