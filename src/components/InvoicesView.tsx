import React, { useMemo, useState } from 'react';
import { Eye, FileText, Plus, Search } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { formatMoney, formatTimestamp } from '../lib/format';
import { fetchInvoiceItems, voidInvoiceAtomic } from '../lib/posService';
import {
  type AppTab,
  type Invoice,
  type InvoiceItem,
  type InvoiceStatus,
  PAYMENT_METHOD_LABELS,
} from '../types/pos';
import { InvoiceReceiptModal } from './InvoiceReceiptModal';

interface InvoicesViewProps {
  onNavigateTab: (tab: AppTab) => void;
}

export function InvoicesView({ onNavigateTab }: InvoicesViewProps) {
  const { user, store, invoices, notify } = usePos();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [selectedItems, setSelectedItems] = useState<InvoiceItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [voiding, setVoiding] = useState(false);

  const currency = store?.currency ?? '$';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.clientName.toLowerCase().includes(q) ||
        inv.clientDocument.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const paidTotal = useMemo(
    () => invoices.filter((i) => i.status === 'pagada').reduce((sum, i) => sum + i.total, 0),
    [invoices],
  );

  const handleOpenInvoice = async (invoice: Invoice) => {
    if (!user) return;
    setSelectedInvoice(invoice);
    setSelectedItems([]);
    setLoadingItems(true);
    try {
      const items = await fetchInvoiceItems(user.uid, invoice.id);
      setSelectedItems(items);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'No se pudo cargar el detalle.');
    } finally {
      setLoadingItems(false);
    }
  };

  const handleVoidInvoice = async (invoice: Invoice) => {
    if (!user || voiding) return;
    setVoiding(true);
    try {
      await voidInvoiceAtomic(user.uid, invoice);
      setSelectedInvoice((prev) => (prev ? { ...prev, status: 'anulada' } : null));
      notify('success', `Factura ${invoice.invoiceNumber} anulada y stock restaurado.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'No se pudo anular la factura.');
    } finally {
      setVoiding(false);
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-5 pb-24 lg:pb-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Facturación</h1>
          <p className="text-sm text-slate-500">
            Historial de facturas emitidas, reimpresión de tickets y anulaciones.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('pos')}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Nueva venta en Caja
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 max-w-2xl">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Facturas emitidas</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1 block">
            {invoices.length}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Facturado neto</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1 block">
            {formatMoney(paidTotal, currency)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 col-span-2 lg:col-span-1">
          <span className="text-xs font-medium text-slate-500 block">Anuladas</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1 block">
            {invoices.filter((i) => i.status === 'anulada').length}
          </span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por número de factura o cliente..."
            className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'pagada', label: 'Pagadas' },
              { id: 'anulada', label: 'Anuladas' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {invoices.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <FileText className="w-9 h-9 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Aún no hay facturas emitidas</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Todas tus facturas aparecerán aquí en tiempo real conforme cobres en la Caja POS.
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('pos')}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Ir a Caja POS
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          Sin facturas que coincidan con el filtro.
        </div>
      ) : (
        <>
          <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-4">Factura</th>
                    <th className="py-3 px-4">Fecha</th>
                    <th className="py-3 px-4">Cliente</th>
                    <th className="py-3 px-4">Método</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => void handleOpenInvoice(inv)}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {formatTimestamp(inv.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{inv.clientName}</p>
                        {inv.clientDocument && (
                          <p className="text-xs font-mono text-slate-400">{inv.clientDocument}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {PAYMENT_METHOD_LABELS[inv.paymentMethod]}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            inv.status === 'anulada' ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {inv.status === 'anulada' ? 'Anulada' : 'Pagada'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatMoney(inv.total, currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleOpenInvoice(inv);
                          }}
                          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Ver
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:hidden space-y-3">
            {filtered.map((inv) => (
              <button
                key={inv.id}
                type="button"
                onClick={() => void handleOpenInvoice(inv)}
                className="w-full text-left bg-white border border-slate-200 rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900">
                      {inv.invoiceNumber}
                    </span>
                    <p className="text-xs text-slate-500 mt-0.5">{inv.clientName}</p>
                  </div>
                  <span className="font-mono tabular-nums font-extrabold text-base text-slate-900">
                    {formatMoney(inv.total, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span className="text-slate-500">
                    {PAYMENT_METHOD_LABELS[inv.paymentMethod]} · {formatTimestamp(inv.createdAt)}
                  </span>
                  <span
                    className={`font-semibold ${
                      inv.status === 'anulada' ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {inv.status === 'anulada' ? 'Anulada' : 'Pagada'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {store && (
        <InvoiceReceiptModal
          open={Boolean(selectedInvoice)}
          invoice={selectedInvoice}
          items={selectedItems}
          store={store}
          loadingItems={loadingItems}
          onVoid={(inv) => void handleVoidInvoice(inv)}
          voiding={voiding}
          onClose={() => setSelectedInvoice(null)}
        />
      )}
    </div>
  );
}
