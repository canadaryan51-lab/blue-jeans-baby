import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LockKeyhole, Menu, X } from 'lucide-react';
import type { StoreSettings } from '../shared/types';
import type { CollectionFilter } from '../lib/storefront';
import { Logo } from './Logo';

type HeaderProps = {
  settings: StoreSettings;
  onSelectCollection: (filter: CollectionFilter) => void;
};

export function Header({ settings, onSelectCollection }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  function pick(filter: CollectionFilter) {
    setMenuOpen(false);
    onSelectCollection(filter);
  }

  return (
    <header className="site-header" id="top">
      <div className="announcement-bar">
        <div className="container announcement-inner">
          <p>{settings.announcement}</p>
        </div>
      </div>

      <div className="nav-wrap">
        <div className="container nav-inner">
          <a href="#top" className="brand" aria-label="Blue Jeans Baby home">
            <Logo size="sm" />
            <span className="brand-text">
              <span className="brand-name">Blue Jeans Baby</span>
              <span className="brand-tagline">{settings.tagline}</span>
            </span>
          </a>

          <nav className="desktop-nav" aria-label="Main navigation">
            <button type="button" className="nav-link" onClick={() => pick('ALL')}>
              Shop all
            </button>
            <button type="button" className="nav-link" onClick={() => pick('NEW')}>
              New arrivals
            </button>
            <a className="nav-link" href="#our-story">
              Our story
            </a>
            <a className="nav-link" href="#contact">
              Contact
            </a>
          </nav>

          <div className="nav-actions">
            <Link to="/admin" className="admin-link">
              <LockKeyhole size={15} aria-hidden="true" />
              <span>Admin</span>
            </Link>
            <button
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="mobile-menu" id="mobile-menu">
            <div className="container mobile-menu-inner">
              <p className="mobile-menu-label">Shop by collection</p>
              <div className="mobile-menu-links">
                <button type="button" className="btn btn--primary" onClick={() => pick('NEW')}>
                  New arrivals
                </button>
                <button type="button" className="btn btn--soft" onClick={() => pick('BRAND_NEW')}>
                  Brand new
                </button>
                <button type="button" className="btn btn--soft" onClick={() => pick('SECOND_HAND')}>
                  Pre-loved
                </button>
                <button type="button" className="btn btn--ghost" onClick={() => pick('ALL')}>
                  Shop all denim
                </button>
              </div>
              <div className="mobile-menu-secondary">
                <a href="#our-story" onClick={() => setMenuOpen(false)}>
                  Our story
                </a>
                <a href="#contact" onClick={() => setMenuOpen(false)}>
                  Contact &amp; socials
                </a>
                <Link to="/admin" onClick={() => setMenuOpen(false)}>
                  Admin panel
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
