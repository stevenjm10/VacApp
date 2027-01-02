# VAC-37 · Ensayar la presentación del 4 de enero

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Steven Morales |
| Revisa | Todo el equipo |
| Jira | [VAC-37](https://vacapp-uce.atlassian.net/browse/VAC-37) |
| Requisitos | RF-03, RF-08, RF-09, RF-13 |

## Para qué

Llegar con la demo probada y que cada uno sepa qué explica.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Demo completa: QR, audio, foto y recordatorio | En local, el 02/01/2027, los seis pasos seguidos en un minuto: el QR por la cámara, las fotos con los modelos reales y el recordatorio. Solo la respuesta del servicio de voz fue simulada | Falta con la versión final y un teléfono |
| 2 | Hay un video de respaldo | El recorrido se graba solo. Hay una toma local, sin el servicio de voz real | Falta la toma con la versión final en QA |
| 3 | Cada integrante sabe qué parte explica | Reparto propuesto abajo | Falta que el equipo lo confirme |

## Quién explica qué (propuesta)

| Orden | Quién | Parte | Por qué |
|---|---|---|---|
| 1 | Isis | El problema de la finca y registrar un animal | Hizo el registro y documenta las tres arquitecturas |
| 2 | Julián | QR y ficha, y el paso a hexagonal | Hizo el QR, la ficha y tiene VAC-35 |
| 3 | David | Dictado y recordatorios | Los hizo |
| 4 | Steven | Análisis de fotos, AWS y CI/CD | Los hizo |

## La demo, paso a paso

| Paso | Qué se hace | Qué debe verse |
|---|---|---|
| 1 | Inicio → «Escanear QR» y apuntar al código impreso de Luna | La ficha de Luna, con su peso |
| 2 | «Dictar novedad»: «La vacuné contra la aftosa, dos mililitros, y el viernes la reviso» | Una vacuna y un recordatorio para confirmar |
| 3 | Cambiar «Foto pendiente» por el motivo y tocar «Guardar todo» | La vacuna en el historial de la ficha |
| 4 | «Analizar» con la foto de la vaca completa | «Sin señales visibles» |
| 5 | «Hacer otro análisis»: la misma y, como foto 2, el acercamiento | «Llama al veterinario» |
| 6 | «Recordatorios» → el de hoy → «Marcar como completada» | «Recordatorio completado» y «Registrar lo aplicado» |

En el paso 5 hay que decir que son fotos públicas de dos vacas distintas y que VacApp ayuda a decidir, no diagnostica.

## Antes de empezar

- [ ] La versión que se muestra ya está publicada y responde en `/health`.
- [ ] El laboratorio de AWS está encendido, con tiempo de sobra.
- [ ] La finca de prueba tiene a Luna (EC-001, bovino, 450 kg) y un recordatorio suyo que vence ese mismo día.
- [ ] El QR de Luna está impreso: ficha → «Ver QR» → «Descargar».
- [ ] El teléfono tiene batería, la sesión iniciada y permiso de cámara y micrófono.
- [ ] Las dos fotos están en el teléfono. Se ensaya con esas mismas: con otras, el resultado cambia.

## Si algo falla

| Qué falla | Qué se hace |
|---|---|
| La cámara no lee el QR | Inicio → «Animales» y buscar a Luna por su arete |
| El micrófono | «Prefiero escribirlo» y pegar la frase |
| El servicio de voz o internet | Pasar al video de respaldo; escribir la frase también necesita ese servicio |
| AWS | La app sigue abriendo y guarda en «Por subir» (VAC-85). Se muestra eso y, para la voz y las fotos, el video |

## Preguntas probables

| Pregunta | Respuesta corta | Detalle |
|---|---|---|
| ¿Cuánto acierta el análisis? | Los dos modelos de acuerdo encontraron 84 de 100 vacas enfermas y dieron falsa alarma en 5 de 100 sanas. Con otras 143 fotos, la falsa alarma subió a 18 % | [VAC-73](VAC-73-prueba-de-modelos.md) |
| ¿Por qué no calcula el peso? | Con una foto, el error medio fue de 74 kg, casi lo mismo que decir siempre el promedio (73 kg) | [VAC-73](VAC-73-prueba-de-modelos.md) |
| ¿Qué pasa si se cae un servidor? | El balanceador deja de usarlo. En producción fallaron 21 de 377 consultas, todas en los primeros 25 segundos | [VAC-56](VAC-56-balanceador.md) |

## Fotos

- Vaca completa: [fotos de 71 vacas pesadas](https://doi.org/10.17632/h2s22wr5py.3), vista lateral 12.
- Acercamiento: [fotos de aftosa y dermatosis nodular](https://doi.org/10.17632/ggpwpscjvm.1), CC BY 4.0. Hay que citar a los autores.

## Pendiente

- Confirmar el reparto y el tiempo que da el profesor.
- Ensayar todo en QA con un teléfono, incluido el dictado.
- Grabar el video con la versión final publicada en QA.
