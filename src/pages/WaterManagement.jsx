
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Droplets,
  Plus,
  Pencil,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
  Users,
  Banknote,
  CalendarDays,
  X,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import WaterMeterBilling from './WaterMeterBilling';
import WaterRates from './WaterRates';

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'mpesa', label: 'M-Pesa' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
]

const emptySale = {
  sale_type: 'shop',
  sale_date: today(),
  customer_name: '',
  lorry_registration_number: '',
  lorry_sale_point: '',
  lorry_capacity_liters: '',
  opening_reading: '',
  closing_reading: '',
  standard_jerrycans: '',
  custom_jerrycan_liters: '',
  quantity: '',
  unit_price: '',
  payment_method: 'cash',
  reference_number: '',
  notes: '',
}

const emptyMeteredLorryForm = {
  sale_date: today(),
  lorry_sale_point: '',
  opening_reading: '',
  closing_reading: '',
  payment_method: 'cash',
  reference_number: '',
  notes: '',
}

const emptyCustomer = {
  full_name: '',
  phone: '',
  email: '',
  address: '',
}

function today() {
  return new Date().toLocaleDateString('en-CA')
}

function formatMoney(value) {
  return `KSh ${Number(value || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatQuantity(value) {
  return Number(value || 0).toLocaleString('en-KE', {
    maximumFractionDigits: 3,
  })
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('en-KE', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Africa/Nairobi',
    })
}

function Notice({ notice, onClose }) {
  if (!notice) return null

  const success = notice.type === 'success'
  const Icon = success ? CheckCircle2 : AlertCircle

  return (
    <div
      role="alert"
      className={`mb-5 flex items-start gap-3 rounded-xl border p-4 ${success
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-red-200 bg-red-50 text-red-800'
        }`}
    >
      <Icon size={20} className="mt-0.5 shrink-0" />
      <p className="flex-1 text-sm">{notice.message}</p>
      <button
        type="button"
        onClick={onClose}
        className="rounded p-1 hover:bg-black/5"
        aria-label="Dismiss notification"
      >
        <X size={16} />
      </button>
    </div>
  )
}

function Field({ label, required, children, hint }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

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

export default function WaterManagement({ user }) {
  const [tab, setTab] = useState('sales')
  const [sales, setSales] = useState([])
  const [customers, setCustomers] = useState([])
  const [lorryRates, setLorryRates] = useState([])
  const [loadingLorryRates, setLoadingLorryRates] = useState(false)
  const [summary, setSummary] = useState(null)
  const [summaryPeriod, setSummaryPeriod] = useState('today')
  const [customSummaryStart, setCustomSummaryStart] = useState(today())
  const [customSummaryEnd, setCustomSummaryEnd] = useState(today())
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [saleTypeFilter, setSaleTypeFilter] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('')
  const [customerStatusFilter, setCustomerStatusFilter] = useState('active')
  const [search, setSearch] = useState('')
  const [saleForm, setSaleForm] = useState(emptySale)
  const [meteredLorryForm, setMeteredLorryForm] = useState(emptyMeteredLorryForm)
  const [showMeteredLorryForm, setShowMeteredLorryForm] = useState(false)
  const [savingMeteredLorry, setSavingMeteredLorry] = useState(false)
  const [editingLorrySale, setEditingLorrySale] = useState(null)
  const [lorryEditForm, setLorryEditForm] = useState({
    sale_date: '',
    lorry_sale_point: 'A',
  })
  const [savingLorryEdit, setSavingLorryEdit] = useState(false)
  const [deletingSaleId, setDeletingSaleId] = useState(null)
  const [editingShopSale, setEditingShopSale] = useState(null)
  const [shopEditForm, setShopEditForm] = useState({
    sale_date: '',
    opening_reading: '',
    closing_reading: '',
  })
  const [savingShopEdit, setSavingShopEdit] = useState(false)
  const [customerForm, setCustomerForm] = useState(emptyCustomer)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [showSaleForm, setShowSaleForm] = useState(false)
  const [showCustomerForm, setShowCustomerForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loadingSales, setLoadingSales] = useState(true)
  const [loadingCustomers, setLoadingCustomers] = useState(false)
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [notice, setNotice] = useState(null)

  // Independent water consumption report state
  const [consumptionSummary, setConsumptionSummary] = useState(null)
  const [consumptionPeriod, setConsumptionPeriod] = useState('daily')
  const [consumptionDate, setConsumptionDate] = useState(today())
  const [consumptionMonth, setConsumptionMonth] = useState(today().slice(0, 7))
  const [consumptionStart, setConsumptionStart] = useState(today())
  const [consumptionEnd, setConsumptionEnd] = useState(today())
  const [loadingConsumption, setLoadingConsumption] = useState(false)

  const meteredLorryConsumption = useMemo(() => {
    const opening = Number(meteredLorryForm.opening_reading)
    const closing = Number(meteredLorryForm.closing_reading)

    if (
      meteredLorryForm.opening_reading === '' ||
      meteredLorryForm.closing_reading === '' ||
      !Number.isFinite(opening) ||
      !Number.isFinite(closing) ||
      opening < 0 ||
      closing <= opening
    ) {
      return { cubicMetres: 0, litres: 0, charge: 0 }
    }

    const cubicMetres = closing - opening

    return {
      cubicMetres,
      litres: cubicMetres * 1000,
      charge: Number((cubicMetres * 100).toFixed(2)),
    }
  }, [meteredLorryForm.opening_reading, meteredLorryForm.closing_reading])

  const isOwner = user?.role === 'owner'
  const isLorry = saleForm.sale_type === 'lorry'

  const applicableLorryRate = useMemo(() => {
    const saleDate = saleForm.sale_date || today()

    return lorryRates
      .filter((rate) =>
        rate.customer_type === 'lorry' &&
        rate.is_active === true &&
        rate.effective_from <= saleDate &&
        (!rate.effective_to || rate.effective_to >= saleDate)
      )
      .sort((a, b) =>
        b.effective_from.localeCompare(a.effective_from)
      )[0] || null
  }, [lorryRates, saleForm.sale_date])

  const lorryQuantity = useMemo(() => {
    if (
      saleForm.opening_reading === '' ||
      saleForm.closing_reading === ''
    ) {
      return 0
    }

    const opening = Number(saleForm.opening_reading)
    const closing = Number(saleForm.closing_reading)
    const quantity = closing - opening

    return Number.isFinite(opening) &&
      Number.isFinite(closing) &&
      opening >= 0 &&
      closing > opening
      ? quantity
      : 0
  }, [saleForm.opening_reading, saleForm.closing_reading])

  const fixedLorryPrices = {
    5000: 500,
    10000: 1000,
  }

  const totalAmount = useMemo(() => {
    if (isLorry) {
      return Number(fixedLorryPrices[saleForm.lorry_capacity_liters] || 0)
    }

    if (!Number.isFinite(lorryQuantity) || lorryQuantity <= 0) {
      return 0
    }

    return Number((lorryQuantity * 250).toFixed(2))
  }, [isLorry, saleForm.lorry_capacity_liters, lorryQuantity])

  useEffect(() => {
    let cancelled = false

    async function loadLorryRates() {
      setLoadingLorryRates(true)

      try {
        const response = await apiRequest(
          '/water-rates?customer_type=lorry&is_active=true'
        )

        if (!cancelled) {
          setLorryRates(Array.isArray(response.data) ? response.data : [])
        }
      } catch (error) {
        if (!cancelled) {
          setLorryRates([])
          setNotice({
            type: 'error',
            message: `Could not load lorry water rates: ${error.message}`,
          })
        }
      } finally {
        if (!cancelled) {
          setLoadingLorryRates(false)
        }
      }
    }

    loadLorryRates()

    return () => {
      cancelled = true
    }
  }, [])

  const loadSales = useCallback(async () => {
    setLoadingSales(true)
    try {
      const params = new URLSearchParams()
      if (saleTypeFilter) params.set('sale_type', saleTypeFilter)
      if (paymentFilter) params.set('payment_method', paymentFilter)
      if (startDate) params.set('start_date', `${startDate}T00:00:00`)
      if (endDate) params.set('end_date', `${endDate}T23:59:59.999999`)

      const query = params.toString()
      const response = await apiRequest(
        `/water-sales${query ? `?${query}` : ''}`,
      )
      setSales(Array.isArray(response.data) ? response.data : [])
    } catch (error) {
      setNotice({ type: 'error', message: error.message })
    } finally {
      setLoadingSales(false)
    }
  }, [saleTypeFilter, paymentFilter, startDate, endDate])

  const loadCustomers = useCallback(async () => {
    setLoadingCustomers(true)
    try {
      const params = new URLSearchParams()
      if (customerStatusFilter) params.set('status', customerStatusFilter)

      const response = await apiRequest(
        `/water-customers${params.toString() ? `?${params}` : ''}`,
      )
      setCustomers(Array.isArray(response.data) ? response.data : [])
    } catch (error) {
      setNotice({ type: 'error', message: error.message })
    } finally {
      setLoadingCustomers(false)
    }
  }, [customerStatusFilter])

  const loadSummary = useCallback(async () => {
    const now = new Date()
    const toLocalDate = (date) => {
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      return `${year}-${month}-${day}`
    }

    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    let start = end

    if (summaryPeriod === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1)
    } else if (summaryPeriod === 'three_months') {
      start = new Date(now.getFullYear(), now.getMonth() - 2, 1)
    } else if (summaryPeriod === 'custom') {
      if (!customSummaryStart || !customSummaryEnd) return
      if (customSummaryStart > customSummaryEnd) {
        setNotice({
          type: 'error',
          message: 'The start date cannot be later than the end date.',
        })
        return
      }
      start = new Date(`${customSummaryStart}T00:00:00`)
      const customEnd = customSummaryEnd
      setLoadingSummary(true)
      try {
        const params = new URLSearchParams({
          start_date: customSummaryStart,
          end_date: customEnd,
        })
        const response = await apiRequest(`/water-sales/summary?${params}`)
        setSummary(response.data)
      } catch (error) {
        setSummary(null)
        setNotice({ type: 'error', message: error.message })
      } finally {
        setLoadingSummary(false)
      }
      return
    }

    const params = new URLSearchParams({
      start_date: toLocalDate(start),
      end_date: toLocalDate(end),
    })

    setLoadingSummary(true)
    try {
      const response = await apiRequest(`/water-sales/summary?${params}`)
      setSummary(response.data)
    } catch (error) {
      setSummary(null)
      setNotice({ type: 'error', message: error.message })
    } finally {
      setLoadingSummary(false)
    }
  }, [summaryPeriod, customSummaryStart, customSummaryEnd])

  // Load the independent water consumption report.
  const loadConsumptionSummary = useCallback(async () => {
    let startDate
    let endDate

    if (consumptionPeriod === 'daily') {
      startDate = consumptionDate
      endDate = consumptionDate
    } else if (consumptionPeriod === 'monthly') {
      if (!consumptionMonth) return

      const [year, month] = consumptionMonth.split('-').map(Number)
      const lastDay = new Date(year, month, 0).getDate()

      startDate = `${consumptionMonth}-01`
      endDate = `${consumptionMonth}-${String(lastDay).padStart(2, '0')}`
    } else {
      if (!consumptionStart || !consumptionEnd) return

      if (consumptionStart > consumptionEnd) {
        setNotice({
          type: 'error',
          message: 'The start date cannot be later than the end date.',
        })
        return
      }

      startDate = consumptionStart
      endDate = consumptionEnd
    }

    setLoadingConsumption(true)

    try {
      const params = new URLSearchParams({
        start_date: startDate,
        end_date: endDate,
      })

      const response = await apiRequest(
        `/water-sales/consumption-summary?${params}`
      )

      setConsumptionSummary(response.data)
    } catch (error) {
      setConsumptionSummary(null)
      setNotice({
        type: 'error',
        message: `Could not load water consumption: ${error.message}`,
      })
    } finally {
      setLoadingConsumption(false)
    }
  }, [
    consumptionPeriod,
    consumptionDate,
    consumptionMonth,
    consumptionStart,
    consumptionEnd,
  ])

  useEffect(() => {
    if (tab === 'consumption') {
      loadConsumptionSummary()
    }
  }, [tab, loadConsumptionSummary])

  useEffect(() => {
    if (!showSaleForm || saleForm.sale_type !== 'shop') return

    let cancelled = false

    async function loadLatestShopReading() {
      try {
        const response = await apiRequest('/water-sales/latest-shop-reading')
        const reading = response?.data?.closing_reading

        if (!cancelled && reading !== null && reading !== undefined) {
          setSaleForm((previous) => ({
            ...previous,
            opening_reading:
              previous.opening_reading === ''
                ? String(reading)
                : previous.opening_reading,
          }))
        }
      } catch (error) {
        if (!cancelled) {
          setNotice({
            type: 'error',
            message: `Could not load the previous shop meter reading: ${error.message}`,
          })
        }
      }
    }

    loadLatestShopReading()

    return () => {
      cancelled = true
    }
  }, [showSaleForm, saleForm.sale_type])

  useEffect(() => {
    loadSales()
  }, [loadSales])

  useEffect(() => {
    loadCustomers()
  }, [loadCustomers])

  useEffect(() => {
    loadSummary()
  }, [loadSummary])

  async function handleSaleSubmit(event) {
    event.preventDefault()
    setNotice(null)

    if (!saleForm.sale_date) {
      setNotice({
        type: 'error',
        message: 'Select the recording date.',
      })
      return
    }

    if (isLorry) {
      const opening = Number(saleForm.opening_reading)
      const closing = Number(saleForm.closing_reading)

      if (
        saleForm.opening_reading === '' ||
        saleForm.closing_reading === '' ||
        !Number.isFinite(opening) ||
        !Number.isFinite(closing) ||
        opening < 0 ||
        closing <= opening
      ) {
        setNotice({
          type: 'error',
          message: 'Enter valid meter readings. The closing reading must be greater than the opening reading.',
        })
        return
      }

      if (!['A', 'B'].includes(saleForm.lorry_sale_point)) {
        setNotice({
          type: 'error',
          message: 'Select Lorry Sale Point A or B.',
        })
        return
      }

      if (!['5000', '10000'].includes(String(saleForm.lorry_capacity_liters))) {
        setNotice({
          type: 'error',
          message: 'Select a lorry capacity of 5,000 or 10,000 litres.',
        })
        return
      }

      if (!saleForm.lorry_registration_number.trim()) {
        setNotice({
          type: 'error',
          message: 'Enter the lorry registration number for a lorry sale.',
        })
        return
      }
    } else {
      const opening = Number(saleForm.opening_reading)
      const closing = Number(saleForm.closing_reading)

      if (
        saleForm.opening_reading === '' ||
        saleForm.closing_reading === '' ||
        !Number.isFinite(opening) ||
        !Number.isFinite(closing) ||
        opening < 0 ||
        closing <= opening
      ) {
        setNotice({
          type: 'error',
          message: 'Enter valid meter readings. Closing reading must be greater than opening reading.',
        })
        return
      }
    }

    setSaving(true)
    try {
      const payload = {
        sale_type: saleForm.sale_type,
        payment_method: saleForm.payment_method,
        customer_name: saleForm.customer_name.trim() || null,
        lorry_registration_number:
          saleForm.lorry_registration_number.trim().toUpperCase() || null,
        reference_number: saleForm.reference_number.trim() || null,
        notes: saleForm.notes.trim() || null,
      }

      payload.sale_date = `${saleForm.sale_date}T00:00:00`

      if (isLorry) {
        payload.lorry_sale_point = saleForm.lorry_sale_point
        payload.opening_reading = saleForm.opening_reading
        payload.closing_reading = saleForm.closing_reading
        payload.lorry_capacity_liters = Number(saleForm.lorry_capacity_liters)
      } else {
        payload.opening_reading = saleForm.opening_reading
        payload.closing_reading = saleForm.closing_reading
      }

      const response = await apiRequest('/water-sales', {
        method: 'POST',
        body: JSON.stringify(payload),
      })

      setNotice({
        type: 'success',
        message: `${response.message} Receipt: ${response.data.sale_number}. Total: ${formatMoney(response.data.total_amount)}.`,
      })
      setSaleForm(emptySale)
      setShowSaleForm(false)
      await Promise.all([loadSales(), loadSummary()])
    } catch (error) {
      setNotice({ type: 'error', message: error.message })
    } finally {
      setSaving(false)
    }
  }

  async function handleMeteredLorrySubmit(event) {
    event.preventDefault()
    setNotice(null)

    const { opening_reading, closing_reading, lorry_sale_point, sale_date } =
      meteredLorryForm

    const opening = Number(opening_reading)
    const closing = Number(closing_reading)

    if (!sale_date) {
      setNotice({ type: 'error', message: 'Select the date of the lorry water record.' })
      return
    }

    if (!['A', 'B'].includes(lorry_sale_point)) {
      setNotice({ type: 'error', message: 'Select Point A or Point B.' })
      return
    }

    if (
      opening_reading === '' ||
      closing_reading === '' ||
      !Number.isFinite(opening) ||
      !Number.isFinite(closing) ||
      opening < 0 ||
      closing <= opening
    ) {
      setNotice({
        type: 'error',
        message: 'Enter valid meter readings. The closing reading must be greater than the opening reading.',
      })
      return
    }

    setSavingMeteredLorry(true)

    try {
      const payload = {
        sale_type: 'lorry',
        lorry_pricing_method: 'metered',
        lorry_sale_point,
        sale_date: `${sale_date}T00:00:00`,
        opening_reading,
        closing_reading,
        payment_method: meteredLorryForm.payment_method,
        reference_number: meteredLorryForm.reference_number.trim() || null,
        notes: meteredLorryForm.notes.trim() || null,
      }

      const response = await apiRequest('/water-sales', {
        method: 'POST',
        body: JSON.stringify(payload),
      })

      setNotice({
        type: 'success',
        message: `${response.message} Receipt: ${response.data.sale_number}. Consumption: ${formatQuantity(response.data.quantity)} m³. Total: ${formatMoney(response.data.total_amount)}.`,
      })

      setMeteredLorryForm({
        ...emptyMeteredLorryForm,
        sale_date: today(),
      })
      setShowMeteredLorryForm(false)
      await Promise.all([loadSales(), loadSummary()])
    } catch (error) {
      setNotice({ type: 'error', message: error.message })
    } finally {
      setSavingMeteredLorry(false)
    }
  }

  function openMeteredLorryForm() {
    setNotice(null)
    setMeteredLorryForm({
      ...emptyMeteredLorryForm,
      sale_date: today(),
    })
    setShowMeteredLorryForm(true)
  }

  function openLorryEditForm(sale) {
    setNotice(null)
    setEditingLorrySale(sale)
    setLorryEditForm({
      sale_date: sale.sale_date ? sale.sale_date.slice(0, 10) : '',
      lorry_sale_point: sale.lorry_sale_point || 'A',
    })
  }

  async function handleLorryEditSubmit(event) {
    event.preventDefault()
    setNotice(null)

    if (!editingLorrySale) return

    if (!lorryEditForm.sale_date) {
      setNotice({ type: 'error', message: 'Please select a sale date.' })
      return
    }

    if (!['A', 'B'].includes(lorryEditForm.lorry_sale_point)) {
      setNotice({ type: 'error', message: 'Please select Point A or Point B.' })
      return
    }

    setSavingLorryEdit(true)

    try {
      const response = await apiRequest(`/water-sales/${editingLorrySale.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          sale_date: `${lorryEditForm.sale_date}T00:00:00`,
          lorry_sale_point: lorryEditForm.lorry_sale_point,
        }),
      })

      setEditingLorrySale(null)
      setNotice({
        type: 'success',
        message: response.message || 'Lorry water record updated successfully.',
      })

      await Promise.all([loadSales(), loadSummary()])
    } catch (error) {
      setNotice({
        type: 'error',
        message: error.message || 'Unable to update the lorry water record.',
      })
    } finally {
      setSavingLorryEdit(false)
    }
  }

  async function deleteLorrySale(sale) {
    if (!isOwner || sale.sale_type !== 'lorry') return

    const confirmed = window.confirm(
      `Delete lorry sale ${sale.sale_number} dated ${formatDate(sale.sale_date || sale.created_at)} for ${formatMoney(sale.total_amount)}? This action cannot be undone.`,
    )
    if (!confirmed) return

    setNotice(null)
    setDeletingSaleId(sale.id)

    try {
      const response = await apiRequest(`/water-sales/${sale.id}`, {
        method: 'DELETE',
      })

      setNotice({
        type: 'success',
        message: response.message || 'Lorry water record deleted successfully.',
      })

      await Promise.all([loadSales(), loadSummary()])
    } catch (error) {
      setNotice({
        type: 'error',
        message: error.message || 'Unable to delete the lorry water record.',
      })
    } finally {
      setDeletingSaleId(null)
    }
  }

  function openShopEditForm(sale) {
    setNotice(null)
    setEditingShopSale(sale)
    setShopEditForm({
      sale_date: sale.sale_date ? sale.sale_date.slice(0, 10) : '',
      opening_reading:
        sale.opening_reading != null ? String(sale.opening_reading) : '',
      closing_reading:
        sale.closing_reading != null ? String(sale.closing_reading) : '',
    })
  }

  async function handleShopEditSubmit(event) {
    event.preventDefault()
    setNotice(null)

    if (!editingShopSale) return

    if (!shopEditForm.sale_date) {
      setNotice({ type: 'error', message: 'Please select a sale date.' })
      return
    }

    const opening = Number(shopEditForm.opening_reading)
    const closing = Number(shopEditForm.closing_reading)

    if (
      shopEditForm.opening_reading === '' ||
      shopEditForm.closing_reading === '' ||
      !Number.isFinite(opening) ||
      !Number.isFinite(closing) ||
      opening < 0 ||
      closing <= opening
    ) {
      setNotice({
        type: 'error',
        message: 'Enter valid readings. Closing reading must be greater than opening reading.',
      })
      return
    }

    setSavingShopEdit(true)

    try {
      const response = await apiRequest(`/water-sales/${editingShopSale.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          sale_date: `${shopEditForm.sale_date}T00:00:00`,
          opening_reading: shopEditForm.opening_reading,
          closing_reading: shopEditForm.closing_reading,
        }),
      })

      setEditingShopSale(null)
      setNotice({
        type: 'success',
        message: response.message || 'Jerrycan water record updated successfully.',
      })

      await Promise.all([loadSales(), loadSummary()])
    } catch (error) {
      setNotice({
        type: 'error',
        message: error.message || 'Unable to update the jerrycan water record.',
      })
    } finally {
      setSavingShopEdit(false)
    }
  }

  function openSaleForm() {
    setNotice(null)
    setSaleForm({ ...emptySale, sale_date: today() })
    setShowSaleForm(true)
  }

  function openCustomerForm(customer = null) {
    setEditingCustomer(customer)
    setCustomerForm(customer ? {
      full_name: customer.full_name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
    } : emptyCustomer)
    setNotice(null)
    setShowCustomerForm(true)
  }

  async function handleCustomerSubmit(event) {
    event.preventDefault()
    setNotice(null)
    setSaving(true)

    try {
      const payload = {
        full_name: customerForm.full_name.trim(),
        phone: customerForm.phone.trim() || null,
        email: customerForm.email.trim() || null,
        address: customerForm.address.trim() || null,
      }

      const response = await apiRequest(
        editingCustomer
          ? `/water-customers/${editingCustomer.id}`
          : '/water-customers',
        {
          method: editingCustomer ? 'PUT' : 'POST',
          body: JSON.stringify({
            ...payload,
            ...(editingCustomer ? {} : { customer_type: 'external' }),
          }),
        },
      )

      setNotice({
        type: 'success',
        message: response.message,
      })
      setCustomerForm(emptyCustomer)
      setEditingCustomer(null)
      setShowCustomerForm(false)
      await loadCustomers()
    } catch (error) {
      setNotice({ type: 'error', message: error.message })
    } finally {
      setSaving(false)
    }
  }

  async function changeCustomerStatus(customer) {
    if (!isOwner) return

    const nextStatus = customer.status === 'active' ? 'inactive' : 'active'
    const confirmed = window.confirm(
      `${nextStatus === 'inactive' ? 'Deactivate' : 'Reactivate'} ${customer.full_name}?`,
    )
    if (!confirmed) return

    setNotice(null)
    try {
      await apiRequest(`/water-customers/${customer.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      setNotice({
        type: 'success',
        message: `${customer.full_name} has been ${nextStatus === 'active' ? 'reactivated' : 'deactivated'}.`,
      })
      await loadCustomers()
    } catch (error) {
      setNotice({ type: 'error', message: error.message })
    }
  }

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return customers
    return customers.filter((customer) =>
      [customer.full_name, customer.phone, customer.email, customer.address]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term)),
    )
  }, [customers, search])

  const salesTotal = sales.reduce(
    (sum, sale) => sum + Number(sale.total_amount || 0),
    0,
  )

  const salesQuantity = sales.reduce(
    (sum, sale) => sum + Number(sale.quantity || 0),
    0,
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-blue-600">Water operations</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Water Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Record shop and lorry sales, manage home connection customers, and monitor daily water revenue.
          </p>
        </div>
        {(tab === 'sales' || tab === 'customers') && (
          <button
            type="button"
            onClick={() => {
              setNotice(null)
              if (tab === 'customers') setShowCustomerForm(true)
              else openSaleForm()
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus size={18} />
            {tab === 'customers' ? 'Add customer' : 'Record water sale'}
          </button>
        )}
        {tab === 'sales' && (
          <button
            type="button"
            onClick={openMeteredLorryForm}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-3 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50"
          >
            Record Lorry Meter Reading
          </button>
        )}
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Today's revenue"
          value={formatMoney(summary?.total_sales)}
          subtitle={
            summaryPeriod === 'today' ? 'Today'
              : summaryPeriod === 'month' ? 'This Month'
                : summaryPeriod === 'three_months' ? 'Last 3 Months'
                  : 'Custom Date Range'
          }
          icon={Banknote}
          tone="green"
        />
        <MetricCard
          title="Total water sold"
          value={`${formatQuantity(
            Number(summary?.by_type?.shop?.quantity || 0) / 1000 +
            Number(summary?.by_type?.lorry?.quantity || 0)
          )} m³`}
          subtitle="Jerrycan and lorry sales"
          icon={Droplets}
          tone="blue"
        />
        <MetricCard
          title="Jerrycan sales"
          value={formatMoney(summary?.by_type?.shop?.total_sales)}
          subtitle={`${formatQuantity(Number(summary?.by_type?.shop?.quantity || 0) / 1000)} m³ sold`}
          icon={ShoppingBag}
          tone="orange"
        />
        <MetricCard
          title="Lorry sales"
          value={formatMoney(summary?.by_type?.lorry?.total_sales)}
          subtitle={`${formatQuantity(summary?.by_type?.lorry?.quantity)} m³ sold`}
          icon={Truck}
          tone="purple"
        />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-4">
          <h2 className="font-bold text-slate-900">Water meter consumption</h2>
          <p className="mt-1 text-sm text-slate-500">
            Meter consumption for the selected period, displayed in litres and cubic metres.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Total water consumed"
            value={`${formatQuantity(Number(summary?.meter_consumption?.total_m3 || 0) * 1000)} L (${formatQuantity(summary?.meter_consumption?.total_m3)} m³)`}
            subtitle="Combined meter consumption"
            icon={Droplets}
            tone="blue"
          />
          <MetricCard
            title="Jerrycan meter"
            value={`${formatQuantity(Number(summary?.meter_consumption?.jerrycan_meter_m3 || 0) * 1000)} L (${formatQuantity(summary?.meter_consumption?.jerrycan_meter_m3)} m³)`}
            subtitle="Jerrycan meter"
            icon={ShoppingBag}
            tone="orange"
          />
          <MetricCard
            title="Lorry Point A"
            value={`${formatQuantity(Number(summary?.meter_consumption?.lorry_point_a_m3 || 0) * 1000)} L (${formatQuantity(summary?.meter_consumption?.lorry_point_a_m3)} m³)`}
            subtitle="Lorry meter A"
            icon={Truck}
            tone="purple"
          />
          <MetricCard
            title="Lorry Point B"
            value={`${formatQuantity(Number(summary?.meter_consumption?.lorry_point_b_m3 || 0) * 1000)} L (${formatQuantity(summary?.meter_consumption?.lorry_point_b_m3)} m³)`}
            subtitle="Lorry meter B"
            icon={Truck}
            tone="green"
          />
        </div>

        {Number(summary?.meter_consumption?.lorry_unassigned_m3 || 0) > 0 && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Historical lorry readings without an assigned meter point:
            {' '}
            <strong>
              {formatQuantity(Number(summary.meter_consumption.lorry_unassigned_m3) * 1000)} L
              ({formatQuantity(summary.meter_consumption.lorry_unassigned_m3)} m³)
            </strong>
            . These are included in total consumption.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-bold text-slate-900">Daily sales summary</h2>
            <p className="mt-1 text-sm text-slate-500">
              Sales totals grouped by payment method.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CalendarDays size={18} className="text-slate-400" />
            <select
              value={summaryPeriod}
              onChange={(event) => setSummaryPeriod(event.target.value)}
              className={inputClass}
              aria-label="Summary period"
            >
              <option value="today">Today</option>
              <option value="month">This Month</option>
              <option value="three_months">Last 3 Months</option>
              <option value="custom">Custom Range</option>
            </select>

            {summaryPeriod === 'custom' && (
              <>
                <input
                  type="date"
                  value={customSummaryStart}
                  onChange={(event) => setCustomSummaryStart(event.target.value)}
                  className={inputClass}
                  aria-label="Start date"
                />
                <input
                  type="date"
                  value={customSummaryEnd}
                  min={customSummaryStart}
                  onChange={(event) => setCustomSummaryEnd(event.target.value)}
                  className={inputClass}
                  aria-label="End date"
                />
              </>
            )}

            <button
              type="button"
              onClick={loadSummary}
              disabled={loadingSummary}
              className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              aria-label="Refresh summary"
            >
              <RefreshCw size={17} className={loadingSummary ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-700">Payment breakdown</h3>
            <div className="mt-3 space-y-3">
              {PAYMENT_METHODS.map((method) => {
                const amount = Number(
                  summary?.by_payment_method?.[method.value] || 0,
                )
                const total = Number(summary?.total_sales || 0)
                const width = total > 0 ? Math.min((amount / total) * 100, 100) : 0

                return (
                  <div key={method.value}>
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="text-slate-600">{method.label}</span>
                      <span className="font-semibold text-slate-800">
                        {formatMoney(amount)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-blue-500 transition-all"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 p-4">
              <p className="text-sm text-slate-500">Transactions shown</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">{sales.length}</p>
              <p className="mt-1 text-xs text-slate-400">Based on current filters</p>
            </div>
            <div className="rounded-xl border border-slate-100 p-4">
              <p className="text-sm text-slate-500">Filtered sales amount</p>
              <p className="mt-2 break-words text-xl font-bold text-slate-900">
                {formatMoney(salesTotal)}
              </p>
              <p className="mt-1 text-xs text-slate-400">Based on current filters</p>
            </div>
            <div className="rounded-xl border border-slate-100 p-4 sm:col-span-2">
              <p className="text-sm text-slate-500">Filtered quantity sold</p>
              <p className="mt-2 text-xl font-bold text-slate-900">
                {formatQuantity(salesQuantity)} units
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {[
          { id: 'sales', label: 'Sales history', icon: Banknote },
          { id: 'customers', label: 'Water customers', icon: Users },
          { id: 'consumption', label: 'Water Consumption', icon: Droplets },
          { id: 'billing', label: 'Meter Readings & Billing', icon: Droplets },
          { id: 'rates', label: 'Water Rates', icon: Droplets },
        ].map((item) => {
          const Icon = item.icon
          const active = tab === item.id

          return (
            <button
              type="button"
              key={item.id}
              onClick={() => {
                setTab(item.id)
                setNotice(null)
              }}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${active
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
            >
              <Icon size={17} />
              {item.label}
            </button>
          )
        })}
      </div>

      {tab === 'consumption' && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-bold text-slate-900">Water Consumption Report</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Monitor recorded water consumption across all distribution channels.
                </p>
              </div>
              <button
                type="button"
                onClick={loadConsumptionSummary}
                disabled={loadingConsumption}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <RefreshCw size={16} className={loadingConsumption ? 'animate-spin' : ''} />
                Refresh report
              </button>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {[
                { value: 'daily', label: 'Daily' },
                { value: 'monthly', label: 'Monthly' },
                { value: 'custom', label: 'Custom range' },
              ].map((period) => (
                <button
                  key={period.value}
                  type="button"
                  onClick={() => setConsumptionPeriod(period.value)}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    consumptionPeriod === period.value
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {period.label}
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {consumptionPeriod === 'daily' && (
                <Field label="Select date">
                  <input
                    type="date"
                    value={consumptionDate}
                    onChange={(event) => setConsumptionDate(event.target.value)}
                    className={inputClass}
                  />
                </Field>
              )}

              {consumptionPeriod === 'monthly' && (
                <Field label="Select month">
                  <input
                    type="month"
                    value={consumptionMonth}
                    onChange={(event) => setConsumptionMonth(event.target.value)}
                    className={inputClass}
                  />
                </Field>
              )}

              {consumptionPeriod === 'custom' && (
                <>
                  <Field label="Start date">
                    <input
                      type="date"
                      value={consumptionStart}
                      onChange={(event) => setConsumptionStart(event.target.value)}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="End date">
                    <input
                      type="date"
                      value={consumptionEnd}
                      onChange={(event) => setConsumptionEnd(event.target.value)}
                      className={inputClass}
                    />
                  </Field>
                </>
              )}
            </div>

            {consumptionSummary && (
              <p className="mt-4 text-xs text-slate-500">
                Report period: {consumptionSummary.start_date} to {consumptionSummary.end_date}
              </p>
            )}
          </div>

          {loadingConsumption ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
              <LoaderCircle size={20} className="animate-spin" />
              Loading consumption report...
            </div>
          ) : consumptionSummary ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <MetricCard
                  title="Main Meter"
                  value={`${formatQuantity(Number(consumptionSummary.main_meter?.consumption_litres || 0))} L`}
                  subtitle={`${formatQuantity(Number(consumptionSummary.main_meter?.consumption_m3 || 0))} m³ combined consumption`}
                  icon={Droplets}
                  tone="blue"
                />

                <MetricCard
                  title="All Recorded Consumption"
                  value={`${formatQuantity(Number(consumptionSummary.total?.consumption_litres || 0))} L`}
                  subtitle={`${formatQuantity(Number(consumptionSummary.total?.consumption_m3 || 0))} m³ including unassigned and unclassified readings`}
                  icon={Droplets}
                  tone="green"
                />
              </div>

              <div>
                <div className="mb-3">
                  <h3 className="font-bold text-slate-900">Consumption by source</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Recorded meter and water-sale readings.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {[
                    { key: 'lorry_point_a', title: 'Lorry Point A', icon: Truck, tone: 'purple' },
                    { key: 'lorry_point_b', title: 'Lorry Point B', icon: Truck, tone: 'purple' },
                    { key: 'unassigned_lorry', title: 'Unassigned Lorry', icon: Truck, tone: 'orange' },
                    { key: 'jerrican_meter', title: 'Jerrican Meter', icon: ShoppingBag, tone: 'orange' },
                    { key: 'home_connections', title: 'Home Connections', icon: Users, tone: 'green' },
                    { key: 'rental_water', title: 'Rental Water', icon: Droplets, tone: 'blue' },
                    { key: 'unclassified_meter', title: 'Unclassified Meter', icon: AlertCircle, tone: 'orange' },
                  ].map((item) => {
                    const channel = consumptionSummary.channels?.[item.key] || {}
                    return (
                      <MetricCard
                        key={item.key}
                        title={item.title}
                        value={`${formatQuantity(Number(channel.consumption_litres || 0))} L`}
                        subtitle={`${formatQuantity(Number(channel.consumption_m3 || 0))} m³ · ${channel.records || 0} records`}
                        icon={item.icon}
                        tone={item.tone}
                      />
                    )
                  })}

                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm text-slate-500">Hose / Flow Rate</p>
                        <p className="mt-2 text-xl font-bold text-slate-700">Not recorded</p>
                        <p className="mt-1 text-xs text-slate-500">
                          No hose-flow readings are currently available.
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-200 p-3 text-slate-600">
                        <Droplets size={21} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <Droplets size={30} className="mx-auto text-slate-300" />
              <h3 className="mt-3 font-semibold text-slate-800">No consumption report loaded</h3>
              <p className="mt-1 text-sm text-slate-500">
                Select a reporting period and refresh the report.
              </p>
            </div>
          )}
        </section>
      )}

      {tab === 'sales' ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <div className="flex flex-col gap-4">
              <div>
                <h2 className="font-bold text-slate-900">Water sales history</h2>
                <p className="mt-1 text-sm text-slate-500">
                  View shop and lorry sales recorded by your team.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Field label="Sale type">
                  <select
                    value={saleTypeFilter}
                    onChange={(event) => setSaleTypeFilter(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">All types</option>
                    <option value="shop">Jerican sale</option>
                    <option value="lorry">Lorry sale</option>
                  </select>
                </Field>
                <Field label="Payment method">
                  <select
                    value={paymentFilter}
                    onChange={(event) => setPaymentFilter(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">All methods</option>
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method.value} value={method.value}>
                        {method.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="From date">
                  <input
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(event) => setStartDate(event.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Field label="To date">
                  <input
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(event) => setEndDate(event.target.value)}
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-500">
                  {sales.length} transaction{sales.length === 1 ? '' : 's'} found
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSaleTypeFilter('')
                    setPaymentFilter('')
                    setStartDate('')
                    setEndDate('')
                  }}
                  className="text-sm font-semibold text-blue-600 hover:text-blue-800"
                >
                  Clear filters
                </button>
              </div>
            </div>
          </div>

          {loadingSales ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <LoaderCircle size={18} className="animate-spin" />
              Loading sales...
            </div>
          ) : sales.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Droplets size={23} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-800">No sales found</h3>
              <p className="mt-1 text-sm text-slate-500">
                Record a water sale or change your filters.
              </p>
              <button
                type="button"
                onClick={openSaleForm}
                className="mt-4 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Record first sale
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Receipt</th>
                    <th className="px-5 py-4 font-semibold">Date</th>
                    <th className="px-5 py-4 font-semibold">Type / customer</th>
                    <th className="px-5 py-4 font-semibold">Quantity</th>
                    <th className="px-5 py-4 font-semibold">Unit price</th>
                    <th className="px-5 py-4 font-semibold">Payment</th>
                    <th className="px-5 py-4 text-right font-semibold">Total</th>
                    <th className="px-5 py-4 text-center font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sales.map((sale) => (
                    <tr key={sale.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <span className="font-semibold text-blue-700">
                          {sale.sale_number}
                        </span>
                        {sale.reference_number && (
                          <p className="mt-1 text-xs text-slate-400">
                            Ref: {sale.reference_number}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(sale.sale_date || sale.created_at)}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${sale.sale_type === 'lorry'
                              ? 'bg-violet-50 text-violet-700'
                              : 'bg-orange-50 text-orange-700'
                            }`}
                        >
                          {sale.sale_type === 'lorry' ? 'Lorry' : 'Jerrycan'}
                        </span>
                        <p className="mt-1.5 font-medium text-slate-800">
                          {sale.customer_name || 'Walk-in customer'}
                        </p>
                        {sale.sale_type === 'lorry' && (
                          <p className="mt-1 text-xs font-semibold text-violet-700">
                            {sale.lorry_sale_point
                              ? `Meter Point ${sale.lorry_sale_point}`
                              : 'Meter point not assigned'}
                          </p>
                        )}
                        {sale.lorry_registration_number && (
                          <p className="mt-1 text-xs text-slate-500">
                            {sale.lorry_registration_number}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-slate-700">
                        <span className="font-semibold">
                          {formatQuantity(
                            Number(sale.quantity || 0) *
                              (sale.sale_type === 'lorry' ? 1000 : 1)
                          )} L
                        </span>
                        {sale.opening_reading != null &&
                          sale.closing_reading != null && (
                            <p className="mt-1 whitespace-nowrap text-xs text-slate-500">
                              Opening: {formatQuantity(sale.opening_reading)} m³
                            </p>
                          )}
                        {sale.opening_reading != null &&
                          sale.closing_reading != null && (
                            <p className="mt-1 whitespace-nowrap text-xs text-slate-500">
                              Closing: {formatQuantity(sale.closing_reading)} m³
                            </p>
                          )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatMoney(sale.unit_price)}
                        {sale.sale_type === 'lorry' && (
                          <p className="mt-1 text-xs text-slate-400">
                            Configured rate
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 capitalize text-slate-600">
                        {sale.payment_method === 'mpesa'
                          ? 'M-Pesa'
                          : sale.payment_method}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right font-semibold text-slate-900">
                        {formatMoney(sale.total_amount)}
                      </td>
                      <td className="px-5 py-4 text-center">
                        {sale.sale_type === 'lorry' && (
                          <button
                            type="button"
                            onClick={() => openLorryEditForm(sale)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil size={14} />
                            Edit
                          </button>
                        )}
                        {sale.sale_type === 'lorry' && isOwner && (
                          <button
                            type="button"
                            onClick={() => deleteLorrySale(sale)}
                            disabled={deletingSaleId === sale.id}
                            className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            {deletingSaleId === sale.id ? 'Deleting...' : 'Delete'}
                          </button>
                        )}
                        {sale.sale_type === 'shop' && (
                          <button
                            type="button"
                            onClick={() => openShopEditForm(sale)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil size={14} />
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end border-t border-slate-100 p-4">
            <button
              type="button"
              onClick={loadSales}
              disabled={loadingSales}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loadingSales ? 'animate-spin' : ''} />
              Refresh sales
            </button>
          </div>
        </section>
      ) : tab === 'customers' ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:p-5">
            <div>
              <h2 className="font-bold text-slate-900">Home Connection Customers</h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage customers who receive water through home connections.
              </p>
            </div>
            <Field label="Customer status">
              <select
                value={customerStatusFilter}
                onChange={(event) => setCustomerStatusFilter(event.target.value)}
                className={inputClass}
              >
                <option value="active">Active customers</option>
                <option value="inactive">Inactive customers</option>
              </select>
            </Field>
          </div>

          <div className="border-b border-slate-100 p-4">
            <div className="relative max-w-md">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, phone, email or address..."
                className={`${inputClass} pl-10`}
              />
            </div>
          </div>

          {loadingCustomers ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <LoaderCircle size={18} className="animate-spin" />
              Loading customers...
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-12 text-center">
              <Users size={28} className="mx-auto text-slate-300" />
              <h3 className="mt-3 font-semibold text-slate-800">No customers found</h3>
              <p className="mt-1 text-sm text-slate-500">
                Register a home connection customer to get started.
              </p>
              <button
                type="button"
                onClick={() => openCustomerForm()}
                className="mt-4 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Add customer
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredCustomers.map((customer) => (
                <article
                  key={customer.id}
                  className="rounded-xl border border-slate-200 p-4 transition hover:border-blue-200 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                        <Users size={19} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-slate-900">
                          {customer.full_name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Customer #{customer.id}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${customer.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                        }`}
                    >
                      {customer.status}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-slate-600">
                    <p>{customer.phone || 'No phone provided'}</p>
                    <p className="break-all">{customer.email || 'No email provided'}</p>
                    <p>{customer.address || 'No address provided'}</p>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openCustomerForm(customer)}
                      className="flex-1 rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      Edit
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => changeCustomerStatus(customer)}
                        className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        {customer.status === 'active' ? 'Deactivate' : 'Reactivate'}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="flex justify-end border-t border-slate-100 p-4">
            <button
              type="button"
              onClick={loadCustomers}
              disabled={loadingCustomers}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loadingCustomers ? 'animate-spin' : ''} />
              Refresh customers
            </button>
          </div>
        </section>
      ) : null}
      {tab === 'billing' && <WaterMeterBilling user={user} />}
      {tab === 'rates' && <WaterRates user={user} />}
      {showSaleForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 pt-6 backdrop-blur-sm sm:p-6 sm:pt-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sale-dialog-title"
            className="my-0 mb-6 w-full max-w-2xl shrink-0 rounded-2xl bg-white shadow-2xl sm:mb-6"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2 id="sale-dialog-title" className="text-lg font-bold text-slate-900">
                  Record water sale
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter the quantity sold and payment details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSaleForm(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close sale form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaleSubmit} className="space-y-5 p-5">
              <Field label="Sale type" required>
                <select
                  value={saleForm.sale_type}
                  onChange={(event) =>
                    setSaleForm((previous) => ({
                      ...previous,
                      sale_type: event.target.value,
                      opening_reading: '',
                      closing_reading: '',
                      lorry_registration_number:
                        event.target.value === 'lorry'
                          ? previous.lorry_registration_number
                          : '',
                      lorry_sale_point:
                        event.target.value === 'lorry'
                          ? previous.lorry_sale_point
                          : '',
                    }))
                  }
                  className={inputClass}
                  required
                >
                  <option value="shop">Jerican sale</option>
                  <option value="lorry">Lorry sale</option>
                </select>
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  label={isLorry ? "Sale date" : "Recording date"}
                  required
                >
                  <input
                    type="date"
                    value={saleForm.sale_date || ''}
                    onChange={(event) =>
                      setSaleForm((previous) => ({
                        ...previous,
                        sale_date: event.target.value,
                      }))
                    }
                    className={inputClass}
                    required
                  />
                </Field>

                <Field label="Customer name" hint="Optional for walk-in sales">
                  <input
                    value={saleForm.customer_name}
                    onChange={(event) =>
                      setSaleForm((previous) => ({
                        ...previous,
                        customer_name: event.target.value,
                      }))
                    }
                    className={inputClass}
                    placeholder="Customer or business name"
                  />
                </Field>

                {isLorry && (
                  <Field label="Lorry sale point" required>
                    <select
                      value={saleForm.lorry_sale_point}
                      onChange={(event) =>
                        setSaleForm((previous) => ({
                          ...previous,
                          lorry_sale_point: event.target.value,
                        }))
                      }
                      className={inputClass}
                      required
                    >
                      <option value="">Select lorry sale point</option>
                      <option value="A">Lorry Sale Point A</option>
                      <option value="B">Lorry Sale Point B</option>
                    </select>
                  </Field>
                )}

                {isLorry && (
                  <Field label="Lorry registration number" required>
                    <input
                      value={saleForm.lorry_registration_number}
                      onChange={(event) =>
                        setSaleForm((previous) => ({
                          ...previous,
                          lorry_registration_number: event.target.value.toUpperCase(),
                        }))
                      }
                      className={inputClass}
                      maxLength={30}
                      placeholder="e.g. KDA 123A"
                      required
                    />
                  </Field>
                )}

                {isLorry ? (
                  <>
                    <Field label="Opening meter reading" required>
                      <input
                        type="number"
                        min="0"
                        step="0.001"
                        value={saleForm.opening_reading}
                        onChange={(event) =>
                          setSaleForm((previous) => ({
                            ...previous,
                            opening_reading: event.target.value,
                          }))
                        }
                        className={inputClass}
                        placeholder="Enter opening reading"
                        required
                      />
                    </Field>

                    <Field label="Closing meter reading" required>
                      <input
                        type="number"
                        min="0"
                        step="0.001"
                        value={saleForm.closing_reading}
                        onChange={(event) =>
                          setSaleForm((previous) => ({
                            ...previous,
                            closing_reading: event.target.value,
                          }))
                        }
                        className={inputClass}
                        placeholder="Enter closing reading"
                        required
                      />
                    </Field>

                    <Field label="Calculated quantity (units)">
                      <input
                        type="text"
                        value={lorryQuantity ? lorryQuantity.toFixed(3) : '0'}
                        className={`${inputClass} bg-slate-50`}
                        readOnly
                      />
                    </Field>

                    <Field label="Lorry capacity and fixed price" required>
                      <select
                        value={saleForm.lorry_capacity_liters}
                        onChange={(event) =>
                          setSaleForm((previous) => ({
                            ...previous,
                            lorry_capacity_liters: event.target.value,
                          }))
                        }
                        className={inputClass}
                        required
                      >
                        <option value="">Select lorry capacity</option>
                        <option value="5000">5,000 litres — KSh 500</option>
                        <option value="10000">10,000 litres — KSh 1,000</option>
                      </select>
                    </Field>
                  </>
                ) : (
                  <>
                    <Field label="Opening meter reading (m³)" required>
                      <input
                        type="number"
                        min="0"
                        step="0.001"
                        value={saleForm.opening_reading}
                        onChange={(event) =>
                          setSaleForm((previous) => ({
                            ...previous,
                            opening_reading: event.target.value,
                          }))
                        }
                        className={inputClass}
                        placeholder="Enter opening reading"
                        required
                      />
                    </Field>

                    <Field label="Closing meter reading (m³)" required>
                      <input
                        type="number"
                        min="0"
                        step="0.001"
                        value={saleForm.closing_reading}
                        onChange={(event) =>
                          setSaleForm((previous) => ({
                            ...previous,
                            closing_reading: event.target.value,
                          }))
                        }
                        className={inputClass}
                        placeholder="Enter closing reading"
                        required
                      />
                    </Field>

                    <Field label="Meter consumption (m³)">
                      <input
                        value={lorryQuantity.toFixed(3)}
                        className={`${inputClass} bg-slate-50`}
                        readOnly
                      />
                    </Field>

                    <Field label="Meter consumption (litres)">
                      <input
                        value={(lorryQuantity * 1000).toFixed(0)}
                        className={`${inputClass} bg-slate-50`}
                        readOnly
                      />
                    </Field>

                    <Field label="Shop water rate">
                      <input
                        value="KSh 250.00 per m³"
                        className={`${inputClass} bg-slate-50`}
                        readOnly
                      />
                    </Field>
                  </>
                )}

                <Field label="Payment method" required>
                  <select
                    value={saleForm.payment_method}
                    onChange={(event) =>
                      setSaleForm((previous) => ({
                        ...previous,
                        payment_method: event.target.value,
                      }))
                    }
                    className={inputClass}
                    required
                  >
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method.value} value={method.value}>
                        {method.label}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Payment reference" hint="Optional transaction reference">
                  <input
                    value={saleForm.reference_number}
                    onChange={(event) =>
                      setSaleForm((previous) => ({
                        ...previous,
                        reference_number: event.target.value,
                      }))
                    }
                    className={inputClass}
                    placeholder="e.g. M-Pesa code"
                  />
                </Field>
              </div>

              <Field label="Notes">
                <textarea
                  rows={2}
                  value={saleForm.notes}
                  onChange={(event) =>
                    setSaleForm((previous) => ({
                      ...previous,
                      notes: event.target.value,
                    }))
                  }
                  className={inputClass}
                  placeholder="Optional notes about this sale"
                />
              </Field>

              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                <p className="text-sm text-blue-700">Calculated total</p>
                <p className="mt-1 text-2xl font-bold text-blue-900">
                  {formatMoney(totalAmount)}
                </p>
                <p className="mt-1 text-xs text-blue-700">
                  {isLorry
                    ? 'Meter readings are recorded for reference. The charge is fixed by the selected lorry capacity.'
                    : 'Meter consumption (m³) × KSh 250 per m³.'}
                </p>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowSaleForm(false)}
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    totalAmount <= 0 ||
                    (isLorry && !['5000', '10000'].includes(String(saleForm.lorry_capacity_liters)))
                  }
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

      {showMeteredLorryForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm sm:items-start sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="metered-lorry-dialog-title"
            className="my-4 w-full max-w-2xl rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2 id="metered-lorry-dialog-title" className="text-lg font-bold text-slate-900">
                  Record Lorry Water Meter Reading
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Record consumption and calculate the charge from the meter readings.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMeteredLorryForm(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close lorry meter reading form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleMeteredLorrySubmit} className="space-y-5 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Recording date" required>
                  <input
                    type="date"
                    required
                    value={meteredLorryForm.sale_date}
                    onChange={(event) => setMeteredLorryForm((current) => ({
                      ...current,
                      sale_date: event.target.value,
                    }))}
                    className={inputClass}
                  />
                </Field>

                <Field label="Water point" required>
                  <select
                    required
                    value={meteredLorryForm.lorry_sale_point}
                    onChange={(event) => setMeteredLorryForm((current) => ({
                      ...current,
                      lorry_sale_point: event.target.value,
                    }))}
                    className={inputClass}
                  >
                    <option value="">Select water point</option>
                    <option value="A">Point A</option>
                    <option value="B">Point B</option>
                  </select>
                </Field>

                <Field label="Opening meter reading (m³)" required>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.001"
                    inputMode="decimal"
                    placeholder="e.g. 12.500"
                    value={meteredLorryForm.opening_reading}
                    onChange={(event) => setMeteredLorryForm((current) => ({
                      ...current,
                      opening_reading: event.target.value,
                    }))}
                    className={inputClass}
                  />
                </Field>

                <Field label="Closing meter reading (m³)" required>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.001"
                    inputMode="decimal"
                    placeholder="e.g. 17.500"
                    value={meteredLorryForm.closing_reading}
                    onChange={(event) => setMeteredLorryForm((current) => ({
                      ...current,
                      closing_reading: event.target.value,
                    }))}
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-semibold text-slate-800">Calculated consumption</h3>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500">Cubic metres</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">
                      {formatQuantity(meteredLorryConsumption.cubicMetres)} m³
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Litres</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">
                      {formatQuantity(meteredLorryConsumption.litres)} L
                    </p>
                  </div>
                </div>
                {meteredLorryForm.opening_reading !== '' &&
                  meteredLorryForm.closing_reading !== '' &&
                  Number(meteredLorryForm.closing_reading) <= Number(meteredLorryForm.opening_reading) && (
                    <p className="mt-3 text-xs text-red-600">
                      The closing reading must be greater than the opening reading.
                    </p>
                  )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Payment method" required>
                  <select
                    required
                    value={meteredLorryForm.payment_method}
                    onChange={(event) => setMeteredLorryForm((current) => ({
                      ...current,
                      payment_method: event.target.value,
                    }))}
                    className={inputClass}
                  >
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method.value} value={method.value}>
                        {method.label}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Payment reference" hint="Optional; for example, an M-Pesa transaction code.">
                  <input
                    type="text"
                    value={meteredLorryForm.reference_number}
                    onChange={(event) => setMeteredLorryForm((current) => ({
                      ...current,
                      reference_number: event.target.value,
                    }))}
                    className={inputClass}
                    placeholder="Enter payment reference"
                  />
                </Field>
              </div>

              <Field label="Notes" hint="Optional">
                <textarea
                  rows={2}
                  value={meteredLorryForm.notes}
                  onChange={(event) => setMeteredLorryForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))}
                  className={inputClass}
                  placeholder="Additional information"
                />
              </Field>

              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-blue-900">Total lorry water charge</p>
                    <p className="mt-1 text-xs text-blue-700">
                      KSh 100 per m³ (KSh 0.10 per litre)
                    </p>
                  </div>
                  <p className="text-xl font-bold text-blue-900">
                    {formatMoney(meteredLorryConsumption.charge)}
                  </p>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowMeteredLorryForm(false)}
                  disabled={savingMeteredLorry}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMeteredLorry || meteredLorryConsumption.cubicMetres <= 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingMeteredLorry && <LoaderCircle size={17} className="animate-spin" />}
                  {savingMeteredLorry ? 'Saving...' : 'Save Lorry Water Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingLorrySale && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm sm:items-center sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lorry-edit-dialog-title"
            className="my-4 w-full max-w-lg rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2 id="lorry-edit-dialog-title" className="font-bold text-slate-900">
                  Edit Lorry Water Record
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Update the sale date and water point.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLorrySale(null)}
                disabled={savingLorryEdit}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleLorryEditSubmit} className="space-y-5 p-5">
              <Field label="Sale Date">
                <input
                  type="date"
                  required
                  value={lorryEditForm.sale_date}
                  onChange={(event) =>
                    setLorryEditForm((previous) => ({
                      ...previous,
                      sale_date: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>

              <Field label="Water Sale Point">
                <select
                  required
                  value={lorryEditForm.lorry_sale_point}
                  onChange={(event) =>
                    setLorryEditForm((previous) => ({
                      ...previous,
                      lorry_sale_point: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="A">Point A</option>
                  <option value="B">Point B</option>
                </select>
              </Field>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingLorrySale(null)}
                  disabled={savingLorryEdit}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLorryEdit}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingLorryEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingShopSale && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm sm:items-center sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="shop-edit-dialog-title"
            className="my-4 w-full max-w-lg rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2 id="shop-edit-dialog-title" className="font-bold text-slate-900">
                  Edit Jerrycan Water Record
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Update the sale date and meter readings. Quantity and total will be recalculated.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingShopSale(null)}
                disabled={savingShopEdit}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleShopEditSubmit} className="space-y-5 p-5">
              <Field label="Sale Date">
                <input
                  type="date"
                  required
                  value={shopEditForm.sale_date}
                  onChange={(event) =>
                    setShopEditForm((previous) => ({
                      ...previous,
                      sale_date: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>

              <Field label="Opening Meter Reading (m³)">
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={shopEditForm.opening_reading}
                  onChange={(event) =>
                    setShopEditForm((previous) => ({
                      ...previous,
                      opening_reading: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>

              <Field label="Closing Meter Reading (m³)">
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={shopEditForm.closing_reading}
                  onChange={(event) =>
                    setShopEditForm((previous) => ({
                      ...previous,
                      closing_reading: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>

              <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                Quantity and total amount will be calculated automatically using the existing rate.
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingShopSale(null)}
                  disabled={savingShopEdit}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingShopEdit}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingShopEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCustomerForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm sm:items-center sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-dialog-title"
            className="my-4 w-full max-w-xl rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2 id="customer-dialog-title" className="text-lg font-bold text-slate-900">
                  {editingCustomer ? 'Edit Home Connection Customer' : 'Register Home Connection Customer'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {editingCustomer ? 'Update the home connection customer details.' : 'Add a home connection customer who receives water.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setShowCustomerForm(false); setEditingCustomer(null); setCustomerForm(emptyCustomer); }}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close customer form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCustomerSubmit} className="space-y-4 p-5">
              <Field label="Full name" required>
                <input
                  value={customerForm.full_name}
                  onChange={(event) =>
                    setCustomerForm((previous) => ({
                      ...previous,
                      full_name: event.target.value,
                    }))
                  }
                  className={inputClass}
                  placeholder="Enter full name"
                  required
                  maxLength={150}
                />
              </Field>

              <Field label="Phone number">
                <input
                  type="tel"
                  value={customerForm.phone}
                  onChange={(event) =>
                    setCustomerForm((previous) => ({
                      ...previous,
                      phone: event.target.value,
                    }))
                  }
                  className={inputClass}
                  placeholder="e.g. 07XX XXX XXX"
                />
              </Field>

              <Field label="Email address">
                <input
                  type="email"
                  value={customerForm.email}
                  onChange={(event) =>
                    setCustomerForm((previous) => ({
                      ...previous,
                      email: event.target.value,
                    }))
                  }
                  className={inputClass}
                  placeholder="customer@example.com"
                />
              </Field>

              <Field label="Delivery or contact address">
                <textarea
                  rows={2}
                  value={customerForm.address}
                  onChange={(event) =>
                    setCustomerForm((previous) => ({
                      ...previous,
                      address: event.target.value,
                    }))
                  }
                  className={inputClass}
                  placeholder="Enter address"
                />
              </Field>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => { setShowCustomerForm(false); setEditingCustomer(null); setCustomerForm(emptyCustomer); }}
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !customerForm.full_name.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <LoaderCircle size={17} className="animate-spin" />}
                  {saving ? 'Saving customer...' : editingCustomer ? 'Save Changes' : 'Register Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

