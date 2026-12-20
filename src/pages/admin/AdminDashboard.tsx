import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Inbox,
  LayoutDashboard,
  Loader2,
  LogOut,
  RefreshCw,
  Settings,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import type {
  AdminOverview as AdminOverviewData,
  Order,
  Product,
  StoreSettings,
} from '../../shared/types';
import { ApiRequestError, api } from '../../lib/api';
import { Logo } from '../../components/Logo';
import { AdminOverview } from './AdminOverview';
import { AdminProducts } from './AdminProducts';
import { AdminRequests } from './AdminRequests';
import { AdminSettings } from './AdminSettings';

export type AdminTab = 'overview' | 'products' | 'requests' | 'settings';
export type NotifyType = 'success' | 'error';
export type Notify = (message: string, type?: NotifyType) => void;

type AdminDashboardProps = {
  username: string;
  onLogout: () => void;
};

const TAB_COPY: Record<AdminTab, { title: string; subtitle: string }> = {
  overview: { title: 'Shop overview', subtitle: 'A quick look at your denim rack and pending requests.' },
  products: { title: 'Products', subtitle: 'Add new arrivals, update stock, and manage your rack.' },
  requests: { title: 'Reservation requests', subtitle: 'Approve requests to confirm stock and update inventory.' },
  settings: { title: 'Store settings', subtitle: 'Edit your landing page, shop story, delivery notes, and social links.' },
};

const NAV_ITEMS: Array<{ tab: AdminTab; label: string; Icon: typeof LayoutDashboard }> = [
  { tab: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { tab: 'products', label: 'Products', Icon: ShoppingBag },
  { tab: 'requests', label: 'Requests', Icon: Inbox },
  { tab: 'settings', label: 'Store settings', Icon: Settings },
];

export function AdminDashboard({ username, onLogout }: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState<{ message: string; type: NotifyType } | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback<Notify>((message, type = 'success') => {
    setToast({ message, type });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const loadData = useCallback(
    async (initial: boolean) => {
      if (initial) setLoading(true);
      try {
        const [nextOverview, nextProducts, nextOrders, nextSettings] = await Promise.all([
          api.admin.getOverview(),
          api.admin.getProducts(),
          api.admin.getOrders(),
          api.admin.getSettings(),
        ]);
        setOverview(nextOverview);
        setProducts(nextProducts.data);
        setOrders(nextOrders.data);
        setSettings(nextSettings);
        setLoadError('');
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          onLogout();
          return;
        }
        const message = error instanceof Error ? error.message : 'We could not load the admin data.';
        if (initial) setLoadError(message);
        else notify(message, 'error');
      } finally {
        if (initial) setLoading(false);
      }
    },
    [notify, onLogout],
  );

  useEffect(() => {
    void loadData(true);
  }, [loadData]);

  const refreshAll = useCallback(async () => {
    await loadData(false);
  }, [loadData]);

  const handleCreateHandled = useCallback(() => setOpenCreate(false), []);

  function handleAddProduct() {
    setTab('products');
    setOpenCreate(true);
  }

  function changeTab(next: AdminTab) {
    setTab(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleLogout() {
    try {
      await api.admin.logout();
    } catch {
      // The local session is cleared even if the server is unreachable.
    }
    onLogout();
  }

  const copy = TAB_COPY[tab];
  const pendingCount = overview?.pendingRequests ?? 0;

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Link to="/" className="admin-brand" aria-label="Blue Jeans Baby storefront">
          <Logo size="sm" />
          <span>
            <strong>Blue Jeans Baby</strong>
            <small>Shop manager</small>
          </span>
        </Link>

        <nav className="admin-nav" aria-label="Admin sections">
          {NAV_ITEMS.map(({ tab: itemTab, label, Icon }) => (
            <button
              key={itemTab}
              type="button"
              className={`admin-nav-item ${tab === itemTab ? 'is-active' : ''}`}
              aria-current={tab === itemTab ? 'page' : undefined}
              onClick={() => changeTab(itemTab)}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              {itemTab === 'requests' && pendingCount > 0 && (
                <span className="admin-nav-badge" aria-label={`${pendingCount} pending`}>
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <Link to="/" className="admin-side-link">
            <ExternalLink size={16} aria-hidden="true" />
            View store
          </Link>
          <button type="button" className="admin-side-link" onClick={handleLogout}>
            <LogOut size={16} aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-kicker">Blue Jeans Baby · Shop room</p>
            <h1>{copy.title}</h1>
            <p>{copy.subtitle}</p>
          </div>
          {tab !== 'overview' && overview && (
            <div className="admin-topbar-stats" aria-label="Shop snapshot">
              <span>{overview.activeProducts} live</span>
              <span>{pendingCount} pending</span>
            </div>
          )}
        </header>

        {loading && (
          <div className="admin-loading" role="status">
            <Loader2 size={26} className="spin" aria-hidden="true" />
            <p>Loading your shop room…</p>
          </div>
        )}

        {!loading && loadError && (
          <div className="state-card state-card--error" role="alert">
            <AlertCircle size={28} aria-hidden="true" />
            <h3>We could not open the shop room.</h3>
            <p>{loadError}</p>
            <button type="button" className="btn btn--primary" onClick={() => void loadData(true)}>
              <RefreshCw size={16} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {!loading && !loadError && overview && settings && (
          <>
            {tab === 'overview' && (
              <AdminOverview
                username={username}
                overview={overview}
                orders={orders}
                products={products}
                onNavigate={changeTab}
                onAddProduct={handleAddProduct}
              />
            )}
            {tab === 'products' && (
              <AdminProducts
                products={products}
                openCreate={openCreate}
                onCreateHandled={handleCreateHandled}
                onRefresh={refreshAll}
                notify={notify}
              />
            )}
            {tab === 'requests' && (
              <AdminRequests orders={orders} onRefresh={refreshAll} notify={notify} />
            )}
            {tab === 'settings' && (
              <AdminSettings
                settings={settings}
                onSaved={setSettings}
                notify={notify}
              />
            )}
          </>
        )}
      </div>

      {toast && (
        <div className={`admin-toast admin-toast--${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
          {toast.type === 'error' ? (
            <XCircle size={18} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={18} aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          <button type="button" className="admin-toast-close" onClick={() => setToast(null)} aria-label="Dismiss message">
            <XCircle size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
