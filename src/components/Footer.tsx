import { Link } from 'react-router-dom';
import type { StoreSettings } from '../shared/types';
import type { CollectionFilter } from '../lib/storefront';
import { Logo } from './Logo';
import { SocialLinks } from './SocialLinks';

type FooterProps = {
  settings: StoreSettings;
  onSelectCollection: (filter: CollectionFilter) => void;
};

const SHOP_LINKS: Array<{ label: string; filter: CollectionFilter }> = [
  { label: 'All denim', filter: 'ALL' },
  { label: 'New arrivals', filter: 'NEW' },
  { label: 'Brand new', filter: 'BRAND_NEW' },
  { label: 'Pre-loved', filter: 'SECOND_HAND' },
];

export function Footer({ settings, onSelectCollection }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <a href="#top" className="footer-logo" aria-label="Blue Jeans Baby — back to top">
            <Logo size="md" />
          </a>
          <h3>Blue Jeans Baby</h3>
          <p>{settings.tagline}</p>
          <p className="footer-small">{settings.location}</p>
        </div>

        <div className="footer-column">
          <h4>Shop</h4>
          <ul>
            {SHOP_LINKS.map((link) => (
              <li key={link.filter}>
                <button type="button" className="footer-link" onClick={() => onSelectCollection(link.filter)}>
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer-column">
          <h4>Explore</h4>
          <ul>
            <li>
              <a className="footer-link" href="#our-story">
                Our story
              </a>
            </li>
            <li>
              <a className="footer-link" href="#contact">
                Contact &amp; delivery
              </a>
            </li>
            <li>
              <a className="footer-link" href="#our-story">
                Good to know
              </a>
            </li>
            <li>
              <Link className="footer-link" to="/admin">
                Admin panel
              </Link>
            </li>
          </ul>
        </div>

        <div className="footer-column footer-follow">
          <h4>Follow the drops</h4>
          <p>New arrivals, restocks, and pre-loved finds.</p>
          <SocialLinks settings={settings} tone="dark" />
        </div>
      </div>

      <div className="container footer-bottom">
        <p>© {new Date().getFullYear()} Blue Jeans Baby. Handpicked in Pasay.</p>
        <p>Brand new &amp; pre-loved denim shorts.</p>
      </div>
    </footer>
  );
}
