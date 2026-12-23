# Ambientes de AWS

Cada ambiente vive en su propio laboratorio de AWS Academy y sale de los mismos archivos.

| Ambiente | Rama | Laboratorio | Entorno en GitHub |
|---|---|---|---|
| QA | `<arquitectura>/qa` | 201433 | `qa` |
| Producción | `<arquitectura>/main` | 201434 | `produccion` |

## Al empezar cada sesión

1. En AWS Academy, abrir el laboratorio del ambiente y pulsar **Start Lab**.
2. En **AWS Details → AWS CLI → Show** están tres valores. Copiarlos en GitHub:
   **Settings → Environments → (qa o produccion) → Environment secrets**.

   | Secreto | Valor |
   |---|---|
   | `AWS_ACCESS_KEY_ID` | `aws_access_key_id` |
   | `AWS_SECRET_ACCESS_KEY` | `aws_secret_access_key` |
   | `AWS_SESSION_TOKEN` | `aws_session_token` |

   Vencen al cerrar la sesión: hay que copiarlos de nuevo cada vez.
3. En **Actions → CI/CD → Run workflow**, elegir la rama del ambiente y la acción **encender**.
   La primera vez tarda unos 15 minutos, casi todo por la base de datos. La dirección sale en el resumen.

## Las tres acciones

| Acción | Qué hace |
|---|---|
| encender | Crea lo que falte, arranca todo y publica la rama |
| publicar | Cambia la versión, una instancia a la vez. También ocurre solo al integrar en `qa` o `main` |
| apagar | Borra el balanceador y detiene las instancias y la base. Se conservan los datos y la dirección |

Si la versión nueva no responde, vuelve sola la anterior. Las tablas no se deshacen: por eso los cambios
de `schema.sql` deben añadir (`ADD COLUMN IF NOT EXISTS`), no borrar.

**Apagar siempre al terminar.** El balanceador cobra aunque el laboratorio esté cerrado.

## Solo la primera vez

- La imagen se guarda en GitHub Packages y nace privada. Para que las instancias puedan descargarla:
  perfil de GitHub → **Packages → vacapp-monolito → Package settings → Change visibility → Public**.
- En el entorno `produccion`, activar **Required reviewers** para que nadie publique sin aprobación.

## Archivos

- `ambiente.yaml`: lo que se crea en AWS.
- `ambiente.sh`: las tres acciones. Lo ejecuta `.github/workflows/ci.yml`.
- `en-instancia.sh`: cambia la versión dentro de cada instancia.

Cada arquitectura nueva necesita un `Dockerfile` en su carpeta que escuche en el puerto 8000, responda en
`/api/health` y tenga `python -m app.database.preparar`. Lo demás no cambia.
