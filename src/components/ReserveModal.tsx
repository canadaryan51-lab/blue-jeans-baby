import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Heart, Loader2, Send } from 'lucide-react';
import { DELIVERY_LABELS, type DeliveryMethod, type Order, type Product } from '../shared/types';
import { api } from '../lib/api';
import { availableSizes, formatPeso } from '../lib/format';
import { ModalShell } from './ModalShell';

type ReserveModalProps = {
  product: Product;
  initialSize?: string;
  onClose: () => void;
};

type ReserveForm = {
  customerName: string;
  contact: string;
  deliveryMethod: DeliveryMethod;
  address: string;
  notes: string;
};

const DELIVERY_OPTIONS: Array<{ value: DeliveryMethod; label: string; hint: string }> = [
  { value: 'PICKUP', label: 'Pick up', hint: 'In Pasay' },
  { value: 'LALAMOVE', label: 'Lalamove', hint: 'Book a rider' },
  { value: 'JNT', label: 'J&T', hint: 'Nationwide' },
];

export function ReserveModal({ product, initialSize, onClose }: ReserveModalProps) {
  const available = availableSizes(product.sizeStock);
  const [size, setSize] = useState(
    initialSize && product.sizeStock[initialSize] > 0 ? initialSize : (available[0] ?? ''),
  );
  const [form, setForm] = useState<ReserveForm>({
    customerName: '',
    contact: '',
    deliveryMethod: 'PICKUP',
    address: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<Order | null>(null);

  function updateField<K extends keyof ReserveForm>(key: K, value: ReserveForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!size) {
      setError('Please choose a size.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await api.createOrder({
        productId: product.id,
        size,
        customerName: form.customerName.trim(),
        contact: form.contact.trim(),
        deliveryMethod: form.deliveryMethod,
        address: form.deliveryMethod === 'PICKUP' ? '' : form.address.trim(),
        notes: form.notes.trim(),
      });
      setOrder(created);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'We could not send your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (order) {
    return (
      <ModalShell onClose={onClose} labelledBy="reserve-modal-title" size="md">
        <div className="reserve-success" role="status">
          <span className="success-icon">
            <CheckCircle2 size={34} aria-hidden="true" />
          </span>
          <p className="eyebrow">Request received</p>
          <h2 id="reserve-modal-title">Your request is in!</h2>
          <p className="modal-lead">
            We received your request for <strong>{order.productName}</strong>, size {order.size}.
          </p>
          <div className="reference-box">
            <span>Your reference number</span>
            <strong>{order.reference}</strong>
          </div>
          <p className="success-note">
            We will message you at <strong>{order.contact}</strong> after we check the stock. Keep your
            reference number for follow-ups.
          </p>
          <div className="success-summary">
            <span>{DELIVERY_LABELS[order.deliveryMethod]}</span>
            <strong>{formatPeso(order.totalCentavos)}</strong>
          </div>
          <button type="button" className="btn btn--primary btn--full" onClick={onClose}>
            Done
          </button>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell onClose={onClose} labelledBy="reserve-modal-title" size="md">
      <div className="reserve-modal">
        <p className="eyebrow">Reservation request</p>
        <h2 id="reserve-modal-title">Reserve your pair</h2>
        <p className="modal-lead">
          Send your details and we will check the stock first. No payment is needed yet.
        </p>

        <div className="reserve-product">
          {product.images[0] ? (
            <img src={product.images[0]} alt="" width={880} height={1184} />
          ) : (
            <span className="reserve-product-placeholder">
              <Heart size={20} aria-hidden="true" />
            </span>
          )}
          <div className="reserve-product-text">
            <strong>{product.name}</strong>
            <span>{formatPeso(product.priceCentavos)}</span>
          </div>
          <label className="reserve-size">
            <span>Size</span>
            <select value={size} onChange={(event) => setSize(event.target.value)} disabled={available.length === 0}>
              {available.length === 0 ? (
                <option value="">Sold out</option>
              ) : (
                Object.entries(product.sizeStock).map(([option, stock]) => (
                  <option key={option} value={option} disabled={stock <= 0}>
                    {option}
                    {stock > 0 ? ` · ${stock} left` : ' · sold out'}
                  </option>
                ))
              )}
            </select>
          </label>
        </div>

        {available.length === 0 ? (
          <div className="form-alert" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            This pair is sold out. Please check another style.
          </div>
        ) : (
          <form className="reserve-form" onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-field">
                <label htmlFor="reserve-name">Your name</label>
                <input
                  id="reserve-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Juana Dela Cruz"
                  value={form.customerName}
                  onChange={(event) => updateField('customerName', event.target.value)}
                  required
                  minLength={2}
                  maxLength={80}
                />
              </div>
              <div className="form-field">
                <label htmlFor="reserve-contact">Mobile or social handle</label>
                <input
                  id="reserve-contact"
                  name="contact"
                  type="text"
                  autoComplete="tel"
                  placeholder="09xx xxx xxxx or @yourhandle"
                  value={form.contact}
                  onChange={(event) => updateField('contact', event.target.value)}
                  required
                  minLength={5}
                  maxLength={120}
                />
              </div>
            </div>

            <fieldset className="delivery-field">
              <legend>How do you want to get it?</legend>
              <div className="delivery-options">
                {DELIVERY_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`delivery-option ${form.deliveryMethod === option.value ? 'is-active' : ''}`}
                  >
                    <input
                      type="radio"
                      name="deliveryMethod"
                      value={option.value}
                      checked={form.deliveryMethod === option.value}
                      onChange={() => updateField('deliveryMethod', option.value)}
                    />
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.hint}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {form.deliveryMethod !== 'PICKUP' && (
              <div className="form-field">
                <label htmlFor="reserve-address">Complete delivery address</label>
                <input
                  id="reserve-address"
                  name="address"
                  type="text"
                  autoComplete="street-address"
                  placeholder="House no., street, barangay, city, province"
                  value={form.address}
                  onChange={(event) => updateField('address', event.target.value)}
                  required
                  minLength={8}
                  maxLength={500}
                />
              </div>
            )}

            <div className="form-field">
              <label htmlFor="reserve-notes">
                Notes <span className="optional">optional</span>
              </label>
              <textarea
                id="reserve-notes"
                name="notes"
                rows={3}
                placeholder="Waist size, preferred pick-up time, or a question about the pair."
                value={form.notes}
                onChange={(event) => updateField('notes', event.target.value)}
                maxLength={500}
              />
            </div>

            {error && (
              <div className="form-alert" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                {error}
              </div>
            )}

            <button type="submit" className="btn btn--primary btn--lg btn--full" disabled={submitting}>
              {submitting ? (
                <Loader2 size={18} className="spin" aria-hidden="true" />
              ) : (
                <Send size={17} aria-hidden="true" />
              )}
              {submitting ? 'Sending request…' : 'Send reservation request'}
            </button>
            <p className="reserve-hint">
              This is a request, not a confirmed order. We will contact you before pickup or delivery.
            </p>
          </form>
        )}
      </div>
    </ModalShell>
  );
}
