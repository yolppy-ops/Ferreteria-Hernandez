import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  Camera,
  CheckCircle2,
  CreditCard,
  Minus,
  PackagePlus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import { formatMoney, formatNumber, playScanBeep, roundMoney } from '../lib/format';
import { createInvoiceAtomic, seedDemoProducts } from '../lib/posService';
import {
  type AppTab,
  type Invoice,
  type InvoiceItem,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
  type Product,
} from '../types/pos';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { InvoiceReceiptModal } from './InvoiceReceiptModal';

interface PosViewProps {
  onNavigateTab: (tab: AppTab) => void;
  onQuickCreateProductWithBarcode: (barcode: string) => void;
  onQuickCreateClient: () => void;
}

export function PosView({
  onNavigateTab,
  onQuickCreateProductWithBarcode,
  onQuickCreateClient,
}: PosViewProps) {
  const {
    user,
    store,
    products,
    clients,
    cart,
    selectedClientId,
    setSelectedClientId,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    notify,
  } = usePos();

  const [searchQuery, setSearchQuery] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [unmatchedBarcode, setUnmatchedBarcode] = useState<string | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [discountInput, setDiscountInput] = useState('');
  const [tenderedInput, setTenderedInput] = useState('');
  const [invoiceNotes, setInvoiceNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);

  const [receiptData, setReceiptData] = useState<{ invoice: Invoice; items: InvoiceItem[] } | null>(
    null,
  );

  const barcodeRef = useRef<HTMLInputElement | null>(null);
  const scanBufferRef = useRef<{ chars: string; lastTime: number }>({ chars: '', lastTime: 0 });

  const processBarcode = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      const found = products.find(
        (p) =>
          p.barcode.toLowerCase() === code.toLowerCase() ||
          p.sku.toLowerCase() === code.toLowerCase(),
      );
      if (!found) {
        playScanBeep(false);
        setUnmatchedBarcode(code);
        notify('error', `Código "${code}" no encontrado en inventario.`);
        return;
      }
      setUnmatchedBarcode(null);
      const res = addToCart(found, 1);
      if (res.ok) {
        playScanBeep(true);
        notify('success', `Agregado: ${found.name}`);
      } else {
        playScanBeep(false);
        notify('error', res.reason || 'No se pudo agregar el producto.');
      }
    },
    [products, addToCart, notify],
  );

  // Global keyboard-wedge USB/Bluetooth barcode scanner listener + F2 shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        barcodeRef.current?.focus();
        return;
      }
      if (scannerOpen || receiptData) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isBarcodeField = target === barcodeRef.current;
      const isTextInput =
        !isBarcodeField && (tag === 'input' || tag === 'textarea' || tag === 'select');

      if (isTextInput) return;

      const now = Date.now();
      if (e.key === 'Enter') {
        if (scanBufferRef.current.chars.length >= 4 && !isBarcodeField) {
          e.preventDefault();
          const code = scanBufferRef.current.chars;
          scanBufferRef.current = { chars: '', lastTime: 0 };
          processBarcode(code);
        } else {
          scanBufferRef.current = { chars: '', lastTime: 0 };
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (now - scanBufferRef.current.lastTime > 75) {
          scanBufferRef.current.chars = e.key;
        } else {
          scanBufferRef.current.chars += e.key;
        }
        scanBufferRef.current.lastTime = now;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [processBarcode, scannerOpen, receiptData]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'Todas' || p.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  const currency = store?.currency ?? '$';
  const taxRate = store?.taxRate ?? 16;

  const subtotal = useMemo(
    () => roundMoney(cart.reduce((sum, item) => sum + item.product.salePrice * item.quantity, 0)),
    [cart],
  );
  const parsedDiscount = Math.min(subtotal, Math.max(0, Number(discountInput) || 0));
  const taxableBase = Math.max(0, roundMoney(subtotal - parsedDiscount));
  const taxAmount = roundMoney((taxableBase * taxRate) / 100);
  const total = roundMoney(taxableBase + taxAmount);

  const parsedTendered =
    paymentMethod === 'efectivo'
      ? Number(tenderedInput) || 0
      : total;
  const changeAmount =
    paymentMethod === 'efectivo' && parsedTendered >= total
      ? roundMoney(parsedTendered - total)
      : 0;
  const cashShort = paymentMethod === 'efectivo' && tenderedInput !== '' && parsedTendered < total;

  const totalUnitsInCart = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const handleBarcodeFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    processBarcode(barcodeInput);
    setBarcodeInput('');
  };

  const handleCheckout = async () => {
    if (!user || !store || cart.length === 0 || submitting) return;
    if (paymentMethod === 'efectivo' && tenderedInput !== '' && parsedTendered < total) {
      notify('error', 'El efectivo recibido es menor al total a cobrar.');
      return;
    }

    setSubmitting(true);
    try {
      const client = clients.find((c) => c.id === selectedClientId) ?? null;
      const result = await createInvoiceAtomic(user.uid, {
        store,
        cart,
        client,
        paymentMethod,
        discountAmount: parsedDiscount,
        amountTendered: tenderedInput === '' ? total : parsedTendered,
        notes: invoiceNotes,
      });

      clearCart();
      setDiscountInput('');
      setTenderedInput('');
      setInvoiceNotes('');
      setMobileCartOpen(false);
      setReceiptData(result);
      notify('success', `Factura ${result.invoice.invoiceNumber} emitida.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al procesar la venta.';
      notify('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const renderCartPanel = (isMobileSheet = false) => (
    <div className="flex flex-col h-full bg-white">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Ticket de venta</h2>
          <p className="text-xs text-slate-500">
            {cart.length} {cart.length === 1 ? 'producto' : 'productos'} · {formatNumber(totalUnitsInCart)} unid.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
            >
              Vaciar
            </button>
          )}
          {isMobileSheet && (
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700"
              aria-label="Cerrar ticket"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Client Selector */}
      <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70">
        <label htmlFor="pos-client-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
          Cliente
        </label>
        <div className="flex items-center gap-2">
          <select
            id="pos-client-select"
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
          >
            <option value="">Consumidor Final</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name} {client.documentId ? `(${client.documentId})` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onQuickCreateClient}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:border-orange-400 hover:text-orange-600 transition-colors"
            title="Nuevo cliente"
          >
            <UserPlus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto px-5 py-3 divide-y divide-slate-100">
        {cart.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">Carrito vacío</p>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              Escanea un código de barras o toca un producto del catálogo para iniciar la factura.
            </p>
          </div>
        ) : (
          cart.map(({ product, quantity }) => (
            <div key={product.id} className="py-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{product.name}</p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {formatMoney(product.salePrice, currency)} / {product.unit} · Disp: {formatNumber(product.stock)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFromCart(product.id)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  aria-label={`Quitar ${product.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-white">
                  <button
                    type="button"
                    onClick={() => updateCartQty(product.id, quantity - 1)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors"
                    aria-label="Disminuir cantidad"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    max={product.stock}
                    value={quantity}
                    onChange={(e) => updateCartQty(product.id, Number(e.target.value))}
                    className="w-14 text-center text-sm font-mono tabular-nums font-semibold text-slate-900 focus:outline-none"
                    aria-label={`Cantidad de ${product.name}`}
                  />
                  <button
                    type="button"
                    onClick={() => updateCartQty(product.id, quantity + 1)}
                    disabled={quantity >= product.stock}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                    aria-label="Aumentar cantidad"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                  {formatMoney(roundMoney(product.salePrice * quantity), currency)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Checkout Footer */}
      <div className="border-t border-slate-200 px-5 py-4 bg-slate-50/80 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="pos-payment" className="block text-xs font-medium text-slate-600 mb-1">
              Método de pago
            </label>
            <select
              id="pos-payment"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHOD_LABELS[method]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pos-discount" className="block text-xs font-medium text-slate-600 mb-1">
              Descuento ({currency})
            </label>
            <input
              id="pos-discount"
              type="number"
              min="0"
              step="0.01"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              placeholder="0.00"
              className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
        </div>

        {paymentMethod === 'efectivo' && cart.length > 0 && (
          <div className="grid grid-cols-2 gap-2 items-end">
            <div>
              <label htmlFor="pos-tendered" className="block text-xs font-medium text-slate-600 mb-1">
                Efectivo recibido
              </label>
              <input
                id="pos-tendered"
                type="number"
                min="0"
                step="0.01"
                value={tenderedInput}
                onChange={(e) => setTenderedInput(e.target.value)}
                placeholder={total.toFixed(2)}
                className={`w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border bg-white text-xs font-mono tabular-nums focus:outline-none focus:ring-2 ${
                  cashShort
                    ? 'border-red-400 focus:ring-red-500 text-red-700'
                    : 'border-slate-300 focus:ring-orange-500 text-slate-900'
                }`}
              />
            </div>
            <div className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500">Cambio</span>
              <span className="text-sm font-mono tabular-nums font-bold text-emerald-700">
                {formatMoney(changeAmount, currency)}
              </span>
            </div>
          </div>
        )}

        <input
          type="text"
          value={invoiceNotes}
          onChange={(e) => setInvoiceNotes(e.target.value)}
          placeholder="Nota opcional de factura..."
          maxLength={200}
          className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
        />

        <div className="space-y-1 text-xs text-slate-600 pt-1">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{formatMoney(subtotal, currency)}</span>
          </div>
          {parsedDiscount > 0 && (
            <div className="flex justify-between text-red-600">
              <span>Descuento</span>
              <span className="font-mono tabular-nums">-{formatMoney(parsedDiscount, currency)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>IVA ({taxRate}%)</span>
            <span className="font-mono tabular-nums">{formatMoney(taxAmount, currency)}</span>
          </div>
          <div className="flex justify-between items-baseline text-base font-extrabold text-slate-900 pt-1.5 border-t border-slate-200">
            <span>Total a cobrar</span>
            <span className="font-mono tabular-nums text-xl text-orange-600">
              {formatMoney(total, currency)}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={cart.length === 0 || submitting || cashShort}
          onClick={() => void handleCheckout()}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 disabled:bg-slate-300 disabled:text-slate-500 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <CreditCard className="w-4 h-4" />
          {submitting ? 'Procesando factura...' : 'Facturar y cobrar'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-0">
      {/* Left Main Catalog + Barcode Bar */}
      <div className="flex-1 min-w-0 flex flex-col p-4 lg:p-6 gap-4 overflow-y-auto pb-28 lg:pb-6">
        {/* Barcode Scanner Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
          <form onSubmit={handleBarcodeFormSubmit} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Barcode className="w-4 h-4 text-orange-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={barcodeRef}
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="Escanea código de barras o escribe SKU (F2)..."
                className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Agregar
            </button>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>Cámara</span>
            </button>
          </form>

          {unmatchedBarcode && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs">
              <span className="text-amber-900">
                El código <strong className="font-mono">{unmatchedBarcode}</strong> no existe en tu inventario.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const code = unmatchedBarcode;
                    setUnmatchedBarcode(null);
                    onQuickCreateProductWithBarcode(code);
                  }}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-orange-600 text-white font-semibold hover:bg-orange-700 transition-colors whitespace-nowrap"
                >
                  Registrar producto ahora
                </button>
                <button
                  type="button"
                  onClick={() => setUnmatchedBarcode(null)}
                  className="text-amber-800 hover:text-amber-950 px-2 py-1"
                >
                  Descartar
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Search + Category Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar producto por nombre, código o categoría..."
              className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid or Clean Zero-Data Empty State */}
        {products.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center space-y-4 my-auto">
            <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
              <PackagePlus className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-lg font-bold text-slate-900">Tu inventario inicia en 0</h3>
              <p className="text-sm text-slate-600">
                No hay artículos cargados todavía. Agrega tu primer producto en Ferretería Hernández
                para comenzar a escanear y facturar.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onQuickCreateProductWithBarcode('')}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Agregar primer producto
              </button>
              <button
                type="button"
                disabled={seedingDemo || !user}
                onClick={async () => {
                  if (!user || seedingDemo) return;
                  setSeedingDemo(true);
                  try {
                    const count = await seedDemoProducts(user.uid, products);
                    notify(
                      count > 0 ? 'success' : 'info',
                      count > 0
                        ? `Se registraron ${count} productos demo en tu catálogo.`
                        : 'Los productos demo ya estaban registrados.',
                    );
                  } catch (err) {
                    notify('error', err instanceof Error ? err.message : 'No se pudieron cargar.');
                  } finally {
                    setSeedingDemo(false);
                  }
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 transition-colors"
              >
                {seedingDemo ? 'Cargando...' : 'Cargar 10 productos demo'}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('inventory')}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                Ir a Inventario
              </button>
            </div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">Sin coincidencias</p>
            <p className="text-xs text-slate-500">
              Prueba con otro nombre, código de barras o cambia el filtro de categoría.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredProducts.map((product: Product) => {
              const outOfStock = product.stock <= 0;
              const lowStock = !outOfStock && product.stock <= product.minStock;
              const inCart = cart.find((c) => c.product.id === product.id);
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => {
                    const res = addToCart(product, 1);
                    if (!res.ok && res.reason) notify('error', res.reason);
                  }}
                  className={`text-left bg-white border rounded-2xl p-4 transition-all flex flex-col justify-between gap-3 min-h-[124px] ${
                    outOfStock
                      ? 'border-slate-200 opacity-55 cursor-not-allowed'
                      : inCart
                        ? 'border-orange-500 ring-1 ring-orange-500/30 hover:bg-orange-50/20'
                        : 'border-slate-200 hover:border-orange-400 active:scale-[0.99]'
                  }`}
                >
                  <div className="space-y-1 w-full">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                        {product.name}
                      </h3>
                      {inCart && (
                        <span className="font-mono tabular-nums text-xs font-bold text-orange-600 shrink-0">
                          ×{formatNumber(inCart.quantity)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {product.category}
                      {product.barcode ? ` · ${product.barcode}` : product.sku ? ` · ${product.sku}` : ''}
                    </p>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 w-full pt-2 border-t border-slate-100">
                    <span className="font-mono tabular-nums text-base font-extrabold text-slate-900">
                      {formatMoney(product.salePrice, currency)}
                      <span className="text-xs font-normal text-slate-500"> /{product.unit}</span>
                    </span>
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        outOfStock
                          ? 'text-red-600'
                          : lowStock
                            ? 'text-amber-600'
                            : 'text-emerald-700'
                      }`}
                    >
                      {outOfStock ? 'Agotado' : `Stock: ${formatNumber(product.stock)}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Right Checkout Panel */}
      <aside className="hidden lg:flex w-[380px] xl:w-[410px] shrink-0 border-l border-slate-200 bg-white flex-col min-h-0">
        {renderCartPanel(false)}
      </aside>

      {/* Mobile Floating Checkout Trigger (above bottom tab bar) */}
      {cart.length > 0 && (
        <div className="lg:hidden fixed bottom-16 left-0 right-0 z-30 px-4 pb-2 pointer-events-none">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="pointer-events-auto w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-slate-900 text-white shadow-lg flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-5 h-5 text-orange-400 shrink-0" />
              <span className="text-sm font-semibold truncate">
                Ver ticket ({formatNumber(totalUnitsInCart)} unid.)
              </span>
            </div>
            <span className="font-mono tabular-nums text-base font-extrabold text-orange-400 shrink-0">
              {formatMoney(total, currency)}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Cart Sheet */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-white rounded-t-3xl h-[88vh] overflow-hidden flex flex-col">
            {renderCartPanel(true)}
          </div>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        onDetected={(code) => {
          setScannerOpen(false);
          processBarcode(code);
        }}
        onClose={() => setScannerOpen(false)}
      />

      {store && (
        <InvoiceReceiptModal
          open={Boolean(receiptData)}
          invoice={receiptData?.invoice ?? null}
          items={receiptData?.items ?? []}
          store={store}
          onClose={() => setReceiptData(null)}
        />
      )}
    </div>
  );
}
