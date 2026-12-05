import type { Timestamp } from 'firebase/firestore';

export type PaymentMethod = 'efectivo' | 'tarjeta' | 'transferencia' | 'credito';
export type InvoiceStatus = 'pagada' | 'anulada';
export type AppTab = 'pos' | 'inventory' | 'clients' | 'invoices' | 'reports' | 'settings';

export const HARDWARE_CATEGORIES = [
  'Herramientas manuales',
  'Herramientas eléctricas',
  'Tornillería y fijación',
  'Plomería',
  'Material eléctrico',
  'Pinturas y acabados',
  'Construcción y albañilería',
  'Cerrajería y seguridad',
  'Jardinería',
  'Adhesivos y selladores',
  'Otros',
] as const;

export const PRODUCT_UNITS = [
  'Unidad',
  'Par',
  'Caja',
  'Paquete',
  'Metro',
  'Rollo',
  'Kg',
  'Libra',
  'Litro',
  'Galón',
  'Bolsa',
  'Saco',
] as const;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
  credito: 'Crédito',
};

export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  PREFIX_PATTERN: /^[A-Z0-9-]+$/,
  MONTH_KEY_PATTERN: /^[0-9]{4}-(0[1-9]|1[0-2])$/,
  MAX_ID: 128,
  MAX_BUSINESS_NAME: 100,
  MAX_TAX_ID: 40,
  MAX_PHONE: 30,
  MAX_ADDRESS: 200,
  MAX_CURRENCY: 6,
  MAX_TAX_RATE: 50,
  MAX_PREFIX: 10,
  MAX_FOOTER: 200,
  MAX_BARCODE: 64,
  MAX_SKU: 40,
  MAX_PRODUCT_NAME: 120,
  MAX_CATEGORY: 50,
  MAX_UNIT: 20,
  MAX_CLIENT_NAME: 120,
  MAX_EMAIL: 120,
  MAX_NOTES_CLIENT: 300,
  MAX_NOTES_INVOICE: 200,
} as const;

export interface StoreConfig {
  ownerId: string;
  businessName: string;
  taxId: string;
  phone: string;
  address: string;
  currency: string;
  taxRate: number;
  invoicePrefix: string;
  invoiceCounter: number;
  receiptFooter: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Product {
  id: string;
  ownerId: string;
  barcode: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Client {
  id: string;
  ownerId: string;
  name: string;
  documentId: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  totalSpent: number;
  invoiceCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  monthKey: string;
  dayOfMonth: number;
  clientId: string;
  clientName: string;
  clientDocument: string;
  paymentMethod: PaymentMethod;
  itemCount: number;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  estimatedCost: number;
  amountTendered: number;
  changeAmount: number;
  status: InvoiceStatus;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InvoiceItem {
  id: string;
  ownerId: string;
  invoiceId: string;
  productId: string;
  barcode: string;
  sku: string;
  productName: string;
  unit: string;
  quantity: number;
  costPrice: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
