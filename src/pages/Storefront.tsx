import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  RefreshCw,
  Search,
  Shirt,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import type { Pagination, Product, ProductSort, StoreSettings } from '../shared/types';
import { SIZE_OPTIONS } from '../shared/types';
import { api } from '../lib/api';
import {
  COLLECTION_LABELS,
  DEFAULT_SETTINGS,
  FAQ_ITEMS,
  type CollectionFilter,
} from '../lib/storefront';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { ProductCard } from '../components/ProductCard';
import { ProductModal } from '../components/ProductModal';
import { ReserveModal } from '../components/ReserveModal';
import { SocialLinks } from '../components/SocialLinks';

const FILTERS: CollectionFilter[] = ['ALL', 'NEW', 'BRAND_NEW', 'SECOND_HAND'];

const TICKER_ITEMS = [
  'New arrivals every week',
  'Brand new & pre-loved',
  'Pasay pickup',
  'Lalamove & J&T delivery',
  'Handpicked with love',
];

const SORT_OPTIONS: Array<{ value: ProductSort; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];

const PAGE_SIZE = 12;

export default function Storefront() {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [collection, setCollection] = useState<CollectionFilter>('ALL');
  const [sort, setSort] = useState<ProductSort>('newest');
  const [size, setSize] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState<Product | null>(null);
  const [reservation, setReservation] = useState<{ product: Product; size?: string } | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    api
      .getSettings()
      .then((next) => {
        if (active) setSettings(next);
      })
      .catch(() => {
        // The storefront can still run with the default brand text.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setError('');
    if (page === 1) setProducts([]);

    api
      .getProducts(
        {
          category: collection === 'BRAND_NEW' || collection === 'SECOND_HAND' ? collection : 'ALL',
          newArrival: collection === 'NEW',
          size,
          search: search || undefined,
          sort,
          page,
          pageSize: PAGE_SIZE,
        },
        controller.signal,
      )
      .then((result) => {
        setProducts((current) => (page === 1 ? result.data : [...current, ...result.data]));
        setPagination(result.pagination);
        setStatus('ready');
      })
      .catch((fetchError: unknown) => {
        if (fetchError instanceof DOMException && fetchError.name === 'AbortError') return;
        setError(fetchError instanceof Error ? fetchError.message : 'We could not load the denim right now.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [collection, sort, size, search, page, reloadKey]);

  function scrollToShop() {
    window.requestAnimationFrame(() => {
      document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function selectCollection(filter: CollectionFilter) {
    setCollection(filter);
    setPage(1);
    scrollToShop();
  }

  function clearFilters() {
    setCollection('ALL');
    setSort('newest');
    setSize('ALL');
    setSearchInput('');
    setSearch('');
    setPage(1);
  }

  function retry() {
    setReloadKey((key) => key + 1);
  }

  const hasActiveFilters = collection !== 'ALL' || size !== 'ALL' || sort !== 'newest' || searchInput.trim() !== '';
  const firstLoading = status === 'loading' && products.length === 0;
  const totalItems = pagination?.totalItems ?? 0;
  const activeCollectionLabel = COLLECTION_LABELS[collection];

  const collections: Array<{
    filter: CollectionFilter;
    tone: 'tint' | 'solid' | 'outline';
    kicker: string;
    title: string;
    text: string;
    Icon: typeof Sparkles;
  }> = [
    {
      filter: 'NEW',
      tone: 'solid',
      kicker: 'Just dropped',
      title: 'New arrivals',
      text: 'The freshest pairs on the rack. Get first dibs before they go.',
      Icon: Sparkles,
    },
    {
      filter: 'BRAND_NEW',
      tone: 'tint',
      kicker: 'Fresh from the rack',
      title: 'Brand new',
      text: 'Crisp washes, clean hems, and zero previous adventures.',
      Icon: Shirt,
    },
    {
      filter: 'SECOND_HAND',
      tone: 'outline',
      kicker: 'Loved before, loved again',
      title: 'Pre-loved',
      text: 'One-of-one denim finds, checked and ready for round two.',
      Icon: Heart,
    },
  ];

  const heroTagline = settings.heroTagline.trim() || DEFAULT_SETTINGS.heroTagline;
  const heroImage = settings.heroImage.trim() || DEFAULT_SETTINGS.heroImage;

  return (
    <div className="storefront">
      <a className="skip-link" href="#shop">
        Skip to the denim edit
      </a>
      <Header settings={settings} onSelectCollection={selectCollection} />

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                Pasay City · Brand new &amp; pre-loved denim
              </p>
              <h1 id="hero-title">{heroTagline}</h1>
              <p className="hero-lead">
                Brand-new and pre-loved denim shorts, handpicked in Pasay. Find your fit, reserve your
                pair, and we will confirm the stock with you.
              </p>
              <div className="hero-actions">
                <button type="button" className="btn btn--primary btn--lg" onClick={() => selectCollection('NEW')}>
                  Shop new arrivals
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn--outline btn--lg"
                  onClick={() => selectCollection('SECOND_HAND')}
                >
                  Browse pre-loved
                </button>
              </div>

              <ul className="hero-perks">
                <li>
                  <span className="perk-icon">
                    <Shirt size={17} aria-hidden="true" />
                  </span>
                  <span>
                    <strong>Two ways to shop</strong>
                    <small>Brand new + pre-loved</small>
                  </span>
                </li>
                <li>
                  <span className="perk-icon">
                    <Truck size={17} aria-hidden="true" />
                  </span>
                  <span>
                    <strong>Pasay to your door</strong>
                    <small>Pickup, Lalamove &amp; J&amp;T</small>
                  </span>
                </li>
                <li>
                  <span className="perk-icon">
                    <CheckCircle2 size={17} aria-hidden="true" />
                  </span>
                  <span>
                    <strong>Checked with care</strong>
                    <small>Stock confirmed before pickup</small>
                  </span>
                </li>
              </ul>
            </div>

            <div className="hero-visual">
              <figure className="hero-photo">
                <img
                  src={heroImage}
                  alt="Denim shorts from Blue Jeans Baby"
                  width={880}
                  height={1184}
                  loading="eager"
                />
              </figure>
            </div>
          </div>

          <div className="ticker" aria-hidden="true">
            <div className="ticker-track">
              {[0, 1].map((group) => (
                <div className="ticker-group" key={group}>
                  {TICKER_ITEMS.map((item) => (
                    <span className="ticker-item" key={`${group}-${item}`}>
                      {item}
                      <span className="ticker-dot" />
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="collections-section" id="collections" aria-labelledby="collections-title">
          <div className="container">
            <div className="section-heading section-heading--center">
              <p className="eyebrow eyebrow--center">Pick your denim mood</p>
              <h2 id="collections-title">
                Three ways to find <em>the one.</em>
              </h2>
            </div>
            <div className="collection-grid">
              {collections.map(({ filter, tone, kicker, title, text, Icon }) => (
                <button
                  key={filter}
                  type="button"
                  className={`collection-card collection-card--${tone}`}
                  onClick={() => selectCollection(filter)}
                >
                  <span className="collection-icon">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <span className="collection-kicker">{kicker}</span>
                  <span className="collection-title">{title}</span>
                  <span className="collection-text">{text}</span>
                  <span className="collection-cta">
                    Shop {title.toLowerCase()}
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="shop-section" id="shop" aria-labelledby="shop-title">
          <div className="container">
            <div className="shop-heading">
              <div className="section-heading">
                <p className="eyebrow">The denim edit</p>
                <h2 id="shop-title">
                  Find your <em>perfect pair.</em>
                </h2>
                <p className="section-lead">
                  Fresh drops and one-of-one finds, all in one place. Filter by collection, size, or
                  price to find your fit.
                </p>
              </div>
              <div className="shop-heading-note" aria-hidden="true">
                <span>New pairs added regularly</span>
              </div>
            </div>

            <div className="shop-toolbar">
              <div className="search-field">
                <Search size={18} aria-hidden="true" />
                <label className="sr-only" htmlFor="product-search">
                  Search denim
                </label>
                <input
                  id="product-search"
                  type="search"
                  placeholder="Search denim, rips, wide-leg…"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                />
                {searchInput && (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setSearchInput('')}
                    aria-label="Clear search"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="sort-field">
                <label htmlFor="product-sort">Sort by</label>
                <select
                  id="product-sort"
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value as ProductSort);
                    setPage(1);
                  }}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="filter-row">
              <div className="filter-chips" role="group" aria-label="Filter by collection">
                {FILTERS.map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    className={`chip ${collection === filter ? 'is-active' : ''}`}
                    aria-pressed={collection === filter}
                    onClick={() => {
                      setCollection(filter);
                      setPage(1);
                    }}
                  >
                    {COLLECTION_LABELS[filter]}
                  </button>
                ))}
              </div>
              <div className="size-field">
                <label htmlFor="size-filter">Size</label>
                <select
                  id="size-filter"
                  value={size}
                  onChange={(event) => {
                    setSize(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="ALL">Any size</option>
                  {SIZE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="result-row">
              <p aria-live="polite">
                {firstLoading
                  ? 'Finding the cutest pairs…'
                  : `${products.length} of ${totalItems} ${totalItems === 1 ? 'pair' : 'pairs'}${
                      collection !== 'ALL' ? ` · ${activeCollectionLabel}` : ''
                    }`}
              </p>
              {hasActiveFilters && (
                <button type="button" className="text-btn" onClick={clearFilters}>
                  <RefreshCw size={14} aria-hidden="true" />
                  Clear filters
                </button>
              )}
            </div>

            {status === 'error' && (
              <div className="state-card state-card--error" role="alert">
                <AlertCircle size={28} aria-hidden="true" />
                <h3>Oops, the rack got stuck.</h3>
                <p>{error || 'We could not load the denim right now.'}</p>
                <button type="button" className="btn btn--primary" onClick={retry}>
                  <RefreshCw size={16} aria-hidden="true" />
                  Try again
                </button>
              </div>
            )}

            {firstLoading && (
              <div className="product-grid" aria-hidden="true">
                {Array.from({ length: 6 }, (_, index) => (
                  <div className="product-skeleton" key={index}>
                    <span className="skeleton-media" />
                    <span className="skeleton-line skeleton-line--short" />
                    <span className="skeleton-line" />
                    <span className="skeleton-line skeleton-line--price" />
                  </div>
                ))}
              </div>
            )}

            {!firstLoading && status !== 'error' && products.length === 0 && (
              <div className="state-card">
                <span className="state-icon">
                  <Shirt size={28} aria-hidden="true" />
                </span>
                <h3>No denim matches that yet.</h3>
                <p>Try another size or clear your filters to see the whole rack.</p>
                <button type="button" className="btn btn--primary" onClick={clearFilters}>
                  <RefreshCw size={16} aria-hidden="true" />
                  Clear filters
                </button>
              </div>
            )}

            {products.length > 0 && (
              <div className="product-grid">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} onOpen={setSelected} />
                ))}
              </div>
            )}

            {status === 'loading' && products.length > 0 && (
              <p className="loading-more" aria-live="polite">
                <Loader2 size={16} className="spin" aria-hidden="true" />
                Loading more denim…
              </p>
            )}

            {status === 'ready' && pagination && pagination.page < pagination.totalPages && (
              <div className="load-more">
                <button type="button" className="btn btn--soft btn--lg" onClick={() => setPage((current) => current + 1)}>
                  Load more denim
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="story-section" id="our-story" aria-labelledby="story-title">
          <div className="container story-grid">
            <div className="story-copy">
              <p className="eyebrow">Our little story</p>
              <h2 id="story-title">
                Good denim, <em>honestly</em> picked.
              </h2>
              <p className="story-lead">{settings.about}</p>
              <p>
                We give every pair a close look before it goes online. Brand-new pieces arrive ready to
                wear. Pre-loved pieces are checked, described with care, and ready for their next
                chapter.
              </p>
              <div className="story-tags">
                <span>
                  <Sparkles size={15} aria-hidden="true" />
                  Brand new finds
                </span>
                <span>
                  <Heart size={15} aria-hidden="true" />
                  Pre-loved gems
                </span>
                <span>
                  <MapPin size={15} aria-hidden="true" />
                  {settings.location}
                </span>
              </div>
            </div>

            <div className="faq-card">
              <div className="faq-head">
                <h3>Good to know</h3>
                <span className="faq-badge">
                  <MessageCircle size={14} aria-hidden="true" />
                  Quick answers
                </span>
              </div>
              <div className="faq-list">
                {FAQ_ITEMS.map((item, index) => {
                  const open = openFaq === index;
                  return (
                    <div className={`faq-item ${open ? 'is-open' : ''}`} key={item.question}>
                      <h4>
                        <button
                          type="button"
                          className="faq-question"
                          id={`faq-button-${index}`}
                          aria-expanded={open}
                          aria-controls={`faq-panel-${index}`}
                          onClick={() => setOpenFaq(open ? null : index)}
                        >
                          <span>{item.question}</span>
                          <ChevronDown size={18} className="faq-chevron" aria-hidden="true" />
                        </button>
                      </h4>
                      <div
                        className="faq-answer"
                        id={`faq-panel-${index}`}
                        role="region"
                        aria-labelledby={`faq-button-${index}`}
                        hidden={!open}
                      >
                        <p>{item.answer}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="contact-section" id="contact" aria-labelledby="contact-title">
          <div className="container contact-grid">
            <div className="contact-copy">
              <p className="eyebrow eyebrow--light">Let&apos;s talk denim</p>
              <h2 id="contact-title">
                Come say hi, <em>denim babe.</em>
              </h2>
              <p>
                Questions about a pair, a size, or delivery? Send us a message. Follow the socials for
                first dibs on new arrivals and restocks.
              </p>
              <ul className="contact-details">
                <li>
                  <span className="contact-icon">
                    <MapPin size={18} aria-hidden="true" />
                  </span>
                  <span>
                    <small>Find us</small>
                    <strong>{settings.location}</strong>
                  </span>
                </li>
                <li>
                  <span className="contact-icon">
                    <Truck size={18} aria-hidden="true" />
                  </span>
                  <span>
                    <small>Delivery</small>
                    <strong>{settings.shipping}</strong>
                  </span>
                </li>
                <li>
                  <span className="contact-icon">
                    <MessageCircle size={18} aria-hidden="true" />
                  </span>
                  <span>
                    <small>Message us</small>
                    <strong>On Facebook or Instagram</strong>
                  </span>
                </li>
              </ul>
              <div className="contact-socials">
                <p>Follow the drops</p>
                <SocialLinks settings={settings} tone="dark" />
              </div>
            </div>

            <div className="how-card">
              <p className="eyebrow">Easy as 1, 2, 3</p>
              <h3>How to get your pair</h3>
              <ol className="how-steps">
                <li>
                  <span className="step-number">1</span>
                  <span>
                    <strong>Pick your pair and size</strong>
                    <small>Browse the rack and tap “Reserve this pair.”</small>
                  </span>
                </li>
                <li>
                  <span className="step-number">2</span>
                  <span>
                    <strong>Send your request</strong>
                    <small>Leave your name, contact, and delivery choice. It takes a minute.</small>
                  </span>
                </li>
                <li>
                  <span className="step-number">3</span>
                  <span>
                    <strong>Wait for our go-signal</strong>
                    <small>We check the stock first, then message you for pickup or delivery.</small>
                  </span>
                </li>
              </ol>
              <div className="how-foot">
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>No payment is collected on this site. We confirm everything with you first.</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer settings={settings} onSelectCollection={selectCollection} />

      {selected && (
        <ProductModal
          key={selected.id}
          product={selected}
          onClose={() => setSelected(null)}
          onReserve={(product, chosenSize) => {
            setSelected(null);
            setReservation({ product, size: chosenSize });
          }}
        />
      )}
      {reservation && (
        <ReserveModal
          key={`${reservation.product.id}-${reservation.size ?? 'any'}`}
          product={reservation.product}
          initialSize={reservation.size}
          onClose={() => setReservation(null)}
        />
      )}
    </div>
  );
}
