import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { updateStoreSettings } from '../lib/posService';

export function SettingsView() {
  const { user, store, notify } = usePos();
  const [businessName, setBusinessName] = useState('Ferretería Hernández');
  const [taxId, setTaxId] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState('$');
  const [taxRate, setTaxRate] = useState('16');
  const [invoicePrefix, setInvoicePrefix] = useState('FH-');
  const [receiptFooter, setReceiptFooter] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!store) return;
    setBusinessName(store.businessName);
    setTaxId(store.taxId);
    setPhone(store.phone);
    setAddress(store.address);
    setCurrency(store.currency);
    setTaxRate(String(store.taxRate));
    setInvoicePrefix(store.invoicePrefix);
    setReceiptFooter(store.receiptFooter);
  }, [store]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    setSaving(true);
    try {
      await updateStoreSettings(user.uid, {
        businessName,
        taxId,
        phone,
        address,
        currency,
        taxRate: Math.min(50, Math.max(0, Number(taxRate) || 0)),
        invoicePrefix,
        receiptFooter,
      });
      notify('success', 'Configuración guardada correctamente.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'No se pudo guardar la configuración.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-5 pb-24 lg:pb-6 max-w-3xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Configuración</h1>
        <p className="text-sm text-slate-500">
          Datos fiscales, moneda, tasa de impuesto e impresión de facturas.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Nombre de la ferretería *
            </label>
            <input
              id="set-name"
              type="text"
              required
              maxLength={100}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label htmlFor="set-taxid" className="block text-xs font-semibold text-slate-700 mb-1">
              NIT / RFC / RUC del negocio
            </label>
            <input
              id="set-taxid"
              type="text"
              maxLength={40}
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              placeholder="Identificación fiscal"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-phone" className="block text-xs font-semibold text-slate-700 mb-1">
              Teléfono
            </label>
            <input
              id="set-phone"
              type="tel"
              maxLength={30}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label htmlFor="set-address" className="block text-xs font-semibold text-slate-700 mb-1">
              Dirección
            </label>
            <input
              id="set-address"
              type="text"
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="set-currency" className="block text-xs font-semibold text-slate-700 mb-1">
              Símbolo de moneda
            </label>
            <input
              id="set-currency"
              type="text"
              required
              maxLength={6}
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              placeholder="$"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label htmlFor="set-tax" className="block text-xs font-semibold text-slate-700 mb-1">
              Impuesto / IVA (%)
            </label>
            <input
              id="set-tax"
              type="number"
              min="0"
              max="50"
              step="0.5"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label htmlFor="set-prefix" className="block text-xs font-semibold text-slate-700 mb-1">
              Prefijo de factura
            </label>
            <input
              id="set-prefix"
              type="text"
              required
              maxLength={10}
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
              placeholder="FH-"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-footer" className="block text-xs font-semibold text-slate-700 mb-1">
            Mensaje al pie de la factura
          </label>
          <input
            id="set-footer"
            type="text"
            maxLength={200}
            value={receiptFooter}
            onChange={(e) => setReceiptFooter(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Correlativo actual: {store?.invoiceCounter ?? 0}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Guardando...' : 'Guardar configuración'}
          </button>
        </div>
      </form>
    </div>
  );
}
