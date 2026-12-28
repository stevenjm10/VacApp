# VAC-83 · Poner el peso al registrar un animal

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-83](https://vacapp-uce.atlassian.net/browse/VAC-83) |
| Requisitos | RF-02 |
| Pull requests | [PR 64](https://github.com/stevenjm10/VacApp/pull/64) |

## Para qué

Que cada animal empiece con su peso, sin tener que anotarlo aparte. Lo escribe la persona: ya no se calcula con fotos.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Al registrar un animal con arete se puede poner su peso en kilos, a la vista | `RegistroAnimal.test.jsx` y prueba en el navegador | Cumple |
| 2 | El peso queda como el primer pesaje de su historial y se ve en la ficha | `test_el_peso_al_registrar_es_su_primer_pesaje` y navegador | Cumple |
| 3 | Si no se sabe, se registra igual | `test_sin_peso_se_registra_igual_y_un_lote_no_lo_lleva` | Cumple |
| 4 | Un lote no lleva peso | La misma prueba; el campo no aparece en «Lote» | Cumple |
| 5 | No acepta cero, negativos ni letras | La misma prueba | Cumple |

## Cómo está hecho

- `POST /animales` acepta `peso_real_kg`, opcional, de 0,01 a 99.999.
- El animal y su primer pesaje, «Peso al registrar», se guardan juntos: si uno falla, no queda ninguno.
- Es un pesaje normal de la bitácora: se corrige igual que los demás y uno nuevo lo reemplaza en la ficha.
- No cambia la base de datos.
