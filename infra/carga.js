// Prueba de carga (VAC-50): 20 personas de una finca usan VacApp a la vez.
// k6 run -e URL=https://direccion-de-qa/api infra/carga.js
import { randomBytes } from 'k6/crypto'
import { b64encode } from 'k6/encoding'
import http from 'k6/http'
import { check, fail, sleep } from 'k6'

const URL = __ENV.URL || 'http://127.0.0.1:8000/api'
const DURACION = __ENV.DURACION || '2m'
const HOY = new Date().toISOString().slice(0, 10)

export const options = {
  scenarios: {
    finca: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '10s', target: 20 }, { duration: DURACION, target: 20 }] },
  },
  thresholds: {
    'http_req_failed{scenario:finca}': ['rate<0.01'],
    'http_req_duration{scenario:finca}': ['p(95)<500'],
    'checks{scenario:finca}': ['rate>0.99'],
  },
}

const cabeceras = (token) => ({ 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) })
const enviar = (ruta, datos, token) => http.post(`${URL}${ruta}`, JSON.stringify(datos), { headers: cabeceras(token) })

// Una cuenta nueva por corrida, con clave al azar: no toca los datos de nadie.
export function setup() {
  const unico = Date.now()
  const correo = `carga-${unico}@ejemplo.com`
  const password = b64encode(randomBytes(24))
  const cuenta = enviar('/usuarios', { finca_nombre: `Prueba de carga ${unico}`, nombre: 'Prueba de carga', correo, password })
  if (cuenta.status !== 200) fail(`No se creó la cuenta: ${cuenta.status} ${cuenta.body}`)
  const animales = []
  for (let i = 1; i <= 30; i++) {
    const animal = enviar('/animales', { especie: 'bovino', arete: `CARGA-${i}`, nombre: `Vaca ${i}` }, cuenta.json('token'))
    if (animal.status !== 200) fail(`No se registró el animal: ${animal.status} ${animal.body}`)
    animales.push(animal.json('id'))
  }
  return { correo, password, animales }
}

let token // cada persona entra una sola vez

export default function ({ correo, password, animales }) {
  if (!token) {
    const entrada = enviar('/sesiones', { identificador: correo, password })
    if (!check(entrada, { 'entra a la finca': (r) => r.status === 200 })) return sleep(1)
    token = entrada.json('token')
  }
  const turno = __VU + __ITER // reparte animales, pausas y novedades igual en cada corrida
  const pausa = 1 + (turno % 10) / 10
  const leer = { headers: cabeceras(token) }

  const inicio = http.batch(['/animales', '/recordatorios', `/bitacoras?desde=${HOY}&hasta=${HOY}`].map((ruta) => ['GET', URL + ruta, null, leer]))
  check(inicio, { 've el inicio': (todas) => todas.every((r) => r.status === 200) })
  sleep(pausa)

  const animal_id = animales[turno % animales.length]
  check(http.get(`${URL}/tratamientos/ficha/${animal_id}`, { ...leer, tags: { name: 'ficha' } }), { 'abre una ficha': (r) => r.status === 200 })
  sleep(pausa)

  if (turno % 5 === 0) {
    const novedad = enviar('/bitacoras', { animal_id, nota: 'Prueba de carga', motivo_sin_foto: 'Prueba de carga' }, token)
    check(novedad, { 'anota una novedad': (r) => r.status === 200 })
  }
}
