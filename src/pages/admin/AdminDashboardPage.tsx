import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../../hooks/useStore'
import { useStoreConfig } from '../../hooks/useStoreConfig'
import { getAllOrders } from '../../services/orders'
import { getProducts } from '../../services/products'
import { updateStoreConfig } from '../../services/store'
import { isOutOfStockMode } from '../../config/stores'
import { OrderStatusBadge } from '../../components/OrderStatusBadge'
import { LoadingSpinner } from '../../components/LoadingSpinner'
import { formatSoles } from '../../utils/money'
import type { Order, Product } from '../../types'

function formatOrderDateTime(value: unknown): string {
  let date: Date | null = null
  if (value instanceof Date) date = value
  else if (typeof value === 'number' || typeof value === 'string') date = new Date(value)
  else if (value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate()
  }
  if (!date || Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function PurchaseAvailabilityCard({ storeId }: { storeId: string }) {
  const { config, loading } = useStoreConfig()
  const outOfStock = isOutOfStockMode(config, storeId)
  const [saving, setSaving] = useState<boolean | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(
    null
  )

  const setMode = async (value: boolean) => {
    setSaving(value)
    setFeedback(null)
    try {
      await updateStoreConfig(storeId, { outOfStockMode: value })
      setFeedback({
        type: 'ok',
        text: value
          ? 'Modo Sin Stock activado: la compra está bloqueada y se muestra la lista de espera.'
          : 'Compra reactivada: los botones de compra funcionan con normalidad.',
      })
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo guardar el cambio.',
      })
    } finally {
      setSaving(null)
    }
  }

  const baseBtn =
    'rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed'

  return (
    <div className="mb-8 rounded-xl border bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Disponibilidad de compra</h2>
          <p className="text-sm text-gray-500">
            Controla si los clientes pueden comprar o ven el aviso de sin stock con lista de
            espera.
          </p>
        </div>
        {!loading && (
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              outOfStock ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
            }`}
          >
            Estado actual: {outOfStock ? 'Sin Stock' : 'Compra activa'}
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setMode(false)}
          disabled={loading || saving !== null || !outOfStock}
          aria-pressed={!outOfStock}
          className={`${baseBtn} ${
            !outOfStock
              ? 'bg-green-600 text-white ring-2 ring-green-300'
              : 'border border-green-600 text-green-700 hover:bg-green-50'
          }`}
        >
          {saving === false ? 'Guardando…' : 'Reactivar compra'}
        </button>
        <button
          type="button"
          onClick={() => setMode(true)}
          disabled={loading || saving !== null || outOfStock}
          aria-pressed={outOfStock}
          className={`${baseBtn} ${
            outOfStock
              ? 'bg-red-600 text-white ring-2 ring-red-300'
              : 'border border-red-600 text-red-700 hover:bg-red-50'
          }`}
        >
          {saving === true ? 'Guardando…' : 'Sin Stock'}
        </button>
      </div>

      {feedback && (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-3 text-sm ${
            feedback.type === 'error' ? 'text-red-700' : 'text-green-700'
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  )
}

export function AdminDashboardPage() {
  const { storeId, path } = useStore()
  const [orders, setOrders] = useState<Order[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getAllOrders(storeId), getProducts(storeId, false)])
      .then(([o, p]) => {
        setOrders(o)
        setProducts(p)
      })
      .finally(() => setLoading(false))
  }, [storeId])

  if (loading) return <LoadingSpinner />

  const today = new Date().setHours(0, 0, 0, 0)
  const todayOrders = orders.filter((o) => o.createdAt >= today && o.status !== 'cancelado')
  const todaySales = todayOrders.reduce((sum, o) => sum + o.total, 0)
  const lowStock = products.filter((p) => p.active && p.stock <= 5)

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Dashboard</h1>
      <div className="mb-8 grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border bg-white p-6">
          <p className="text-sm text-gray-500">Ventas hoy</p>
          <p className="text-2xl font-bold text-brand-600">{formatSoles(todaySales)}</p>
        </div>
        <div className="rounded-xl border bg-white p-6">
          <p className="text-sm text-gray-500">Pedidos hoy</p>
          <p className="text-2xl font-bold">{todayOrders.length}</p>
        </div>
        <div className="rounded-xl border bg-white p-6">
          <p className="text-sm text-gray-500">Stock bajo</p>
          <p className="text-2xl font-bold text-orange-600">{lowStock.length}</p>
        </div>
      </div>

      <PurchaseAvailabilityCard storeId={storeId} />

      <h2 className="mb-4 text-lg font-semibold">Pedidos recientes</h2>
      {orders.length === 0 ? (
        <p className="text-gray-500">Sin pedidos aún.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left">Código de Pedido</th>
                <th className="px-4 py-3 text-left">Fecha y Hora</th>
                <th className="px-4 py-3 text-left">Cliente</th>
                <th className="px-4 py-3 text-left">Total</th>
                <th className="px-4 py-3 text-left">Estado</th>
              </tr>
            </thead>
            <tbody>
              {orders.slice(0, 10).map((o) => (
                <tr key={o.id} className="border-t">
                  <td className="px-4 py-3">
                    <Link to={path('admin/pedidos')} className="text-brand-600 hover:underline">
                      #{o.id.slice(-8).toUpperCase()}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                    {formatOrderDateTime(o.createdAt)}
                  </td>
                  <td className="px-4 py-3">{o.shippingAddress.nombre}</td>
                  <td className="px-4 py-3">{formatSoles(o.total)}</td>
                  <td className="px-4 py-3">
                    <OrderStatusBadge status={o.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
