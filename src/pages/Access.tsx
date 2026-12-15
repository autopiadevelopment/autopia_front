import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useAuth } from '../auth/AuthContext'
import { CodeInput } from '../components/CodeInput'
import { Button, ErrorMessage, Field } from '../components/ui'
import { useT, type Dict } from '../i18n'
import { api, ApiError } from '../lib/api'
import type { AccountStatus } from '../lib/types'

// Acceso sin contraseña de entrada: primero el email y, según quién sea, el camino que le toca.
//   active  → contraseña (o código si la ha olvidado)
//   pending → "ya nos conocemos" → código → crear contraseña
//   invited → sin cuenta, pero en prerregistros y en promoCodes → código → crear contraseña (y la cuenta)
//   unknown → no está en la BBDD: no puede entrar

type Reason = 'claim' | 'reset'
type Step =
  | { name: 'email' }
  | { name: 'password' }
  | { name: 'welcome'; status: 'pending' | 'invited' }
  | { name: 'unknown' }
  | { name: 'code'; reason: Reason; resendIn: number }
  | { name: 'create'; reason: Reason; ticket: string }

const sendCode = (email: string) => api<{ resendIn: number }>('/auth/code', { method: 'POST', body: { email } })

export default function Access() {
  const [email, setEmail] = useState('')
  const [step, setStep] = useState<Step>({ name: 'email' })

  const restart = () => setStep({ name: 'email' })
  const toCode = (reason: Reason) => ({ resendIn }: { resendIn: number }) => setStep({ name: 'code', reason, resendIn })

  switch (step.name) {
    case 'email':
      return (
        <EmailStep
          defaultEmail={email}
          onFound={(found, status) => {
            setEmail(found)
            setStep(
              status === 'active'
                ? { name: 'password' }
                : status === 'pending' || status === 'invited'
                  ? { name: 'welcome', status }
                  : { name: 'unknown' },
            )
          }}
        />
      )
    case 'password':
      return <PasswordStep email={email} onChangeEmail={restart} onForgot={toCode('reset')} />
    case 'welcome':
      return <WelcomeStep email={email} status={step.status} onChangeEmail={restart} onSent={toCode('claim')} />
    case 'unknown':
      return <UnknownStep email={email} onChangeEmail={restart} />
    case 'code':
      return (
        <CodeStep
          email={email}
          resendIn={step.resendIn}
          onChangeEmail={restart}
          onVerified={(ticket) => setStep({ name: 'create', reason: step.reason, ticket })}
        />
      )
    case 'create':
      return <CreatePasswordStep email={email} reason={step.reason} ticket={step.ticket} onRestart={restart} />
  }
}

/* ───────────── Piezas comunes ───────────── */

function Stage({ eyebrow, title, accent, children }: { eyebrow: string; title: string; accent: string; children: ReactNode }) {
  return (
    <div className="motion-safe:animate-rise">
      <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-forest/60">{eyebrow}</p>
      <h1 className="mt-4 font-serif text-5xl font-normal normal-case leading-[1.05] tracking-normal">
        {title} <em>{accent}</em>
      </h1>
      {children}
    </div>
  )
}

const Lead = ({ children }: { children: ReactNode }) => (
  <p className="mt-6 font-serif text-2xl italic leading-snug text-forest/75">{children}</p>
)

const Body = ({ children }: { children: ReactNode }) => (
  <p className="mt-4 text-sm leading-relaxed text-forest/70">{children}</p>
)

function TextButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="font-serif text-lg italic text-forest/60 underline-offset-4 transition hover:text-forest hover:underline disabled:cursor-wait disabled:opacity-50"
    >
      {children}
    </button>
  )
}

function EmailChip({ email, onChange }: { email: string; onChange: () => void }) {
  const t = useT()
  return (
    <div className="mt-8 flex items-center justify-between gap-4 border-y border-forest/15 py-3">
      <span className="truncate text-sm">{email}</span>
      <TextButton onClick={onChange}>{t.access.change}</TextButton>
    </div>
  )
}

// Para que los gestores de contraseñas asocien la contraseña a este email
const HiddenUsername = ({ email }: { email: string }) => (
  <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
)

function useCountdown(initial: number) {
  const [left, setLeft] = useState(initial)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return [left, setLeft] as const
}

/* ───────────── 1 · Email ───────────── */

const makeEmailSchema = (t: Dict) => z.object({ email: z.string().trim().toLowerCase().pipe(z.email(t.access.email.invalid)) })
type EmailForm = z.infer<ReturnType<typeof makeEmailSchema>>

function EmailStep({ defaultEmail, onFound }: { defaultEmail: string; onFound: (email: string, status: AccountStatus) => void }) {
  const t = useT()
  const c = t.access.email
  const emailSchema = useMemo(() => makeEmailSchema(t), [t])
  const { register, handleSubmit, formState: { errors } } = useForm<EmailForm>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: defaultEmail },
  })
  const lookup = useMutation({
    mutationFn: ({ email }: EmailForm) => api<{ status: AccountStatus }>('/auth/lookup', { method: 'POST', body: { email } }),
    onSuccess: ({ status }, { email }) => onFound(email, status),
  })

  return (
    <Stage eyebrow={c.eyebrow} title={c.title} accent={c.accent}>
      <Lead>{c.lead}</Lead>
      <form onSubmit={handleSubmit((d) => lookup.mutate(d))} className="mt-10 space-y-8" noValidate>
        <Field label={c.label} type="email" autoComplete="email" autoFocus error={errors.email?.message} {...register('email')} />
        <ErrorMessage error={lookup.error} />
        <Button type="submit" className="w-full" disabled={lookup.isPending}>
          {lookup.isPending ? t.access.wait : c.submit}
        </Button>
      </form>
      <Body>{c.note}</Body>
    </Stage>
  )
}

/* ───────────── 2a · Cuenta activa: contraseña ───────────── */

const makePasswordSchema = (t: Dict) => z.object({ password: z.string().min(1, t.access.password.empty) })
type PasswordForm = z.infer<ReturnType<typeof makePasswordSchema>>

function PasswordStep({ email, onChangeEmail, onForgot }: { email: string; onChangeEmail: () => void; onForgot: (r: { resendIn: number }) => void }) {
  const t = useT()
  const c = t.access.password
  const passwordSchema = useMemo(() => makePasswordSchema(t), [t])
  const { login } = useAuth()
  const { register, handleSubmit, formState: { errors } } = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) })
  const signIn = useMutation({ mutationFn: ({ password }: PasswordForm) => login(email, password) })
  const forgot = useMutation({ mutationFn: () => sendCode(email), onSuccess: onForgot })

  const error =
    signIn.error instanceof ApiError && signIn.error.status === 401
      ? new ApiError(401, c.wrong)
      : signIn.error

  return (
    <Stage eyebrow={c.eyebrow} title={c.title} accent={c.accent}>
      <EmailChip email={email} onChange={onChangeEmail} />
      <form onSubmit={handleSubmit((d) => signIn.mutate(d))} className="mt-10 space-y-8" noValidate>
        <HiddenUsername email={email} />
        <Field label={c.label} type="password" autoComplete="current-password" autoFocus error={errors.password?.message} {...register('password')} />
        <ErrorMessage error={error ?? forgot.error} />
        <Button type="submit" className="w-full" disabled={signIn.isPending}>
          {signIn.isPending ? c.submitting : c.submit}
        </Button>
      </form>
      <div className="mt-8 text-center">
        <TextButton onClick={() => forgot.mutate()} disabled={forgot.isPending}>
          {forgot.isPending ? c.forgotSending : c.forgot}
        </TextButton>
      </div>
    </Stage>
  )
}

/* ───────────── 2b · Ya vino a Autopia (pending) o puede crear su cuenta (invited) ───────────── */

function WelcomeStep({
  email,
  status,
  onChangeEmail,
  onSent,
}: {
  email: string
  status: 'pending' | 'invited'
  onChangeEmail: () => void
  onSent: (r: { resendIn: number }) => void
}) {
  const t = useT()
  const c = status === 'invited' ? t.access.invited : t.access.welcome
  const send = useMutation({ mutationFn: () => sendCode(email), onSuccess: onSent })

  return (
    <Stage eyebrow={c.eyebrow} title={c.title} accent={c.accent}>
      <Lead>{c.lead}</Lead>
      <Body>{c.body}</Body>
      <EmailChip email={email} onChange={onChangeEmail} />
      <div className="mt-10 space-y-8">
        <ErrorMessage error={send.error} />
        <Button className="w-full" onClick={() => send.mutate()} disabled={send.isPending} autoFocus>
          {send.isPending ? t.access.sending : c.submit}
        </Button>
      </div>
    </Stage>
  )
}

/* ───────────── 2c · No está en la BBDD ───────────── */

function UnknownStep({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const c = useT().access.unknown
  return (
    <Stage eyebrow={c.eyebrow} title={c.title} accent={c.accent}>
      <Lead>{c.lead}</Lead>
      <Body>{c.body}</Body>
      <EmailChip email={email} onChange={onChangeEmail} />
      <div className="mt-10">
        <Button className="w-full" onClick={onChangeEmail} autoFocus>
          {c.retry}
        </Button>
      </div>
    </Stage>
  )
}

/* ───────────── 3 · Código ───────────── */

function CodeStep({
  email,
  resendIn,
  onChangeEmail,
  onVerified,
}: {
  email: string
  resendIn: number
  onChangeEmail: () => void
  onVerified: (ticket: string) => void
}) {
  const t = useT()
  const c = t.access.code
  const [code, setCode] = useState('')
  const [left, setLeft] = useCountdown(resendIn)
  const verify = useMutation({
    mutationFn: (c: string) => api<{ ticket: string }>('/auth/code/verify', { method: 'POST', body: { email, code: c } }),
    onSuccess: ({ ticket }) => onVerified(ticket),
    onError: () => setCode(''),
  })
  const resend = useMutation({
    mutationFn: () => sendCode(email),
    onSuccess: (r) => {
      verify.reset()
      setCode('')
      setLeft(r.resendIn)
    },
  })
  const submit = (c: string) => !verify.isPending && verify.mutate(c)

  return (
    <Stage eyebrow={c.eyebrow} title={c.title} accent={c.accent}>
      <Lead>{c.lead}</Lead>
      <EmailChip email={email} onChange={onChangeEmail} />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (code.length === 6) submit(code)
        }}
        className="mt-10 space-y-8"
        noValidate
      >
        <CodeInput
          value={code}
          onChange={(v) => {
            setCode(v)
            if (verify.isError) verify.reset()
          }}
          onComplete={submit}
          invalid={verify.isError}
          busy={verify.isPending}
          autoFocus
        />
        <ErrorMessage error={verify.error ?? resend.error} />
        <Button type="submit" className="w-full" disabled={code.length < 6 || verify.isPending}>
          {verify.isPending ? c.checking : c.submit}
        </Button>
      </form>
      <p className="mt-8 text-center text-sm leading-relaxed text-forest/70">
        {resend.isSuccess && left > 0 ? c.resent : c.spam}
        <br />
        {left > 0 ? (
          <span className="font-serif text-lg italic text-forest/50">
            {c.wait(left)}
          </span>
        ) : (
          <TextButton onClick={() => resend.mutate()} disabled={resend.isPending}>
            {resend.isPending ? t.access.sending : c.resend}
          </TextButton>
        )}
      </p>
    </Stage>
  )
}

/* ───────────── 4 · Crear contraseña ───────────── */

const makeCreateSchema = (t: Dict) =>
  z
    .object({
      password: z.string().min(8, t.access.create.min).max(72, t.access.create.max),
      confirm: z.string(),
    })
    .refine((d) => d.password === d.confirm, { path: ['confirm'], message: t.access.create.mismatch })
type CreateForm = z.infer<ReturnType<typeof makeCreateSchema>>

function CreatePasswordStep({
  email,
  reason,
  ticket,
  onRestart,
}: {
  email: string
  reason: Reason
  ticket: string
  onRestart: () => void
}) {
  const t = useT()
  const createSchema = useMemo(() => makeCreateSchema(t), [t])
  const { completeAccess } = useAuth()
  const { register, handleSubmit, formState: { errors } } = useForm<CreateForm>({ resolver: zodResolver(createSchema) })
  const save = useMutation({
    mutationFn: ({ password }: CreateForm) => completeAccess({ ticket, password }),
  })
  const expired = save.error instanceof ApiError && save.error.status === 401

  const copy = t.access.create[reason]

  return (
    <Stage eyebrow={copy.eyebrow} title={copy.title} accent={copy.accent}>
      <Lead>{copy.lead}</Lead>
      <form onSubmit={handleSubmit((d) => save.mutate(d))} className="mt-10 space-y-8" noValidate>
        <HiddenUsername email={email} />
        <div className="grid gap-8 sm:grid-cols-2">
          <Field label={t.access.create.label} type="password" autoComplete="new-password" autoFocus error={errors.password?.message} {...register('password')} />
          <Field label={t.access.create.repeat} type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
        </div>
        <Body>{t.access.create.hint}</Body>
        <ErrorMessage error={save.error} />
        {expired ? (
          <Button type="button" className="w-full" onClick={onRestart}>
            {t.access.create.restart}
          </Button>
        ) : (
          <Button type="submit" className="w-full" disabled={save.isPending}>
            {save.isPending ? t.access.wait : copy.cta}
          </Button>
        )}
      </form>
    </Stage>
  )
}
