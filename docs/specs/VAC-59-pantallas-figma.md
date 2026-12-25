# VAC-59 · Pantallas y prototipo en Figma

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Julián Guevara |
| Revisa | David Chalán |
| Jira | [VAC-59](https://vacapp-uce.atlassian.net/browse/VAC-59) |
| Requisitos | RF-01 a RF-09, RF-11, RF-13, RF-14, RF-16, RNF-09, RNF-10 |
| Pull requests | [35](https://github.com/stevenjm10/VacApp/pull/35), [38](https://github.com/stevenjm10/VacApp/pull/38) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

Acordar cómo se ve y se usa VacApp antes de programar, en el celular y en la computadora.

## Criterios y comprobación

Revisado en el archivo de Figma el 25/12/2026: 167 pantallas de celular y 97 de computadora.

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Pantallas de celular y computadora: entrar, inventario, ficha, QR, bitácora, dictado, recordatorios y análisis de fotos | Tabla de abajo | Parcial: falta la lista de recordatorios en computadora |
| 2 | Los cuatro símbolos de especie | [Inventario](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-2852): bovino, ovino, porcino y avícola | Cumple |
| 3 | Estados vacío, cargando, error y sin conexión | [Vacío](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3167), [cargando](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=365-14128), [error](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-6170), [sin conexión](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-4137) | Parcial: inventario y ficha no tienen «cargando» |
| 4 | El prototipo recorre el flujo principal | [Inicio](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=58-3078): dictar, revisar y confirmar, con y sin conexión | Cumple |
| 5 | El equipo lo revisa antes de programar | No hay constancia de la revisión | Falta |

## Cada pantalla y su requisito

| Pantalla | Requisito | Celular | Computadora |
|---|---|---|---|
| Entrar | RF-01 | [Bienvenida](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=57-3049), [Crear cuenta](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=57-3170), [Recuperar contraseña](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=131-3862) | [Iniciar sesión](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=57-3101), [Crear cuenta](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=57-3223), [Recuperar contraseña](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=551-5857) |
| Registrar animal o lote | RF-02 | [Animal](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3203), [Lote](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3442) | [Animal](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3256), [Lote](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-5101) |
| Inventario | RF-04 | [Bovinos](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-2852), [Lotes](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3864) | [Bovinos](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-2928), [Lotes](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-4706) |
| Ficha | RF-05 | [Mora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3006), [Lote Sur](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3911) | [Mora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3083), [Lote Sur](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-4746) |
| Ver el QR | RF-03 | [Carné de Mora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3006), [Estados](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-12282) | [Carné de Mora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-3083), [Estados](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-12536) |
| Escanear el QR | RF-03 | [Permiso](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=628-6020), [Cámara](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=628-6040), [No reconocido](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=628-6135), [Sin conexión](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=628-6156) | [Permiso](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-5898), [Cámara](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-5918), [No reconocido](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-6013), [Sin conexión](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-6034) |
| Imprimir el QR | RF-03 | [Etiqueta de 4 × 4 cm](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=625-1014) | La misma |
| Bitácora y reportes | RF-06, RF-14 | [Bitácora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=365-13178), [Reporte](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=365-13268) | [Bitácora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=365-15592), [Reporte](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=365-15683) |
| Dictado | RF-07, RF-08 | [Grabar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-5552), [Revisar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-5722) | [Dictar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-5524), [Revisar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=326-5771) |
| Recordatorios | RF-09 | [Lista](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=246-4778), [Detalle](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=58-3409) | [Detalle](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=58-3510) |
| Análisis de fotos | RF-11, RF-13 | [Capturar](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=450-6922), [Resultado](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=450-7284), [Observación](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=450-7563) | [Historial](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=451-6054), [Detalle](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=451-6111) |
| Sin conexión | RF-16 | [Inicio](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=392-12189), [Dictados guardados](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=392-12110) | [Inicio](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=392-11266), [Dictados guardados](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=392-11339) |

## Cómo está hecho

- Las piezas repetidas salen del sistema de diseño del mismo archivo, con la Paleta Tierra y la letra Nunito.
- El arete amarillo identifica a un animal. El símbolo de la especie, a un lote.
- Todo lo que se toca mide 48 px o más.
- «Ver QR» se abre y se cierra dentro del carné. Los códigos del archivo son de prueba y un lector los reconoce.
- El escaneo desde Animales abre el carné directamente. Volver conserva el filtro del inventario.
- En Figma la ficha se llama «carné». En el código y en los documentos es «ficha», como en el glosario.

## Pendiente

- Revisión del equipo, con fecha y quiénes estuvieron.
- La lista de recordatorios en computadora: solo existe el detalle.
- Decidir si el filtro de especies lleva texto: hoy solo tiene símbolos y RNF-09 pide texto al lado.
- Peso con fotos (RF-12): sus pantallas no están en el archivo.
- Vitaminas, peso y alimentación no están en la ficha de Figma, y VAC-15 los pide.
- El aviso de cámara ocupada por otra aplicación: la app lo tiene y Figma no.
- Estados «cargando» del inventario y del carné.
- La API no acepta arete y lote a la vez, pero Figma muestra «Bovino · Lote Norte».

## Fuera de esta tarea

- Programar las pantallas: cada una va en la tarea de su requisito.
