// Por qué no se abre la cámara, según el error del navegador, y qué se le dice a la persona
export const CAUSAS = { NotAllowedError: 'bloqueada', SecurityError: 'bloqueada', NotFoundError: 'sin-camara' }
export const AVISOS = {
  bloqueada: ['Cámara bloqueada', 'Abre los permisos de este sitio en tu navegador. En Cámara, elige Permitir y vuelve aquí.'],
  'sin-camara': ['No encontramos una cámara', 'Puedes buscar al animal por su arete o nombre.'],
  fallo: ['No pudimos abrir la cámara', 'Cierra otras aplicaciones que la estén usando e inténtalo otra vez.'],
}
