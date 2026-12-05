import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Camera,
  Edit3,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import { formatMoney, formatNumber } from '../lib/format';
import { adjustProductStock, deleteProduct, seedDemoProducts } from '../lib/posService';
import type { Product } from '../types/pos';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface InventoryViewProps {
  onNewProduct: () => void;
  onEditProduct: (product: Product) => void;
}

type StockFilter = 'all' | 'ok' | 'low' | 'out';

export function InventoryView({ onNewProduct, onEditProduct }: InventoryViewProps) {
  const { user, store, products, notify } = usePos();
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [scannerOpen, setScannerOpen] = useState(false);

  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('');
  const [adjustSaving, setAdjustSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);

  const currency = store?.currency ?? '$';

  const metrics = useMemo(() => {
    let totalValue = 0;
    let lowCount = 0;
    let outCount = 0;
    for (const p of products) {
      totalValue += p.costPrice * p.stock;
      if (p.stock <= 0) outCount += 1;
      else if (p.stock <= p.minStock) lowCount += 1;
    }
    return {
      totalProducts: products.length,
      totalValue,
      lowCount,
      outCount,
    };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (stockFilter === 'low' && (p.stock <= 0 || p.stock > p.minStock)) return false;
      if (stockFilter === 'ok' && p.stock <= p.minStock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, stockFilter]);

  const handleConfirmAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !adjustTarget || adjustSaving) return;
    const delta = Number(adjustDelta);
    if (!Number.isFinite(delta) || delta === 0) {
      notify('error', 'Ingresa una cantidad distinta de 0 (positiva para entrada, negativa para salida).');
      return;
    }
    const nextStock = Math.max(0, Number((adjustTarget.stock + delta).toFixed(2)));
    setAdjustSaving(true);
    try {
      await adjustProductStock(user.uid, adjustTarget.id, nextStock);
      notify('success', `Stock actualizado: ${adjustTarget.name} (${formatNumber(nextStock)})`);
      setAdjustTarget(null);
      setAdjustDelta('');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'No se pudo ajustar el stock.');
    } finally {
      setAdjustSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || !deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteProduct(user.uid, deleteTarget.id);
      notify('success', `Producto "${deleteTarget.name}" eliminado.`);
      setDeleteTarget(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'No se pudo eliminar.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!user || seedingDemo) return;
    setSeedingDemo(true);
    try {
      const count = await seedDemoProducts(user.uid, products);
      if (count === 0) {
        notify('info', 'Los 10 productos demo ya estaban registrados.');
      } else {
        notify('success', `Se registraron ${count} productos demo en tu inventario.`);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'No se pudieron cargar los productos demo.');
    } finally {
      setSeedingDemo(false);
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-5 pb-24 lg:pb-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Control de Inventario</h1>
          <p className="text-sm text-slate-500">
            Administra existencias, costos, precios y códigos de barras.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={seedingDemo}
            onClick={() => void handleSeedDemo()}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {seedingDemo ? 'Cargando demo...' : 'Cargar 10 productos demo'}
          </button>
          <button
            type="button"
            onClick={onNewProduct}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Nuevo producto
          </button>
        </div>
      </div>

      {/* KPI Strip (starts at 0) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Total artículos</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1 block">
            {metrics.totalProducts}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Valor costo inventario</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1 block">
            {formatMoney(metrics.totalValue, currency)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Stock bajo</span>
          <span
            className={`text-2xl font-extrabold font-mono tabular-nums mt-1 block ${
              metrics.lowCount > 0 ? 'text-amber-600' : 'text-slate-900'
            }`}
          >
            {metrics.lowCount}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Agotados</span>
          <span
            className={`text-2xl font-extrabold font-mono tabular-nums mt-1 block ${
              metrics.outCount > 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {metrics.outCount}
          </span>
        </div>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, código de barras o SKU..."
              className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-orange-400 hover:text-orange-600 transition-colors"
            title="Buscar escaneando código"
          >
            <Camera className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'ok', label: 'Disponible' },
              { id: 'low', label: 'Stock bajo' },
              { id: 'out', label: 'Agotados' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStockFilter(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                stockFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <Package className="w-9 h-9 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Sin productos en inventario</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            El inventario comienza completamente en 0. Registra herramientas, materiales o tornillería
            con su código de barras y precio.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onNewProduct}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Registrar primer producto
            </button>
            <button
              type="button"
              disabled={seedingDemo}
              onClick={() => void handleSeedDemo()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 transition-colors"
            >
              {seedingDemo ? 'Cargando...' : 'Cargar 10 productos demo'}
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          No hay productos que coincidan con tu búsqueda.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-4">Producto</th>
                    <th className="py-3 px-4">Código / SKU</th>
                    <th className="py-3 px-4 text-right">Costo</th>
                    <th className="py-3 px-4 text-right">P. Venta</th>
                    <th className="py-3 px-4 text-right">Existencia</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((p) => {
                    const isOut = p.stock <= 0;
                    const isLow = !isOut && p.stock <= p.minStock;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{p.name}</p>
                          <p className="text-xs text-slate-500">
                            {p.category} · {p.unit}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">
                          {p.barcode || p.sku || '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                          {formatMoney(p.costPrice, currency)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatMoney(p.salePrice, currency)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span
                            className={`font-mono tabular-nums font-bold ${
                              isOut
                                ? 'text-red-600'
                                : isLow
                                  ? 'text-amber-600'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {formatNumber(p.stock)}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {isOut ? 'Agotado' : isLow ? `Mín: ${formatNumber(p.minStock)}` : 'Disponible'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustTarget(p);
                                setAdjustDelta('');
                              }}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-orange-600 transition-colors"
                              title="Ajustar stock"
                            >
                              <ArrowUpDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProduct(p)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                              title="Editar"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                              title="Eliminar"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filtered.map((p) => {
              const isOut = p.stock <= 0;
              const isLow = !isOut && p.stock <= p.minStock;
              return (
                <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900">{p.name}</h3>
                      <p className="text-xs text-slate-500">
                        {p.category} · {p.barcode || p.sku || p.unit}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-base font-extrabold text-slate-900 shrink-0">
                      {formatMoney(p.salePrice, currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span
                      className={`text-xs font-bold font-mono tabular-nums ${
                        isOut ? 'text-red-600' : isLow ? 'text-amber-600' : 'text-emerald-700'
                      }`}
                    >
                      Stock: {formatNumber(p.stock)} {p.unit}
                      {isOut ? ' (Agotado)' : isLow ? ' (Bajo)' : ''}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustTarget(p);
                          setAdjustDelta('');
                        }}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700"
                        aria-label="Ajustar stock"
                      >
                        <ArrowUpDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditProduct(p)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700"
                        aria-label="Editar producto"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-red-600"
                        aria-label="Eliminar producto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Quick Stock Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Ajustar existencia</h3>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleConfirmAdjust(e)} className="p-5 space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{adjustTarget.name}</p>
                <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                  Stock actual: {formatNumber(adjustTarget.stock)} {adjustTarget.unit}
                </p>
              </div>
              <div>
                <label htmlFor="adj-qty" className="block text-xs font-semibold text-slate-700 mb-1">
                  Cantidad a sumar (+) o restar (-)
                </label>
                <input
                  id="adj-qty"
                  type="number"
                  step="any"
                  required
                  autoFocus
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  placeholder="Ej. 10 o -2"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={adjustSaving}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-50"
                >
                  {adjustSaving ? 'Guardando...' : 'Aplicar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Eliminar producto</h3>
            <p className="text-sm text-slate-600">
              ¿Seguro que deseas eliminar <strong>{deleteTarget.name}</strong> de tu inventario? Esta
              acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? 'Eliminando...' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        title="Buscar producto por código"
        onDetected={(code) => {
          setSearch(code);
          setScannerOpen(false);
        }}
        onClose={() => setScannerOpen(false)}
      />
    </div>
  );
}
