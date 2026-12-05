import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { roundMoney } from './format';
import {
  type CartItem,
  type Client,
  type Invoice,
  type InvoiceItem,
  type PaymentMethod,
  type Product,
  type StoreConfig,
  VALIDATION_LIMITS,
} from '../types/pos';

function cleanStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function cleanNum(value: number, min = 0): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min) return min;
  return roundMoney(parsed);
}

export async function ensureStoreExists(uid: string): Promise<StoreConfig> {
  const storePath = `stores/${uid}`;
  const storeRef = doc(db, 'stores', uid);
  try {
    const snap = await getDoc(storeRef);
    if (snap.exists()) {
      return snap.data() as StoreConfig;
    }
    const initial: Omit<StoreConfig, 'createdAt' | 'updatedAt'> & {
      createdAt: ReturnType<typeof serverTimestamp>;
      updatedAt: ReturnType<typeof serverTimestamp>;
    } = {
      ownerId: uid,
      businessName: 'Ferretería Hernández',
      taxId: '',
      phone: '',
      address: '',
      currency: '$',
      taxRate: 16,
      invoicePrefix: 'FH-',
      invoiceCounter: 0,
      receiptFooter: '¡Gracias por su compra en Ferretería Hernández!',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(storeRef, initial);
    const createdSnap = await getDoc(storeRef);
    return (createdSnap.data() as StoreConfig) ?? (initial as unknown as StoreConfig);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, storePath);
  }
}

export async function updateStoreSettings(
  uid: string,
  input: Pick<
    StoreConfig,
    'businessName' | 'taxId' | 'phone' | 'address' | 'currency' | 'taxRate' | 'invoicePrefix' | 'receiptFooter'
  >,
): Promise<void> {
  const storePath = `stores/${uid}`;
  const storeRef = doc(db, 'stores', uid);
  const rawPrefix = cleanStr(input.invoicePrefix.toUpperCase(), VALIDATION_LIMITS.MAX_PREFIX).replace(
    /[^A-Z0-9-]/g,
    '',
  );
  try {
    await updateDoc(storeRef, {
      businessName: cleanStr(input.businessName, VALIDATION_LIMITS.MAX_BUSINESS_NAME) || 'Ferretería Hernández',
      taxId: cleanStr(input.taxId, VALIDATION_LIMITS.MAX_TAX_ID),
      phone: cleanStr(input.phone, VALIDATION_LIMITS.MAX_PHONE),
      address: cleanStr(input.address, VALIDATION_LIMITS.MAX_ADDRESS),
      currency: cleanStr(input.currency, VALIDATION_LIMITS.MAX_CURRENCY) || '$',
      taxRate: Math.min(VALIDATION_LIMITS.MAX_TAX_RATE, cleanNum(input.taxRate, 0)),
      invoicePrefix: rawPrefix || 'FH-',
      receiptFooter: cleanStr(input.receiptFooter, VALIDATION_LIMITS.MAX_FOOTER),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, storePath);
  }
}

export interface ProductInput {
  barcode: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
}

export async function createProduct(uid: string, input: ProductInput): Promise<string> {
  const colPath = `stores/${uid}/products`;
  const newRef = doc(collection(db, 'stores', uid, 'products'));
  try {
    await setDoc(newRef, {
      ownerId: uid,
      barcode: cleanStr(input.barcode, VALIDATION_LIMITS.MAX_BARCODE),
      sku: cleanStr(input.sku, VALIDATION_LIMITS.MAX_SKU),
      name: cleanStr(input.name, VALIDATION_LIMITS.MAX_PRODUCT_NAME),
      category: cleanStr(input.category, VALIDATION_LIMITS.MAX_CATEGORY) || 'Otros',
      unit: cleanStr(input.unit, VALIDATION_LIMITS.MAX_UNIT) || 'Unidad',
      costPrice: cleanNum(input.costPrice, 0),
      salePrice: cleanNum(input.salePrice, 0),
      stock: cleanNum(input.stock, 0),
      minStock: cleanNum(input.minStock, 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newRef.id}`);
  }
}

export async function updateProduct(uid: string, productId: string, input: ProductInput): Promise<void> {
  const docPath = `stores/${uid}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'stores', uid, 'products', productId), {
      barcode: cleanStr(input.barcode, VALIDATION_LIMITS.MAX_BARCODE),
      sku: cleanStr(input.sku, VALIDATION_LIMITS.MAX_SKU),
      name: cleanStr(input.name, VALIDATION_LIMITS.MAX_PRODUCT_NAME),
      category: cleanStr(input.category, VALIDATION_LIMITS.MAX_CATEGORY) || 'Otros',
      unit: cleanStr(input.unit, VALIDATION_LIMITS.MAX_UNIT) || 'Unidad',
      costPrice: cleanNum(input.costPrice, 0),
      salePrice: cleanNum(input.salePrice, 0),
      stock: cleanNum(input.stock, 0),
      minStock: cleanNum(input.minStock, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function adjustProductStock(uid: string, productId: string, newStock: number): Promise<void> {
  const docPath = `stores/${uid}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'stores', uid, 'products', productId), {
      stock: cleanNum(newStock, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteProduct(uid: string, productId: string): Promise<void> {
  const docPath = `stores/${uid}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export interface ClientInput {
  name: string;
  documentId: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
}

export async function createClient(uid: string, input: ClientInput): Promise<string> {
  const colPath = `stores/${uid}/clients`;
  const newRef = doc(collection(db, 'stores', uid, 'clients'));
  try {
    await setDoc(newRef, {
      ownerId: uid,
      name: cleanStr(input.name, VALIDATION_LIMITS.MAX_CLIENT_NAME),
      documentId: cleanStr(input.documentId, VALIDATION_LIMITS.MAX_TAX_ID),
      phone: cleanStr(input.phone, VALIDATION_LIMITS.MAX_PHONE),
      email: cleanStr(input.email, VALIDATION_LIMITS.MAX_EMAIL),
      address: cleanStr(input.address, VALIDATION_LIMITS.MAX_ADDRESS),
      notes: cleanStr(input.notes, VALIDATION_LIMITS.MAX_NOTES_CLIENT),
      totalSpent: 0,
      invoiceCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${colPath}/${newRef.id}`);
  }
}

export async function updateClient(uid: string, clientId: string, input: ClientInput): Promise<void> {
  const docPath = `stores/${uid}/clients/${clientId}`;
  try {
    await updateDoc(doc(db, 'stores', uid, 'clients', clientId), {
      name: cleanStr(input.name, VALIDATION_LIMITS.MAX_CLIENT_NAME),
      documentId: cleanStr(input.documentId, VALIDATION_LIMITS.MAX_TAX_ID),
      phone: cleanStr(input.phone, VALIDATION_LIMITS.MAX_PHONE),
      email: cleanStr(input.email, VALIDATION_LIMITS.MAX_EMAIL),
      address: cleanStr(input.address, VALIDATION_LIMITS.MAX_ADDRESS),
      notes: cleanStr(input.notes, VALIDATION_LIMITS.MAX_NOTES_CLIENT),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteClient(uid: string, clientId: string): Promise<void> {
  const docPath = `stores/${uid}/clients/${clientId}`;
  try {
    await deleteDoc(doc(db, 'stores', uid, 'clients', clientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export interface CheckoutInput {
  store: StoreConfig;
  cart: CartItem[];
  client: Client | null;
  paymentMethod: PaymentMethod;
  discountAmount: number;
  amountTendered: number;
  notes: string;
}

export interface CheckoutResult {
  invoice: Invoice;
  items: InvoiceItem[];
}

export async function createInvoiceAtomic(uid: string, input: CheckoutInput): Promise<CheckoutResult> {
  const invoiceColPath = `stores/${uid}/invoices`;
  const invoiceRef = doc(collection(db, 'stores', uid, 'invoices'));
  const storeRef = doc(db, 'stores', uid);

  const nextNumber = input.store.invoiceCounter + 1;
  const invoiceNumber = `${input.store.invoicePrefix}${String(nextNumber).padStart(6, '0')}`;

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const dayOfMonth = now.getDate();

  const rawSubtotal = input.cart.reduce((sum, item) => sum + item.product.salePrice * item.quantity, 0);
  const subtotal = roundMoney(rawSubtotal);
  const discountAmount = Math.min(subtotal, cleanNum(input.discountAmount, 0));
  const taxableBase = Math.max(0, roundMoney(subtotal - discountAmount));
  const taxRate = cleanNum(input.store.taxRate, 0);
  const taxAmount = roundMoney((taxableBase * taxRate) / 100);
  const total = roundMoney(taxableBase + taxAmount);

  const estimatedCost = roundMoney(
    input.cart.reduce((sum, item) => sum + item.product.costPrice * item.quantity, 0),
  );

  const amountTendered =
    input.paymentMethod === 'efectivo' ? Math.max(total, cleanNum(input.amountTendered, total)) : total;
  const changeAmount =
    input.paymentMethod === 'efectivo' ? roundMoney(Math.max(0, amountTendered - total)) : 0;

  const batch = writeBatch(db);

  const invoicePayload = {
    ownerId: uid,
    invoiceNumber: cleanStr(invoiceNumber, 30),
    monthKey,
    dayOfMonth,
    clientId: input.client ? input.client.id : '',
    clientName: cleanStr(input.client ? input.client.name : 'Consumidor Final', VALIDATION_LIMITS.MAX_CLIENT_NAME),
    clientDocument: cleanStr(input.client ? input.client.documentId : '', VALIDATION_LIMITS.MAX_TAX_ID),
    paymentMethod: input.paymentMethod,
    itemCount: input.cart.length,
    subtotal,
    taxRate,
    taxAmount,
    discountAmount,
    total,
    estimatedCost,
    amountTendered,
    changeAmount,
    status: 'pagada' as const,
    notes: cleanStr(input.notes, VALIDATION_LIMITS.MAX_NOTES_INVOICE),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(invoiceRef, invoicePayload);

  const createdItems: InvoiceItem[] = [];
  for (const cartItem of input.cart) {
    const itemRef = doc(collection(db, 'stores', uid, 'invoices', invoiceRef.id, 'items'));
    const lineTotal = roundMoney(cartItem.product.salePrice * cartItem.quantity);
    const itemPayload: InvoiceItem = {
      id: itemRef.id,
      ownerId: uid,
      invoiceId: invoiceRef.id,
      productId: cartItem.product.id,
      barcode: cleanStr(cartItem.product.barcode, VALIDATION_LIMITS.MAX_BARCODE),
      sku: cleanStr(cartItem.product.sku, VALIDATION_LIMITS.MAX_SKU),
      productName: cleanStr(cartItem.product.name, VALIDATION_LIMITS.MAX_PRODUCT_NAME),
      unit: cleanStr(cartItem.product.unit, VALIDATION_LIMITS.MAX_UNIT),
      quantity: roundMoney(cartItem.quantity),
      costPrice: cleanNum(cartItem.product.costPrice, 0),
      unitPrice: cleanNum(cartItem.product.salePrice, 0),
      lineTotal,
    };
    createdItems.push(itemPayload);
    const { id: _ignored, ...firestoreItem } = itemPayload;
    batch.set(itemRef, firestoreItem);

    const productRef = doc(db, 'stores', uid, 'products', cartItem.product.id);
    batch.update(productRef, {
      stock: increment(-roundMoney(cartItem.quantity)),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(storeRef, {
    invoiceCounter: increment(1),
    updatedAt: serverTimestamp(),
  });

  if (input.client) {
    const clientRef = doc(db, 'stores', uid, 'clients', input.client.id);
    batch.update(clientRef, {
      totalSpent: increment(total),
      invoiceCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return {
      invoice: {
        ...(invoicePayload as unknown as Invoice),
        id: invoiceRef.id,
      },
      items: createdItems,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${invoiceColPath}/${invoiceRef.id}`);
  }
}

export async function fetchInvoiceItems(uid: string, invoiceId: string): Promise<InvoiceItem[]> {
  const path = `stores/${uid}/invoices/${invoiceId}/items`;
  try {
    const q = query(
      collection(db, 'stores', uid, 'invoices', invoiceId, 'items'),
      where('ownerId', '==', uid),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InvoiceItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchInvoicesByMonth(uid: string, monthKey: string): Promise<Invoice[]> {
  const path = `stores/${uid}/invoices`;
  try {
    const q = query(
      collection(db, 'stores', uid, 'invoices'),
      where('ownerId', '==', uid),
      limit(1000),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }))
      .filter((inv) => inv.monthKey === monthKey)
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMonthlyItemsForInvoices(
  uid: string,
  invoices: Invoice[],
): Promise<InvoiceItem[]> {
  const paidInvoices = invoices.filter((inv) => inv.status === 'pagada');
  const results = await Promise.all(paidInvoices.map((inv) => fetchInvoiceItems(uid, inv.id)));
  return results.flat();
}

export async function voidInvoiceAtomic(uid: string, invoice: Invoice): Promise<void> {
  const invoicePath = `stores/${uid}/invoices/${invoice.id}`;
  if (invoice.status === 'anulada') return;

  try {
    const items = await fetchInvoiceItems(uid, invoice.id);
    const batch = writeBatch(db);
    const invoiceRef = doc(db, 'stores', uid, 'invoices', invoice.id);

    batch.update(invoiceRef, {
      status: 'anulada',
      updatedAt: serverTimestamp(),
    });

    for (const item of items) {
      const productRef = doc(db, 'stores', uid, 'products', item.productId);
      const productSnap = await getDoc(productRef);
      if (productSnap.exists()) {
        batch.update(productRef, {
          stock: increment(item.quantity),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (invoice.clientId) {
      const clientRef = doc(db, 'stores', uid, 'clients', invoice.clientId);
      const clientSnap = await getDoc(clientRef);
      if (clientSnap.exists()) {
        const clientData = clientSnap.data() as Client;
        const nextSpent = Math.max(0, roundMoney(clientData.totalSpent - invoice.total));
        const nextCount = Math.max(0, clientData.invoiceCount - 1);
        batch.update(clientRef, {
          totalSpent: nextSpent,
          invoiceCount: nextCount,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, invoicePath);
  }
}

export const DEMO_PRODUCTS: Array<{ id: string } & ProductInput> = [
  {
    id: 'demo_01',
    barcode: '7501001001011',
    sku: 'HER-001',
    name: 'Martillo de Uña 16 oz Mango Fibra',
    category: 'Herramientas manuales',
    unit: 'Unidad',
    costPrice: 85,
    salePrice: 135,
    stock: 24,
    minStock: 5,
  },
  {
    id: 'demo_02',
    barcode: '7501001001028',
    sku: 'ELC-002',
    name: 'Taladro Percutor 1/2" 650W',
    category: 'Herramientas eléctricas',
    unit: 'Unidad',
    costPrice: 780,
    salePrice: 1150,
    stock: 8,
    minStock: 2,
  },
  {
    id: 'demo_03',
    barcode: '7501001001035',
    sku: 'TOR-003',
    name: 'Tornillo Drywall 6x1" (Caja x100)',
    category: 'Tornillería y fijación',
    unit: 'Caja',
    costPrice: 28,
    salePrice: 48,
    stock: 45,
    minStock: 10,
  },
  {
    id: 'demo_04',
    barcode: '7501001001042',
    sku: 'PLO-004',
    name: 'Tubo PVC Sanitario 2" x 3m',
    category: 'Plomería',
    unit: 'Unidad',
    costPrice: 62,
    salePrice: 95,
    stock: 30,
    minStock: 8,
  },
  {
    id: 'demo_05',
    barcode: '7501001001059',
    sku: 'PLO-005',
    name: 'Llave Esférica Bronce 1/2"',
    category: 'Plomería',
    unit: 'Unidad',
    costPrice: 54,
    salePrice: 89,
    stock: 18,
    minStock: 5,
  },
  {
    id: 'demo_06',
    barcode: '7501001001066',
    sku: 'MAE-006',
    name: 'Cable Eléctrico THHN #12 AWG',
    category: 'Material eléctrico',
    unit: 'Metro',
    costPrice: 9.5,
    salePrice: 15,
    stock: 150,
    minStock: 30,
  },
  {
    id: 'demo_07',
    barcode: '7501001001073',
    sku: 'PIN-007',
    name: 'Pintura Vinílica Blanca Mate 4L',
    category: 'Pinturas y acabados',
    unit: 'Galón',
    costPrice: 240,
    salePrice: 365,
    stock: 12,
    minStock: 4,
  },
  {
    id: 'demo_08',
    barcode: '7501001001080',
    sku: 'CON-008',
    name: 'Cemento Gris Uso General 50 kg',
    category: 'Construcción y albañilería',
    unit: 'Saco',
    costPrice: 175,
    salePrice: 225,
    stock: 40,
    minStock: 10,
  },
  {
    id: 'demo_09',
    barcode: '7501001001097',
    sku: 'CER-009',
    name: 'Candado de Acero Laminado 40mm',
    category: 'Cerrajería y seguridad',
    unit: 'Unidad',
    costPrice: 68,
    salePrice: 110,
    stock: 15,
    minStock: 4,
  },
  {
    id: 'demo_10',
    barcode: '7501001001103',
    sku: 'ADH-010',
    name: 'Silicón Acético Transparente 280ml',
    category: 'Adhesivos y selladores',
    unit: 'Unidad',
    costPrice: 38,
    salePrice: 65,
    stock: 22,
    minStock: 6,
  },
];

export async function seedDemoProducts(uid: string, existingProducts: Product[]): Promise<number> {
  const existingIds = new Set(existingProducts.map((p) => p.id));
  const existingBarcodes = new Set(existingProducts.map((p) => p.barcode).filter(Boolean));
  const toCreate = DEMO_PRODUCTS.filter(
    (item) => !existingIds.has(item.id) && !existingBarcodes.has(item.barcode),
  );

  if (toCreate.length === 0) return 0;

  const colPath = `stores/${uid}/products`;
  const batch = writeBatch(db);
  for (const item of toCreate) {
    const ref = doc(db, 'stores', uid, 'products', item.id);
    batch.set(ref, {
      ownerId: uid,
      barcode: cleanStr(item.barcode, VALIDATION_LIMITS.MAX_BARCODE),
      sku: cleanStr(item.sku, VALIDATION_LIMITS.MAX_SKU),
      name: cleanStr(item.name, VALIDATION_LIMITS.MAX_PRODUCT_NAME),
      category: cleanStr(item.category, VALIDATION_LIMITS.MAX_CATEGORY),
      unit: cleanStr(item.unit, VALIDATION_LIMITS.MAX_UNIT),
      costPrice: cleanNum(item.costPrice, 0),
      salePrice: cleanNum(item.salePrice, 0),
      stock: cleanNum(item.stock, 0),
      minStock: cleanNum(item.minStock, 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return toCreate.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colPath);
  }
}

