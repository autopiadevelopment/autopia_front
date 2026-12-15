import { LANG_NAMES, LANGS, useI18n } from '../i18n'
import { cx } from './styles'

// Selector compacto: ES · EN · CA · PT. tone="dark" para fondos verdes.
export function LanguageSwitcher({ tone = 'light', className }: { tone?: 'light' | 'dark'; className?: string }) {
  const { lang, setLang, t } = useI18n()
  const dark = tone === 'dark'
  return (
    <div role="group" aria-label={t.common.language} className={cx('flex items-center gap-1', className)}>
      {LANGS.map((l, i) => (
        <span key={l} className="flex items-center gap-1">
          {i > 0 && <span aria-hidden className={dark ? 'text-paper/25' : 'text-forest/25'}>·</span>}
          <button
            type="button"
            lang={l}
            title={LANG_NAMES[l]}
            aria-label={LANG_NAMES[l]}
            aria-pressed={lang === l}
            onClick={() => setLang(l)}
            className={cx(
              'rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.2em] transition',
              dark
                ? lang === l ? 'text-paper ring-1 ring-paper/40' : 'text-paper/45 hover:text-paper'
                : lang === l ? 'text-forest ring-1 ring-forest/40' : 'text-forest/45 hover:text-forest',
            )}
          >
            {l}
          </button>
        </span>
      ))}
    </div>
  )
}

// Versión amplia para el perfil: nombre completo de cada idioma
export function LanguagePicker() {
  const { lang, setLang, t } = useI18n()
  return (
    <div role="radiogroup" aria-label={t.common.language} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          lang={l}
          aria-checked={lang === l}
          onClick={() => setLang(l)}
          className={cx(
            'group flex flex-col items-start gap-6 rounded-2xl p-5 text-left transition',
            lang === l ? 'bg-forest text-paper' : 'ring-1 ring-forest/15 hover:bg-white/50 hover:ring-forest/30',
          )}
        >
          <span className={cx('text-[10px] font-bold uppercase tracking-[0.3em]', lang === l ? 'text-paper/60' : 'text-forest/45')}>{l}</span>
          <span className="font-serif text-xl italic leading-none 2xl:text-2xl">{LANG_NAMES[l]}</span>
        </button>
      ))}
    </div>
  )
}
