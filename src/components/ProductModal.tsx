import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, MapPin, Sparkles, Truck } from 'lucide-react';
import type { Product } from '../shared/types';
import { availableSizes, categoryLabel, formatPeso } from '../lib/format';
import { ModalShell } from './ModalShell';

type ProductModalProps = {
  product: Product;
  initialSize?: string;
  onClose: () => void;
  onReserve: (product: Product, size: string) => void;
};

const SIZE_CHART_HEADERS = ['Waist', 'Hips', 'Length', 'Rise', 'Inseam'];
const SIZE_CHART_ROWS = [
  ['XS', '23–24', '31–32', '11', '9.5', '2.5'],
  ['S', '25–26', '33–34', '11.5', '10', '2.75'],
  ['M', '27–28', '35–36', '12', '10.5', '3'],
  ['L', '29–30', '37–38', '12.5', '11', '3.25'],
  ['XL', '31–32', '39–40', '13', '11.5', '3.5'],
  ['2XL', '33–34', '41–42', '13.5', '12', '3.75'],
  ['Free Size', '24–32', '32–40', '12', '10.5', '3'],
];

export function ProductModal({ product, initialSize, onClose, onReserve }: ProductModalProps) {
  const available = availableSizes(product.sizeStock);
  const [activeImage, setActiveImage] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const [selectedSize, setSelectedSize] = useState(
    initialSize && product.sizeStock[initialSize] > 0 ? initialSize : (available[0] ?? ''),
  );
  const images = product.images;
  const soldOut = product.totalStock === 0;
  const selectedStock = selectedSize ? (product.sizeStock[selectedSize] ?? 0) : 0;

  function showImage(index: number) {
    const track = trackRef.current;
    const nextIndex = Math.max(0, Math.min(images.length - 1, index));
    if (track) {
      track.scrollTo({ left: nextIndex * track.clientWidth, behavior: 'smooth' });
    }
    setActiveImage(nextIndex);
  }

  function handleTrackScroll() {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    setActiveImage(Math.max(0, Math.min(images.length - 1, index)));
  }

  return (
    <ModalShell onClose={onClose} labelledBy="product-modal-title" size="lg">
      <div className="product-modal">
        <div className="product-modal-gallery">
          <div className="product-modal-main">
            {images.length > 0 ? (
              <div
                className="product-modal-track"
                ref={trackRef}
                onScroll={handleTrackScroll}
                tabIndex={0}
                aria-label={`Product photos, ${images.length} in total. Scroll to see all.`}
              >
                {images.map((image, index) => (
                  <div className="product-modal-slide" key={image}>
                    <img
                      src={image}
                      alt={`${product.name}, photo ${index + 1} of ${images.length}`}
                      width={880}
                      height={1184}
                      loading={index === 0 ? 'eager' : 'lazy'}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <span className="product-media-placeholder">
                <Sparkles size={34} aria-hidden="true" />
              </span>
            )}
            <div className="product-modal-badges">
              {product.isNew && <span className="badge badge--new">New arrival</span>}
              <span className={`badge badge--${product.category === 'BRAND_NEW' ? 'brand-new' : 'pre-loved'}`}>
                {categoryLabel(product.category)}
              </span>
            </div>
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  className="product-gallery-arrow product-gallery-arrow--prev"
                  onClick={() => showImage(activeImage - 1)}
                  disabled={activeImage === 0}
                  aria-label="Show previous photo"
                >
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="product-gallery-arrow product-gallery-arrow--next"
                  onClick={() => showImage(activeImage + 1)}
                  disabled={activeImage === images.length - 1}
                  aria-label="Show next photo"
                >
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
                <span className="product-gallery-count" aria-live="polite">
                  {activeImage + 1} / {images.length}
                </span>
              </>
            )}
          </div>
          {images.length > 1 && (
            <div className="product-thumbs" role="group" aria-label="Product photos">
              {images.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  className={`product-thumb ${index === activeImage ? 'is-active' : ''}`}
                  onClick={() => showImage(index)}
                  aria-label={`Show photo ${index + 1} of ${images.length}`}
                  aria-pressed={index === activeImage}
                >
                  <img src={image} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-modal-info">
          <p className="eyebrow">{categoryLabel(product.category)} · Blue Jeans Baby</p>
          <h2 id="product-modal-title">{product.name}</h2>
          <p className="product-modal-price">{formatPeso(product.priceCentavos)}</p>
          <p className="product-modal-desc">{product.description}</p>

          <div className="size-picker">
            <div className="size-picker-head">
              <span className="field-label">Pick your size</span>
              {!soldOut && (
                <span className="size-stock-note">
                  {selectedStock > 0 ? `${selectedStock} ${selectedStock === 1 ? 'pair' : 'pairs'} left in ${selectedSize}` : 'Choose a size'}
                </span>
              )}
            </div>
            {soldOut ? (
              <p className="sold-out-note">This pair has found its home. Check back for the next drop!</p>
            ) : (
              <div className="size-options">
                {Object.entries(product.sizeStock).map(([size, stock]) => (
                  <button
                    key={size}
                    type="button"
                    className={`size-option ${selectedSize === size ? 'is-active' : ''}`}
                    disabled={stock <= 0}
                    aria-pressed={selectedSize === size}
                    onClick={() => setSelectedSize(size)}
                  >
                    <span>{size}</span>
                    <small>{stock > 0 ? `${stock} left` : 'sold out'}</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          <details className="size-chart">
            <summary>Size chart</summary>
            <div className="size-chart-scroll">
              <table className="size-chart-table">
                <caption className="sr-only">Size guide in inches by dimension</caption>
                <thead>
                  <tr>
                    <th scope="col">Size</th>
                    {SIZE_CHART_HEADERS.map((header) => (
                      <th key={header} scope="col">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SIZE_CHART_ROWS.map(([size, ...values]) => (
                    <tr key={size}>
                      <th scope="row">{size}</th>
                      {values.map((value, index) => (
                        <td key={SIZE_CHART_HEADERS[index]}>{value}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="size-chart-note">
              All sizes are in inches. Waist and hips are body measurements. Length, rise, and inseam are flat garment measurements. Sizes may vary by 1 inch. Between sizes? Message us before you reserve.
            </p>
          </details>

          <button
            type="button"
            className="btn btn--primary btn--lg btn--full"
            disabled={soldOut || !selectedSize}
            onClick={() => onReserve(product, selectedSize)}
          >
            <Heart size={18} aria-hidden="true" />
            {soldOut ? 'Sold out' : 'Reserve this pair'}
          </button>
          <p className="reserve-hint">
            Sending a request is free. We check stock first, then message you to confirm.
          </p>

          <ul className="modal-perks">
            <li>
              <MapPin size={16} aria-hidden="true" />
              Pick up in Pasay
            </li>
            <li>
              <Truck size={16} aria-hidden="true" />
              Lalamove or J&amp;T delivery
            </li>
          </ul>
        </div>
      </div>
    </ModalShell>
  );
}
