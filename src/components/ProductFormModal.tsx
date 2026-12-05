import React, { useEffect, useState } from 'react';
import { Camera, Sparkles, X } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { createProduct, updateProduct } from '../lib/posService';
import { HARDWARE_CATEGORIES, PRODUCT_UNITS, type Product } from '../types/pos';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  initialBarcode?: string;
  onClose: () => void;
}

export function ProductFormModal({
  open,
  editingProduct,
  initialBarcode = '',
  onClose,
}: ProductFormModalProps) {
  const { user, store, notify } = usePos();
  const [barcode, setBarcode] = useState('');
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(HARDWARE_CATEGORIES[0]);
  const [unit, setUnit] = useState<string>(PRODUCT_UNITS[0]);
  const [costPrice, setCostPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [stock, setStock] = useState('0');
  const [minStock, setMinStock] = useState('5');
  const [saving, setSaving] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setBarcode(editingProduct.barcode);
      setSku(editingProduct.sku);
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setUnit(editingProduct.unit);
      setCostPrice(String(editingProduct.costPrice));
      setSalePrice(String(editingProduct.salePrice));
      setStock(String(editingProduct.stock));
      setMinStock(String(editingProduct.minStock));
    } else {
      setBarcode(initialBarcode);
      setSku('');
      setName('');
      setCategory(HARDWARE_CATEGORIES[0]);
      setUnit(PRODUCT_UNITS[0]);
      setCostPrice('');
      setSalePrice('');
      setStock('0');
      setMinStock('5');
    }
  }, [open, editingProduct, initialBarcode]);

  if (!open) return null;

  const costNum = Number(costPrice) || 0;
  const saleNum = Number(salePrice) || 0;
  const marginPct =
    costNum > 0 && saleNum > 0 ? (((saleNum - costNum) / costNum) * 100).toFixed(1) : null;

  const handleGenerateBarcode = () => {
    const code = `750${Math.floor(100000000 + Math.random() * 900000000)}`;
    setBarcode(code);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    if (!name.trim()) {
      notify('error', 'El nombre del producto es obligatorio.');
      return;
    }
    setSaving(true);
    const payload = {
      barcode,
      sku,
      name,
      category,
      unit,
      costPrice: Math.max(0, Number(costPrice) || 0),
      salePrice: Math.max(0, Number(salePrice) || 0),
      stock: Math.max(0, Number(stock) || 0),
      minStock: Math.max(0, Number(minStock) || 0),
    };

    try {
      if (editingProduct) {
        await updateProduct(user.uid, editingProduct.id, payload);
        notify('success', 'Producto actualizado.');
      } else {
        await createProduct(user.uid, payload);
        notify('success', 'Producto registrado en inventario.');
      }
      onClose();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'No se pudo guardar el producto.');
    } finally {
      setSaving(false);
    }
  };

  const currency = store?.currency ?? '$';

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label={editingProduct ? 'Editar producto' : 'Nuevo producto'}
      >
        <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl overflow-hidden shadow-xl my-auto">
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">
              {editingProduct ? 'Editar producto' : 'Nuevo producto'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
            <div>
              <label htmlFor="prod-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre del producto *
              </label>
              <input
                id="prod-name"
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Martillo de uña 16 oz mango fibra"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-barcode" className="block text-xs font-semibold text-slate-700 mb-1">
                  Código de barras
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="prod-barcode"
                    type="text"
                    maxLength={64}
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="Escanea o escribe..."
                    className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 text-slate-700 hover:border-orange-500 hover:text-orange-600 transition-colors"
                    title="Escanear con cámara"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateBarcode}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 text-slate-700 hover:border-orange-500 hover:text-orange-600 transition-colors"
                    title="Generar código interno"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="prod-sku" className="block text-xs font-semibold text-slate-700 mb-1">
                  SKU / Código interno
                </label>
                <input
                  id="prod-sku"
                  type="text"
                  maxLength={40}
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Ej. MAR-016"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                  Categoría
                </label>
                <select
                  id="prod-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  {HARDWARE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prod-unit" className="block text-xs font-semibold text-slate-700 mb-1">
                  Unidad de medida
                </label>
                <select
                  id="prod-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  {PRODUCT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-cost" className="block text-xs font-semibold text-slate-700 mb-1">
                  Precio costo ({currency})
                </label>
                <input
                  id="prod-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="prod-sale" className="block text-xs font-semibold text-slate-700">
                    Precio venta ({currency}) *
                  </label>
                  {marginPct !== null && (
                    <span className="text-[11px] font-mono tabular-nums text-emerald-700 font-semibold">
                      +{marginPct}% margen
                    </span>
                  )}
                </div>
                <input
                  id="prod-sale"
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-stock" className="block text-xs font-semibold text-slate-700 mb-1">
                  Stock actual
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  min="0"
                  step="any"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label htmlFor="prod-min-stock" className="block text-xs font-semibold text-slate-700 mb-1">
                  Alerta stock mínimo
                </label>
                <input
                  id="prod-min-stock"
                  type="number"
                  min="0"
                  step="any"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-50 transition-colors"
              >
                {saving ? 'Guardando...' : editingProduct ? 'Guardar cambios' : 'Crear producto'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        title="Escanear código para producto"
        onDetected={(code) => {
          setBarcode(code);
          setScannerOpen(false);
        }}
        onClose={() => setScannerOpen(false)}
      />
    </>
  );
}
