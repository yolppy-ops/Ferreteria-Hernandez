import React, { useState } from 'react';
import {
  BarChart3,
  FileText,
  Hammer,
  LogOut,
  Package,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { ClientFormModal } from './components/ClientFormModal';
import { ClientsView } from './components/ClientsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryView } from './components/InventoryView';
import { InvoicesView } from './components/InvoicesView';
import { PosView } from './components/PosView';
import { ProductFormModal } from './components/ProductFormModal';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { PosProvider, usePos } from './context/PosContext';
import type { AppTab, Client, Product } from './types/pos';

const NAV_ITEMS: { id: AppTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pos', label: 'Caja POS', shortLabel: 'Caja', icon: ShoppingCart },
  { id: 'inventory', label: 'Inventario', shortLabel: 'Stock', icon: Package },
  { id: 'clients', label: 'Clientes', shortLabel: 'Clientes', icon: Users },
  { id: 'invoices', label: 'Facturación', shortLabel: 'Facturas', icon: FileText },
  { id: 'reports', label: 'Reportes', shortLabel: 'Reportes', icon: BarChart3 },
  { id: 'settings', label: 'Ajustes', shortLabel: 'Ajustes', icon: Settings },
];

function PosShell() {
  const {
    user,
    authReady,
    storeReady,
    store,
    cart,
    setSelectedClientId,
    signInWithGoogle,
    signOutUser,
    toasts,
    dismissToast,
  } = usePos();

  const [activeTab, setActiveTab] = useState<AppTab>('pos');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [initialBarcode, setInitialBarcode] = useState('');

  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  if (!authReady || (user && !storeReady)) {
    return (
      <div className="min-h-screen bg-[#F4F8FF] flex flex-col items-center justify-center p-6 gap-3">
        <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
          <Hammer className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-slate-700">Cargando Ferretería Hernández POS...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F4F8FF] flex flex-col justify-center p-6">
        <div className="max-w-md w-full mx-auto bg-white border border-sky-200/80 rounded-3xl p-7 sm:p-9 space-y-6 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Hammer className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Ferretería Hernández
              </h1>
              <p className="text-xs text-slate-500">Sistema Punto de Venta</p>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold text-slate-900 leading-tight text-balance">
              Control total en caja, inventario y reportes mensuales
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Inicia sesión para comenzar con tu base de datos limpia en 0, sincronizada entre tu
              celular y computadora con soporte para lector de códigos de barras.
            </p>
          </div>

          <ul className="space-y-2 text-xs text-slate-600 border-t border-b border-sky-100 py-4">
            <li>• Caja rápida con lector USB/Bluetooth y cámara del celular</li>
            <li>• Inventario en tiempo real con alertas de stock mínimo</li>
            <li>• Facturación imprimible, directorio de clientes y reportes mensuales CSV</li>
          </ul>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
          >
            Ingresar con Google
          </button>
        </div>
      </div>
    );
  }

  const businessTitle = store?.businessName || 'Ferretería Hernández';
  const totalCartItems = cart.reduce((s, c) => s + c.quantity, 0);

  return (
    <div className="min-h-screen bg-[#F4F8FF] flex flex-col lg:flex-row">
      {/* Desktop Light-Blue Sidebar */}
      <aside className="no-print hidden lg:flex w-60 shrink-0 bg-sky-50/90 border-r border-sky-200/80 text-slate-800 flex-col justify-between">
        <div className="p-4 space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Hammer className="w-5 h-5" />
            </div>
            <span className="font-display font-extrabold text-base tracking-tight text-slate-900 truncate">
              {businessTitle}
            </span>
          </div>

          <nav className="space-y-1" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-sky-100/80 hover:text-blue-900'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'pos' && totalCartItems > 0 && (
                    <span className="font-mono tabular-nums text-xs font-bold opacity-90">
                      {totalCartItems}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-sky-200/80 space-y-2">
          <p className="text-xs text-slate-500 truncate px-2">{user.email}</p>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-sky-100/80 hover:text-slate-900 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Mobile Compact Light-Blue Top Header (<=52px) */}
      <header className="no-print lg:hidden sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-sky-200/80 text-slate-900 px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Hammer className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-sm truncate">{businessTitle}</span>
        </div>
        <button
          type="button"
          onClick={() => void signOutUser()}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:text-blue-700"
          aria-label="Cerrar sesión"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col lg:h-screen lg:overflow-y-auto">
        {activeTab === 'pos' && (
          <PosView
            onNavigateTab={setActiveTab}
            onQuickCreateProductWithBarcode={(code) => {
              setEditingProduct(null);
              setInitialBarcode(code);
              setProductModalOpen(true);
            }}
            onQuickCreateClient={() => {
              setEditingClient(null);
              setClientModalOpen(true);
            }}
          />
        )}
        {activeTab === 'inventory' && (
          <InventoryView
            onNewProduct={() => {
              setEditingProduct(null);
              setInitialBarcode('');
              setProductModalOpen(true);
            }}
            onEditProduct={(prod) => {
              setEditingProduct(prod);
              setInitialBarcode('');
              setProductModalOpen(true);
            }}
          />
        )}
        {activeTab === 'clients' && (
          <ClientsView
            onNewClient={() => {
              setEditingClient(null);
              setClientModalOpen(true);
            }}
            onEditClient={(cli) => {
              setEditingClient(cli);
              setClientModalOpen(true);
            }}
          />
        )}
        {activeTab === 'invoices' && <InvoicesView onNavigateTab={setActiveTab} />}
        {activeTab === 'reports' && <ReportsView />}
        {activeTab === 'settings' && <SettingsView />}
      </main>

      {/* Mobile Bottom Tab Bar (56px + safe area) */}
      <nav
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-sky-200/80 pb-safe"
        aria-label="Menú móvil"
      >
        <div className="grid grid-cols-6 h-14">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-blue-600' : 'text-slate-500 hover:text-blue-700'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full px-0.5">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Shared Modals */}
      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        initialBarcode={initialBarcode}
        onClose={() => setProductModalOpen(false)}
      />

      <ClientFormModal
        open={clientModalOpen}
        editingClient={editingClient}
        onCreated={(newClientId) => {
          setSelectedClientId(newClientId);
        }}
        onClose={() => setClientModalOpen(false)}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="no-print fixed top-16 lg:top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl px-4 py-3 text-xs font-semibold shadow-lg border flex items-center justify-between gap-3 ${
                t.type === 'error'
                  ? 'bg-red-600 text-white border-red-700'
                  : t.type === 'success'
                    ? 'bg-blue-600 text-white border-blue-700'
                    : 'bg-white text-slate-900 border-sky-200'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-75 hover:opacity-100 shrink-0"
                aria-label="Cerrar notificación"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PosProvider>
        <PosShell />
      </PosProvider>
    </ErrorBoundary>
  );
}
