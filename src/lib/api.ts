const BASE_URL = import.meta.env.VITE_API_URL ?? '/api/v1'
const TOKEN_KEY = 'autopia_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export interface FieldError {
  field: string
  message: string
}

export class ApiError extends Error {
  status: number
  details?: FieldError[]
  constructor(status: number, message: string, details?: FieldError[]) {
    super(message)
    this.status = status
    this.details = details
  }
}

// Se llama cuando el servidor responde 401 con una sesión activa
let onUnauthorized: () => void = () => {}
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn
}

export async function api<T = void>(
  path: string,
  options: { method?: string; body?: unknown; keepalive?: boolean } = {},
): Promise<T> {
  const token = tokenStore.get()
  // Un Blob/File (p. ej. una foto) se envía tal cual, con su tipo; lo demás, como JSON
  const raw = options.body instanceof Blob ? options.body : undefined
  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    keepalive: options.keepalive, // que la petición termine aunque se salga de la página
    headers: {
      ...(options.body !== undefined && { 'Content-Type': raw ? raw.type : 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: raw ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
  })

  if (res.status === 204) return undefined as T

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized()
    throw new ApiError(
      res.status,
      data?.error?.message ?? '', // vacío → ErrorMessage muestra el genérico en el idioma del usuario
      data?.error?.details,
    )
  }
  return data as T
}
