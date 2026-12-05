import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Receipt, Search, Trash2, Users, X } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { formatMoney, formatTimestamp } from '../lib/format';
import { deleteClient } from '../lib/posService';
import type { Client } from '../types/pos';

interface ClientsViewProps {
  onNewClient: () => void;
  onEditClient: (client: Client) => void;
}

export function ClientsView({ onNewClient, onEditClient }: ClientsViewProps) {
  const { user, store, clients, invoices, notify } = usePos();
  const [search, setSearch] = useState('');
  const [historyClient, setHistoryClient] = useState<Client | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currency = store?.currency ?? '$';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.documentId.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q),
    );
  }, [clients, search]);

  const clientInvoices = useMemo(() => {
    if (!historyClient) return [];
    return invoices.filter((inv) => inv.clientId === historyClient.id);
  }, [invoices, historyClient]);

  const handleConfirmDelete = async () => {
    if (!user || !deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteClient(user.uid, deleteTarget.id);
      notify('success', `Cliente "${deleteTarget.name}" eliminado.`);
      setDeleteTarget(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'No se pudo eliminar el cliente.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-5 pb-24 lg:pb-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Clientes</h1>
          <p className="text-sm text-slate-500">
            Directorio de clientes, datos fiscales e historial de compras.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewClient}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Nuevo cliente
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 max-w-md">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Clientes registrados</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1 block">
            {clients.length}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-medium text-slate-500 block">Compras acumuladas</span>
          <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1 block">
            {formatMoney(
              clients.reduce((s, c) => s + c.totalSpent, 0),
              currency,
            )}
          </span>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente por nombre, NIT/RFC o teléfono..."
          className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
      </div>

      {clients.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <Users className="w-9 h-9 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Sin clientes registrados</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Puedes vender como Consumidor Final o registrar tus clientes frecuentes y constructoras
            para llevar su historial de facturación.
          </p>
          <button
            type="button"
            onClick={onNewClient}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Registrar primer cliente
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          No hay clientes que coincidan con tu búsqueda.
        </div>
      ) : (
        <>
          <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-4">Cliente</th>
                    <th className="py-3 px-4">NIT / RFC</th>
                    <th className="py-3 px-4">Contacto</th>
                    <th className="py-3 px-4 text-right">Facturas</th>
                    <th className="py-3 px-4 text-right">Total comprado</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((client) => (
                    <tr key={client.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{client.name}</p>
                        {client.address && <p className="text-xs text-slate-500">{client.address}</p>}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">
                        {client.documentId || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <p>{client.phone || '—'}</p>
                        {client.email && <p className="text-slate-400">{client.email}</p>}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {client.invoiceCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatMoney(client.totalSpent, currency)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setHistoryClient(client)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-orange-600 transition-colors"
                            title="Ver compras"
                          >
                            <Receipt className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditClient(client)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            title="Editar"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(client)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:hidden space-y-3">
            {filtered.map((client) => (
              <div key={client.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900">{client.name}</h3>
                    <p className="text-xs text-slate-500">
                      {client.documentId || 'Sin documento'} · {client.phone || 'Sin teléfono'}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-bold text-slate-900 shrink-0">
                    {formatMoney(client.totalSpent, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {client.invoiceCount} facturas
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setHistoryClient(client)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700"
                      aria-label="Ver compras"
                    >
                      <Receipt className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditClient(client)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700"
                      aria-label="Editar cliente"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(client)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-red-600"
                      aria-label="Eliminar cliente"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Client Purchase History Modal */}
      {historyClient && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">{historyClient.name}</h3>
                <p className="text-xs text-slate-500">Historial de facturas</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryClient(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[65vh] overflow-y-auto divide-y divide-slate-100">
              {clientInvoices.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Este cliente aún no tiene facturas registradas.
                </p>
              ) : (
                clientInvoices.map((inv) => (
                  <div key={inv.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-mono font-semibold text-slate-900">{inv.invoiceNumber}</p>
                      <p className="text-xs text-slate-500">{formatTimestamp(inv.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono tabular-nums font-bold text-slate-900">
                        {formatMoney(inv.total, currency)}
                      </p>
                      <p
                        className={`text-xs font-semibold ${
                          inv.status === 'anulada' ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {inv.status === 'anulada' ? 'Anulada' : 'Pagada'}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Eliminar cliente</h3>
            <p className="text-sm text-slate-600">
              ¿Seguro que deseas eliminar a <strong>{deleteTarget.name}</strong>? Las facturas ya
              emitidas conservarán su registro histórico.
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
    </div>
  );
}
