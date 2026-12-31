# VAC-35 · Pasar a arquitectura hexagonal

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Julián Guevara |
| Revisa | Steven Morales |
| Jira | [VAC-35](https://vacapp-uce.atlassian.net/browse/VAC-35) |
| Requisitos | |
| Pull requests | [PR 96](https://github.com/stevenjm10/VacApp/pull/96) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Que las reglas de VacApp no dependan de con qué se construye. Antes, una misma función recibía el pedido, decidía
y escribía SQL: para probar una regla hacía falta PostgreSQL, y cambiar de servicio de voz obligaba a tocarla.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | La lógica no depende de FastAPI, PostgreSQL ni la IA | `test_arquitectura.py` revisa los `import` y el SQL de cada archivo. Aparte, el núcleo se cargó con esas librerías prohibidas | Cumple |
| 2 | Base de datos, voz y visión entran por puertos y adaptadores | `puertos.py` y `adaptadores/` en `comun` y en los tres módulos | Cumple |
| 3 | La lógica se prueba sin base de datos | `tests/nucleo`: 49 pruebas sin PostgreSQL, sin Groq y sin los modelos. En el CI, «Núcleo sin base de datos» | Cumple |
| 4 | Versión marcada `v3-hexagonal` | Se marca en `hexagonal/qa`, después de probarla | Falta |

## Qué ve el resto del sistema

Nada cambia para la app: [`openapi.json`](../api/openapi.json) es idéntico, en las pruebas que ya existían solo
cambiaron las líneas de `import` y los 14 recorridos con navegador pasan igual, en teléfono y en computadora.

| Pieza | Qué ofrece |
|---|---|
| `nucleo/` | Las reglas, los errores y los puertos: lo que se necesita de afuera |
| `adaptadores/` | Rutas de FastAPI, consultas de PostgreSQL, Groq, modelos de fotos y correo |
| `app/main.py` | Elige qué adaptador usa cada servicio |

## Cómo está hecho

- El núcleo solo importa la biblioteca estándar, otros núcleos y `jwt`, `bcrypt` y `segno`, que solo calculan.
- `Transaccion` abre una transacción y entrega los repositorios juntos: si algo falla, se deshace todo.
- La conexión se suelta antes de llamar a Groq, a los modelos o al correo. Las pruebas del núcleo lo exigen.
- El núcleo lanza sus propios errores y `app/errores.py` decide el estado HTTP. El JSON de error es el mismo.
- Las consultas se movieron sin reescribirlas. El reporte y los recordatorios ya no abren dos conexiones a la vez.

## Pendiente

- Integrar en `modular/dev` los PR [79](https://github.com/stevenjm10/VacApp/pull/79) y
  [93](https://github.com/stevenjm10/VacApp/pull/93), que esta rama ya incluye, y llevar `modular/main` a `hexagonal/dev`.
- Probar en `hexagonal/qa` y poner la etiqueta.

## Fuera de esta tarea

- Lo que hace el SQL (último peso, tratamientos activos, filtro por finca) solo se prueba con PostgreSQL.
- La web y la base de datos no cambian.
