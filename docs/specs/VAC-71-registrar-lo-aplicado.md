# VAC-71 · Registrar lo aplicado al completar un recordatorio

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-71](https://vacapp-uce.atlassian.net/browse/VAC-71) |
| Requisitos | RF-05, RF-08, RN-09 |
| Pull requests | [PR 66](https://github.com/stevenjm10/VacApp/pull/66) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Completar «vacunar a Mora» solo decía que se hizo. Ahora también se puede anotar qué se puso, sin dictarlo aparte.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Al completar una vacuna, un refuerzo o un desparasitante se ofrece registrar lo aplicado | `Recordatorios.test.jsx` y navegador | Cumple |
| 2 | Lo registrado se suma a la ficha del animal | Navegador: aparece en el historial de Mora | Cumple |
| 3 | Se puede completar sin registrar nada | `Recordatorios.test.jsx` | Cumple |

## Cómo está hecho

- El formulario es `Aplicado.jsx`. Guarda con el mismo `POST /tratamientos` del dictado; la API no cambió.
- Pide producto, dosis y fecha. La nota y la foto son opcionales; sin foto queda como «Foto pendiente».
- El refuerzo entra como vacuna. El tipo se puede cambiar antes de guardar.
- El identificador del recordatorio es la clave del registro. Así, deshacer y completar otra vez no duplica la vacuna: avisa qué se había registrado.
- Un aviso de tipo «Otro» no lo ofrece, porque no aplica ningún producto.

## Fuera de esta tarea

- Corregir lo registrado: se hace desde la ficha (VAC-69).
