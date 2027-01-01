# VAC-1 · Crear cuenta y entrar a la finca

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-1](https://vacapp-uce.atlassian.net/browse/VAC-1) |
| Requisitos | RF-01, RNF-04 |
| Pull requests | [PR 14](https://github.com/stevenjm10/VacApp/pull/14), [PR 33](https://github.com/stevenjm10/VacApp/pull/33) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Que cada persona entre con su cuenta y se sepa quién registró cada cosa, sin que un extraño pueda entrar a una finca solo escribiendo su nombre.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Pide nombre de la finca, nombre, correo o teléfono y contraseña | Pantalla `Acceso.jsx`: «Ingresar», «Crear cuenta» y «Tengo el código de una finca»; tests `Acceso.test.jsx` | Cumple |
| 2 | Las contraseñas se guardan cifradas con hash | `auth_service.py` usa `bcrypt`; `clave_hash` nunca se devuelve en `/usuarios` | Cumple |
| 3 | No hay roles: todos ven y hacen todo dentro de su finca | `SesionFinca` sin roles; `test_cuentas.py` | Cumple |
| 4 | Solo se ven los datos de la propia finca | `WHERE finca_id = %s` en todos los servicios; `test_otra_finca_no_ve_ni_escribe_en_mis_animales` | Cumple |
| 5 | El nombre solo crea finca nueva; para entrar a una existente se pide código | `test_a_una_finca_que_existe_se_entra_con_su_codigo`: 400 con el nombre, 200 con `codigo_finca` | Cumple |
| 6 | Correo con formato válido | `registrar` valida `nombre@dominio.ext`; `test_cuentas.py` | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /usuarios` | Crea cuenta; `finca_nombre` para finca nueva o `codigo_finca` para unirse; devuelve `token` y `sesion` |
| `POST /sesiones` | Entra con `identificador` (correo o teléfono) y `password` |
| `GET /usuarios` | Personas de la finca, sin `clave_hash` |
| `Acceso.jsx` | Pantalla de entrada y creación de cuenta |
| `Cuenta.jsx` | «Tu cuenta»: el código para invitar a la finca y «Salir de la cuenta» |

## Cómo está hecho

- `auth_service` con `AuthService`, `AuthRepositoryPg` y `SesionFinca`; JWT con `JWT_SECRET` obligatorio.
- La API devuelve siempre errores `{codigo, mensaje, campo}`.
- La pantalla guarda el token en `localStorage` saneado (`textoSeguro`, `idSeguro`) para no almacenar valores no validados.

## Pendiente

- Probar el flujo completo en QA y en producción con el teléfono.

## Fuera de esta tarea

- Recuperar contraseña (Figma la diseña, la API no la implementa).
