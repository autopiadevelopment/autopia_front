import { useState } from 'react'
import { useT } from '../i18n'
import { trackPromoClick } from '../lib/promo'
import { promo } from '../lib/site'
import { useCurrentEvent } from '../lib/ticket'
import { buttonClass } from './styles'

function PromoCode({ code }: { code: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* sin permiso para el portapapeles: el código se puede seleccionar a mano */
    }
  }

  return (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-paper/60">{t.buy.yourCode}</p>
      <p className="select-all whitespace-nowrap font-display text-xl font-extrabold tracking-wider">{code}</p>
      <button type="button" onClick={copy} className={buttonClass('light')}>
        <span aria-live="polite">{copied ? t.buy.copied : t.buy.copy}</span>
      </button>
      <p className="mt-2 text-center font-serif text-lg italic leading-snug text-paper/70">{t.buy.until}</p>
    </>
  )
}

// Comprar la entrada con la promoción Early Bird (dentro de Mi entrada, solo para quien tiene código)
export function PromoTicket({ code }: { code: string }) {
  const t = useT()
  const e = useCurrentEvent()
  return (
    <article className="mt-12 overflow-hidden rounded-[2rem] ring-1 ring-forest/15 motion-safe:animate-rise">
      <div className="relative grid xl:grid-cols-[1fr_auto]">
        <div className="p-8 sm:p-12">
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-forest/60">{t.buy.eyebrow(`${e.name} ${e.year}`)}</p>
          <h2 className="mt-4 font-serif text-5xl font-normal normal-case leading-[0.95] tracking-normal xl:text-6xl">
            {t.buy.title} <em>{t.buy.accent}</em>
          </h2>
          <p className="mt-6 max-w-2xl font-serif text-xl italic leading-snug text-forest/70 xl:text-2xl">{t.buy.lead}</p>
          <p className="mt-5 max-w-2xl leading-relaxed">{t.buy.text}</p>

          <h3 className="mt-10 text-sm">{t.buy.howTo}</h3>
          <ol className="mt-4 space-y-3">
            {t.buy.steps.map((step, i) => (
              <li key={step} className="flex items-baseline gap-4">
                <span aria-hidden className="w-4 shrink-0 font-serif text-xl italic text-forest/40">{i + 1}</span>
                <span className="leading-relaxed text-forest/80">{step}</span>
              </li>
            ))}
          </ol>

          <a
            href={promo.url}
            target="_blank"
            rel="noreferrer"
            onClick={trackPromoClick}
            onAuxClick={(ev) => ev.button === 1 && trackPromoClick()} // botón central: también abre la tienda
            className={buttonClass('primary', 'group mt-10 gap-3')}
          >
            {t.buy.cta} <span aria-hidden className="transition group-hover:translate-x-1">→</span>
          </a>
        </div>

        <div className="relative flex flex-col items-center justify-center gap-5 bg-forest p-8 text-paper sm:p-12 xl:w-80">
          <PromoCode code={code} />
        </div>
      </div>

      <div className="border-t border-forest/15 p-8 sm:px-12">
        <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-forest/60">{t.buy.conditions}</p>
        <ul className="mt-4 grid gap-x-10 gap-y-2 text-xs leading-relaxed text-forest/70 lg:grid-cols-2">
          {t.buy.terms.map((term) => (
            <li key={term} className="flex gap-3">
              <span aria-hidden>•</span>
              {term}
            </li>
          ))}
        </ul>
        <p className="mt-6 font-serif text-2xl italic">{t.buy.bye}</p>
      </div>
    </article>
  )
}
