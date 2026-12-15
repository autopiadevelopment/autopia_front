import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useAuth } from '../auth/AuthContext'
import { LanguagePicker } from '../components/LanguageSwitcher'
import { NewsletterSection } from '../components/Newsletter'
import { RewardsNote } from '../components/Rewards'
import { Button, ErrorMessage, Field, PageHeader, Section } from '../components/ui'
import { useT, type Dict } from '../i18n'
import { api } from '../lib/api'
import type { User } from '../lib/types'
import { useHashScroll } from '../lib/useHashScroll'

const makeSchema = (t: Dict) =>
  z.object({
    name: z.string().trim().min(1, t.common.required).max(80, t.common.maxChars(80)),
    surname: z.string().trim().max(120, t.common.maxChars(120)),
    phone: z.string().trim().max(30, t.common.maxChars(30)),
  })
type ProfileForm = z.infer<ReturnType<typeof makeSchema>>

function ProfileCard({ user }: { user: User }) {
  const t = useT()
  const profileSchema = useMemo(() => makeSchema(t), [t])
  const qc = useQueryClient()
  const [saved, setSaved] = useState(false)
  const { register, handleSubmit, formState: { errors, isDirty }, reset } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, surname: user.surname ?? '', phone: user.phone ?? '' },
  })
  const mutation = useMutation({
    mutationFn: (d: ProfileForm) => api<{ user: User }>('/users/me', { method: 'PATCH', body: d }),
    onSuccess: ({ user }) => {
      qc.setQueryData(['me'], user)
      reset({ name: user.name, surname: user.surname ?? '', phone: user.phone ?? '' })
      setSaved(true)
    },
  })

  return (
    <Section title={t.profile.data} description={t.profile.dataNote}>
      <form onSubmit={handleSubmit((d) => { setSaved(false); mutation.mutate(d) })} className="grid gap-x-10 gap-y-8 sm:grid-cols-2" noValidate>
        <Field label={t.profile.email} value={user.email} disabled readOnly />
        <Field label={t.profile.phone} type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
        <Field label={t.profile.name} error={errors.name?.message} {...register('name')} />
        <Field label={t.profile.surname} error={errors.surname?.message} {...register('surname')} />
        <div className="space-y-3 sm:col-span-2">
          <ErrorMessage error={mutation.error} />
          {saved && !isDirty && <p className="text-sm text-forest font-semibold">{t.profile.saved}</p>}
          <Button type="submit" disabled={!isDirty || mutation.isPending}>{t.profile.save}</Button>
        </div>
      </form>
    </Section>
  )
}

export default function Profile() {
  const t = useT()
  const { user } = useAuth()
  useHashScroll()
  if (!user) return null
  return (
    <>
      <PageHeader eyebrow={t.profile.eyebrow} title={t.profile.hello} accent={user.name} />
      <RewardsNote variant="profile" className="mt-10" />
      <ProfileCard key={user.id} user={user} />
      <div id="idioma" className="scroll-mt-24">
        <Section title={t.common.language} description={t.profile.languageNote}>
          <LanguagePicker />
        </Section>
      </div>
      <NewsletterSection />
    </>
  )
}
