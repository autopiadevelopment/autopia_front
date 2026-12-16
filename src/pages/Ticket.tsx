import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PromoTicket } from '../components/PromoTicket'
import { QrCode } from '../components/QrCode'
import { buttonClass } from '../components/styles'
import { Button, ErrorMessage, Eyebrow, PageHeader, Section, Spinner } from '../components/ui'
import { useT } from '../i18n'
import { usePromoCode } from '../lib/promo'
import {
  carName,
  countdownLabel,
  downloadIcs,
  formatDay,
  formatEventRange,
  mapsUrl,
  useCurrentEvent,
  useCurrentTicket,
} from '../lib/ticket'
import type { EventInfo, Ticket as TicketT } from '../lib/types'

const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-[10px] font-bold uppercase tracking-[0.25em] text-paper/50">{label}</dt>
    <dd className="mt-1.5 font-serif text-2xl leading-tight">{children}</dd>
  </div>
)

function StatusBadge({ ticket }: { ticket: TicketT }) {
  const t = useT()
  const styles = {
    accepted: 'bg-paper text-forest',
    pending: 'ring-1 ring-paper/50',
    rejected: 'text-paper/60 ring-1 ring-paper/25',
  }[ticket.status]
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.25em] ${styles}`}>
      {ticket.status === 'pending' && <span className="h-1.5 w-1.5 rounded-full bg-paper motion-safe:animate-pulse" />}
      {t.ticket.status[ticket.status]}
    </span>
  )
}

// Matriz troquelada: QR si está aceptada; si no, el hueco del QR con el estado
function Stub({ ticket }: { ticket: TicketT }) {
  const t = useT()
  if (ticket.status === 'accepted' && ticket.code) {
    return (
      <>
        <div className="rounded-2xl bg-paper p-4 text-forest">
          <QrCode value={ticket.code} className="h-44 w-44 sm:h-48 sm:w-48" />
        </div>
        <p className="mt-5 font-display text-xs font-extrabold tracking-[0.25em]">{ticket.code}</p>
        <p className="mt-2 text-center font-serif text-lg italic text-paper/60">{t.ticket.showAtGate}</p>
      </>
    )
  }
  const pending = ticket.status === 'pending'
  return (
    <>
      <div className="relative flex h-52 w-52 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-paper/30 sm:h-56 sm:w-56">
        {/* Silueta de QR difuminada: aún no hay código */}
        <QrCode value="autopia" className={`absolute inset-4 text-paper blur-[3px] ${pending ? 'opacity-15' : 'opacity-5'}`} />
        <p className="relative px-6 text-center font-serif text-3xl italic leading-tight">{pending ? t.ticket.status.pending : t.ticket.status.rejected}</p>
      </div>
      <p className="mt-5 max-w-56 text-center font-serif text-lg italic leading-snug text-paper/60">
        {pending ? t.ticket.qrSoon : t.ticket.notThisTime}
      </p>
    </>
  )
}

// Entrada con forma de billete: cuerpo + matriz troquelada
export function TicketCard({ ticket, event: e }: { ticket: TicketT; event: EventInfo }) {
  const t = useT()
  return (
    <article
      className={`relative grid overflow-hidden rounded-[2rem] bg-forest text-paper shadow-[0_30px_60px_-30px_rgba(20,45,40,0.6)] lg:grid-cols-[1fr_auto] ${ticket.status === 'rejected' ? 'opacity-80' : ''}`}
    >
      <div className="p-8 sm:p-12">
        <div className="flex items-center justify-between gap-6">
          <img src="/brand/logo-beige.svg" alt="Autopía" className="w-28" />
          <StatusBadge ticket={ticket} />
        </div>

        <p className="mt-12 text-[11px] font-bold uppercase tracking-[0.3em] text-paper/60">
          {t.ticket.participant(e.year, e.city)}
        </p>
        <h2 className="mt-3 font-serif text-5xl font-normal normal-case leading-[0.95] tracking-normal sm:text-6xl xl:text-7xl">
          {e.name} <em>{e.year}</em>
        </h2>

        <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-paper/15 pt-8 xl:grid-cols-4">
          <Detail label={t.ticket.detail.date}>{formatEventRange(e, t.locale, 'short')}</Detail>
          <Detail label={t.ticket.detail.doors}>{ticket.doorsOpen ? t.ticket.hour(ticket.doorsOpen) : t.common.tbc}</Detail>
          <Detail label={t.ticket.detail.gate}>{ticket.gate ?? t.common.tbc}</Detail>
          <Detail label={t.ticket.detail.place}>{e.city}</Detail>
        </dl>

        <dl className="mt-8 grid gap-x-8 gap-y-6 border-t border-paper/15 pt-8 sm:grid-cols-2">
          <Detail label={t.ticket.detail.holder}>{ticket.holder}</Detail>
          <Detail label={t.ticket.detail.car}>
            <em>{ticket.car ? carName(ticket, t) : t.ticket.detail.unavailable}</em>
            {ticket.car && (ticket.car.plate || ticket.car.year) && (
              <span className="mt-1 block font-sans text-xs uppercase tracking-[0.2em] text-paper/60">
                {[ticket.car.year, ticket.car.plate].filter(Boolean).join(' · ')}
              </span>
            )}
          </Detail>
        </dl>
      </div>

      <div className="relative flex flex-col items-center justify-center border-t-2 border-dashed border-paper/25 p-8 sm:p-12 lg:w-80 lg:border-l-2 lg:border-t-0">
        <span aria-hidden className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-paper" />
        <span aria-hidden className="absolute -right-4 -top-4 h-8 w-8 rounded-full bg-paper lg:-bottom-4 lg:-left-4 lg:right-auto lg:top-auto" />
        <Stub ticket={ticket} />
      </div>
    </article>
  )
}

// Recorrido de la solicitud: recibida → revisión → plaza
function Progress({ ticket }: { ticket: TicketT }) {
  const t = useT()
  const s = t.ticket.steps
  const reviewed = ticket.reviewedAt ? formatDay(ticket.reviewedAt, t.locale) : ''
  const steps: { title: string; text: string; state: 'done' | 'current' | 'todo' | 'no' }[] = [
    { title: s.received, text: s.receivedText(formatDay(ticket.requestedAt, t.locale), carName(ticket, t)), state: 'done' },
    ticket.status === 'pending'
      ? { title: s.review, text: s.reviewing, state: 'current' }
      : { title: s.review, text: s.reviewed(reviewed), state: 'done' },
    ticket.status === 'accepted'
      ? { title: s.confirmed, text: s.confirmedText, state: 'done' }
      : ticket.status === 'rejected'
        ? { title: s.rejected, text: s.rejectedText, state: 'no' }
        : { title: s.qr, text: s.qrText, state: 'todo' },
  ]
  const dot = {
    done: 'bg-forest text-paper',
    current: 'ring-2 ring-forest text-forest',
    todo: 'ring-1 ring-forest/25 text-forest/40',
    no: 'ring-1 ring-red-800/50 text-red-800',
  }
  return (
    <ol className="grid gap-8 md:grid-cols-3 md:gap-6">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-4 md:flex-col">
          <div className="flex items-center gap-4 md:w-full">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-serif text-lg ${dot[step.state]}`}>
              {step.state === 'done' ? '✓' : step.state === 'no' ? '×' : i + 1}
            </span>
            {i < steps.length - 1 && <span className={`hidden h-px flex-1 md:block ${step.state === 'done' ? 'bg-forest' : 'bg-forest/20'}`} />}
          </div>
          <div>
            <p className={`font-display text-sm font-extrabold uppercase tracking-tight ${step.state === 'todo' ? 'text-forest/40' : ''}`}>{step.title}</p>
            <p className={`mt-1.5 text-sm leading-relaxed ${step.state === 'todo' ? 'text-forest/40' : 'text-forest/70'}`}>{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

const textLink = 'underline underline-offset-4 hover:text-forest'

// Hueco de la entrada mientras no hay ninguna que enseñar
function ComingSoon({ event }: { event: string }) {
  const t = useT()
  return (
    <div className="mt-12 rounded-[2rem] border-2 border-dashed border-forest/25 p-8 motion-safe:animate-rise sm:p-12">
      <span className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-paper">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-paper motion-safe:animate-pulse" />
        {t.common.comingSoon}
      </span>
      <p className="mt-6 max-w-3xl font-serif text-3xl italic leading-snug sm:text-4xl">{t.ticket.none(event)}</p>
      <p className="mt-6 text-xs text-forest/50">
        <Link to="/ayuda#contacto" className={textLink}>{t.common.writeUs}</Link>
      </p>
    </div>
  )
}

// Todavía sin entrada: el aviso de que aparecerá aquí y, debajo, la promoción si tiene código de descuento
function NoTicket() {
  const t = useT()
  const e = useCurrentEvent()
  const { code, isLoading } = usePromoCode()
  if (isLoading) return <Spinner />
  return (
    <>
      <PageHeader
        eyebrow={t.ticket.nextEvent}
        title={t.ticket.title}
        accent={t.ticket.accent}
        action={<p className="font-serif text-3xl italic text-forest/70">{countdownLabel(e, t)}</p>}
      />

      <ComingSoon event={`${e.name} ${e.year}`} />

      {code && <PromoTicket code={code} />}

      <Section title={t.ticket.event} description={formatEventRange(e, t.locale)}>
        <p className="font-serif text-3xl italic leading-snug text-forest/80">{e.summary}</p>
        <dl className="mt-10 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {[
            [t.ticket.venue, e.venue],
            [t.ticket.city, `${e.city}, ${e.province}`],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[11px] font-bold uppercase tracking-[0.2em] text-forest/50">{k}</dt>
              <dd className="mt-1">{v}</dd>
            </div>
          ))}
        </dl>
        <a href={mapsUrl(e)} target="_blank" rel="noreferrer" className={buttonClass('secondary', 'mt-10')}>{t.common.directions}</a>
      </Section>
    </>
  )
}

export default function Ticket() {
  const t = useT()
  const e = useCurrentEvent()
  const { data: ticket, isLoading, error } = useCurrentTicket()
  const { code } = usePromoCode()

  if (isLoading) return <Spinner />
  if (error) return <ErrorMessage error={error} />
  if (!ticket) return <NoTicket />

  const { status } = ticket
  const note = t.ticket.note
  return (
    <>
      <PageHeader
        eyebrow={`${e.name} ${e.year}`}
        title={t.ticket.title}
        accent={t.ticket.accent}
        action={<p className="font-serif text-3xl italic text-forest/70">{countdownLabel(e, t)}</p>}
      />

      <div className="mt-12 motion-safe:animate-rise">
        <TicketCard ticket={ticket} event={e} />
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        {status === 'accepted' && ticket.code && <Button onClick={() => downloadIcs(ticket, e, ticket.code!, t)}>{t.ticket.addToCalendar}</Button>}
        {status === 'pending' && <Link to="/coches" className={buttonClass('primary')}>{t.ticket.completeCar}</Link>}
        {status === 'rejected' ? (
          <Link to="/ayuda#contacto" className={buttonClass('secondary')}>{t.common.writeUs}</Link>
        ) : (
          <a href={mapsUrl(e)} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>{t.common.directions}</a>
        )}
      </div>
      <p className="mt-4 max-w-2xl text-xs leading-relaxed text-forest/50">
        {status === 'rejected' ? (
          note.rejected
        ) : (
          <>
            {note[status][0]}
            <Link to="/ayuda#contacto" className={textLink}>{note[status][1]}</Link>
            {note[status][2]}
          </>
        )}
      </p>

      {code && <PromoTicket code={code} />}

      <Section title={t.ticket.request} description={t.ticket.status[status]}>
        <Progress ticket={ticket} />
        {status === 'rejected' && <p className="mt-10 font-serif text-2xl italic leading-snug text-forest/75">{t.ticket.rejectedNote}</p>}
      </Section>

      <Section title={t.ticket.event} description={formatEventRange(e, t.locale)}>
        <p className="font-serif text-3xl italic leading-snug text-forest/80">{e.summary}</p>
        <dl className="mt-10 grid gap-x-10 gap-y-6 sm:grid-cols-3">
          {[
            [t.ticket.venue, e.venue],
            [t.ticket.city, `${e.city}, ${e.province}`],
            [t.ticket.participantAccess, [ticket.gate, ticket.doorsOpen && t.ticket.hour(ticket.doorsOpen)].filter(Boolean).join(' · ') || t.common.tbc],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[11px] font-bold uppercase tracking-[0.2em] text-forest/50">{k}</dt>
              <dd className="mt-1">{v}</dd>
            </div>
          ))}
        </dl>
        {status !== 'rejected' && <p className="mt-6 text-sm text-forest/60">{t.ticket.sendLocation(status === 'accepted')}</p>}
      </Section>

      {status !== 'rejected' && (
        <>
          <Section title={t.ticket.schedule} description={t.ticket.scheduleNote}>
            <ol>
              {e.schedule.map((s) => (
                <li key={s.time} className="grid grid-cols-[5rem_1fr] gap-6 border-t border-forest/15 py-5 first:border-t-0 first:pt-0 sm:grid-cols-[7rem_1fr]">
                  <span className="font-serif text-3xl leading-none">{s.time}</span>
                  <div>
                    <p className="font-display text-sm font-extrabold uppercase tracking-tight">{s.title}</p>
                    {s.text && <p className="mt-1.5 text-sm leading-relaxed text-forest/70">{s.text}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Section>

          <Section title={t.ticket.beforeYouGo} description={t.ticket.beforeYouGoNote}>
            <ul className="space-y-4">
              {e.tips.map((tip, i) => (
                <li key={tip} className="flex gap-5">
                  <span className="font-serif text-xl italic text-forest/40">{String(i + 1).padStart(2, '0')}</span>
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
            <Eyebrow className="mt-10">
              {t.ticket.moreQuestions} <Link to="/ayuda" className="text-forest underline underline-offset-4">{t.ticket.faq}</Link>
            </Eyebrow>
          </Section>
        </>
      )}
    </>
  )
}
