// Secciones del área de usuario (menú lateral y tarjetas de inicio comparten numeración).
// El texto de cada una está en el diccionario: t.nav[key]
export const nav = [
  { to: '/', key: 'home', end: true },
  { to: '/entrada', key: 'ticket' },
  { to: '/perfil', key: 'profile' },
  { to: '/coches', key: 'cars' },
  { to: '/historial', key: 'history', soon: true },
  { to: '/ayuda', key: 'help' },
] as const

export const navNumber = (to: string) => String(nav.findIndex((n) => n.to === to) + 1).padStart(2, '0')
