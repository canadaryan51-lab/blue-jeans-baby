import { useEffect, useState } from 'react';
import { AlertTriangle, Pencil, Plus, Search, Shirt, Trash2 } from 'lucide-react';
import type { Product } from '../../shared/types';
import { api } from '../../lib/api';
import { availableSizes, categoryLabel, formatPeso } from '../../lib/format';
import { ModalShell } from '../../components/ModalShell';
import { ProductForm } from './ProductForm';
import type { Notify } from './AdminDashboard';

type AdminProductsProps = {
  products: Product[];
  openCreate: boolean;
  onCreateHandled: () => void;
  onRefresh: () => Promise<void>;
  notify: Notify;
};

export function AdminProducts({
  products,
  openCreate,
  onCreateHandled,
  onRefresh,
  notify,
}: AdminProductsProps) {
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (!openCreate) return;
    setEditing(null);
    setFormOpen(true);
    onCreateHandled();
  }, [openCreate, onCreateHandled]);

  const term = search.trim().toLowerCase();
  const filtered = products.filter(
    (product) =>
      !term ||
      product.name.toLowerCase().includes(term) ||
      product.description.toLowerCase().includes(term) ||
      categoryLabel(product.category).toLowerCase().includes(term),
  );

  function openCreateForm() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEditForm(product: Product) {
    setEditing(product);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  async function handleSaved(_saved: Product, wasEditing: boolean) {
    setFormOpen(false);
    setEditing(null);
    await onRefresh();
    notify(wasEditing ? 'Product updated. Your storefront is in sync.' : 'New product added to the rack.');
  }

  async function toggleProduct(product: Product, field: 'isNew' | 'isActive') {
    if (busyId !== null) return;
    setBusyId(product.id);
    const nextValue = !product[field];
    try {
      const formData = new FormData();
      formData.append('name', product.name);
      formData.append('description', product.description);
      formData.append('price', String(product.priceCentavos / 100));
      formData.append('category', product.category);
      formData.append('sizeStock', JSON.stringify(product.sizeStock));
      formData.append('isNew', String(field === 'isNew' ? nextValue : product.isNew));
      formData.append('isActive', String(field === 'isActive' ? nextValue : product.isActive));
      formData.append('existingImages', JSON.stringify(product.images));
      await api.admin.updateProduct(product.id, formData);
      await onRefresh();
      if (field === 'isNew') {
        notify(nextValue ? `"${product.name}" is now in New arrivals.` : `"${product.name}" was removed from New arrivals.`);
      } else {
        notify(nextValue ? `"${product.name}" is now visible in the shop.` : `"${product.name}" is hidden from the shop.`);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'We could not update the product.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await api.admin.deleteProduct(deleting.id);
      const name = deleting.name;
      setDeleting(null);
      await onRefresh();
      notify(`"${name}" was deleted from the rack.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'We could not delete the product.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      <section className="panel-card">
        <div className="panel-head panel-head--wrap">
          <div>
            <h3>Your denim rack</h3>
            <p>
              {products.length} {products.length === 1 ? 'product' : 'products'} in total. Toggle a switch to
              update the storefront right away.
            </p>
          </div>
          <button type="button" className="btn btn--primary" onClick={openCreateForm}>
            <Plus size={17} aria-hidden="true" />
            Add product
          </button>
        </div>

        {products.length > 0 && (
          <div className="admin-toolbar">
            <div className="search-field search-field--compact">
              <Search size={17} aria-hidden="true" />
              <label className="sr-only" htmlFor="admin-product-search">
                Search products
              </label>
              <input
                id="admin-product-search"
                type="search"
                placeholder="Search by name, description, or type…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <span className="admin-toolbar-count">
              {filtered.length} of {products.length} shown
            </span>
          </div>
        )}

        {products.length === 0 ? (
          <div className="panel-empty">
            <span className="panel-empty-icon">
              <Shirt size={26} aria-hidden="true" />
            </span>
            <strong>Your rack is empty</strong>
            <p>Add your first pair of denim shorts and it will appear on the storefront right away.</p>
            <button type="button" className="btn btn--primary" onClick={openCreateForm}>
              <Plus size={17} aria-hidden="true" />
              Add your first product
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="panel-empty">
            <span className="panel-empty-icon">
              <Search size={24} aria-hidden="true" />
            </span>
            <strong>No products match “{search.trim()}”</strong>
            <p>Try a different name or clear the search.</p>
            <button type="button" className="btn btn--soft" onClick={() => setSearch('')}>
              Clear search
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="product-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Price</th>
                  <th scope="col">Stock</th>
                  <th scope="col">New arrival</th>
                  <th scope="col">Visible</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const busy = busyId === product.id;
                  return (
                    <tr key={product.id} className={!product.isActive ? 'is-hidden-row' : ''}>
                      <td>
                        <div className="table-product">
                          {product.images[0] ? (
                            <img src={product.images[0]} alt="" width={880} height={1184} loading="lazy" />
                          ) : (
                            <span className="table-product-placeholder">
                              <Shirt size={18} aria-hidden="true" />
                            </span>
                          )}
                          <div>
                            <strong>{product.name}</strong>
                            <span>
                              {categoryLabel(product.category)}
                              {!product.isActive && <em> · Hidden</em>}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="table-price">{formatPeso(product.priceCentavos)}</td>
                      <td>
                        {product.totalStock === 0 ? (
                          <span className="stock-pill stock-pill--out">Sold out</span>
                        ) : (
                          <div className="table-stock">
                            <strong>{product.totalStock} pcs</strong>
                            <span>{availableSizes(product.sizeStock).join(' · ') || '—'}</span>
                          </div>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={product.isNew}
                          aria-label={`Show ${product.name} in New arrivals`}
                          className={`switch ${product.isNew ? 'is-on' : ''}`}
                          disabled={busyId !== null}
                          onClick={() => void toggleProduct(product, 'isNew')}
                        >
                          <span />
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={product.isActive}
                          aria-label={`Show ${product.name} in the shop`}
                          className={`switch ${product.isActive ? 'is-on' : ''}`}
                          disabled={busyId !== null}
                          onClick={() => void toggleProduct(product, 'isActive')}
                        >
                          <span />
                        </button>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => openEditForm(product)}
                            aria-label={`Edit ${product.name}`}
                            title="Edit"
                          >
                            <Pencil size={17} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            onClick={() => setDeleting(product)}
                            aria-label={`Delete ${product.name}`}
                            title="Delete"
                          >
                            <Trash2 size={17} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && (
        <ProductForm
          key={editing ? `edit-${editing.id}` : 'new'}
          product={editing}
          onClose={closeForm}
          onSaved={handleSaved}
        />
      )}

      {deleting && (
        <ModalShell onClose={() => (deleteBusy ? undefined : setDeleting(null))} labelledBy="delete-product-title" size="sm">
          <div className="confirm-delete">
            <span className="confirm-delete-icon">
              <AlertTriangle size={26} aria-hidden="true" />
            </span>
            <p className="eyebrow">Delete product</p>
            <h2 id="delete-product-title">Remove “{deleting.name}”?</h2>
            <p>
              This removes the pair from your shop and admin list for good. Past reservation requests keep
              their product details.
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
                {deleteBusy ? 'Deleting…' : 'Delete product'}
              </button>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
