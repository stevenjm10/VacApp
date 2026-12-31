import { useCallback, useEffect, useRef, useState } from 'react'

const soltar = (microfono) => microfono.getTracks().forEach((pista) => pista.stop())

// El micrófono y el cronómetro del dictado. `estado`: null, 'pidiendo' permiso, 'grabando' o 'pausado'
export function useGrabadora() {
  const grabadora = useRef(null)
  const turno = useRef(0) // al descartar cambia: un permiso o un audio que llega tarde ya no cuenta
  const [estado, setEstado] = useState(null)
  const [segundos, setSegundos] = useState(0)

  useEffect(() => {
    if (estado !== 'grabando') return
    const desde = Date.now() - segundos * 1000 // al continuar sigue donde quedó
    const reloj = setInterval(() => setSegundos(Math.floor((Date.now() - desde) / 1000)), 250)
    return () => clearInterval(reloj)
  }, [estado])

  const descartar = useCallback(() => {
    turno.current++
    if (grabadora.current) grabadora.current.stop()
    grabadora.current = null
    setEstado(null)
  }, [])
  useEffect(() => descartar, [descartar]) // al salir de la pantalla se suelta el micrófono

  async function grabar(alTerminar, alFallar) {
    const mio = ++turno.current
    setSegundos(0)
    setEstado('pidiendo')
    try {
      const microfono = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (mio !== turno.current) return soltar(microfono)
      const trozos = []
      const nueva = new MediaRecorder(microfono)
      nueva.ondataavailable = (evento) => trozos.push(evento.data)
      nueva.onstop = () => {
        soltar(microfono)
        if (mio !== turno.current) return
        grabadora.current = null
        setEstado(null)
        alTerminar(new Blob(trozos, { type: nueva.mimeType }))
      }
      nueva.start()
      grabadora.current = nueva
      setEstado('grabando')
    } catch (fallo) {
      if (mio !== turno.current) return
      setEstado(null)
      alFallar(fallo)
    }
  }

  function pausar() {
    grabadora.current.pause()
    setEstado('pausado')
  }

  function continuar() {
    grabadora.current.resume()
    setEstado('grabando')
  }

  return { estado, segundos, grabar, pausar, continuar, descartar, detener: () => grabadora.current.stop() }
}
