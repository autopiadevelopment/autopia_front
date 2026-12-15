import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { CarGallery, PhotoManager } from '../components/CarPhotos'
import { RewardsNote } from '../components/Rewards'
import { Button, Card, Empty, ErrorMessage, Eyebrow, Field, PageHeader, Select, Spinner, TextArea } from '../components/ui'
import { useT, type Dict } from '../i18n'
import { api } from '../lib/api'
import { completion, garageCompletion, has } from '../lib/cars'
import { carsQuery } from '../lib/queries'
import type { Car } from '../lib/types'

// ── Ficha: mismas columnas que Vehículos.csv ────────────────────────────────

const MAX_YEAR = new Date().getFullYear() + 1

// Etiqueta de cada dato en t.cars.spec[key]; las unidades se formatean en el idioma del usuario
type SpecKey = keyof Dict['cars']['spec']
type Spec = { key: SpecKey; unit?: (t: Dict) => string }

const IDENTITY: Spec[] = [{ key: 'year' }, { key: 'plate' }, { key: 'color' }, { key: 'mileage', unit: () => 'km' }]
const MECHANICS: Spec[] = [
  { key: 'engine' },
  { key: 'displacement', unit: () => 'cc' },
  { key: 'cylinders' },
  { key: 'power', unit: (t) => t.cars.powerUnit },
  { key: 'gearbox' },
  { key: 'bodyType' },
]

// Valores tal y como aparecen en Airtable: se guardan así (en español) y se muestran traducidos con t.cars.values
const ENGINES = ['Atmosférico', 'Turbo', 'Supercargado', 'Eléctrico']
const GEARBOXES = ['Manual', 'Automático', 'Otra']
// Carrocería, caja y estado son desplegables en Airtable: el back solo acepta estas opciones (car.routes.js)
const BODY_TYPES = [
  'Coupé', 'Cabrio', 'Berlina 4 puertas', 'Berlina', 'Compacto', 'Familiar', 'SUV', 'Spyder', 'Motor central/trasero',
  'Deportivo motor central/trasero', 'Furgoneta', 'Moto', 'Autobús', 'Camión', 'Otro',
]
const CONDITIONS = ['Original', 'Modificado', 'Restaurado/a']

function SpecList({ car, specs }: { car: Car; specs: Spec[] }) {
  const t = useT()
  const nf = new Intl.NumberFormat(t.locale)
  const shown = specs.filter((s) => has(car[s.key]))
  if (!shown.length) return null
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3">
      {shown.map((s) => {
        const v = car[s.key] as string | number
        return (
          <div key={s.key}>
            <dt className="text-[11px] uppercase tracking-[0.2em] text-forest/50">{t.cars.spec[s.key]}</dt>
            <dd className="mt-1">
              {s.unit && typeof v === 'number' ? `${nf.format(v)} ${s.unit(t)}` : (t.cars.values[String(v)] ?? v)}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function CarView({ car, onEdit, onDelete, deleting }: { car: Car; onEdit: () => void; onDelete: () => void; deleting: boolean }) {
  const t = useT()
  const [expanded, setExpanded] = useState(false)
  const pct = completion(car)
  const longStory = (car.description?.length ?? 0) > 260
  const hasMechanics = MECHANICS.some((s) => has(car[s.key]))

  return (
    <div className="flex h-full flex-col gap-8">
      <CarGallery car={car} onAdd={onEdit} />

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Eyebrow>{car.brand}</Eyebrow>
          <h3 className="mt-2 break-words font-serif text-5xl font-normal normal-case leading-none tracking-normal">
            <em>{car.model}</em>
          </h3>
        </div>
        {car.condition && (
          <span className="shrink-0 rounded-full px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] ring-1 ring-forest/40">
            {t.cars.values[car.condition] ?? car.condition}
          </span>
        )}
      </div>

      <SpecList car={car} specs={IDENTITY} />

      {hasMechanics && (
        <div className="border-t border-forest/15 pt-6">
          <Eyebrow className="mb-4">{t.cars.mechanics}</Eyebrow>
          <SpecList car={car} specs={MECHANICS} />
        </div>
      )}

      {car.description && (
        <figure className="border-l-2 border-forest/20 pl-5">
          <figcaption className="text-[11px] font-bold uppercase tracking-[0.3em] text-forest/60">{t.cars.story}</figcaption>
          <blockquote className={`mt-3 whitespace-pre-line font-serif text-xl italic leading-snug text-forest/80 ${expanded ? '' : 'line-clamp-4'}`}>
            {car.description}
          </blockquote>
          {longStory && (
            <button onClick={() => setExpanded((e) => !e)} className="mt-2 text-[11px] font-bold uppercase tracking-[0.2em] text-forest/60 hover:text-forest">
              {expanded ? t.cars.readLess : t.cars.readMore}
            </button>
          )}
        </figure>
      )}

      <div className="mt-auto flex flex-wrap items-end justify-between gap-6 border-t border-forest/15 pt-6">
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onEdit}>{t.cars.edit}</Button>
          <Button variant="danger" disabled={deleting} onClick={onDelete}>{t.cars.delete}</Button>
        </div>
        <div className="ml-auto text-right">
          {pct < 100 ? (
            <button onClick={onEdit} className="group text-right" title={t.cars.completeTitle}>
              <span className="block text-[11px] font-bold uppercase tracking-[0.2em] text-forest/60 group-hover:text-forest">{t.cars.completion(pct)}</span>
              <span className="ml-auto mt-2 block h-px w-32 bg-forest/15">
                <span className="block h-px bg-forest" style={{ width: `${pct}%` }} />
              </span>
            </button>
          ) : (
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-forest/60">{t.cars.complete}</span>
          )}
          {car.vehicleId && <p className="mt-2 text-[10px] tracking-[0.15em] text-forest/35" title={t.cars.vehicleId}>{car.vehicleId}</p>}
        </div>
      </div>
    </div>
  )
}

// ── Formulario ──────────────────────────────────────────────────────────────

// '' → null. Los enteros admiten puntos de miles ("183.000"); la potencia, coma decimal.
const INT_KEYS = new Set<string>(['year', 'displacement', 'cylinders', 'mileage'])
const NUMBER_KEYS = new Set<string>([...INT_KEYS, 'power'])
const toNumber = (s: string, int: boolean) => {
  const t = s.trim().replace(/\s/g, '')
  if (!t) return null
  const n = int ? Number(t.replace(/\./g, '')) : Number(t.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 && (!int || Number.isInteger(n)) ? n : NaN
}
// Los mensajes de error van en el idioma del usuario
const makeSchema = (t: Dict) => {
  const numberField = (int: boolean) =>
    z.string().refine((s) => !Number.isNaN(toNumber(s, int)), int ? t.cars.form.integer : t.cars.form.invalidNumber)
  const text = (max: number) => z.string().trim().max(max, t.common.maxChars(max))
  return z.object({
    brand: text(60).min(1, t.common.required),
    model: text(120).min(1, t.common.required),
    year: z.string().trim().refine((s) => !s || (/^\d{4}$/.test(s) && +s >= 1885 && +s <= MAX_YEAR), t.cars.form.yearRange(MAX_YEAR)),
    plate: text(25),
    color: text(120),
    mileage: numberField(true),
    engine: text(120),
    displacement: numberField(true),
    cylinders: numberField(true),
    power: numberField(false),
    gearbox: text(40),
    bodyType: text(60),
    condition: text(40),
    description: text(3000),
  })
}
type Form = z.infer<ReturnType<typeof makeSchema>>
type Key = keyof Form

const toForm = (car?: Car): Form => {
  const s = (v?: string | number) => (v === undefined || v === null ? '' : String(v))
  return {
    brand: s(car?.brand), model: s(car?.model), year: s(car?.year), plate: s(car?.plate), color: s(car?.color),
    mileage: s(car?.mileage), engine: s(car?.engine), displacement: s(car?.displacement), cylinders: s(car?.cylinders),
    power: s(car?.power), gearbox: s(car?.gearbox), bodyType: s(car?.bodyType), condition: s(car?.condition),
    description: s(car?.description),
  }
}

// Al crear se omiten los vacíos. Al editar solo se mandan los campos tocados,
// y vacíos ('' en texto, null en números) para poder borrarlos.
const toPayload = (f: Form, dirty?: Partial<Record<Key, boolean>>) => {
  const out: Record<string, string | number | null> = {}
  for (const k of Object.keys(f) as Key[]) {
    if (dirty && !dirty[k]) continue
    const value = NUMBER_KEYS.has(k) ? toNumber(f[k], INT_KEYS.has(k)) : f[k].trim()
    if (!dirty && (value === '' || value === null)) continue
    out[k] = value
  }
  return out
}

// Si un coche trae un valor que no está en la lista, se mantiene como opción
const withCurrent = (options: string[], current?: string) => (current && !options.includes(current) ? [...options, current] : options)

const FormGroup = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="grid gap-x-10 gap-y-8 sm:col-span-2 sm:grid-cols-2">
    <legend className="mb-6 w-full border-b border-forest/15 pb-3 text-[11px] font-bold uppercase tracking-[0.3em] text-forest/60">{title}</legend>
    {children}
  </fieldset>
)

function CarForm({ car, onDone }: { car?: Car; onDone: () => void }) {
  const t = useT()
  const f = t.cars.form
  const label = (o: string) => t.cars.values[o] ?? o
  const schema = useMemo(() => makeSchema(t), [t])
  const qc = useQueryClient()
  const { register, handleSubmit, control, formState: { errors, dirtyFields, isDirty } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: toForm(car),
  })
  const description = useWatch({ control, name: 'description' })
  const mutation = useMutation({
    mutationFn: (form: Form) =>
      car
        ? api(`/cars/${car.id}`, { method: 'PATCH', body: toPayload(form, dirtyFields) })
        : api('/cars', { method: 'POST', body: toPayload(form) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: carsQuery.queryKey })
      qc.invalidateQueries({ queryKey: ['ticket'] })
      onDone()
    },
  })

  return (
    <form onSubmit={handleSubmit((form) => mutation.mutate(form))} className="grid gap-y-12 sm:grid-cols-2" noValidate>
      <FormGroup title={f.photos}>
        {car ? (
          <PhotoManager car={car} />
        ) : (
          <p className="font-serif text-xl italic text-forest/50 sm:col-span-2">{f.photosAfterSave}</p>
        )}
      </FormGroup>

      <FormGroup title={f.identity}>
        <Field label={f.brand} error={errors.brand?.message} {...register('brand')} />
        <Field label={f.model} error={errors.model?.message} {...register('model')} />
        <Field label={f.year} inputMode="numeric" placeholder="1990" error={errors.year?.message} {...register('year')} />
        <Field label={f.plate} error={errors.plate?.message} {...register('plate')} />
        <Field label={f.color} error={errors.color?.message} {...register('color')} />
        <Field label={f.mileage} inputMode="numeric" placeholder="95000" error={errors.mileage?.message} {...register('mileage')} />
      </FormGroup>

      <FormGroup title={f.mechanics}>
        <Field label={f.engine} list="car-engines" placeholder={f.enginePlaceholder} error={errors.engine?.message} {...register('engine')} />
        <Field label={f.displacement} inputMode="numeric" placeholder="2000" error={errors.displacement?.message} {...register('displacement')} />
        <Field label={f.cylinders} inputMode="numeric" placeholder="4" error={errors.cylinders?.message} {...register('cylinders')} />
        <Field label={f.power} inputMode="decimal" placeholder="190" error={errors.power?.message} {...register('power')} />
        <Select label={f.gearbox} options={withCurrent(GEARBOXES, car?.gearbox)} labelOf={label} error={errors.gearbox?.message} {...register('gearbox')} />
        <Select label={f.bodyType} options={withCurrent(BODY_TYPES, car?.bodyType)} labelOf={label} error={errors.bodyType?.message} {...register('bodyType')} />
        <Select label={f.condition} options={withCurrent(CONDITIONS, car?.condition)} labelOf={label} error={errors.condition?.message} {...register('condition')} />
        {/* El valor que se guarda es el de Airtable; la etiqueta, en el idioma del usuario */}
        <datalist id="car-engines">{ENGINES.map((o) => <option key={o} value={o} label={label(o) !== o ? label(o) : undefined} />)}</datalist>
      </FormGroup>

      <FormGroup title={f.history}>
        <div className="sm:col-span-2">
          <TextArea
            label={f.description}
            hint={`${description?.length ?? 0}/3000`}
            rows={6}
            placeholder={f.descriptionPlaceholder}
            error={errors.description?.message}
            {...register('description')}
          />
        </div>
      </FormGroup>

      <div className="space-y-3 sm:col-span-2">
        <ErrorMessage error={mutation.error} />
        <div className="flex gap-2">
          <Button type="submit" disabled={mutation.isPending || (!!car && !isDirty)}>{car ? t.cars.save : t.cars.add}</Button>
          <Button type="button" variant="secondary" onClick={onDone}>{t.common.cancel}</Button>
        </div>
      </div>
    </form>
  )
}

// ── Página ──────────────────────────────────────────────────────────────────

export default function Cars() {
  const t = useT()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const { data, isLoading, error } = useQuery(carsQuery)
  const remove = useMutation({
    mutationFn: (id: string) => api(`/cars/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: carsQuery.queryKey })
      qc.invalidateQueries({ queryKey: ['ticket'] })
    },
  })

  const count = data?.length
  return (
    <>
      <PageHeader
        eyebrow={count ? t.cars.eyebrowCount(count) : t.cars.eyebrow}
        title={t.cars.title}
        accent={t.cars.accent}
        action={editing !== 'new' && <Button onClick={() => setEditing('new')}>{t.cars.add}</Button>}
      />

      <RewardsNote variant="cars" garagePct={data && garageCompletion(data)} className="mt-10" />

      <div className="mt-12 space-y-8">
        {editing === 'new' && <Card title={t.cars.newCar}><CarForm onDone={() => setEditing(null)} /></Card>}

        {isLoading && <Spinner />}
        <ErrorMessage error={error ?? remove.error} />
        {data?.length === 0 && editing !== 'new' && <Empty>{t.cars.empty}</Empty>}

        <div className="grid gap-8 2xl:grid-cols-2">
          {data?.map((car) => (
            <Card key={car.id} className={editing === car.id ? '2xl:col-span-2' : ''}>
              {editing === car.id ? (
                <CarForm car={car} onDone={() => setEditing(null)} />
              ) : (
                <CarView
                  car={car}
                  onEdit={() => setEditing(car.id)}
                  deleting={remove.isPending}
                  onDelete={() => confirm(t.cars.confirmDelete(`${car.brand} ${car.model}`)) && remove.mutate(car.id)}
                />
              )}
            </Card>
          ))}
        </div>
      </div>
    </>
  )
}
