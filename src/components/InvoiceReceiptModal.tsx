import React from 'react';
import { Printer, X, Ban } from 'lucide-react';
import { formatMoney, formatNumber, formatTimestamp } from '../lib/format';
import { PAYMENT_METHOD_LABELS, type Invoice, type InvoiceItem, type StoreConfig } from '../types/pos';

interface InvoiceReceiptModalProps {
  open: boolean;
  invoice: Invoice | null;
  items: InvoiceItem[];
  store: StoreConfig;
  loadingItems?: boolean;
  onVoid?: (invoice: Invoice) => void;
  voiding?: boolean;
  onClose: () => void;
}

export function InvoiceReceiptModal({
  open,
  invoice,
  items,
  store,
  loadingItems = false,
  onVoid,
  voiding = false,
  onClose,
}: InvoiceReceiptModalProps) {
  if (!open || !invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Factura ${invoice.invoiceNumber}`}
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl my-auto">
        <div className="no-print flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 truncate">
              Factura {invoice.invoiceNumber}
            </h2>
            <p className="text-xs text-slate-500">
              {invoice.status === 'anulada' ? 'Anulada' : 'Pagada'} · {formatTimestamp(invoice.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Imprimir
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              aria-label="Cerrar factura"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          <div className="text-center border-b border-dashed border-slate-300 pb-4 space-y-1">
            <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">
              {store.businessName || 'Ferretería Hernández'}
            </h3>
            {store.taxId && <p className="text-xs font-mono text-slate-600">NIT / RFC: {store.taxId}</p>}
            {store.address && <p className="text-xs text-slate-600">{store.address}</p>}
            {store.phone && <p className="text-xs text-slate-600">Tel: {store.phone}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs border-b border-slate-200 pb-4">
            <div>
              <span className="text-slate-500 block">Factura</span>
              <span className="font-mono font-semibold text-slate-900">{invoice.invoiceNumber}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Estado</span>
              <span
                className={`font-semibold ${
                  invoice.status === 'anulada' ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {invoice.status === 'anulada' ? 'Anulada' : 'Pagada'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Cliente</span>
              <span className="font-semibold text-slate-900">{invoice.clientName}</span>
              {invoice.clientDocument && (
                <span className="block font-mono text-slate-500">{invoice.clientDocument}</span>
              )}
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Método de pago</span>
              <span className="font-semibold text-slate-900">
                {PAYMENT_METHOD_LABELS[invoice.paymentMethod]}
              </span>
            </div>
          </div>

          <div>
            <div className="grid grid-cols-12 text-xs font-semibold text-slate-500 pb-2 border-b border-slate-200">
              <span className="col-span-6">Producto</span>
              <span className="col-span-2 text-right">Cant.</span>
              <span className="col-span-2 text-right">P. Unit</span>
              <span className="col-span-2 text-right">Total</span>
            </div>

            {loadingItems ? (
              <div className="py-6 text-center text-sm text-slate-500">Cargando detalle...</div>
            ) : items.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">Sin líneas registradas.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {items.map((item) => (
                  <div key={item.id} className="grid grid-cols-12 py-2.5 text-xs items-start gap-1">
                    <div className="col-span-6 min-w-0">
                      <p className="font-medium text-slate-900 break-words">{item.productName}</p>
                      <p className="text-slate-500 font-mono">
                        {item.sku || item.barcode || item.unit}
                      </p>
                    </div>
                    <span className="col-span-2 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(item.quantity)}
                    </span>
                    <span className="col-span-2 text-right font-mono tabular-nums text-slate-700">
                      {formatMoney(item.unitPrice, store.currency)}
                    </span>
                    <span className="col-span-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatMoney(item.lineTotal, store.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatMoney(invoice.subtotal, store.currency)}</span>
            </div>
            {invoice.discountAmount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Descuento</span>
                <span className="font-mono tabular-nums text-red-600">
                  -{formatMoney(invoice.discountAmount, store.currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>IVA ({invoice.taxRate}%)</span>
              <span className="font-mono tabular-nums">{formatMoney(invoice.taxAmount, store.currency)}</span>
            </div>
            <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t border-dashed border-slate-300">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatMoney(invoice.total, store.currency)}</span>
            </div>
            {invoice.paymentMethod === 'efectivo' && (
              <div className="pt-1 space-y-1 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Efectivo recibido</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(invoice.amountTendered, store.currency)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>Cambio devuelto</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(invoice.changeAmount, store.currency)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {invoice.notes && (
            <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-200">
              Nota: {invoice.notes}
            </div>
          )}

          {store.receiptFooter && (
            <p className="text-center text-xs text-slate-500 pt-2 border-t border-dashed border-slate-200">
              {store.receiptFooter}
            </p>
          )}
        </div>

        {onVoid && invoice.status === 'pagada' && (
          <div className="no-print px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              Anular devuelve los artículos al inventario.
            </span>
            <button
              type="button"
              disabled={voiding}
              onClick={() => onVoid(invoice)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-white text-red-600 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Ban className="w-4 h-4" />
              {voiding ? 'Anulando...' : 'Anular factura'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
