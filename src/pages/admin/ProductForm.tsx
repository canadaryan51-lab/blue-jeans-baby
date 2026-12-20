import { useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Check, ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react';
import {
  SIZE_OPTIONS,
  type Product,
  type ProductCategory,
} from '../../shared/types';
import { api } from '../../lib/api';
import { prepareImageForUpload } from '../../lib/prepareImage';
import { ModalShell } from '../../components/ModalShell';

type ProductFormProps = {
  product: Product | null;
  onClose: () => void;
  onSaved: (product: Product, wasEditing: boolean) => void | Promise<void>;
};

type ImageItem = {
  id: string;
  url: string;
  file?: File;
};

type SizeRow = {
  id: string;
  size: string;
  stock: string;
};

const MAX_IMAGES = 4;
const BAD_PHOTO_MESSAGE = 'We could not read that photo. Use a JPG, PNG, WebP, or HEIC photo.';

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function initialSizeRows(product: Product | null): SizeRow[] {
  if (product) {
    const entries = Object.entries(product.sizeStock);
    if (entries.length > 0) {
      return entries.map(([size, stock], index) => ({
        id: `size-${index}`,
        size,
        stock: String(stock),
      }));
    }
  }
  return ['S', 'M', 'L'].map((size, index) => ({ id: `size-${index}`, size, stock: '1' }));
}

export function ProductForm({ product, onClose, onSaved }: ProductFormProps) {
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [price, setPrice] = useState(product ? String(product.priceCentavos / 100) : '');
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? 'BRAND_NEW');
  const [isNew, setIsNew] = useState(product?.isNew ?? true);
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [images, setImages] = useState<ImageItem[]>(() =>
    (product?.images ?? []).map((url, index) => ({ id: `existing-${index}`, url })),
  );
  const [sizeRows, setSizeRows] = useState<SizeRow[]>(() => initialSizeRows(product));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [preparingPhotos, setPreparingPhotos] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(fileList: FileList | null) {
    const incoming = Array.from(fileList ?? []);
    if (incoming.length === 0) return;

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      setError('A product can have up to 4 photos.');
      return;
    }

    const accepted: ImageItem[] = [];
    let localError = '';

    setPreparingPhotos(true);
    try {
      for (const file of incoming.slice(0, remaining)) {
        try {
          const prepared = await prepareImageForUpload(file);
          const url = await readFileAsDataUrl(prepared);
          accepted.push({ id: newId('image'), url, file: prepared });
        } catch {
          localError = BAD_PHOTO_MESSAGE;
        }
      }
    } finally {
      setPreparingPhotos(false);
    }

    if (incoming.length > remaining) {
      localError = localError || 'You can add up to 4 photos per product. Extra photos were skipped.';
    }
    if (accepted.length > 0) {
      setImages((current) => [...current, ...accepted].slice(0, MAX_IMAGES));
    }
    setError(localError);
  }

  function handleFileInput(fileList: FileList | null) {
    void handleFiles(fileList);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function removeImage(id: string) {
    setImages((current) => current.filter((image) => image.id !== id));
  }

  function updateSizeRow(id: string, patch: Partial<Pick<SizeRow, 'size' | 'stock'>>) {
    setSizeRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function addSizeRow() {
    const used = new Set(sizeRows.map((row) => row.size));
    const nextSize = SIZE_OPTIONS.find((option) => !used.has(option));
    if (!nextSize) {
      setError('All available size options are already in the list.');
      return;
    }
    setSizeRows((current) => [...current, { id: newId('size'), size: nextSize, stock: '0' }]);
    setError('');
  }

  function removeSizeRow(id: string) {
    setSizeRows((current) => (current.length <= 1 ? current : current.filter((row) => row.id !== id)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (images.length === 0) {
      setError('Add at least one product photo.');
      return;
    }
    if (sizeRows.length === 0) {
      setError('Add at least one size and its stock.');
      return;
    }

    const seenSizes = new Set<string>();
    const sizeStock: Record<string, number> = {};
    let totalStock = 0;

    for (const row of sizeRows) {
      const size = row.size.trim();
      if (!size || seenSizes.has(size)) {
        setError('Each size can only appear once.');
        return;
      }
      seenSizes.add(size);
      const stock = Number(row.stock);
      if (!Number.isInteger(stock) || stock < 0 || stock > 999) {
        setError(`Stock for size ${size} must be a whole number from 0 to 999.`);
        return;
      }
      sizeStock[size] = stock;
      totalStock += stock;
    }

    if (!product && totalStock <= 0) {
      setError('Add stock for at least one size before publishing.');
      return;
    }

    const numericPrice = Number(price);
    if (!price.trim() || !Number.isFinite(numericPrice) || numericPrice < 1) {
      setError('Enter a price of at least ₱1.');
      return;
    }
    if (numericPrice > 100000) {
      setError('Price must be ₱100,000 or less.');
      return;
    }
    if (Math.abs(numericPrice * 100 - Math.round(numericPrice * 100)) > 0.0001) {
      setError('Price can have up to 2 decimal places.');
      return;
    }

    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('description', description.trim());
    formData.append('price', price.trim());
    formData.append('category', category);
    formData.append('sizeStock', JSON.stringify(sizeStock));
    formData.append('isNew', String(isNew));
    formData.append('isActive', String(isActive));
    formData.append(
      'existingImages',
      JSON.stringify(images.filter((image) => !image.file).map((image) => image.url)),
    );
    for (const image of images) {
      if (image.file) formData.append('images', image.file, image.file.name);
    }

    setSubmitting(true);
    try {
      const wasEditing = Boolean(product);
      const saved = product
        ? await api.admin.updateProduct(product.id, formData)
        : await api.admin.createProduct(formData);
      await onSaved(saved, wasEditing);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'We could not save the product. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <ModalShell
      onClose={() => {
        if (!submitting) onClose();
      }}
      labelledBy="product-form-title"
      size="lg"
    >
      <form className="product-form" onSubmit={handleSubmit} noValidate>
        <div className="form-head">
          <p className="eyebrow">{product ? 'Edit product' : 'New arrival'}</p>
          <h2 id="product-form-title">{product ? 'Update this pair' : 'Add a new pair'}</h2>
          <p className="modal-lead">
            {product
              ? 'Change the details, stock, or photos. Your storefront updates as soon as you save.'
              : 'Add the details below. It will appear in the shop as soon as you save.'}
          </p>
        </div>

        <section className="form-section" aria-labelledby="basics-heading">
          <h3 className="form-section-title" id="basics-heading">
            The basics
          </h3>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="product-name">Product name</label>
              <input
                id="product-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Mia High-Waist Denim Shorts"
                required
                minLength={2}
                maxLength={80}
              />
            </div>
            <div className="form-field form-field--price">
              <label htmlFor="product-price">Price (₱)</label>
              <div className="price-input">
                <span aria-hidden="true">₱</span>
                <input
                  id="product-price"
                  type="number"
                  inputMode="decimal"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  placeholder="249"
                  required
                  min={1}
                  max={100000}
                  step={0.01}
                />
              </div>
            </div>
          </div>

          <fieldset className="category-field">
            <legend>Condition</legend>
            <div className="segmented">
              <button
                type="button"
                className={`segment ${category === 'BRAND_NEW' ? 'is-active' : ''}`}
                aria-pressed={category === 'BRAND_NEW'}
                onClick={() => setCategory('BRAND_NEW')}
              >
                <strong>Brand new</strong>
                <small>Fresh, never worn</small>
              </button>
              <button
                type="button"
                className={`segment ${category === 'SECOND_HAND' ? 'is-active' : ''}`}
                aria-pressed={category === 'SECOND_HAND'}
                onClick={() => setCategory('SECOND_HAND')}
              >
                <strong>Pre-loved</strong>
                <small>Checked and ready for round two</small>
              </button>
            </div>
          </fieldset>

          <div className="form-field">
            <div className="label-row">
              <label htmlFor="product-description">Description</label>
              <span className="char-count">{description.length}/1500</span>
            </div>
            <textarea
              id="product-description"
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the wash, fit, condition, and any cute details. Mention notable wear for pre-loved pairs."
              required
              minLength={10}
              maxLength={1500}
            />
          </div>
        </section>

        <section className="form-section" aria-labelledby="sizes-heading">
          <div className="form-section-head">
            <div>
              <h3 className="form-section-title" id="sizes-heading">
                Sizes &amp; stock
              </h3>
              <p>Set stock to 0 to show a size as sold out. Shoppers can only pick sizes with stock.</p>
            </div>
            <button type="button" className="btn btn--soft btn--sm" onClick={addSizeRow}>
              <Plus size={15} aria-hidden="true" />
              Add size
            </button>
          </div>

          <div className="size-row-list">
            {sizeRows.map((row) => (
              <div className="size-row" key={row.id}>
                <div className="form-field">
                  <label htmlFor={`${row.id}-size`}>Size</label>
                  <select
                    id={`${row.id}-size`}
                    value={row.size}
                    onChange={(event) => updateSizeRow(row.id, { size: event.target.value })}
                  >
                    {!SIZE_OPTIONS.includes(row.size) && <option value={row.size}>{row.size}</option>}
                    {SIZE_OPTIONS.map((option) => (
                      <option
                        key={option}
                        value={option}
                        disabled={sizeRows.some((other) => other.id !== row.id && other.size === option)}
                      >
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor={`${row.id}-stock`}>Stock</label>
                  <input
                    id={`${row.id}-stock`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={999}
                    step={1}
                    value={row.stock}
                    onChange={(event) => updateSizeRow(row.id, { stock: event.target.value })}
                    required
                  />
                </div>
                <button
                  type="button"
                  className="icon-btn icon-btn--danger size-row-remove"
                  onClick={() => removeSizeRow(row.id)}
                  disabled={sizeRows.length <= 1}
                  aria-label={`Remove size ${row.size}`}
                  title="Remove size"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="form-section" aria-labelledby="photos-heading">
          <div className="form-section-head">
            <div>
              <h3 className="form-section-title" id="photos-heading">
                Photos
              </h3>
              <p>Up to 4 photos. JPG, PNG, or WebP, 6 MB each. The first photo is the cover.</p>
            </div>
          </div>

          <div className="photo-grid">
            {images.map((image, index) => (
              <div className="photo-preview" key={image.id}>
                <img src={image.url} alt={`Product photo preview ${index + 1}`} />
                {index === 0 && <span className="photo-cover">Cover</span>}
                <button
                  type="button"
                  className="photo-remove"
                  onClick={() => removeImage(image.id)}
                  aria-label={`Remove photo ${index + 1}`}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
            {images.length < MAX_IMAGES && (
              <button
                type="button"
                className="photo-add"
                onClick={() => fileInputRef.current?.click()}
                disabled={preparingPhotos}
              >
                <ImagePlus size={22} aria-hidden="true" />
                <span>
                  {preparingPhotos
                    ? 'Preparing photos…'
                    : images.length === 0
                      ? 'Add product photos'
                      : 'Add more photos'}
                </span>
                <small>
                  {images.length}/{MAX_IMAGES} added
                </small>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              aria-label="Upload product photos"
              onChange={(event) => handleFileInput(event.target.files)}
            />
          </div>
        </section>

        <section className="form-section" aria-labelledby="visibility-heading">
          <h3 className="form-section-title" id="visibility-heading">
            Visibility
          </h3>
          <div className="check-grid">
            <label className="check-card">
              <input type="checkbox" checked={isNew} onChange={(event) => setIsNew(event.target.checked)} />
              <span className="check-ui" aria-hidden="true">
                <Check size={14} />
              </span>
              <span>
                <strong>Show in New arrivals</strong>
                <small>Adds the “New arrival” badge and puts it in the New arrivals filter.</small>
              </span>
            </label>
            <label className="check-card">
              <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} />
              <span className="check-ui" aria-hidden="true">
                <Check size={14} />
              </span>
              <span>
                <strong>Visible in the shop</strong>
                <small>Turn this off to hide the pair without deleting it.</small>
              </span>
            </label>
          </div>
        </section>

        {error && (
          <div className="form-alert" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            {error}
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={submitting}>
            {submitting && <Loader2 size={17} className="spin" aria-hidden="true" />}
            {submitting ? 'Saving…' : product ? 'Save changes' : 'Add product to the shop'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
