import { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Clock, Inbox, Shirt, Trash2, X } from 'lucide-react';
import {
  DELIVERY_LABELS,
  ORDER_STATUS_LABELS,
  type Order,
  type OrderStatus,
} from '../../shared/types';
import { ApiRequestError, api } from '../../lib/api';
import { formatDateTime, formatPeso } from '../../lib/format';
import { ModalShell } from '../../components/ModalShell';
import type { Notify } from './AdminDashboard';

type AdminRequestsProps = {
  orders: Order[];
  onRefresh: () => Promise<void>;
  notify: Notify;
};

type RequestFilter = 'ALL' | OrderStatus;

const FILTERS: Array<{ value: RequestFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'DECLINED', label: 'Declined' },
];

const STATUS_ORDER: Record<OrderStatus, number> = {
  PENDING: 0,
  APPROVED: 1,
  COMPLETED: 2,
  DECLINED: 3,
};

export function AdminRequests({ orders, onRefresh, notify }: AdminRequestsProps) {
  const [filter, setFilter] = useState<RequestFilter>('ALL');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Order | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const counts: Record<RequestFilter, number> = {
    ALL: orders.length,
    PENDING: orders.filter((order) => order.status === 'PENDING').length,
    APPROVED: orders.filter((order) => order.status === 'APPROVED').length,
    COMPLETED: orders.filter((order) => order.status === 'COMPLETED').length,
    DECLINED: orders.filter((order) => order.status === 'DECLINED').length,
  };

  const visibleOrders = orders
    .filter((order) => filter === 'ALL' || order.status === filter)
    .sort((a, b) => {
      const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      if (statusDiff !== 0) return statusDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  async function updateStatus(order: Order, status: 'APPROVED' | 'DECLINED' | 'COMPLETED') {
    if (busyId !== null) return;
    setBusyId(order.id);
    try {
      await api.admin.updateOrderStatus(order.id, status);
      await onRefresh();
      if (status === 'APPROVED') {
        notify(`Approved ${order.reference}. Stock was updated.`);
      } else if (status === 'DECLINED') {
        notify(`Declined ${order.reference}. Stock was not changed.`);
      } else {
        notify(`Marked ${order.reference} as completed.`);
      }
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 409) {
        await onRefresh();
      }
      notify(error instanceof Error ? error.message : 'We could not update the request.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await api.admin.deleteOrder(deleting.id);
      const reference = deleting.reference;
      setDeleting(null);
      await onRefresh();
      notify(`Deleted request ${reference}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'We could not delete the request.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      <div className="admin-note">
        <CheckCircle2 size={18} aria-hidden="true" />
        <p>
          Approving a request takes the pair off the rack. Check your messages first, then approve.
          Declining keeps the stock as it is.
        </p>
      </div>

      <div className="request-filters" role="group" aria-label="Filter requests by status">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`chip chip--admin ${filter === item.value ? 'is-active' : ''}`}
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
          >
            {item.label}
            <span>{counts[item.value]}</span>
          </button>
        ))}
      </div>

      {visibleOrders.length === 0 ? (
        <div className="panel-card">
          <div className="panel-empty">
            <span className="panel-empty-icon">
              <Inbox size={26} aria-hidden="true" />
            </span>
            <strong>{filter === 'ALL' ? 'No reservation requests yet' : `No ${ORDER_STATUS_LABELS[filter as OrderStatus].toLowerCase()} requests`}</strong>
            <p>
              {filter === 'ALL'
                ? 'When a customer taps “Reserve this pair” on the storefront, the request will land here for your approval.'
                : 'Try another status filter to see the rest of your requests.'}
            </p>
            {filter !== 'ALL' && (
              <button type="button" className="btn btn--soft" onClick={() => setFilter('ALL')}>
                Show all requests
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="request-grid">
          {visibleOrders.map((order) => {
            const busy = busyId === order.id;
            const anyBusy = busyId !== null;
            return (
              <article className={`request-card ${busy ? 'is-busy' : ''}`} key={order.id}>
                <div className="request-card-head">
                  <div>
                    <span className="request-ref-label">Reference</span>
                    <strong className="request-ref">{order.reference}</strong>
                  </div>
                  <span className={`status-pill status-pill--${order.status.toLowerCase()}`}>
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </div>

                <div className="request-product-row">
                  {order.productImage ? (
                    <img src={order.productImage} alt="" width={880} height={1184} loading="lazy" />
                  ) : (
                    <span className="request-mini-placeholder">
                      <Shirt size={20} aria-hidden="true" />
                    </span>
                  )}
                  <div className="request-product-text">
                    <strong>{order.productName}</strong>
                    <span>
                      Size {order.size} · Qty {order.quantity}
                    </span>
                  </div>
                  <div className="request-total">
                    <span>Total</span>
                    <strong>{formatPeso(order.totalCentavos)}</strong>
                  </div>
                </div>

                <dl className="request-details">
                  <div>
                    <dt>Customer</dt>
                    <dd>{order.customerName}</dd>
                  </div>
                  <div>
                    <dt>Contact</dt>
                    <dd>{order.contact}</dd>
                  </div>
                  <div>
                    <dt>Delivery</dt>
                    <dd>{DELIVERY_LABELS[order.deliveryMethod]}</dd>
                  </div>
                  {order.address && (
                    <div className="request-detail-wide">
                      <dt>Address</dt>
                      <dd>{order.address}</dd>
                    </div>
                  )}
                  {order.notes && (
                    <div className="request-detail-wide">
                      <dt>Notes</dt>
                      <dd>{order.notes}</dd>
                    </div>
                  )}
                </dl>

                <div className="request-card-foot">
                  <span className="request-date">
                    <Clock size={14} aria-hidden="true" />
                    {formatDateTime(order.createdAt)}
                  </span>
                  <div className="request-actions">
                    {order.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          className="btn btn--danger-soft btn--sm"
                          disabled={anyBusy}
                          onClick={() => void updateStatus(order, 'DECLINED')}
                        >
                          <X size={16} aria-hidden="true" />
                          Decline
                        </button>
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          disabled={anyBusy}
                          onClick={() => void updateStatus(order, 'APPROVED')}
                        >
                          <Check size={16} aria-hidden="true" />
                          {busy ? 'Approving…' : 'Approve request'}
                        </button>
                      </>
                    )}
                    {order.status === 'APPROVED' && (
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        disabled={anyBusy}
                        onClick={() => void updateStatus(order, 'COMPLETED')}
                      >
                        <CheckCircle2 size={16} aria-hidden="true" />
                        {busy ? 'Completing…' : 'Mark completed'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      disabled={anyBusy}
                      onClick={() => setDeleting(order)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {deleting && (
        <ModalShell
          onClose={() => (deleteBusy ? undefined : setDeleting(null))}
          labelledBy="delete-order-title"
          size="sm"
        >
          <div className="confirm-delete">
            <span className="confirm-delete-icon">
              <AlertTriangle size={26} aria-hidden="true" />
            </span>
            <p className="eyebrow">Delete request</p>
            <h2 id="delete-order-title">Remove request {deleting.reference}?</h2>
            <p>
              This deletes the request from your admin list for good. The stock is not changed. This
              cannot be undone.
            </p>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setDeleting(null)}
                disabled={deleteBusy}
              >
                Keep it
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => void confirmDelete()}
                disabled={deleteBusy}
              >
                <Trash2 size={17} aria-hidden="true" />
                {deleteBusy ? 'Deleting…' : 'Delete request'}
              </button>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
