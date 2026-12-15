import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from './api'
import { promoCodeQuery } from './queries'
import { promo } from './site'

// Código de la promoción vigente; null si la persona no tiene o si ya ha caducado.
// De él dependen la caja de inicio y el bloque de compra de Mi entrada
export function usePromoCode() {
  const { data, isLoading } = useQuery(promoCodeQuery)
  const [now] = useState(Date.now)
  return { code: now < Date.parse(promo.endsAt) ? (data ?? null) : null, isLoading }
}

// Apunta la pulsación de «Conseguir mi entrada». No se espera: si falla, la tienda se abre igual
export function trackPromoClick() {
  api('/users/me/promo-clicks', { method: 'POST', keepalive: true }).catch(() => {})
}
