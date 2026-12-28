# VAC-59 · Pantallas y prototipo en Figma

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Julián Guevara |
| Revisa | David Chalán |
| Jira | [VAC-59](https://vacapp-uce.atlassian.net/browse/VAC-59) |
| Requisitos | RF-01 a RF-09, RF-11, RF-13, RF-14, RF-16, RNF-09, RNF-10 |
| Pull requests | [35](https://github.com/stevenjm10/VacApp/pull/35), [38](https://github.com/stevenjm10/VacApp/pull/38), [39](https://github.com/stevenjm10/VacApp/pull/39), [51](https://github.com/stevenjm10/VacApp/pull/51) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Acordar cómo se ve y se usa VacApp antes de programar, en el celular y en la computadora.

## Criterios y comprobación

Revisado en el archivo de Figma y en modo presentación el 25/12/2026.

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Pantallas de celular y computadora: entrar, inventario, ficha, QR, bitácora, dictado, recordatorios y análisis de fotos | Tabla de abajo | Cumple |
| 2 | Los cuatro símbolos de especie | [Inventario](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-2852): bovino, ovino, porcino y avícola | Cumple |
| 3 | Estados vacío, cargando, error y sin conexión | [Vacío](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3167), [cargando](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=653-13461), [error](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-6170), [sin conexión](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-4137) | Cumple |
| 4 | El prototipo recorre el flujo principal | [Inicio](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=58-3078): dictar, revisar y confirmar, con y sin conexión | Cumple |
| 5 | El equipo lo revisa antes de programar | No hay constancia de la revisión | Falta |

## Cada pantalla y su requisito

| Pantalla | Requisito | Celular | Computadora |
|---|---|---|---|
| Entrar | RF-01 | [Bienvenida](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=57-3049), [Crear cuenta](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=57-3170), [Recuperar contraseña](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=131-3862) | [Iniciar sesión](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=57-3101), [Crear cuenta](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=57-3223), [Recuperar contraseña](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=551-5857) |
| Registrar animal o lote | RF-02 | [Animal](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3203), [Lote](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3442) | [Animal](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3256), [Lote](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-5101) |
| Inventario | RF-04 | [Bovinos](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-2852), [Lotes](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3864), [Cargando](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=653-13461) | [Bovinos](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-2928), [Lotes](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-4706), [Cargando](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=654-12992) |
| Ficha | RF-05 | [Mora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3006), [Lote Sur](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3911), [Cargando](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-5429) | [Mora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3083), [Lote Sur](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-4746), [Cargando](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=654-13241) |
| Ver el QR | RF-03 | [Ficha de Mora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3006), [Estados](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-12282) | [Ficha de Mora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3083), [Estados](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-12536) |
| Escanear el QR | RF-03 | [Permiso](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=628-6020), [Cámara](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=628-6040), [No reconocido](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=628-6135), [Sin conexión](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=628-6156), [Cámara ocupada](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=653-13616), [Ingresar primero](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=654-6502) | [Permiso](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-5898), [Cámara](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-5918), [No reconocido](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-6013), [Sin conexión](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-6034), [Cámara ocupada](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=654-13384), [Ingresar primero](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=654-13406) |
| Imprimir el QR | RF-03 | [Etiqueta de 4 × 4 cm](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=625-1014) | La misma |
| Bitácora y reportes | RF-06, RF-14 | [Bitácora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=365-13178), [Reporte](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=365-13268) | [Bitácora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=365-15592), [Reporte](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=365-15683) |
| Dictado | RF-07, RF-08 | [Grabar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-5552), [Revisar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-5722) | [Dictar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-5524), [Revisar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-5771) |
| Recordatorios | RF-09 | [Lista](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=246-4778), [Detalle](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=58-3409) | [Lista](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=652-12478), [Detalle](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=58-3510) |
| Análisis de fotos | RF-11, RF-13 | [Capturar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=450-6922), [Resultado](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=450-7284), [Observación](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=450-7563) | [Historial](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=451-6054), [Detalle](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=451-6111) |
| Sin conexión | RF-16 | [Inicio](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=392-12189), [Dictados guardados](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=392-12110) | [Inicio](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=392-11266), [Dictados guardados](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=392-11339) |

## Cómo está hecho

- Las piezas repetidas salen del sistema de diseño del mismo archivo, con la Paleta Tierra y la letra Nunito.
- El arete amarillo identifica a un animal. El símbolo de la especie, a un lote.
- Todo lo que se toca mide 48 px o más.
- Un animal se registra con arete. Un lote, con nombre y cantidad. Ninguna pantalla muestra los dos a la vez, igual que en la API.
- Cada símbolo de especie lleva su nombre a la vista (RNF-09): debajo en el inventario, para que quepan en el celular.
- La ficha resume vacunas, vitaminas, tratamientos, peso, alimentación y último registro en una sola tarjeta. Si falta un dato dice «Sin registrar». No usa secciones desplegables porque todo cabe en pocas líneas.
- Los recordatorios se separan en Hoy, Próximos, Vencidos y Completados. Al cerrar uno se vuelve a la pantalla desde donde se abrió.
- «Ver QR» se abre y se cierra dentro de la ficha. Los códigos del archivo son de prueba y un lector los reconoce.
- El escaneo desde Animales abre la ficha directamente y Volver conserva el filtro del inventario. Sin sesión, primero se ingresa y después se abre la ficha escaneada.
- La pantalla se llama «Ficha», como en el glosario. Ya no se usa «carné».

## En la aplicación

Inventario, ficha y QR se programaron con su diseño en VAC-12 a VAC-15. Entrar, Inicio, registrar, dictado y recordatorios ya funcionaban, pero sin diseño: se les da en esta tarea, acordado con Steven Morales. La API no cambia.

| Pantalla | Archivo | Pruebas |
|---|---|---|
| Entrar y crear cuenta | `Acceso.jsx` | `Acceso.test.jsx` |
| Inicio | `paginas/Inicio.jsx` | `paginas/Inicio.test.jsx` |
| Registrar animal o lote | `RegistroAnimal.jsx` | `RegistroAnimal.test.jsx` |
| Dictado | `Dictado.jsx`, `Tarjeta.jsx`, `Borrador.jsx`, `Recordatorio.jsx` | `Dictado.test.jsx`, `Borrador.test.jsx`, `BorradorDictado.test.jsx`, `Recordatorio.test.jsx`, `Regrabar.test.jsx` |
| Recordatorios | `Recordatorios.jsx` | `Recordatorios.test.jsx` |

Se recorrieron el 27/12/2026 en este equipo, con la API y la base reales y la voz simulada, en anchos de 320 a 1440 px. Falta probarlas en un teléfono real.

La aplicación se aparta de Figma en esto:

| Diferencia | Por qué |
|---|---|
| «Tu cuenta», con el código de la finca y «Salir de la cuenta» | Figma no les da un lugar y la aplicación los necesita (VAC-1) |
| «Tengo el código de una finca» al crear la cuenta | Es la única forma de unirse a una finca que ya existe (VAC-1) |
| Después de grabar se revisa el texto | Se puede corregir lo que la voz entendió mal antes de interpretarlo (VAC-20) |
| «Prefiero escribirlo» | Permite registrar sin micrófono |
| La foto o su motivo se piden en la misma tarjeta | La API los exige (RN-05) |
| No aparecen recuperar contraseña, análisis de fotos, reportes, dictados guardados ni los avisos de uso sin internet | Todavía no existen en la aplicación |

## Pendiente

- Que QA pruebe las pantallas en un teléfono real.
- Revisión del equipo, con fecha y quiénes estuvieron.
- Decidir qué es un lote. Hoy es un registro colectivo: un nombre y una cantidad. Falta definir si un animal con arete también puede pertenecer a un grupo. Hasta entonces no se añade ninguna restricción a la base.

## Fuera de esta tarea

- Programar las pantallas de funciones que aún no existen: cada una va en la tarea de su requisito.
- Editar un animal: Figma muestra «Editar», pero la API no lo permite. Queda como función futura, sin tarea en Jira.
- Estimar el peso con fotos (RF-12): sus pantallas se diseñan en VAC-27.
