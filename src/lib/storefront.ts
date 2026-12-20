import type { StoreSettings } from '../shared/types';

export type CollectionFilter = 'ALL' | 'NEW' | 'BRAND_NEW' | 'SECOND_HAND';

export const DEFAULT_SETTINGS: StoreSettings = {
  tagline: 'Your go-to shop for denim shorts & skirts ♡',
  heroTagline: 'Denim shorts, picked for you.',
  heroImage: '/images/hero.webp',
  announcement: 'New denim drops every week · Pasay pickup · Lalamove & J&T nationwide',
  location: 'Pasay City, Metro Manila',
  shipping: 'Via Lalamove & J&T shipment',
  about: 'Brand-new and pre-loved denim shorts, handpicked with love in Pasay.',
  facebookUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  threadsUrl: '',
};

export const COLLECTION_LABELS: Record<CollectionFilter, string> = {
  ALL: 'All denim',
  NEW: 'New arrivals',
  BRAND_NEW: 'Brand new',
  SECOND_HAND: 'Pre-loved',
};

export const FAQ_ITEMS = [
  {
    question: 'How do reservations work?',
    answer:
      'Choose a pair and a size, then send a request with your name and contact. We check every request before we approve it, so stock is confirmed first. You will get a reference number when you send it.',
  },
  {
    question: 'Are the pre-loved shorts in good condition?',
    answer:
      'Yes. We check every pre-loved pair before we list it. Any notable wear is written in the description, so you know exactly what you are getting.',
  },
  {
    question: 'How do I receive my order?',
    answer:
      'Pick up in Pasay, or choose Lalamove or J&T delivery. After we approve your request, we will message you about the delivery schedule and fee.',
  },
  {
    question: 'What if I am not sure about my size?',
    answer:
      'Each listing shows which sizes are in stock. If you are between sizes, message us on Facebook or Instagram before you reserve. We will help you choose.',
  },
];
