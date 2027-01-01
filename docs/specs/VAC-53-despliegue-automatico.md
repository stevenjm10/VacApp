# VAC-53 · Desplegar automáticamente en QA

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-53](https://vacapp-uce.atlassian.net/browse/VAC-53) |
| Requisitos | RNF-03 |
| Pull requests | [PR 10](https://github.com/stevenjm10/VacApp/pull/10), [PR 12](https://github.com/stevenjm10/VacApp/pull/12), [PR 30](https://github.com/stevenjm10/VacApp/pull/30) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Que al llegar un cambio a la rama `qa` se publique solo, sin entrar a AWS.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Construye la imagen Docker una vez y publica esa misma | Trabajo «Imagen»: la versión sale del contenido de la carpeta | Cumple |
| 2 | Comprueba `/health` al terminar | En AWS, 24/12/2026: al cambiar la versión, cada instancia la instaló sola en su turno y revisó `/health` | Cumple |
| 3 | Si falla, vuelve a la versión anterior | [en-instancia.sh](../../infra/en-instancia.sh) conserva el contenedor anterior. En AWS, 24/12/2026: con una versión rota a propósito, volvió la anterior en 57 segundos | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `ghcr.io/stevenjm10/vacapp:qa` | La versión aprobada para QA |
| `/version.txt` | La versión que está publicada |
| Trabajo «Publicar en AWS» | Verde si se publicó, aviso si QA está apagado y rojo si sigue la versión anterior |

## Cómo está hecho

- GitHub no entra a AWS ni guarda sus credenciales: solo marca la imagen aprobada.
- Cada instancia busca esa marca cada cuatro minutos, por turnos, para que no cambien las dos a la vez.
- Si QA está apagado, la versión se instala al encenderlo.
- Una regla de Jira pasa a «Listo» las tareas «En revisión» incluidas en esa subida. Funcionó por primera vez el 24/12/2026, con VAC-52.

### Qué notó quien usaba la app

Las dos pruebas se hicieron en producción antes de tener usuarios, consultando la app sin parar.

| Prueba | Consultas | Fallaron |
|---|---|---|
| Actualizarse sola, las dos instancias | 833 | 1 |
| Versión rota en una instancia y vuelta atrás | 209 | 20, en 20 segundos |

En las dos se cambió a mano la versión que sigue cada instancia. En la segunda, además, se lanzó la revisión sin esperar su turno.

## Pendiente

- Ver el recorrido completo desde GitHub con QA encendido. Se hará en el sprint 2, al integrar el [PR 55](https://github.com/stevenjm10/VacApp/pull/55).
