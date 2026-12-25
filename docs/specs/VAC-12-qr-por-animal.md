# VAC-12 · Crear el código QR de cada animal

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Julián Guevara |
| Revisa | Isis Altamirano |
| Jira | [VAC-12](https://vacapp-uce.atlassian.net/browse/VAC-12) |
| Requisitos | RF-03, RN-02, RN-04 |
| Pull requests | [34](https://github.com/stevenjm10/VacApp/pull/34) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Pegar en el arete un código que lleve a la ficha correcta, aunque haya dos animales con el mismo nombre.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Cada animal tiene un QR propio | `test_qr.py`: dos animales llamados Luna reciben imágenes distintas; la imagen contiene solo el código de cada uno | Cumple |
| 2 | Se puede descargar o imprimir | `Qr.test.jsx`: el archivo sale como `qr-027.png` y el botón abre la impresión | Cumple en pruebas automáticas. Falta imprimir uno y leerlo con un teléfono |

Un lector independiente (jsQR) leyó la imagen y devolvió el mismo código.

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `GET /animales/{id}/qr` | La imagen PNG del código. 401 sin sesión, 404 si no existe o es de otra finca, 422 si el id no es válido |
| `Qr` ([Qr.jsx](../../monolito/front/src/componentes/moleculas/Qr.jsx)) | El código con el arete y el nombre al lado, y los botones Descargar e Imprimir |

El detalle de la ruta está en [openapi.json](../api/openapi.json).

## Cómo está hecho

- El código ya existía: el servidor crea un UUID al azar al registrar el animal y lo guarda en `animales.qr`. No cambia la base.
- La imagen lleva solo ese código. Ni nombre, ni finca, ni dirección web: sin entrar en VacApp no dice nada (RN-04).
- La imagen se crea al pedirla con `segno`, que no necesita otras librerías. No se guarda en S3.
- Usa corrección de errores Q: se lee aunque falte hasta un 25 %, porque el arete se ensucia.
- Un animal de otra finca y uno que no existe responden igual, para no revelar cuáles hay.
- La web pide la imagen con la sesión y al imprimir sale solo la etiqueta, a 4 cm.

## Pendiente

- `Qr` todavía no aparece en ninguna pantalla: se coloca en la ficha con VAC-15.
- Figma no tiene la pantalla para ver o imprimir el código. Se usan las piezas que ya existen hasta que el equipo decida.

## Fuera de esta tarea

- Leer el código con la cámara (VAC-13).
- Cambiar el código de un animal si alguien copia su etiqueta.
