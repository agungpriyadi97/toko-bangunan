// Default units for material store
export const DEFAULT_UNITS = [
  { name: 'pcs', description: 'Pieces', isBase: true },
  { name: 'kg', description: 'Kilogram', isBase: true },
  { name: 'sak', description: 'Sak/Karung', isBase: true },
  { name: 'm', description: 'Meter', isBase: true },
  { name: 'm2', description: 'Meter Persegi', isBase: true },
  { name: 'm3', description: 'Meter Kubik', isBase: true },
  { name: 'liter', description: 'Liter', isBase: true },
  { name: 'roll', description: 'Roll/Gulung', isBase: true },
  { name: 'box', description: 'Box/Dus', isBase: false },
  { name: 'batang', description: 'Batang', isBase: true },
  { name: 'lembar', description: 'Lembar', isBase: true },
  { name: 'set', description: 'Set', isBase: false },
  { name: 'rit', description: 'Rit (Trip)', isBase: false },
  { name: 'dus', description: 'Dus', isBase: false },
] as const;

// Default categories for material store
export const DEFAULT_CATEGORIES = [
  { name: 'Semen', description: 'Berbagai jenis semen', sortOrder: 1 },
  { name: 'Pasir & Kerikil', description: 'Pasir, kerikil, dan agregat', sortOrder: 2 },
  { name: 'Bata & Batako', description: 'Bata merah, batako, hebel', sortOrder: 3 },
  { name: 'Besi & Baja', description: 'Besi beton, baja ringan', sortOrder: 4 },
  { name: 'Kayu', description: 'Kayu bangunan', sortOrder: 5 },
  { name: 'Cat', description: 'Cat tembok, kayu, besi', sortOrder: 6 },
  { name: 'Pipa', description: 'Pipa PVC, besi, galvanis', sortOrder: 7 },
  { name: 'Sanitasi', description: 'Kloset, wastafel, kran', sortOrder: 8 },
  { name: 'Listrik', description: 'Kabel, saklar, stop kontak', sortOrder: 9 },
  { name: 'Atap', description: 'Genteng, seng, spandek', sortOrder: 10 },
  { name: 'Kaca', description: 'Kaca bening, opaque', sortOrder: 11 },
  { name: 'Paku & Baut', description: 'Paku, baut, sekrup', sortOrder: 12 },
  { name: 'Gembok & Kunci', description: 'Gembok, kunci, engsel', sortOrder: 13 },
  { name: 'Alat Bangunan', description: 'Alat-alat bangunan', sortOrder: 14 },
  { name: 'Keramik', description: 'Keramik lantai, dinding', sortOrder: 15 },
  { name: 'Lain-lain', description: 'Produk lainnya', sortOrder: 16 },
] as const;

// Default service items
export const DEFAULT_SERVICE_ITEMS = [
  { code: 'ONGKIR', name: 'Ongkos Kirim', description: 'Biaya pengiriman', unitName: 'rit', basePrice: 50000, minPrice: 25000 },
  { code: 'RIT_PICKUP', name: 'Rit Pickup', description: 'Antar dengan pickup', unitName: 'rit', basePrice: 75000, minPrice: 50000 },
  { code: 'RIT_TRUK', name: 'Rit Truk', description: 'Antar dengan truk', unitName: 'rit', basePrice: 150000, minPrice: 100000 },
  { code: 'BONGKAR', name: 'Bongkar Muat', description: 'Jasa bongkar muat', unitName: 'rit', basePrice: 50000, minPrice: 25000 },
] as const;

// Rounding options
export const ROUNDING_OPTIONS = [
  { value: 'none', label: 'Tanpa Pembulatan' },
  { value: '100', label: 'Pembulatan 100' },
  { value: '500', label: 'Pembulatan 500' },
  { value: '1000', label: 'Pembulatan 1000' },
] as const;

// Payment methods
export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Tunai' },
  { value: 'transfer', label: 'Transfer' },
] as const;

// Transaction status
export const TRANSACTION_STATUS = [
  { value: 'paid', label: 'Lunas', color: 'bg-green-100 text-green-800' },
  { value: 'partial', label: 'Sebagian', color: 'bg-yellow-100 text-yellow-800' },
  { value: 'credit', label: 'Piutang', color: 'bg-red-100 text-red-800' },
] as const;

// Quotation status
export const QUOTATION_STATUS = [
  { value: 'draft', label: 'Draft', color: 'bg-gray-100 text-gray-800' },
  { value: 'sent', label: 'Terkirim', color: 'bg-blue-100 text-blue-800' },
  { value: 'approved', label: 'Disetujui', color: 'bg-green-100 text-green-800' },
  { value: 'rejected', label: 'Ditolak', color: 'bg-red-100 text-red-800' },
  { value: 'converted', label: 'Terkonversi', color: 'bg-purple-100 text-purple-800' },
] as const;

// Movement types
export const MOVEMENT_TYPES = [
  { value: 'in', label: 'Masuk', color: 'bg-green-100 text-green-800' },
  { value: 'out', label: 'Keluar', color: 'bg-red-100 text-red-800' },
  { value: 'adjustment', label: 'Penyesuaian', color: 'bg-yellow-100 text-yellow-800' },
  { value: 'sale', label: 'Penjualan', color: 'bg-blue-100 text-blue-800' },
] as const;

// User roles
export const USER_ROLES = [
  { value: 'admin', label: 'Administrator' },
  { value: 'cashier', label: 'Kasir' },
] as const;

// Default app settings
export const DEFAULT_SETTINGS = {
  storeName: 'Toko Material Bangunan',
  storeAddress: 'Jl. Raya Bangunan No. 123',
  storePhone: '021-12345678',
  roundingStep: 'none' as const,
};

// Transaction number prefix
export const TRANSACTION_PREFIX = 'TRX';
export const QUOTATION_PREFIX = 'QTN';

// Receipt width in mm (58mm thermal printer)
export const RECEIPT_WIDTH = 58;

// Pagination defaults
export const DEFAULT_PAGE_SIZE = 20;
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

// Date format
export const DATE_FORMAT = 'dd MMM yyyy';
export const DATETIME_FORMAT = 'dd MMM yyyy HH:mm';
export const TIME_FORMAT = 'HH:mm';

// Currency
export const CURRENCY = 'IDR';
export const CURRENCY_SYMBOL = 'Rp';

// Validation
export const MIN_PIN_LENGTH = 4;
export const MAX_PIN_LENGTH = 6;
export const IDEMPOTENCY_KEY_EXPIRY_MINUTES = 60;

// Low stock threshold percentage
export const LOW_STOCK_THRESHOLD_PERCENT = 20;

// Decimal places for display
export const QTY_DECIMAL_PLACES = 2;
export const PRICE_DECIMAL_PLACES = 0;
