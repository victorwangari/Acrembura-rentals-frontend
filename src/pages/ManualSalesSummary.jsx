import { useCallback, useEffect, useState } from 'react'
import {
  Banknote,
  CalendarDays,
  ClipboardList,
  Droplets,
  Plus,
  RefreshCw,
  Truck,
  X,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
} from 'lucide-react'
import { apiRequest } from '../api/client'

function today() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatMoney(value) {
  return `KSh ${Number(value || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-KE', {
    maximumFractionDigits: 3,
  })
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

const emptyForm = () => ({
  sale_type: 'lorry',
  sale_date: today(),
  lorry_sale_point: 'A',
  lorry_number_plate: '',
  litres_sold: '',
  jerrycans_sold: '',
  amount_received: '',
})

function MetricCard({ title, value, subtitle, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    orange: 'bg-orange-50 text-orange-600',
    purple: 'bg-violet-50 text-violet-600',
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-2 break-words text-xl font-bold text-slate-900 sm:text-2xl">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>
        <div className={`rounded-xl p-3 ${tones[tone]}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  )
}

export default function ManualSalesSummary() {
  const [period, setPeriod] = useState('daily')
  const [selectedDate, setSelectedDate] = useState(today())
  const [selectedMonth, setSelectedMonth] = useState(today().slice(0, 7))
  const [customStart, setCustomStart] = useState(today())
  const [customEnd, setCustomEnd] = useState(today())

  const [summary, setSummary] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(null)

  const loadSummary = useCallback(async () => {
    let startDate
    let endDate

    if (period === 'daily') {
      startDate = selectedDate
      endDate = selectedDate
    } else if (period === 'monthly') {
      if (!selectedMonth) return
      const [year, month] = selectedMonth.split('-').map(Number)
      const lastDay = new Date(year, month, 0).getDate()
      startDate = `${selectedMonth}-01`
      endDate = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`
    } else {
      if (!customStart || !customEnd) return
      if (customStart > customEnd) {
        setNotice({
          type: 'error',
          message: 'The start date cannot be later than the end date.',
        })
        return
      }
      startDate = customStart
      endDate = customEnd
    }

    setLoading(true)
    try {
      const params = new URLSearchParams({
        start_date: startDate,
        end_date: endDate,
      })
      const response = await apiRequest(
        `/manual-sales/summary?${params.toString()}`
      )
      setSummary(response.data?.summary || null)
      setTransactions(response.data?.transactions || [])
    } catch (error) {
      setSummary(null)
      setTransactions([])
      setNotice({ type: 'error', message: error.message })
    } finally {
      setLoading(false)
    }
  }, [
    period,
    selectedDate,
    selectedMonth,
    customStart,
    customEnd,
  ])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSummary()
  }, [loadSummary, refreshKey])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setNotice(null)

    const payload = {
      sale_type: form.sale_type,
      sale_date: form.sale_date,
      amount_received: form.amount_received,
    }

    if (form.sale_type === 'lorry') {
      payload.lorry_sale_point = form.lorry_sale_point
      payload.lorry_number_plate = form.lorry_number_plate.trim().toUpperCase()
      payload.litres_sold = form.litres_sold
    } else {
      payload.jerrycans_sold = form.jerrycans_sold
    }

    try {
      await apiRequest('/manual-sales', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setShowForm(false)
      setForm(emptyForm())
      setNotice({
        type: 'success',
        message: 'Manual sale recorded successfully.',
      })
      setRefreshKey((value) => value + 1)
    } catch (error) {
      setNotice({ type: 'error', message: error.message })
    } finally {
      setSaving(false)
    }
  }

  const lorry = summary?.lorry || {}
  const pointA = summary?.point_a || {}
  const pointB = summary?.point_b || {}
  const jerrycan = summary?.jerrycan || {}
  const overall = summary?.overall || {}

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Manual Sales Summary
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Record and review manually reported lorry and jerrycan sales.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(emptyForm())
            setShowForm(true)
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus size={18} />
          Record Sales
        </button>
      </div>

      {notice && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl border p-4 ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {notice.type === 'success'
            ? <CheckCircle2 size={19} />
            : <AlertCircle size={19} />}
          <p className="flex-1 text-sm">{notice.message}</p>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <CalendarDays size={19} className="text-blue-600" />
          <h2 className="font-semibold text-slate-900">Summary period</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              Period
            </span>
            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              className={inputClass}
            >
              <option value="daily">Daily</option>
              <option value="monthly">Monthly</option>
              <option value="custom">Custom range</option>
            </select>
          </label>

          {period === 'daily' && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                Sale date
              </span>
              <input
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                className={inputClass}
              />
            </label>
          )}

          {period === 'monthly' && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                Month
              </span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
                className={inputClass}
              />
            </label>
          )}

          {period === 'custom' && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Start date
                </span>
                <input
                  type="date"
                  value={customStart}
                  onChange={(event) => setCustomStart(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  End date
                </span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(event) => setCustomEnd(event.target.value)}
                  className={inputClass}
                />
              </label>
            </>
          )}

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setRefreshKey((value) => value + 1)}
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh summary
            </button>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Overall summary
          </h2>
          {loading && (
            <span className="text-xs text-slate-400">Updating...</span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Total money received"
            value={formatMoney(overall.amount_received)}
            subtitle={`${formatNumber(overall.transaction_count)} transactions`}
            icon={Banknote}
            tone="green"
          />
          <MetricCard
            title="Total lorry litres"
            value={`${formatNumber(overall.lorry_litres)} L`}
            subtitle={`${formatNumber(lorry.count)} lorry sales`}
            icon={Truck}
            tone="blue"
          />
          <MetricCard
            title="Total jerrycans sold"
            value={formatNumber(overall.jerrycans_sold)}
            subtitle={`${formatNumber(jerrycan.count)} jerrycan sales`}
            icon={Droplets}
            tone="orange"
          />
          <MetricCard
            title="Total transactions"
            value={formatNumber(overall.transaction_count)}
            subtitle="Lorry and jerrycan records"
            icon={ClipboardList}
            tone="purple"
          />
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-bold text-slate-900">
          Lorry sales breakdown
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <MetricCard
            title="Point A"
            value={`${formatNumber(pointA.litres)} L`}
            subtitle={`${formatMoney(pointA.amount_received)} received · ${formatNumber(pointA.count)} sales`}
            icon={Truck}
            tone="blue"
          />
          <MetricCard
            title="Point B"
            value={`${formatNumber(pointB.litres)} L`}
            subtitle={`${formatMoney(pointB.amount_received)} received · ${formatNumber(pointB.count)} sales`}
            icon={Truck}
            tone="orange"
          />
          <MetricCard
            title="All lorry sales"
            value={`${formatNumber(lorry.litres)} L`}
            subtitle={`${formatMoney(lorry.amount_received)} received · ${formatNumber(lorry.count)} sales`}
            icon={Banknote}
            tone="green"
          />
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-bold text-slate-900">
          Jerrycan sales summary
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MetricCard
            title="Jerrycans sold"
            value={formatNumber(jerrycan.jerrycans)}
            subtitle={`${formatNumber(jerrycan.count)} transactions`}
            icon={Droplets}
            tone="orange"
          />
          <MetricCard
            title="Jerrycan money received"
            value={formatMoney(jerrycan.amount_received)}
            subtitle="Actual amount received"
            icon={Banknote}
            tone="green"
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="font-bold text-slate-900">Recorded transactions</h2>
            <p className="mt-1 text-xs text-slate-500">
              Manual lorry and jerrycan sales within the selected period.
            </p>
          </div>
          <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
            {transactions.length} records
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <LoaderCircle size={18} className="animate-spin" />
            Loading transactions...
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList size={32} className="mx-auto text-slate-300" />
            <p className="mt-3 font-medium text-slate-700">
              No manual sales recorded for this period.
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Use Record Sales to add a transaction.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Sale date</th>
                  <th className="px-5 py-3 font-semibold">Sale type</th>
                  <th className="px-5 py-3 font-semibold">Details</th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Amount received
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {formatDate(sale.sale_date)}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold capitalize text-blue-700">
                        {sale.sale_type}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {sale.sale_type === 'lorry' ? (
                        <div>
                          <p className="font-semibold text-slate-800">
                            {sale.lorry_number_plate || 'Plate not recorded'}
                          </p>
                          <p className="text-xs text-slate-500">
                            Point {sale.lorry_sale_point} · {formatNumber(sale.litres_sold)} L
                          </p>
                        </div>
                      ) : (
                        `${formatNumber(sale.jerrycans_sold)} jerrycans`
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right font-semibold text-slate-900">
                      {formatMoney(sale.amount_received)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 pt-6 backdrop-blur-sm sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manual-sale-dialog-title"
            className="my-0 mb-6 w-full max-w-xl rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2
                  id="manual-sale-dialog-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Record manual sale
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter the sale details and actual amount received.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close sale form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-5">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Sale type
                </span>
                <select
                  required
                  value={form.sale_type}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      sale_type: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="lorry">Lorry sale</option>
                  <option value="jerrycan">Jerrycan sale</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Sale date
                </span>
                <input
                  type="date"
                  required
                  value={form.sale_date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      sale_date: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>

              {form.sale_type === 'lorry' ? (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Lorry sale point
                    </span>
                    <select
                      required
                      value={form.lorry_sale_point}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          lorry_sale_point: event.target.value,
                        }))
                      }
                      className={inputClass}
                    >
                      <option value="A">Point A</option>
                      <option value="B">Point B</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Lorry number plate
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={20}
                      autoCapitalize="characters"
                      placeholder="e.g. KDA 123A"
                      value={form.lorry_number_plate}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          lorry_number_plate: event.target.value.toUpperCase(),
                        }))
                      }
                      className={inputClass}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">
                      Litres sold
                    </span>
                    <input
                      type="number"
                      required
                      min="0.001"
                      step="0.001"
                      inputMode="decimal"
                      placeholder="Enter litres sold"
                      value={form.litres_sold}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          litres_sold: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </label>
                </>
              ) : (
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">
                    Number of jerrycans sold
                  </span>
                  <input
                    type="number"
                    required
                    min="1"
                    step="1"
                    inputMode="numeric"
                    placeholder="Enter number of jerrycans"
                    value={form.jerrycans_sold}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        jerrycans_sold: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
              )}

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  Actual amount received (KSh)
                </span>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="Enter amount actually received"
                  value={form.amount_received}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      amount_received: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-4 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <LoaderCircle size={17} className="animate-spin" />}
                  {saving ? 'Saving sale...' : 'Save sale'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
