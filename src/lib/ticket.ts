import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useT, type Dict } from '../i18n'
import { api } from './api'
import type { EventBase, EventInfo, Ticket, TicketRecord, User } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Entrada: GET /users/me/tickets. Lleva coche. De momento la tabla está vacía.
// MOCK: solo los datos del evento (programa, consejos), que aún no están en la API.
// ─────────────────────────────────────────────────────────────────────────────

// mock: AUTOPÍA Madrid 2027 (EVT-003 en Eventos.csv). Los textos (resumen, programa y consejos,
// inventados) están traducidos en el diccionario: t.event. useCurrentEvent() los junta.
const CURRENT_EVENT: EventBase = {
  id: 'EVT-003',
  name: 'AUTOPÍA Madrid',
  year: 2027,
  date: '2027-04-24',
  endDate: '2027-04-25',
  city: 'Boadilla del Monte',
  province: 'Madrid',
  venue: 'Bosque de la Ciudad Financiera del Santander',
}

export const currentEvent = CURRENT_EVENT

// Evento actual con sus textos en el idioma del usuario
export function useCurrentEvent(): EventInfo {
  const t = useT()
  return useMemo(() => ({ ...CURRENT_EVENT, ...t.event }), [t])
}

const toTicket = (user: User, t: TicketRecord): Ticket => ({
  status: t.status,
  requestedAt: t.createdAt.slice(0, 10),
  reviewedAt: t.reviewedAt?.slice(0, 10),
  code: t.code,
  holder: [user.name, user.surname].filter(Boolean).join(' '),
  gate: t.gate,
  doorsOpen: t.doorsOpen,
  car: t.car,
})

// Entrada del usuario al evento actual (o null)
export function useCurrentTicket() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['tickets', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { tickets } = await api<{ tickets: TicketRecord[] }>('/users/me/tickets')
      const t = tickets.find((x) => x.eventId === CURRENT_EVENT.id)
      return t ? toTicket(user!, t) : null
    },
  })
}

// "Porsche 911", o "coche" (en su idioma) si el coche de la entrada ya no existe
export const carName = (ticket: Ticket, t: Dict) => (ticket.car ? `${ticket.car.brand} ${ticket.car.model}` : t.ticket.car)

export const formatDay = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date(`${iso}T00:00:00`))

// ── Utilidades de fecha del evento ──────────────────────────────────────────

const eventDate = (e: EventBase) => new Date(`${e.date}T00:00:00`)
const eventEndDate = (e: EventBase) => new Date(`${e.endDate ?? e.date}T00:00:00`)
const isMultiDay = (e: EventBase) => !!e.endDate && e.endDate !== e.date

export const daysUntil = (e: EventBase) => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((eventDate(e).getTime() - today.getTime()) / 86_400_000)
}

export const countdownLabel = (e: EventBase, t: Dict) => {
  const d = daysUntil(e)
  if (d > 1) return t.countdown.days(d)
  if (d === 1) return t.countdown.tomorrow
  if (d === 0) return t.countdown.today
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (today <= eventEndDate(e)) return t.countdown.live
  return t.countdown.over
}

export const formatEventDate = (
  e: EventBase,
  locale: string,
  opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
) => new Intl.DateTimeFormat(locale, opts).format(eventDate(e))

// Días del evento: "24–25" (o "24" si dura un día)
export const eventDays = (e: EventBase) =>
  isMultiDay(e) ? `${eventDate(e).getDate()}–${eventEndDate(e).getDate()}` : String(eventDate(e).getDate())

// Fechas del evento en texto, en el idioma del usuario.
// long: "sábado, 24 de abril – domingo, 25 de abril de 2027" (Intl resuelve orden y preposiciones)
// short: "sáb 24 – dom 25 abr" (formato compacto para la entrada)
export function formatEventRange(e: EventBase, locale: string, style: 'long' | 'short' = 'long') {
  const [a, b] = [eventDate(e), eventEndDate(e)]
  if (style === 'long') {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    return isMultiDay(e) ? fmt.formatRange(a, b) : fmt.format(a)
  }
  // Algunos idiomas (pt-PT) no abrevian el día de la semana: se corta a mano
  const wd = (d: Date) => {
    const w = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d)
    return w.length > 4 ? `${w.slice(0, 3)}.` : w
  }
  const month = new Intl.DateTimeFormat(locale, { month: 'short' }).format(b)
  return isMultiDay(e) ? `${wd(a)} ${a.getDate()} – ${wd(b)} ${b.getDate()} ${month}` : `${wd(a)} ${a.getDate()} ${month}`
}

export const mapsUrl = (e: EventBase) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.venue}, ${e.city}, ${e.province}`)}`

// Descarga un .ics con el evento (día completo) para añadirlo al calendario (solo entradas aceptadas)
export function downloadIcs(ticket: Ticket, e: EventBase, code: string, t: Dict) {
  const day = e.date.replaceAll('-', '')
  const next = new Date(eventEndDate(e).getTime() + 86_400_000)
  const end = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, '0')}${String(next.getDate()).padStart(2, '0')}`
  const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Autopia//Area de usuario//ES',
    'BEGIN:VEVENT',
    `UID:${code}@autopia`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${esc(`${e.name} ${e.year}`)}`,
    `LOCATION:${esc(`${e.venue}, ${e.city}`)}`,
    `DESCRIPTION:${esc(t.ticket.ics(code, ticket.gate, ticket.doorsOpen))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `autopia-${e.year}.ics` })
  a.click()
  URL.revokeObjectURL(url)
}
