# VAC-34 · Aislar los módulos (monolito modular)

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | David Chalán |
| Revisa | Steven Morales |
| Jira | [VAC-34](https://vacapp-uce.atlassian.net/browse/VAC-34) |
| Pull requests | [61](https://github.com/stevenjm10/VacApp/pull/61), [76](https://github.com/stevenjm10/VacApp/pull/76) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Que cada parte de la API pueda cambiar sin romper las demás.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Módulos `animales`, `voz_recordatorios`, `vision` y `sincronizacion` | Revisión de `app/modulos` | Cumple; `sincronizacion` aún sin código |
| 2 | Se usan solo por su interfaz pública | `test_modulos.py` | Cumple |
| 3 | La app funciona igual | Pruebas del backend y arranque con Docker | Cumple |
| 4 | Versión marcada | Etiqueta `V2.0.0` en el commit `f87c764` | Cumple, con el nombre que indicó Steven en vez de `v2-modular` |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `__init__.py` de cada módulo | Lo único que otro módulo puede usar |
| `animales/dependencias.py` | Funciones de otros módulos que conecta `main.py` |

## Cómo está hecho

- Las consultas a tablas ajenas pasaron a funciones del módulo dueño.
- Para evitar el ciclo, `animales` no importa `voz_recordatorios`: recibe sus funciones al arrancar.

## Pendiente

- Ninguna prueba revisa todavía que un módulo no lea las tablas de otro.
