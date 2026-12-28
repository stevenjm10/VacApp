# VAC-23 · Ver la sección de recordatorios

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | David Chalán |
| Revisa | Julián Guevara |
| Jira | [VAC-23](https://vacapp-uce.atlassian.net/browse/VAC-23) |
| Requisitos | RF-09 (CA-20, CA-21), RN-09 |
| Pull requests | [PR 32](https://github.com/stevenjm10/VacApp/pull/32) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Saber qué toca hacer.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Separa vencidos, de hoy y próximos | Próximos, a mano. Vencidos y de hoy, solo con prueba automática | Falta ver a mano vencidos y de hoy |
| 2 | Permite completar y deshacer | Prueba local y pruebas automáticas | Cumple |
| 3 | Al completar, muestra el animal correcto | Prueba local con Lola y Luna | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `GET /recordatorios` | Pendientes y últimos 10 completados |
| `PATCH /recordatorios` | Completa o deshace; el `id` va en el cuerpo |
| `Recordatorios.jsx` | Cuatro grupos. Al abrir uno se ve su detalle, con «Marcar como completada» y «Deshacer» |

## Cómo está hecho

- Completar uno repetitivo crea el siguiente, contando desde el día en que se completa.
- Deshacer borra el siguiente; si ya se completó, hay que deshacerlo primero.
- El `id` va en el cuerpo por una alerta de seguridad de SonarCloud.

## Pendiente

- Ver a mano los grupos Vencidos y De hoy.
- Probar en un teléfono. Solo se probó en una computadora.
- Que lo pruebe otra persona: hasta ahora lo probó quien lo programó.
- Probar en QA. Falta comprobar que tenga la clave de voz (ver [infra/README.md](../../infra/README.md)).

## Fuera de esta tarea

- Notificaciones al teléfono (VAC-24).
