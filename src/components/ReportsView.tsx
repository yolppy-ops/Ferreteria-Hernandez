import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Calendar, Download, Printer } from 'lucide-react';
import { usePos } from '../context/PosContext';
import {
  downloadCsv,
  formatMoney,
  formatMonthLabel,
  formatNumber,
  getCurrentMonthKey,
  roundMoney,
} from '../lib/format';
import { fetchMonthlyItemsForInvoices } from '../lib/posService';
import { PAYMENT_METHOD_LABELS, type InvoiceItem, type PaymentMethod } from '../types/pos';

export function ReportsView() {
  const { user, store, invoices, notify } = usePos();
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [monthlyItems, setMonthlyItems] = useState<InvoiceItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const currency = store?.currency ?? '$';

  const monthInvoices = useMemo(
    () => invoices.filter((inv) => inv.monthKey === selectedMonth),
    [invoices, selectedMonth],
  );

  const paidInvoices = useMemo(
    () => monthInvoices.filter((inv) => inv.status === 'pagada'),
    [monthInvoices],
  );

  const voidedCount = useMemo(
    () => monthInvoices.filter((inv) => inv.status === 'anulada').length,
    [monthInvoices],
  );

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function loadItems() {
      if (paidInvoices.length === 0) {
        setMonthlyItems([]);
        return;
      }
      setLoadingItems(true);
      try {
        const items = await fetchMonthlyItemsForInvoices(user!.uid, paidInvoices);
        if (!cancelled) setMonthlyItems(items);
      } catch (err) {
        if (!cancelled) {
          notify('error', err instanceof Error ? err.message : 'Error cargando artículos del mes.');
        }
      } finally {
        if (!cancelled) setLoadingItems(false);
      }
    }
    void loadItems();
    return () => {
      cancelled = true;
    };
  }, [user, paidInvoices, notify]);

  const summary = useMemo(() => {
    let totalSales = 0;
    let totalTax = 0;
    let totalDiscount = 0;
    let totalCost = 0;

    for (const inv of paidInvoices) {
      totalSales += inv.total;
      totalTax += inv.taxAmount;
      totalDiscount += inv.discountAmount;
      totalCost += inv.estimatedCost;
    }

    const netRevenue = roundMoney(totalSales - totalTax);
    const grossProfit = roundMoney(netRevenue - totalCost);
    const avgTicket = paidInvoices.length > 0 ? roundMoney(totalSales / paidInvoices.length) : 0;

    return {
      totalSales: roundMoney(totalSales),
      totalTax: roundMoney(totalTax),
      totalDiscount: roundMoney(totalDiscount),
      grossProfit,
      avgTicket,
      count: paidInvoices.length,
    };
  }, [paidInvoices]);

  const dailySeries = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const daysInMonth = year && month ? new Date(year, month, 0).getDate() : 30;
    const totals = Array.from({ length: daysInMonth }, (_, i) => ({
      day: i + 1,
      total: 0,
      count: 0,
    }));

    for (const inv of paidInvoices) {
      const idx = inv.dayOfMonth - 1;
      if (idx >= 0 && idx < totals.length) {
        totals[idx].total = roundMoney(totals[idx].total + inv.total);
        totals[idx].count += 1;
      }
    }
    const maxDayTotal = Math.max(0, ...totals.map((d) => d.total));
    return { days: totals, maxDayTotal };
  }, [paidInvoices, selectedMonth]);

  const paymentBreakdown = useMemo(() => {
    const map: Record<PaymentMethod, { total: number; count: number }> = {
      efectivo: { total: 0, count: 0 },
      tarjeta: { total: 0, count: 0 },
      transferencia: { total: 0, count: 0 },
      credito: { total: 0, count: 0 },
    };
    for (const inv of paidInvoices) {
      map[inv.paymentMethod].total = roundMoney(map[inv.paymentMethod].total + inv.total);
      map[inv.paymentMethod].count += 1;
    }
    return (Object.keys(map) as PaymentMethod[]).map((method) => ({
      method,
      label: PAYMENT_METHOD_LABELS[method],
      ...map[method],
      share: summary.totalSales > 0 ? Math.round((map[method].total / summary.totalSales) * 100) : 0,
    }));
  }, [paidInvoices, summary.totalSales]);

  const topProducts = useMemo(() => {
    const map = new Map<
      string,
      { productId: string; name: string; unit: string; quantity: number; revenue: number; profit: number }
    >();
    for (const item of monthlyItems) {
      const existing = map.get(item.productId);
      const itemProfit = roundMoney((item.unitPrice - item.costPrice) * item.quantity);
      if (existing) {
        existing.quantity = roundMoney(existing.quantity + item.quantity);
        existing.revenue = roundMoney(existing.revenue + item.lineTotal);
        existing.profit = roundMoney(existing.profit + itemProfit);
      } else {
        map.set(item.productId, {
          productId: item.productId,
          name: item.productName,
          unit: item.unit,
          quantity: item.quantity,
          revenue: item.lineTotal,
          profit: itemProfit,
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 15);
  }, [monthlyItems]);

  const handleDownloadCsv = () => {
    const headers = [
      'Mes',
      'Factura',
      'Día',
      'Cliente',
      'Documento',
      'Método Pago',
      'Subtotal',
      'Descuento',
      'IVA',
      'Total',
      'Estado',
    ];
    const rows = monthInvoices.map((inv) => [
      inv.monthKey,
      inv.invoiceNumber,
      inv.dayOfMonth,
      inv.clientName,
      inv.clientDocument,
      PAYMENT_METHOD_LABELS[inv.paymentMethod],
      inv.subtotal.toFixed(2),
      inv.discountAmount.toFixed(2),
      inv.taxAmount.toFixed(2),
      inv.total.toFixed(2),
      inv.status,
    ]);
    downloadCsv(`reporte-mensual-${selectedMonth}.csv`, headers, rows);
    notify('success', `Reporte ${selectedMonth} exportado en CSV.`);
  };

  return (
    <div className="p-4 lg:p-6 space-y-5 pb-24 lg:pb-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Reportes Mensuales de Ventas
          </h1>
          <p className="text-sm text-slate-500">
            {store?.businessName || 'Ferretería Hernández'} · {formatMonthLabel(selectedMonth)}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-xl px-3 min-h-[44px]">
            <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || getCurrentMonthKey())}
              aria-label="Seleccionar mes del reporte"
              className="text-sm font-mono font-semibold text-slate-900 focus:outline-none bg-transparent"
            />
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
        </div>
      </div>

      {/* KPI Cards (all start at 0) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Ventas totales del mes</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-orange-600 mt-1 block">
            {formatMoney(summary.totalSales, currency)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Facturas válidas</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1 block">
            {summary.count}
          </span>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            {voidedCount} anuladas
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Ticket promedio</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1 block">
            {formatMoney(summary.avgTicket, currency)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Utilidad bruta estimada</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1 block">
            {formatMoney(summary.grossProfit, currency)}
          </span>
        </div>
      </div>

      {/* Daily Sales Chart */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Ventas diarias del mes</h2>
            <p className="text-xs text-slate-500">
              Distribución diaria de ingresos netos cobrados en {formatMonthLabel(selectedMonth)}.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            IVA recaudado: {formatMoney(summary.totalTax, currency)} · Descuentos:{' '}
            {formatMoney(summary.totalDiscount, currency)}
          </span>
        </div>

        {paidInvoices.length === 0 ? (
          <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 rounded-xl">
            <BarChart3 className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              Sin ventas registradas en {formatMonthLabel(selectedMonth)}
            </p>
            <p className="text-xs text-slate-500">
              Las ventas que factures en este mes aparecerán graficadas día por día.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[540px] h-48 flex items-end gap-1.5 pt-6">
              {dailySeries.days.map((d) => {
                const heightPct =
                  dailySeries.maxDayTotal > 0 ? Math.max(4, (d.total / dailySeries.maxDayTotal) * 100) : 0;
                return (
                  <div
                    key={d.day}
                    className="flex-1 flex flex-col items-center justify-end h-full group relative"
                    title={`Día ${d.day}: ${formatMoney(d.total, currency)} (${d.count} facturas)`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        style={{ height: d.total > 0 ? `${heightPct}%` : '3px' }}
                        className={`w-full max-w-[18px] rounded-t-md transition-colors ${
                          d.total > 0 ? 'bg-orange-500 group-hover:bg-orange-600' : 'bg-slate-200'
                        }`}
                      />
                    </div>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500 mt-1.5">
                      {d.day}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Payment Breakdown + Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Por método de pago</h2>
          <div className="space-y-3">
            {paymentBreakdown.map((pm) => (
              <div key={pm.method} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">
                    {pm.label} ({pm.count})
                  </span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">
                    {formatMoney(pm.total, currency)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${pm.share}%` }}
                    className="h-full bg-slate-900 rounded-full transition-all"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Productos más vendidos del mes</h2>
            {loadingItems && <span className="text-xs text-slate-500">Calculando...</span>}
          </div>

          {topProducts.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Aún no hay productos vendidos en este período.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2 pr-3">Producto</th>
                    <th className="py-2 px-3 text-right">Cantidad</th>
                    <th className="py-2 px-3 text-right">Ingreso</th>
                    <th className="py-2 pl-3 text-right">Utilidad est.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {topProducts.map((tp) => (
                    <tr key={tp.productId}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{tp.name}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(tp.quantity)} {tp.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatMoney(tp.revenue, currency)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                        {formatMoney(tp.profit, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
