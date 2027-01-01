# VAC-27 · Preguntar qué se nota en el animal

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Julián Guevara |
| Revisa | David Chalán |
| Jira | [VAC-27](https://vacapp-uce.atlassian.net/browse/VAC-27) |
| Requisitos | RF-12, CA-24, RN-10 |
| Pull requests | [PR 87](https://github.com/stevenjm10/VacApp/pull/87), [PR 105](https://github.com/stevenjm10/VacApp/pull/105) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Hay problemas que una foto no muestra. La persona los marca y la app dice qué hacer, aunque falle la IA.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Se marca lo que se ve: no come, cojea, bultos, heridas, ojos llorosos o ubre hinchada | `Analizar.test.jsx` y navegador a 320, 375 y 1280 px | Cumple |
| 2 | Si algo es grave, siempre sugiere llamar al veterinario, aunque la foto no muestre nada | `test_lo_que_se_nota.py`, y en el navegador con la foto de una vaca sana y los modelos de verdad | Cumple |
| 3 | Funciona sin fotos y sin IA | `analizar.e2e.js`, contra la app publicada: sin fotos no se corren los modelos. Si fallan, se guarda lo que se notó (`test_lo_que_se_nota.py`) | Cumple |
| 4 | Las respuestas quedan en la bitácora | `Bitacora.test.jsx` y `analizar.e2e.js`: salen en la bitácora de la finca y en la ficha | Cumple |
| 5 | Se junta con el resultado de VAC-28 | Manda el nivel más alto: lo que se nota puede subirlo, nunca bajarlo | Cumple |

## Qué pide cada cosa

| Se nota | Nivel | Por qué |
|---|---|---|
| No come | Llama al veterinario | [Es de las primeras señales de enfermedad](https://extension.msstate.edu/publications/identifying-sick-or-injured-cattle) |
| Ubre hinchada | Llama al veterinario | [Puede ser mastitis, y el tratamiento depende de su gravedad](https://www.nadis.org.uk/disease-a-z/cattle/mastitis/mastitis-part-4-detecting-and-treating-clinical-mastitis) |
| Bultos | Llama al veterinario | [Son la señal de la dermatosis nodular, que se contagia](https://www.msdvetmanual.com/es/sistema-tegumentario/enfermedades-por-poxvirus/dermatosis-nodular-contagiosa-en-bovinos) |
| Cojea, heridas u ojos llorosos | Conviene revisar | Pueden ser un golpe o polvo. El texto pide llamar si sigue igual o empeora |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /analisis` | Acepta `senales`. Las `fotos` ya no son obligatorias si hay alguna. `modelo` llega vacío si no se analizaron |
| `GET /analisis/bitacora?desde=&hasta=` | Los análisis de los animales de la finca entre dos fechas |
| `estimaciones` | Columna `senales`. `nivel`, `valor` y `modelo` son de las fotos y pueden quedar vacíos |

## Cómo está hecho

- El nivel final y el motivo se calculan al leer: así se sabe qué vieron las fotos y qué notó la persona.
- La bitácora muestra ahora todos los análisis de la finca, como piden VAC-27 y VAC-28. No se tocó el módulo de animales.
- Si las fotos no sirven, la app dice que se pueden quitar y seguir con lo que se nota.

## Pendiente

- **Confirmar qué es grave.** La tabla es una propuesta con esas fuentes: ningún veterinario la revisó.
- Llevar las casillas a Figma: no tenían pantalla y se hicieron con los estilos que ya existían.
- Probarlo en QA con un teléfono.

## Fuera de esta tarea

- Decidir qué dicen las fotos (VAC-28) y si la foto sirve (VAC-26).
