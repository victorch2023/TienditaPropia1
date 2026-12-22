import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../../hooks/useStore'
import { useProducts } from '../../hooks/useProducts'
import { LoadingSpinner } from '../../components/LoadingSpinner'
import {
  deleteWaitlistEntry,
  getWaitlist,
  type WaitlistEntry,
} from '../../services/waitlist'

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function AdminWaitlistPage() {
  const { storeId } = useStore()
  const { products } = useProducts(false)
  const [entries, setEntries] = useState<WaitlistEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const productNames = useMemo(
    () => new Map(products.map((p) => [p.id, p.name])),
    [products]
  )

  const load = () => {
    setLoading(true)
    setError('')
    getWaitlist(storeId)
      .then(setEntries)
      .catch((e: Error) => setError(e.message || 'No se pudo cargar la lista'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [storeId])

  const formatDate = (ms: number) =>
    ms ? new Date(ms).toLocaleString('es-PE') : '—'

  const productLabel = (id?: string) =>
    id ? productNames.get(id) ?? id : '—'

  const handleCopy = async () => {
    await navigator.clipboard.writeText(entries.map((e) => e.email).join(', '))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleExport = () => {
    const rows = [
      ['email', 'fecha', 'producto'],
      ...entries.map((e) => [
        e.email,
        e.createdAt ? new Date(e.createdAt).toISOString() : '',
        e.productId ? productLabel(e.productId) : '',
      ]),
    ]
    const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `lista-espera-${storeId}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDelete = async (entry: WaitlistEntry) => {
    if (!confirm(`¿Eliminar ${entry.email} de la lista de espera?`)) return
    try {
      await deleteWaitlistEntry(entry.id)
      setEntries((prev) => prev.filter((e) => e.id !== entry.id))
    } catch (e) {
      alert((e as Error).message)
    }
  }

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lista de espera</h1>
          <p className="mt-1 text-sm text-gray-500">
            Emails que pidieron aviso cuando haya stock —{' '}
            <span className="font-medium text-gray-700">
              {entries.length} registrado{entries.length === 1 ? '' : 's'}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleCopy}
            disabled={entries.length === 0}
            className="rounded-lg border bg-white px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
          >
            {copied ? '¡Copiado!' : 'Copiar emails'}
          </button>
          <button
            onClick={handleExport}
            disabled={entries.length === 0}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Exportar CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">Email</th>
              <th className="px-4 py-3 text-left">Fecha</th>
              <th className="px-4 py-3 text-left">Producto</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-gray-500">
                  Aún no hay emails registrados.
                </td>
              </tr>
            ) : (
              entries.map((e) => (
                <tr key={e.id} className="border-t">
                  <td className="px-4 py-3">
                    <a href={`mailto:${e.email}`} className="text-brand-600 hover:underline">
                      {e.email}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{formatDate(e.createdAt)}</td>
                  <td className="px-4 py-3 text-gray-600">{productLabel(e.productId)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(e)}
                      className="text-xs text-red-500 hover:underline"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
