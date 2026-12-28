# VAC-68 · Dictar novedades desde la ficha del animal

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-68](https://vacapp-uce.atlassian.net/browse/VAC-68) |
| Requisitos | RF-05, RF-08, RN-05, RN-07, RN-08, RNF-08 |
| Pull requests | [PR 50](https://github.com/stevenjm10/VacApp/pull/50) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Que al dictar desde la ficha de un animal lo dicho quede en ese animal: vacunas, peso, alimentación e historial. Antes el botón llevaba a Inicio, se perdía el animal y el peso quedaba solo como texto.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Se graba con el animal ya elegido y a la vista | `Dictar.test.jsx` y navegador a 390 px con micrófono simulado | Cumple |
| 2 | Al detener, interpreta sola y muestra todo para revisar y «Guardar todo» | Las mismas pruebas: vacuna, vitamina, peso y recordatorio en un solo guardado | Cumple |
| 3 | Reconoce peso, alimentación, fecha, frecuencia y duración | En QA, 27/12/2026, con voz e IA reales: 12 de 12 frases bien leídas | Cumple |
| 4 | Lo de hoy pide producto y dosis; lo antiguo se guarda sin ese dato | `Dictar.test.jsx` | Cumple |
| 5 | Al guardar vuelve a la ficha con todo al día | Navegador: Vacunas 1, Vitaminas 1, Peso 450 kg y próximo control | Cumple |
| 6 | Si se nombra a otro animal, se propone para ese | `test_interprete.py` | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `/animales/{id}/dictar` | Dictar para ese animal, sin nombrarlo |
| `/dictar` | Dictar desde Inicio o el menú, nombrando a cada animal |
| `POST /dictados/interpretar` | Acepta `animal_id`. Devuelve también `fecha`, `peso_real_kg`, `alimentacion`, `frecuencia_*`, `fecha_fin` e `indicado_por` |

## Cómo está hecho

- Usa el diseño de Figma que Julián programó en VAC-59: grabar, pausar, permiso, fallo y salir. La revisión cambia: se ve todo junto y se guarda de una vez, no una novedad por pantalla.
- La IA razona en nivel medio. En el bajo perdía frases cortas («le puse la aftosa») y ponía al peso de hoy la fecha de otra aplicación. Tarda de 1 a 2,5 segundos.
- La IA copia lo dicho. Las fechas y los kilos los calcula el servidor.
- El peso se puede decir en kilos, libras, arrobas (25 libras) o quintales (100 libras).
- El peso dicho junto con una vacuna se separa y va a la bitácora.
- Si algo fue antes y no se dijo cuándo, la app pide la fecha. No la inventa.
- «Mora» también encuentra a «Mora D'Oro», si es la única.
- Lo antiguo sin producto o dosis se guarda como «Producto sin dato» y «Dosis sin dato». La base no cambia.
- Sin foto se guarda el motivo «Foto pendiente», que se puede cambiar.
- Si falla una parte, lo guardado no se repite y lo demás se puede reintentar.
- Si falla la conversión a texto, el audio se conserva mientras la pantalla siga abierta.
- Inicio ya no muestra el formulario de registro: está en Animales, en «Registrar».

## Pendiente

- Probar en un teléfono real.
- El plan gratuito de Groq admite unos cinco dictados por minuto entre todos. Al pasarse, la app pide intentarlo otra vez y conserva el texto.
- Poner «Peso» y «Alimentación» en la pantalla «Revisar» de Figma.

## Fuera de esta tarea

- Editar lo ya guardado (VAC-69).
- Grabar sin conexión (VAC-31).
- Escuchar el audio al revisar, como en Figma.
