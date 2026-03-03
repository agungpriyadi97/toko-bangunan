import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import type { RoundingStep } from "@/types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Format currency to Indonesian Rupiah
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

// Alias for formatCurrency
export function formatRupiah(amount: number): string {
  return formatCurrency(amount)
}

// Format number with thousand separators
export function formatNumber(num: number, decimals: number = 0): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num)
}

// Format date to Indonesian locale
export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

// Format datetime to Indonesian locale
export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

// Format time only
export function formatTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

// Generate transaction number
export function generateTransactionNo(prefix: string = 'TRX'): string {
  const now = new Date()
  const year = now.getFullYear().toString().slice(-2)
  const month = (now.getMonth() + 1).toString().padStart(2, '0')
  const day = now.getDate().toString().padStart(2, '0')
  const random = Math.random().toString(36).substring(2, 8).toUpperCase()
  return `${prefix}${year}${month}${day}${random}`
}

// Generate unique ID
export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`
}

// Round amount based on rounding step
export function roundAmount(amount: number, step: RoundingStep): number {
  if (step === 'none') return amount
  const stepValue = parseInt(step)
  return Math.round(amount / stepValue) * stepValue
}

// Calculate rounding difference
export function calculateRounding(amount: number, step: RoundingStep): number {
  if (step === 'none') return 0
  const rounded = roundAmount(amount, step)
  return rounded - amount
}

// Simple hash for PIN (for demo purposes, use bcrypt in production)
export async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(pin + 'salt_for_demo_purposes_only')
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

// Verify PIN
export async function verifyPin(pin: string, hash: string): Promise<boolean> {
  const computedHash = await hashPin(pin)
  return computedHash === hash
}

// Validate price against guardrails
export function validatePrice(
  finalPrice: number,
  listPrice: number,
  minPricePerSell?: number | null,
  minMarginPercent?: number | null
): { valid: boolean; reason?: string } {
  // Check minimum price guardrail
  if (minPricePerSell !== null && minPricePerSell !== undefined && finalPrice < minPricePerSell) {
    return { 
      valid: false, 
      reason: `Harga di bawah minimum (${formatCurrency(minPricePerSell)})` 
    }
  }

  // Check minimum margin guardrail
  if (minMarginPercent !== null && minMarginPercent !== undefined && listPrice > 0) {
    const margin = ((finalPrice - listPrice) / listPrice) * 100
    // For now, we assume listPrice is the cost price for margin calculation
    // In real scenario, you would have a separate cost price field
    if (margin < -minMarginPercent) {
      return { 
        valid: false, 
        reason: `Margin di bawah minimum (${minMarginPercent}%)` 
      }
    }
  }

  return { valid: true }
}

// Calculate subtotal with discount
export function calculateSubtotal(
  quantity: number,
  unitPrice: number,
  discountPercent: number = 0
): number {
  const subtotal = quantity * unitPrice
  const discount = subtotal * (discountPercent / 100)
  return subtotal - discount
}

// Parse search query for filtering
export function parseSearchQuery(query: string): {
  terms: string[]
  hasExactMatch: boolean
} {
  const exactMatchRegex = /"([^"]+)"/g
  const exactMatches = query.match(exactMatchRegex) || []
  const cleanQuery = query.replace(exactMatchRegex, ' ').trim()
  const terms = [
    ...exactMatches.map(m => m.replace(/"/g, '')),
    ...cleanQuery.split(/\s+/).filter(Boolean)
  ]
  
  return {
    terms,
    hasExactMatch: exactMatches.length > 0
  }
}

// Debounce function
export function debounce<T extends (...args: Parameters<T>) => ReturnType<T>>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null
  
  return (...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId)
    }
    timeoutId = setTimeout(() => func(...args), wait)
  }
}

// Truncate string
export function truncate(str: string, length: number): string {
  if (str.length <= length) return str
  return str.slice(0, length) + '...'
}

// Get status color class
export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    paid: 'bg-green-100 text-green-800',
    partial: 'bg-yellow-100 text-yellow-800',
    credit: 'bg-red-100 text-red-800',
    draft: 'bg-gray-100 text-gray-800',
    sent: 'bg-blue-100 text-blue-800',
    approved: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
    converted: 'bg-purple-100 text-purple-800',
    in: 'bg-green-100 text-green-800',
    out: 'bg-red-100 text-red-800',
    adjustment: 'bg-yellow-100 text-yellow-800',
    sale: 'bg-blue-100 text-blue-800',
  }
  return colors[status] || 'bg-gray-100 text-gray-800'
}

// Get status label
export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    paid: 'Lunas',
    partial: 'Sebagian',
    credit: 'Piutang',
    draft: 'Draft',
    sent: 'Terkirim',
    approved: 'Disetujui',
    rejected: 'Ditolak',
    converted: 'Terkonversi',
    in: 'Masuk',
    out: 'Keluar',
    adjustment: 'Penyesuaian',
    sale: 'Penjualan',
    admin: 'Administrator',
    cashier: 'Kasir',
  }
  return labels[status] || status
}

// Sleep function for delays
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Check if date is today
export function isToday(date: Date | string): boolean {
  const d = typeof date === 'string' ? new Date(date) : date
  const today = new Date()
  return d.toDateString() === today.toDateString()
}

// Get start and end of day
export function getStartOfDay(date: Date = new Date()): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

export function getEndOfDay(date: Date = new Date()): Date {
  const d = new Date(date)
  d.setHours(23, 59, 59, 999)
  return d
}

// Get start and end of month
export function getStartOfMonth(date: Date = new Date()): Date {
  const d = new Date(date)
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  return d
}

export function getEndOfMonth(date: Date = new Date()): Date {
  const d = new Date(date)
  d.setMonth(d.getMonth() + 1)
  d.setDate(0)
  d.setHours(23, 59, 59, 999)
  return d
}

// Calculate percentage
export function calculatePercentage(value: number, total: number): number {
  if (total === 0) return 0
  return Math.round((value / total) * 100)
}

// Clamp number between min and max
export function clamp(num: number, min: number, max: number): number {
  return Math.min(Math.max(num, min), max)
}

// Format file size
export function formatFileSize(bytes: number): string {
  const sizes = ['B', 'KB', 'MB', 'GB']
  if (bytes === 0) return '0 B'
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
}

// Generate CSV content
export function generateCsv(
  headers: string[],
  rows: (string | number | null | undefined)[][]
): string {
  const headerLine = headers.map(h => `"${h}"`).join(',')
  const dataLines = rows.map(row => 
    row.map(cell => {
      if (cell === null || cell === undefined) return ''
      if (typeof cell === 'string' && cell.includes(',')) {
        return `"${cell.replace(/"/g, '""')}"`
      }
      return String(cell)
    }).join(',')
  )
  return [headerLine, ...dataLines].join('\n')
}
