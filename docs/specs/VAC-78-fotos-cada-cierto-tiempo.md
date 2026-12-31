# VAC-78 · Analizar con una cámara cada cierto tiempo

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-78](https://vacapp-uce.atlassian.net/browse/VAC-78) |
| Pull requests | [92](https://github.com/stevenjm10/VacApp/pull/92), [95](https://github.com/stevenjm10/VacApp/pull/95) |

## Para qué

Seguir a un animal sin tomar las fotos a mano.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Se elige el animal y cada cuánto se toma la foto | `Seguimiento.test.jsx` y navegador | Cumple |
| 2 | Usa la cámara de un teléfono o computadora con la app abierta | Navegador, con una foto de vaca en lugar de la cámara | Falta en un teléfono |
| 3 | Se puede detener y cada resultado queda en el historial | `Seguimiento.test.jsx` y navegador, con la API y los modelos | Cumple |

## Qué ve la persona

En «Analizar», al elegir un bovino de la finca aparece «Tomar fotos cada cierto tiempo». Se elige 5, 15, 30 o 60 minutos y se toca «Empezar». La primera foto se toma a los 10 segundos, para acomodar el teléfono.

## Cómo está hecho

- La API no cambió: cada foto va a `POST /archivos` y luego a `POST /analisis`.
- El tiempo se cuenta desde que termina un análisis, así no se juntan dos.
- Si una foto no sirve o no hay internet, lo dice y sigue con la próxima.
- Mientras está activo, pide al teléfono que no apague la pantalla. Al detener o salir, apaga la cámara.

## Límites

- Si se cierra la app o se bloquea el teléfono, deja de tomar fotos.
- Una foto que falla por falta de internet no se guarda para después.
- Solo para bovinos de la finca: el análisis no sirve para otras especies.

## Fuera de esta tarea

- La cámara fija del lote y reconocer a cada animal.
