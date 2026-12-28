# VAC-72 · Recuperar la contraseña

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-72](https://vacapp-uce.atlassian.net/browse/VAC-72) |
| Requisitos | RF-01 |
| Pull requests | [73](https://github.com/stevenjm10/VacApp/pull/73) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Quien olvida su clave no puede volver a entrar.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Pide el correo y envía un enlace que vence y sirve una sola vez | `test_recuperacion.py`, con el envío simulado. Falta un correo real | Pendiente |
| 2 | La respuesta es la misma si el correo no existe | `test_recuperacion.py`; el envío ocurre después de responder | Cumple |
| 3 | Al cambiar la clave, el enlace deja de servir | `test_recuperacion.py` | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /recuperaciones` | Recibe `correo` y siempre responde lo mismo |
| `POST /recuperaciones/clave` | Recibe el `token` del enlace y la contraseña nueva |
| `/recuperar` | La pantalla, que se abre desde «Olvidé mi contraseña» |

## Cómo está hecho

- El enlace se firma con la contraseña actual. Al cambiarla, la firma ya no coincide: no hace falta una tabla.
- Vence en 30 minutos y viaja después de `#`, para que no quede en los registros del servidor.
- A una misma cuenta se le envía un correo cada 2 minutos como máximo.
- Los correos salen por SMTP. En AWS la cuenta se lee de `/vacapp/correo` (`infra/README.md`).

## Pendiente

- Guardar la cuenta que envía los correos y probar con uno real.

## Límites conocidos

- Una cuenta que solo tiene teléfono no puede recuperarla.
- Las sesiones ya abiertas siguen hasta que vencen, 24 horas como máximo.
