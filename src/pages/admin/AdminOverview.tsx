import {
  AlertCircle,
  ArrowRight,
  Clock,
  Inbox,
  Plus,
  Settings,
  Shirt,
  Sparkles,
  Truck,
} from 'lucide-react';
import type { AdminOverview as AdminOverviewData, Order, Product } from '../../shared/types';
import { ORDER_STATUS_LABELS } from '../../shared/types';
import { availableSizes, formatDateTime, formatPeso } from '../../lib/format';
import type { AdminTab } from './AdminDashboard';

type AdminOverviewProps = {
  username: string;
  overview: AdminOverviewData;
  orders: Order[];
  products: Product[];
  onNavigate: (tab: AdminTab) => void;
  onAddProduct: () => void;
};

export function AdminOverview({
  username,
  overview,
  orders,
  products,
  onNavigate,
  onAddProduct,
}: AdminOverviewProps) {
  const today = new Date().toLocaleDateString('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const watchProducts = products
    .filter((product) => product.isActive && product.totalStock <= 2)
    .sort((a, b) => a.totalStock - b.totalStock)
    .slice(0, 4);

  const stats: Array<{
    label: string;
    value: number;
    hint: string;
    tone: 'denim' | 'sky' | 'navy' | 'alert';
    Icon: typeof Shirt;
  }> = [
    {
      label: 'Active products',
      value: overview.activeProducts,
      hint: `${overview.soldOut} sold out`,
      tone: 'denim',
      Icon: Shirt,
    },
    {
      label: 'New arrivals',
      value: overview.newArrivals,
      hint: 'Shown with a new badge',
      tone: 'sky',
      Icon: Sparkles,
    },
    {
      label: 'Pending requests',
      value: overview.pendingRequests,
      hint: overview.pendingRequests > 0 ? 'Need your approval' : 'All caught up',
      tone: 'navy',
      Icon: Inbox,
    },
    {
      label: 'Low stock',
      value: overview.lowStock,
      hint: 'Only 1–2 pairs left',
      tone: 'alert',
      Icon: AlertCircle,
    },
  ];

  return (
    <div className="admin-stack">
      <section className="admin-hello">
        <div>
          <p className="admin-hello-date">{today}</p>
          <h2>Hello, {username}!</h2>
          <p>Here is what is happening at Blue Jeans Baby today.</p>
        </div>
        <button type="button" className="btn btn--primary" onClick={onAddProduct}>
          <Plus size={17} aria-hidden="true" />
          Add a new arrival
        </button>
      </section>

      <div className="stat-grid">
        {stats.map(({ label, value, hint, tone, Icon }) => (
          <article className={`stat-card stat-card--${tone}`} key={label}>
            <span className="stat-icon">
              <Icon size={20} aria-hidden="true" />
            </span>
            <p className="stat-label">{label}</p>
            <p className="stat-value">{value}</p>
            <p className="stat-hint">{hint}</p>
          </article>
        ))}
      </div>

      <div className="overview-grid">
        <section className="panel-card">
          <div className="panel-head">
            <div>
              <h3>Recent requests</h3>
              <p>The newest reservation requests from your storefront.</p>
            </div>
            <button type="button" className="text-btn text-btn--dark" onClick={() => onNavigate('requests')}>
              View all
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="panel-empty">
              <span className="panel-empty-icon">
                <Inbox size={24} aria-hidden="true" />
              </span>
              <strong>No requests yet</strong>
              <p>When a customer reserves a pair, it will show up here for your approval.</p>
            </div>
          ) : (
            <ul className="request-mini-list">
              {recentOrders.map((order) => (
                <li key={order.id} className="request-mini">
                  <div className="request-mini-product">
                    {order.productImage ? (
                      <img src={order.productImage} alt="" width={880} height={1184} />
                    ) : (
                      <span className="request-mini-placeholder">
                        <Shirt size={18} aria-hidden="true" />
                      </span>
                    )}
                    <div>
                      <strong>{order.productName}</strong>
                      <span>
                        {order.customerName} · Size {order.size}
                      </span>
                    </div>
                  </div>
                  <div className="request-mini-meta">
                    <span className={`status-pill status-pill--${order.status.toLowerCase()}`}>
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                    <span className="request-mini-date">
                      <Clock size={13} aria-hidden="true" />
                      {formatDateTime(order.createdAt)}
                    </span>
                  </div>
                  <span className="request-mini-price">{formatPeso(order.totalCentavos)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-head">
            <div>
              <h3>Rack watch</h3>
              <p>Low-stock and sold-out styles that may need a refresh.</p>
            </div>
            <button type="button" className="text-btn text-btn--dark" onClick={() => onNavigate('products')}>
              Manage
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>

          {watchProducts.length === 0 ? (
            <div className="panel-empty">
              <span className="panel-empty-icon">
                <Sparkles size={24} aria-hidden="true" />
              </span>
              <strong>Everything is well stocked</strong>
              <p>No active style has 2 pairs or fewer in stock. Your rack is in good shape.</p>
            </div>
          ) : (
            <ul className="watch-list">
              {watchProducts.map((product) => (
                <li key={product.id} className="watch-item">
                  {product.images[0] ? (
                    <img src={product.images[0]} alt="" width={880} height={1184} />
                  ) : (
                    <span className="request-mini-placeholder">
                      <Shirt size={18} aria-hidden="true" />
                    </span>
                  )}
                  <div className="watch-text">
                    <strong>{product.name}</strong>
                    <span>
                      {product.totalStock === 0
                        ? 'Sold out'
                        : `${product.totalStock} left · ${availableSizes(product.sizeStock).join(', ')}`}
                    </span>
                  </div>
                  <span className={`stock-pill ${product.totalStock === 0 ? 'stock-pill--out' : 'stock-pill--low'}`}>
                    {product.totalStock === 0 ? 'Sold out' : 'Low stock'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="quick-actions">
        <button type="button" className="quick-action" onClick={onAddProduct}>
          <span className="quick-action-icon">
            <Plus size={20} aria-hidden="true" />
          </span>
          <span>
            <strong>Add a new arrival</strong>
            <small>Upload photos, set sizes, and publish.</small>
          </span>
          <ArrowRight size={17} aria-hidden="true" />
        </button>
        <button type="button" className="quick-action" onClick={() => onNavigate('requests')}>
          <span className="quick-action-icon">
            <Truck size={20} aria-hidden="true" />
          </span>
          <span>
            <strong>Approve requests</strong>
            <small>
              {overview.pendingRequests > 0
                ? `${overview.pendingRequests} ${overview.pendingRequests === 1 ? 'request is' : 'requests are'} waiting for you.`
                : 'No pending requests right now.'}
            </small>
          </span>
          <ArrowRight size={17} aria-hidden="true" />
        </button>
        <button type="button" className="quick-action" onClick={() => onNavigate('settings')}>
          <span className="quick-action-icon">
            <Settings size={20} aria-hidden="true" />
          </span>
          <span>
            <strong>Paste your social links</strong>
            <small>Add Facebook, Instagram, TikTok, and Threads.</small>
          </span>
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
