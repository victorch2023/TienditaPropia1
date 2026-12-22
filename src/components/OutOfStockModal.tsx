import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { isValidEmail, joinWaitlist } from '../services/waitlist'

type Status = 'idle' | 'sending' | 'success' | 'error'

interface Props {
  open: boolean
  onClose: () => void
  storeId: string
  productId?: string
}

export function OutOfStockModal({ open, onClose, storeId, productId }: Props) {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descId = useId()
  const errorId = useId()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    setEmail('')
    setStatus('idle')
    setError('')
    const previouslyFocused = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = window.setTimeout(() => inputRef.current?.focus(), 30)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      previouslyFocused?.focus?.()
    }
  }, [open])

  useEffect(() => {
    if (status === 'success') closeRef.current?.focus()
  }, [status])

  if (!open) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!isValidEmail(email)) {
      setError('Ingresa un mail válido.')
      inputRef.current?.focus()
      return
    }
    setError('')
    setStatus('sending')
    try {
      await joinWaitlist(storeId, email, productId)
      setStatus('success')
    } catch {
      setStatus('error')
      setError('No pudimos registrar tu mail. Revisa tu conexión e inténtalo de nuevo.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#261F1A]/60 px-4 py-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={status === 'success' ? undefined : descId}
        className="citro-fade-in relative w-full max-w-md bg-[#F2F0EB] px-6 pb-8 pt-12 text-[#261F1A] shadow-2xl sm:px-10"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center text-2xl leading-none text-[#261F1A]/70 transition hover:text-[#261F1A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#261F1A]"
        >
          ×
        </button>

        {status === 'success' ? (
          <div className="py-4 text-center" role="status">
            <h2 id={titleId} className="font-citro-serif text-3xl">
              Mail registrado
            </h2>
            <p className="mt-3 font-citro-serif text-xl text-[#261F1A]/80">
              Muchas Gracias
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-8 border border-[#261F1A] px-8 py-3 text-[11px] uppercase tracking-[0.25em] transition hover:bg-[#261F1A] hover:text-[#F2F0EB]"
            >
              Cerrar
            </button>
          </div>
        ) : (
          <>
            <h2 id={titleId} className="sr-only">
              Producto sin stock
            </h2>
            <p
              id={descId}
              className="font-citro-serif text-lg leading-relaxed md:text-xl"
            >
              Mil disculpas. Por el momento no contamos con stock disponibles del
              producto. Pero ya estamos trabajando para tenerlo disponible cuanto
              antes. Si desea que le avisemos cuando dispongamos de unidades por
              favor déjenos su Email aquí.
            </p>
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-3">
              <label htmlFor={`${titleId}-email`} className="sr-only">
                Mail
              </label>
              <input
                ref={inputRef}
                id={`${titleId}-email`}
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="tu@mail.com"
                value={email}
                maxLength={254}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (error) setError('')
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                className="w-full border border-[#261F1A]/40 bg-white/70 px-4 py-3 text-sm placeholder:text-[#261F1A]/40 focus:border-[#261F1A] focus:outline-none focus:ring-1 focus:ring-[#261F1A]"
              />
              {error && (
                <p id={errorId} role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={status === 'sending'}
                className="w-full bg-[#261F1A] px-8 py-3.5 text-[11px] font-medium uppercase tracking-[0.25em] text-[#F2F0EB] transition hover:bg-[#1a1612] disabled:opacity-60"
              >
                {status === 'sending' ? 'Enviando…' : 'Enviar'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
