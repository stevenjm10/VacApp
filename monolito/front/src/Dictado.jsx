import { useRef, useState } from 'react'
import Borrador from './Borrador.jsx'
import Recordatorio from './Recordatorio.jsx'
import { hoy, pedir } from './api.js'

export default function Dictado() {
  const grabadora = useRef(null)
  const [fase, setFase] = useState('listo') // listo, grabando o enviando
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const [interpretado, setInterpretado] = useState('') // el texto que ya se interpretó
  const [novedades, setNovedades] = useState([])
  const [referencia_audio, setReferenciaAudio] = useState(null)
  const [recordatorios, setRecordatorios] = useState([])

  async function enviar(audio) {
    setFase('enviando')
    try {
      const datos = await pedir('/api/dictados/transcribir', audio, audio.type)
      setTexto(datos.texto)
      // Guardamos el audio para poder vincular el dictado con la bitácora o la aplicación
      try {
        const multipart = new FormData()
        multipart.append('archivo', audio, 'dictado.webm')
        multipart.append('clave_idempotencia', crypto.randomUUID())
        const respuesta = await fetch('/api/archivos', {
          method: 'POST',
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
          body: multipart,
        })
        const archivo = await respuesta.json()
        if (!respuesta.ok) throw new Error(archivo.mensaje)
        setReferenciaAudio(archivo.id)
      } catch {
        setError('El texto está listo, pero el audio no se guardó. Puedes seguir o grabar otra vez.')
      }
    } catch (fallo) {
      setError(fallo.message)
    }
    setFase('listo')
  }

  async function interpretar() {
    setError('')
    setFase('interpretando')
    try {
      const datos = await pedir('/api/dictados/interpretar', JSON.stringify({ texto, hoy: hoy() }))
      const conClave = (propuesta) => ({ ...propuesta, clave: crypto.randomUUID(), referencia_audio, texto })
      const pendientes = datos.recordatorios ?? []
      setNovedades(datos.novedades.map(conClave))
      setRecordatorios(pendientes.map(conClave))
      setInterpretado(texto)
      if (datos.novedades.length + pendientes.length === 0) setError('No se encontró nada que anotar en el texto.')
    } catch (fallo) {
      setError(fallo.message)
    }
    setFase('listo')
  }

  async function grabar() {
    setError('')
    setReferenciaAudio(null) // cada grabación estrena audio: no reutilizar el id anterior
    let microfono
    try {
      microfono = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError('No se pudo usar el micrófono.')
      return
    }
    const trozos = []
    const nueva = new MediaRecorder(microfono)
    nueva.ondataavailable = (evento) => trozos.push(evento.data)
    nueva.onstop = async () => {
      microfono.getTracks().forEach((pista) => pista.stop())
      await enviar(new Blob(trozos, { type: nueva.mimeType }))
    }
    nueva.start()
    grabadora.current = nueva
    setFase('grabando')
  }

  return (
    <section>
      <button type="button" disabled={fase === 'enviando' || fase === 'interpretando'} onClick={fase === 'grabando' ? () => grabadora.current.stop() : grabar}>
        {fase === 'grabando' ? 'Detener' : fase === 'enviando' ? 'Convirtiendo…' : 'Grabar'}
      </button>
      {error && <p role="alert">{error}</p>}
      <p>
        <label htmlFor="dictado">Texto del dictado (puedes corregirlo)</label>
        <br />
        <textarea id="dictado" rows="5" cols="40" value={texto} onChange={(evento) => setTexto(evento.target.value)} />
      </p>
      <button type="button" disabled={fase !== 'listo' || !texto.trim() || texto === interpretado} onClick={interpretar}>
        {fase === 'interpretando' ? 'Interpretando…' : 'Interpretar'}
      </button>
      {novedades.map((novedad) => (
        <Borrador key={novedad.clave} novedad={novedad} />
      ))}
      {recordatorios.map((recordatorio) => (
        <Recordatorio key={recordatorio.clave} propuesta={recordatorio} />
      ))}
    </section>
  )
}
