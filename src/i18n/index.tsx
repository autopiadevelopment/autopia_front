import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import ca from './ca'
import en from './en'
import es, { type Dict } from './es'
import pt from './pt'

export type { Dict }

// eslint-disable-next-line react-refresh/only-export-components
export const LANGS = ['es', 'en', 'ca', 'pt'] as const
export type Lang = (typeof LANGS)[number]

// Nombre de cada idioma en su propia lengua (para el selector)
// eslint-disable-next-line react-refresh/only-export-components
export const LANG_NAMES: Record<Lang, string> = { es: 'Español', en: 'English', ca: 'Català', pt: 'Português' }

const DICTS: Record<Lang, Dict> = { es, en, ca, pt }
const STORAGE_KEY = 'autopia_lang'

const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang)

// Idioma guardado; si no hay, el primero del navegador que tengamos; si no, español
function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isLang(saved)) return saved
  } catch {
    /* sin almacenamiento */
  }
  for (const l of navigator.languages ?? [navigator.language]) {
    const base = l.slice(0, 2).toLowerCase()
    if (isLang(base)) return base
    if (base === 'gl' || base === 'eu') return 'es'
  }
  return 'es'
}

interface I18n {
  lang: Lang
  setLang: (l: Lang) => void
  t: Dict
}

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initialLang)
  const t = DICTS[lang]

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = t.meta.title
    try {
      localStorage.setItem(STORAGE_KEY, lang)
    } catch {
      /* sin almacenamiento: se queda solo en memoria */
    }
  }, [lang, t])

  const value = useMemo(() => ({ lang, setLang, t }), [lang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n debe usarse dentro de I18nProvider')
  return ctx
}

// eslint-disable-next-line react-refresh/only-export-components
export const useT = () => useI18n().t

// El back responde siempre en español: se traducen los mensajes conocidos y el resto se deja tal cual
// eslint-disable-next-line react-refresh/only-export-components
export function translateApiMessage(message: string, t: Dict) {
  if (t.apiErrors[message]) return t.apiErrors[message]
  const max = /^Máximo (\d+) fotos por coche$/.exec(message)
  if (max) return t.apiMaxPhotos(Number(max[1]))
  return message
}
