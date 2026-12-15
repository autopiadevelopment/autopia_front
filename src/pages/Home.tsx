import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { NewsletterBand } from '../components/Newsletter'
import { PageHeader } from '../components/ui'
import { useT } from '../i18n'
import { navNumber } from '../lib/nav'
import { usePromoCode } from '../lib/promo'
import { carsQuery } from '../lib/queries'
import { carName, countdownLabel, eventDays, formatEventDate, useCurrentEvent, useCurrentTicket } from '../lib/ticket'

// Aviso de la próxima cita: lleva directo a la entrada. Sin entrada no sale
function NextEvent() {
  const t = useT()
  const e = useCurrentEvent()
  const { data: ticket, isLoading } = useCurrentTicket()
  if (isLoading) return <div className="h-40 rounded-[2rem] bg-forest/5" aria-hidden />
  if (!ticket) return null
  const status = t.home.status[ticket.status]
  return (
    <Link
      to="/entrada"
      className="group grid items-center gap-8 rounded-[2rem] p-8 ring-1 ring-forest/15 transition hover:bg-white/40 sm:p-10 lg:grid-cols-[auto_1fr_auto] lg:gap-12"
    >
      <div className="lg:border-r lg:border-forest/15 lg:pr-12 lg:text-center">
        <p className="font-serif text-8xl leading-none">{eventDays(e)}</p>
        <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.3em] text-forest/60">{formatEventDate(e, t.locale, { month: 'long', year: 'numeric' })}</p>
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-forest/60">
          {t.home.nextEvent} · {t.ticket.status[ticket.status]} · {countdownLabel(e, t)}
        </p>
        <h2 className="mt-3 font-serif text-4xl font-normal normal-case leading-tight tracking-normal xl:text-5xl">
          {e.name} <em>{e.year}</em>
        </h2>
        <p className="mt-2 font-serif text-xl italic text-forest/70">{status.line(carName(ticket, t))}</p>
      </div>
      <span className="inline-flex items-center gap-3 justify-self-start rounded-full bg-forest px-7 py-3 text-xs font-bold uppercase tracking-widest text-paper transition group-hover:bg-forest/85 lg:justify-self-end">
        {status.cta} <span className="transition group-hover:translate-x-1">→</span>
      </span>
    </Link>
  )
}

// Caja de la promoción: solo para quien tiene código; los detalles están en Mi entrada
function PromoBox() {
  const t = useT()
  const e = useCurrentEvent()
  const { code } = usePromoCode()
  if (!code) return null
  return (
    <Link
      to="/entrada"
      className="group flex flex-col gap-8 rounded-[2rem] bg-forest p-8 text-paper transition hover:bg-forest/90 motion-safe:animate-rise sm:p-10 xl:flex-row xl:items-center xl:justify-between xl:gap-12"
    >
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-paper/60">{t.buy.eyebrow(`${e.name} ${e.year}`)}</p>
        <h2 className="mt-3 font-serif text-4xl font-normal normal-case leading-tight tracking-normal xl:text-5xl">
          {t.buy.title} <em>{t.buy.accent}</em>
        </h2>
        <p className="mt-2 font-serif text-xl italic text-paper/70">{t.buy.until}</p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-3 self-start rounded-full bg-paper px-7 py-3 text-xs font-bold uppercase tracking-widest text-forest xl:self-center">
        {t.buy.open} <span aria-hidden className="transition group-hover:translate-x-1">→</span>
      </span>
    </Link>
  )
}

export default function Home() {
  const t = useT()
  const { user } = useAuth()
  const { data: cars } = useQuery(carsQuery)

  const carsHint = cars === undefined ? t.home.garage : cars.length === 0 ? t.home.noCars : t.home.carsInGarage(cars.length)

  const sections = [
    { to: '/perfil', ...t.home.sections.profile, hint: user?.email },
    { to: '/coches', ...t.home.sections.cars, hint: carsHint },
    { to: '/historial', ...t.home.sections.history, hint: t.common.comingSoon },
    { to: '/ayuda', ...t.home.sections.help },
  ]

  return (
    <>
      <PageHeader eyebrow={t.home.hello(user?.name ?? '')} title={t.home.title} accent={t.home.accent} />
      <p className="mt-10 max-w-2xl font-serif text-3xl italic leading-snug text-forest/70">{t.home.lead}</p>

      <div className="mt-16 space-y-6">
        <NextEvent />
        <PromoBox />
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2 2xl:grid-cols-4">
        {sections.map((s) => (
          <Link
            key={s.to}
            to={s.to}
            className="group flex min-h-72 flex-col justify-between rounded-3xl bg-white/40 p-8 ring-1 ring-forest/10 transition hover:bg-forest hover:text-paper"
          >
            <div className="flex items-start justify-between">
              <span className="font-serif text-3xl italic text-forest/40 transition group-hover:text-paper/50">{navNumber(s.to)}</span>
              <span className="text-2xl transition group-hover:translate-x-1">→</span>
            </div>
            <div>
              <h2 className="text-lg">{s.title}</h2>
              <p className="mt-3 font-serif text-xl italic leading-snug text-forest/70 transition group-hover:text-paper/75">{s.text}</p>
              <p className="mt-6 truncate text-[11px] font-bold uppercase tracking-[0.2em] text-forest/50 transition group-hover:text-paper/60">{s.hint}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-20">
        <NewsletterBand />
      </div>
    </>
  )
}
