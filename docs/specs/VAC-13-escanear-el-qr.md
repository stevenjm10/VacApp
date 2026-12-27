# VAC-13 · Escanear el QR y abrir la ficha

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Julián Guevara |
| Revisa | Isis Altamirano |
| Jira | [VAC-13](https://vacapp-uce.atlassian.net/browse/VAC-13) |
| Requisitos | RF-03, RN-02, RN-04 |
| Pull requests | [45](https://github.com/stevenjm10/VacApp/pull/45) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Apuntar la cámara al arete y abrir la ficha de ese animal, sin escribir ni confundirlo con otro.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | La cámara lee el QR y abre la ficha correcta | `test_qr.py`, `lector.test.jsx` y `Escanear.test.jsx`. En el navegador, con una cámara simulada que mostraba el QR girado de una de las dos Lunas, abrió la del arete 058 | Cumple con cámara simulada. Falta un teléfono real |
| 2 | Si no hay sesión, primero pide entrar | `Escanear.test.jsx`: sin sesión y con la sesión vencida, entra y abre la misma ficha | Cumple |
| 3 | Un QR desconocido muestra un aviso claro | `test_qr.py`: el desconocido y el de otra finca responden igual. En el navegador, «No conocemos este código» | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `GET /qr/{codigo}` | El animal de ese código. 401 sin sesión, 404 si no existe o es de otra finca, 422 si no tiene forma de código |
| `/escanear` | La cámara. Se abre con «Escanear», en Animales |
| `/qr/{codigo}` | Busca al animal y pasa a su ficha |

El detalle de la ruta está en [openapi.json](../api/openapi.json).

## El recorrido

1. «Escanear» explica para qué se usa la cámara y pide el permiso.
2. La app lee el código dentro del recuadro y apaga la cámara.
3. `/qr/{codigo}` pregunta a la API. Si no hay sesión o venció, pide entrar y sigue desde aquí.
4. Se abre la ficha. Volver regresa a Animales, no a la cámara.

Si algo falla:

| Qué pasa | Qué ve la persona |
|---|---|
| Permiso negado | Cómo permitir la cámara, o buscar por arete o nombre |
| No hay cámara, o la página no usa HTTPS | Buscar por arete o nombre |
| 20 segundos sin leer | «No se pudo leer el código», con otro intento |
| Sin conexión | Lo dice y deja reintentar. No afirma que el código sea desconocido |

## Cómo está hecho

- Usa el lector del navegador si existe (Chrome en Android). Si no, descarga `jsqr`, de 47 kB, solo al escanear.
- Con el lector del navegador, si hay dos códigos a la vista no elige ninguno.
- Un QR que no es de VacApp, como la clave de un wifi, no se envía al servidor ni queda en la dirección.
- La imagen de la cámara no sale del teléfono.

## Pantallas en Figma

| Estado | Celular | Computadora |
|---|---|---|
| Cámara | [Ver](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=628-6040) | [Ver](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-5918) |
| Cámara ocupada | [Ver](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=653-13616) | [Ver](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=654-13384) |
| Ingresar para ver la ficha escaneada | [Ver](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=654-6502) | [Ver](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=654-13406) |
| Ficha cargando | [Ver](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=340-5429) | [Ver](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=654-13241) |

La app muestra el mismo aviso al ingresar, pero su pantalla de acceso aún no tiene el diseño de Figma: es de VAC-1.

## Pendiente

- Probar con un arete impreso y un teléfono real en QA. La cámara necesita HTTPS.
- El QR lleva solo el código: la cámara del teléfono, fuera de VacApp, muestra un texto y no abre la app.

## Fuera de esta tarea

- Escanear sin conexión (VAC-31).
