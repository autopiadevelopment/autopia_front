import type { Car } from './types'

export const has = (v: unknown) => v !== undefined && v !== null && v !== ''

// Campos que cuentan para "ficha completa" (marca y modelo siempre están)
export const COMPLETABLE: (keyof Car)[] = [
  'year', 'plate', 'color', 'mileage',
  'engine', 'displacement', 'cylinders', 'power', 'gearbox', 'bodyType',
  'condition', 'description',
]

// % de la ficha rellena (0–100)
export const completion = (car: Car) => Math.round((COMPLETABLE.filter((k) => has(car[k])).length / COMPLETABLE.length) * 100)

// Media del garaje (undefined si no hay coches)
export const garageCompletion = (cars: Car[]) =>
  cars.length ? Math.round(cars.reduce((sum, c) => sum + completion(c), 0) / cars.length) : undefined
