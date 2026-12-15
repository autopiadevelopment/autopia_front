import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { useAuth } from '../auth/AuthContext'
import { Button, Empty, Field, PageHeader, Section, TextArea } from '../components/ui'
import { useI18n, useT, type Dict } from '../i18n'
import { site } from '../lib/site'
import { useHashScroll } from '../lib/useHashScroll'

type Faq = Dict['help']['faqs'][number]['items'][number]

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function FaqItem({ faq }: { faq: Faq }) {
  return (
    <details className="group border-t border-forest/15 first:border-t-0 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 py-5 outline-none focus-visible:underline">
        <span className="font-serif text-2xl leading-snug">{faq.q}</span>
        <span aria-hidden className="text-2xl leading-none text-forest/50 transition group-open:rotate-45">+</span>
      </summary>
      <div className="pb-6 pr-10">
        <p className="leading-relaxed text-forest/75">{faq.a}</p>
        {faq.link && (
          <Link to={faq.link.to} className="mt-4 inline-block text-[11px] font-bold uppercase tracking-[0.2em] underline-offset-4 hover:underline">
            {faq.link.label} →
          </Link>
        )}
      </div>
    </details>
  )
}

const makeContactSchema = (t: Dict) =>
  z.object({
    message: z.string().trim().min(10, t.help.messageMin).max(2000, t.common.maxChars(2000)),
  })
type ContactForm = z.infer<ReturnType<typeof makeContactSchema>>

function Contact() {
  const { t, lang } = useI18n()
  const contactSchema = useMemo(() => makeContactSchema(t), [t])
  const { user } = useAuth()
  const [opened, setOpened] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm<ContactForm>({ resolver: zodResolver(contactSchema) })

  // Sin backend de contacto: se abre el cliente de correo con el mensaje ya escrito
  const send = ({ message }: ContactForm) => {
    const body = `${message}\n\n—\n${[user?.name, user?.surname].filter(Boolean).join(' ')}\n${user?.email}`
    window.location.assign(`mailto:${site.email}?subject=${encodeURIComponent(`[Área de usuario · ${lang.toUpperCase()}] Contacto`)}&body=${encodeURIComponent(body)}`)
    setOpened(true)
  }

  return (
    <div id="contacto" className="scroll-mt-24">
      <Section title={t.help.contact} description={t.help.contactNote}>
        <div className="grid gap-12 2xl:grid-cols-[1fr_16rem]">
          <form onSubmit={handleSubmit(send)} className="grid gap-y-8" noValidate>
            <TextArea label={t.help.message} rows={5} error={errors.message?.message} {...register('message')} />
            <div className="space-y-3">
              <Button type="submit">{t.help.send}</Button>
              <p className="text-xs text-forest/50">
                {opened
                  ? t.help.opened
                  : t.help.willOpen(user?.email ?? '')}
              </p>
            </div>
          </form>

          <dl className="space-y-6 border-t border-forest/15 pt-8 2xl:border-l 2xl:border-t-0 2xl:pl-10 2xl:pt-0">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.2em] text-forest/50">{t.help.web}</dt>
              <dd className="mt-1"><a href={site.web} target="_blank" rel="noreferrer" className="font-serif text-2xl italic hover:underline">{site.web.replace(/^https?:\/\//, '')}</a></dd>
            </div>
          </dl>
        </div>
      </Section>
    </div>
  )
}

export default function Help() {
  const t = useT()
  const FAQS = t.help.faqs
  const [query, setQuery] = useState('')
  useHashScroll()

  const groups = useMemo(() => {
    const q = norm(query.trim())
    if (!q) return FAQS
    return FAQS.map((g) => ({ ...g, items: g.items.filter((f) => norm(f.q + ' ' + f.a).includes(q)) })).filter((g) => g.items.length)
  }, [query, FAQS])

  return (
    <>
      <PageHeader
        eyebrow={t.help.eyebrow}
        title={t.help.title}
        accent={t.help.accent}
        action={<a href="#contacto" className="font-serif text-2xl italic text-forest/70 hover:text-forest">{t.help.contactLink}</a>}
      />

      <div className="max-w-xl pt-10">
        <Field label={t.help.search} type="search" placeholder={t.help.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {groups.map((g) => (
        <Section key={g.title} title={g.title} description={g.description}>
          {g.items.map((f) => <FaqItem key={f.q} faq={f} />)}
        </Section>
      ))}
      {!groups.length && (
        <div className="border-b border-forest/15">
          <Empty>{t.help.noResults(query)}</Empty>
        </div>
      )}

      <Contact />
    </>
  )
}
