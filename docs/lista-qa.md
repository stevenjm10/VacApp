# VacApp · Proceso de revisión y lista de QA

Complementa la página 07 · Plan de pruebas y QA de Confluence.
Regla principal: nada llega a `main` sin revisar, y nadie prueba lo que programó.

## 1. Quién revisa e integra

| Paso | Revisa o aprueba | Integra | Sprint 1 | Sprint 2 | Sprint 3 |
|---|---|---|---|---|---|
| Tarea → `hexagonal/dev` | Nadie; basta el CI | Quien hizo la tarea | Cada quien | Cada quien | Cada quien |
| `hexagonal/dev` → `hexagonal/qa` | Tech Lead | Tech Lead | Isis | David | Julián |
| `hexagonal/qa` → `hexagonal/main` | QA prueba y aprueba | DevOps, y pone la etiqueta | Aprueba David, integra Steven | Aprueba Julián, integra Isis | Aprueba Steven, integra David |

## 2. Entrada a QA

- [ ] El CI pasó.
- [ ] El Tech Lead revisó el pull request de dev a qa.
- [ ] Los datos de prueba están cargados (solo personas y fincas ficticias).
- [ ] Cada tarea cumple su «Listo cuando».

## 3. Antes de publicar

- [ ] QA responde en `/health` y muestra la versión que se va a publicar.
- [ ] El flujo QR, audio, foto y recordatorio funciona en un teléfono.
- [ ] Se ejecutaron los casos de prueba del cambio.
- [ ] No hay errores críticos ni altos abiertos.
- [ ] Los cambios de la base de datos se probaron en QA.
- [ ] Hay una copia reciente de la base de producción.
- [ ] Las notas de la versión están escritas.
- [ ] Otra persona probó las tareas que programó quien tiene el rol de QA.
- [ ] QA aprobó el pull request de qa a main. Después, DevOps lo integra.

## 4. Registro de la revisión

| Dato | Valor |
|---|---|
| Versión | |
| Fecha | |
| Probó | |
| Probó las tareas de QA | |
| Casos ejecutados | |
| Errores abiertos (claves de Jira) | |
| Resultado (aprobado / rechazado) | |

## 5. Si algo falla

Un error crítico o alto impide publicar. Se reporta en Jira con pasos, resultado esperado,
resultado real, ambiente, versión, teléfono o navegador y una captura.
