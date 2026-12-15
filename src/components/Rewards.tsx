import { Link } from 'react-router-dom'
import { useT } from '../i18n'
import { cx } from './styles'

// Aviso discreto: rellenar la información tiene recompensa.
// En el garaje enseña cómo va la media de las fichas; en el perfil, un enlace al garaje.
export function RewardsNote({ variant, garagePct, className }: { variant: 'cars' | 'profile'; garagePct?: number; className?: string }) {
  const t = useT()
  return (
    <aside className={cx('flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border border-dashed border-forest/25 px-6 py-5', className)}>
      <span aria-hidden className="font-serif text-2xl leading-none text-forest/40">✦</span>
      <p className="min-w-0 flex-1 basis-72 text-sm leading-relaxed text-forest/70">
        <span className="mr-2 text-[10px] font-bold uppercase tracking-[0.25em] text-forest">{t.rewards.eyebrow}</span>
        {t.rewards[variant]}
      </p>
      {variant === 'cars' && garagePct !== undefined && (
        <div className="shrink-0">
          <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-forest/60">{t.rewards.garage(garagePct)}</span>
          <span className="mt-2 block h-px w-32 bg-forest/15">
            <span className="block h-px bg-forest transition-[width] duration-700" style={{ width: `${garagePct}%` }} />
          </span>
        </div>
      )}
      {variant === 'profile' && (
        <Link to="/coches" className="shrink-0 text-[10px] font-bold uppercase tracking-[0.2em] text-forest/60 transition hover:text-forest">
          {t.rewards.toGarage}
        </Link>
      )}
    </aside>
  )
}
