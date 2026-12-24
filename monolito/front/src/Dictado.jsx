import { useRef, useState } from 'react'

export default function Dictado() {
  const grabadora = useRef(null)
  const [fase, setFase] = useState('listo') // listo, grabando o enviando
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')

  async function enviar(audio) {
    setFase('enviando')
    try {
      const respuesta = await fetch('/api/dictados/transcribir', {
        method: 'POST',
        headers: {
          'Content-Type': audio.type,
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: audio,
      })
      if (respuesta.status === 401) throw new Error('Inicia sesión para dictar.')
      const datos = await respuesta.json()
      if (!respuesta.ok) throw new Error(datos.mensaje)
      setTexto(datos.texto)
    } catch (fallo) {
      setError(fallo.message)
    }
    setFase('listo')
  }

  async function grabar() {
    setError('')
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
      <button type="button" disabled={fase === 'enviando'} onClick={fase === 'grabando' ? () => grabadora.current.stop() : grabar}>
        {fase === 'grabando' ? 'Detener' : fase === 'enviando' ? 'Convirtiendo…' : 'Grabar'}
      </button>
      {error && <p role="alert">{error}</p>}
      <p>
        <label htmlFor="dictado">Texto del dictado (puedes corregirlo)</label>
        <br />
        <textarea id="dictado" rows="5" cols="40" value={texto} onChange={(evento) => setTexto(evento.target.value)} />
      </p>
    </section>
  )
}
