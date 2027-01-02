import { useCallback, useEffect, useState } from 'react'
import { pedir } from '../api.js'
import { animalesGuardados } from '../offline.js'
import { esCodigo } from '../lector.js'
import { Enlace, ir } from '../rutas.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'

// El código va en la dirección: si hay que entrar primero, después se abre la ficha igual (CA-06)
export default function AbrirQr({ codigo, alVencer }) {
  const [error, setError] = useState(null)

  const abrir = useCallback(() => {
    let vigente = true
    setError(null)
    const animal = esCodigo(codigo) ? pedir(`/api/qr/${codigo}`, undefined, undefined, 'GET') : Promise.reject(Object.assign(new Error('Código desconocido'), { estado: 404 }))
    animal
      .catch(async (fallo) => { // sin conexión basta con que esté entre los descargados
        const descargado = fallo.sinConexion && (await animalesGuardados())?.find(({ qr }) => qr === codigo)
        if (descargado) return descargado
        throw fallo
      })
      .then(({ id }) => vigente && ir(`/animales/${id}`, { reemplazar: true }))
      .catch((fallo) => {
        if (!vigente) return
        if (fallo.estado === 401) alVencer()
        else setError(fallo)
      })
    return () => {
      vigente = false
    }
  }, [codigo, alVencer])
  useEffect(abrir, [abrir])

  if (!error) return <main className="pagina"><p role="status">Buscando al animal…</p></main>
  const desconocido = error.estado === 404
  return (
    <main className="pagina">
      <Estado
        role="alert" titulo={desconocido ? 'No conocemos este código' : 'No pudimos abrir la ficha'}
        dibujo={<span className="estado-circulo"><Icono nombre={error.sinConexion ? 'sinconexion' : 'aviso'} tamano={40} /></span>}
        accion={<>
          {desconocido
            ? <button type="button" className="boton" onClick={() => ir('/escanear', { reemplazar: true })}>Escanear otra vez</button>
            : <button type="button" className="boton" onClick={abrir}>Intentar otra vez</button>}
          <Enlace a="/animales" className="boton boton-borde">Buscar por arete o nombre</Enlace>
        </>}
      >
        {desconocido ? 'No es de ningún animal de tu finca.' : error.message}
      </Estado>
    </main>
  )
}
