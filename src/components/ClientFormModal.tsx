import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { createClient, updateClient } from '../lib/posService';
import type { Client } from '../types/pos';

interface ClientFormModalProps {
  open: boolean;
  editingClient: Client | null;
  onCreated?: (clientId: string) => void;
  onClose: () => void;
}

export function ClientFormModal({
  open,
  editingClient,
  onCreated,
  onClose,
}: ClientFormModalProps) {
  const { user, notify } = usePos();
  const [name, setName] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingClient) {
      setName(editingClient.name);
      setDocumentId(editingClient.documentId);
      setPhone(editingClient.phone);
      setEmail(editingClient.email);
      setAddress(editingClient.address);
      setNotes(editingClient.notes);
    } else {
      setName('');
      setDocumentId('');
      setPhone('');
      setEmail('');
      setAddress('');
      setNotes('');
    }
  }, [open, editingClient]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    if (!name.trim()) {
      notify('error', 'El nombre del cliente es obligatorio.');
      return;
    }
    setSaving(true);
    const payload = { name, documentId, phone, email, address, notes };
    try {
      if (editingClient) {
        await updateClient(user.uid, editingClient.id, payload);
        notify('success', 'Cliente actualizado.');
      } else {
        const newId = await createClient(user.uid, payload);
        notify('success', 'Cliente registrado.');
        onCreated?.(newId);
      }
      onClose();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'No se pudo guardar el cliente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={editingClient ? 'Editar cliente' : 'Nuevo cliente'}
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl my-auto">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">
            {editingClient ? 'Editar cliente' : 'Nuevo cliente'}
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

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div>
            <label htmlFor="cli-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Nombre completo o razón social *
            </label>
            <input
              id="cli-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Constructora del Valle / Juan Pérez"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cli-doc" className="block text-xs font-semibold text-slate-700 mb-1">
                NIT / RFC / Cédula
              </label>
              <input
                id="cli-doc"
                type="text"
                maxLength={40}
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                placeholder="Documento fiscal"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label htmlFor="cli-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Teléfono
              </label>
              <input
                id="cli-phone"
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Número de contacto"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cli-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Correo electrónico
            </label>
            <input
              id="cli-email"
              type="email"
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label htmlFor="cli-address" className="block text-xs font-semibold text-slate-700 mb-1">
              Dirección
            </label>
            <input
              id="cli-address"
              type="text"
              maxLength={200}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Calle, colonia, obra o referencia"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <label htmlFor="cli-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Notas
            </label>
            <textarea
              id="cli-notes"
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Condiciones de crédito, obra, horario..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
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
              {saving ? 'Guardando...' : editingClient ? 'Guardar cambios' : 'Crear cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
