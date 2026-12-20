import { ArrowUpRight, Sparkles } from 'lucide-react';
import type { Product } from '../shared/types';
import { categoryLabel, formatPeso, sizesSummary } from '../lib/format';

type ProductCardProps = {
  product: Product;
  onOpen: (product: Product) => void;
};

export function ProductCard({ product, onOpen }: ProductCardProps) {
  const soldOut = product.totalStock === 0;
  const lowStock = !soldOut && product.totalStock <= 2;
  const image = product.images[0];

  return (
    <article className={`product-card ${soldOut ? 'is-sold-out' : ''}`}>
      <button
        type="button"
        className="product-media"
        onClick={() => onOpen(product)}
        aria-label={`View ${product.name}`}
      >
        {image ? (
          <img src={image} alt={product.name} loading="lazy" width={880} height={1184} />
        ) : (
          <span className="product-media-placeholder">
            <Sparkles size={28} aria-hidden="true" />
          </span>
        )}
        <span className="product-badges">
          {product.isNew && <span className="badge badge--new">New arrival</span>}
          <span className={`badge badge--${product.category === 'BRAND_NEW' ? 'brand-new' : 'pre-loved'}`}>
            {categoryLabel(product.category)}
          </span>
          {soldOut && <span className="badge badge--sold-out">Sold out</span>}
        </span>
        {lowStock && <span className="low-stock-pill">{product.totalStock === 1 ? 'Last pair' : `Only ${product.totalStock} left`}</span>}
        <span className="product-quick">Quick view</span>
      </button>

      <div className="product-info">
        <h3 className="product-name">
          <button type="button" className="product-name-button" onClick={() => onOpen(product)}>
            {product.name}
          </button>
        </h3>
        <p className="product-sizes">{sizesSummary(product.sizeStock)}</p>
        <div className="product-bottom">
          <span className="price">{formatPeso(product.priceCentavos)}</span>
          <button
            type="button"
            className="round-btn"
            onClick={() => onOpen(product)}
            aria-label={`Open details for ${product.name}`}
          >
            <ArrowUpRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
