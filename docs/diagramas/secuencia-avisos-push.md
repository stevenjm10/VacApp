# Secuencia: avisos push de recordatorios (VAC-24, VAC-62)

El temporizador `vacapp-avisos.timer` ejecuta `python -m app.comun.push_service` cada minuto. El
despachador usa solo la interfaz pública `recordatorios_vencidos()` de `modulos/voz_recordatorios`
(filtro de las últimas 24 horas), envía un aviso por suscripción con `pywebpush` y marca el aviso para
no repetirlo el mismo día. El service worker muestra la notificación y, al tocarla, abre ese
recordatorio.

```mermaid
sequenceDiagram
    autonumber
    participant T as vacapp-avisos.timer
    participant PS as comun/push_service
    participant VR as voz_recordatorios
    participant DB as PostgreSQL
    participant N as Navegador / sw.js
    participant P as Dueño o cuidador

    T->>PS: python -m app.comun.push_service
    PS->>VR: recordatorios_vencidos()
    VR-->>PS: pendientes con vence <= now() y > now() - 1 día
    PS->>DB: suscripciones_de(usuario_id)
    DB-->>PS: endpoint, p256dh, auth
    PS->>N: webpush(timeout=10, datos={titulo, cuerpo, url, tag})
    alt suscripción caída (404/410)
        PS->>DB: quita la suscripción
    else enviado
        PS->>DB: marca entidad=avisos_push (una vez por fecha)
        N->>P: Muestra la notificación con icono de VacApp
        P->>N: Toca el aviso
        N->>N: notificationclick abre /recordatorios?ver=<id>
    end
```
