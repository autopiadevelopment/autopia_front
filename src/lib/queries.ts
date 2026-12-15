import { queryOptions } from '@tanstack/react-query'
import { api } from './api'
import type { Car } from './types'

// Consultas compartidas entre páginas (misma clave = misma caché)
export const carsQuery = queryOptions({
  queryKey: ['cars'],
  queryFn: () => api<{ cars: Car[] }>('/cars').then((r) => r.cars),
})

// Código de descuento personal; null si la persona no opta a la promoción
export const promoCodeQuery = queryOptions({
  queryKey: ['promo-code'],
  queryFn: () => api<{ promoCode: string | null }>('/users/me/promo-code').then((r) => r.promoCode),
  staleTime: Infinity,
})
