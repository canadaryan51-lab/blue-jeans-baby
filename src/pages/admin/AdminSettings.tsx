import { useEffect, useRef, useState, type ComponentType, type FormEvent, type SVGProps } from 'react';
import { AlertCircle, Check, ImagePlus, Loader2, Save } from 'lucide-react';
import type { StoreSettings } from '../../shared/types';
import { api } from '../../lib/api';
import { DEFAULT_SETTINGS } from '../../lib/storefront';
import { Logo } from '../../components/Logo';
import { SocialLinks } from '../../components/SocialLinks';
import { FacebookIcon, InstagramIcon, ThreadsIcon, TikTokIcon } from '../../components/Icons';
import type { Notify } from './AdminDashboard';

type AdminSettingsProps = {
  settings: StoreSettings;
  onSaved: (settings: StoreSettings) => void;
  notify: Notify;
};

type SocialField = 'facebookUrl' | 'instagramUrl' | 'tiktokUrl' | 'threadsUrl';

const LANDING_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const LANDING_PHOTO_MAX_BYTES = 6 * 1024 * 1024;

const SOCIAL_INPUTS: Array<{
  key: SocialField;
  label: string;
  placeholder: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}> = [
  { key: 'facebookUrl', label: 'Facebook page', placeholder: 'https://facebook.com/bluejeansbaby', Icon: FacebookIcon },
  { key: 'instagramUrl', label: 'Instagram', placeholder: 'https://instagram.com/bluejeansbaby', Icon: InstagramIcon },
  { key: 'tiktokUrl', label: 'TikTok', placeholder: 'https://tiktok.com/@bluejeansbaby', Icon: TikTokIcon },
  { key: 'threadsUrl', label: 'Threads', placeholder: 'https://threads.net/@bluejeansbaby', Icon: ThreadsIcon },
];

export function AdminSettings({ settings, onSaved, notify }: AdminSettingsProps) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const dirty = JSON.stringify(form) !== JSON.stringify(settings);

  function updateField<K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleLandingPhoto(file: File | null) {
    if (!file) return;
    if (!LANDING_PHOTO_TYPES.includes(file.type)) {
      setError('Use a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > LANDING_PHOTO_MAX_BYTES) {
      setError('Each photo must be 6 MB or smaller.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const updated = await api.admin.uploadLandingImage(file);
      setForm(updated);
      onSaved(updated);
      notify('Landing photo updated. Your storefront is updated.');
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'We could not upload the photo. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const updated = await api.admin.updateSettings(form);
      onSaved(updated);
      notify('Store settings saved. Your storefront is updated.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'We could not save the settings. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="settings-layout" onSubmit={handleSubmit}>
      <div className="admin-stack">
        <section className="panel-card">
          <div className="panel-head">
            <div>
              <h3>Landing page</h3>
              <p>These are the first words and photo shoppers see when they open your shop.</p>
            </div>
          </div>

          <div className="settings-fields">
            <div className="form-field">
              <div className="label-row">
                <label htmlFor="settings-heroTagline">Landing headline</label>
                <span className="char-count">{form.heroTagline.length}/120</span>
              </div>
              <input
                id="settings-heroTagline"
                type="text"
                value={form.heroTagline}
                onChange={(event) => updateField('heroTagline', event.target.value)}
                maxLength={120}
                placeholder={DEFAULT_SETTINGS.heroTagline}
              />
              <small className="field-help">The large title at the top of the landing page.</small>
            </div>

            <div className="form-field">
              <span className="field-label">Landing photo</span>
              <div className="landing-photo-field">
                <div className="landing-photo-preview">
                  <img src={form.heroImage || DEFAULT_SETTINGS.heroImage} alt="Landing page photo preview" />
                </div>
                <div className="landing-photo-copy">
                  <p>
                    Shown beside the headline. Use a clear photo of your denim. JPG, PNG, or WebP, up to
                    6 MB. The photo saves as soon as you upload it.
                  </p>
                  <div className="landing-photo-actions">
                    <button
                      type="button"
                      className="btn btn--soft btn--sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                    >
                      {uploading ? (
                        <Loader2 size={16} className="spin" aria-hidden="true" />
                      ) : (
                        <ImagePlus size={16} aria-hidden="true" />
                      )}
                      {uploading ? 'Uploading…' : 'Upload new photo'}
                    </button>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    aria-label="Upload landing page photo"
                    onChange={(event) => {
                      void handleLandingPhoto(event.target.files?.[0] ?? null);
                      event.target.value = '';
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-head">
            <div>
              <h3>Storefront words</h3>
              <p>These lines appear in the header, hero, story, and contact sections of your shop.</p>
            </div>
          </div>

          <div className="settings-fields">
            <div className="form-field">
              <div className="label-row">
                <label htmlFor="settings-tagline">Brand tagline</label>
                <span className="char-count">{form.tagline.length}/160</span>
              </div>
              <input
                id="settings-tagline"
                type="text"
                value={form.tagline}
                onChange={(event) => updateField('tagline', event.target.value)}
                maxLength={160}
                placeholder="Your go-to shop for denim shorts & skirts ♡"
              />
              <small className="field-help">Shown beside your logo in the header.</small>
            </div>

            <div className="form-field">
              <div className="label-row">
                <label htmlFor="settings-announcement">Announcement bar</label>
                <span className="char-count">{form.announcement.length}/200</span>
              </div>
              <input
                id="settings-announcement"
                type="text"
                value={form.announcement}
                onChange={(event) => updateField('announcement', event.target.value)}
                maxLength={200}
                placeholder="New denim drops every week · Pasay pickup · Lalamove & J&T"
              />
              <small className="field-help">The thin strip at the very top of the storefront.</small>
            </div>

            <div className="form-field">
              <div className="label-row">
                <label htmlFor="settings-about">Short shop story</label>
                <span className="char-count">{form.about.length}/600</span>
              </div>
              <textarea
                id="settings-about"
                rows={4}
                value={form.about}
                onChange={(event) => updateField('about', event.target.value)}
                maxLength={600}
                placeholder="Tell shoppers what makes your denim picks special."
              />
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="settings-location">Location</label>
                <input
                  id="settings-location"
                  type="text"
                  value={form.location}
                  onChange={(event) => updateField('location', event.target.value)}
                  maxLength={120}
                  placeholder="Pasay City, Metro Manila"
                />
              </div>
              <div className="form-field">
                <label htmlFor="settings-shipping">Shipping note</label>
                <input
                  id="settings-shipping"
                  type="text"
                  value={form.shipping}
                  onChange={(event) => updateField('shipping', event.target.value)}
                  maxLength={160}
                  placeholder="Via Lalamove & J&T shipment"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-head">
            <div>
              <h3>Social links</h3>
              <p>
                Paste the full link for each platform. These buttons appear on the storefront and footer.
                Leave one empty and its icon shows as “coming soon.”
              </p>
            </div>
          </div>

          <div className="settings-fields">
            {SOCIAL_INPUTS.map(({ key, label, placeholder, Icon }) => (
              <div className="form-field" key={key}>
                <label htmlFor={`settings-${key}`}>{label}</label>
                <div className="link-input">
                  <span className="link-input-icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <input
                    id={`settings-${key}`}
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={form[key]}
                    onChange={(event) => updateField(key, event.target.value)}
                    maxLength={500}
                    placeholder={placeholder}
                  />
                  {form[key].trim() && (
                    <span className="link-ok" title="Link added">
                      <Check size={15} aria-hidden="true" />
                    </span>
                  )}
                </div>
              </div>
            ))}
            <p className="field-help">
              Tip: you can paste a link without <code>https://</code>. We add it for you when you save.
            </p>
          </div>
        </section>

        {error && (
          <div className="form-alert" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            {error}
          </div>
        )}

        <div className="settings-actions">
          <button type="button" className="btn btn--ghost" onClick={() => setForm(settings)} disabled={!dirty || saving}>
            Reset changes
          </button>
          <button type="submit" className="btn btn--primary" disabled={!dirty || saving}>
            {saving ? <Loader2 size={17} className="spin" aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>

      <aside className="settings-preview" aria-label="Live storefront preview">
        <p className="eyebrow">Live preview</p>
        <div className="preview-card">
          <div className="preview-announcement">{form.announcement || 'Your announcement will appear here.'}</div>
          <div className="preview-hero">
            <img src={form.heroImage || DEFAULT_SETTINGS.heroImage} alt="" />
            <div>
              <span>Landing page</span>
              <strong>{form.heroTagline || 'Your landing headline will appear here.'}</strong>
            </div>
          </div>
          <div className="preview-brand">
            <Logo size="md" />
            <div>
              <strong>Blue Jeans Baby</strong>
              <span>{form.tagline || 'Your tagline will appear here.'}</span>
            </div>
          </div>
          <p className="preview-about">{form.about || 'Your short shop story will appear here.'}</p>
          <ul className="preview-details">
            <li>
              <span>Location</span>
              <strong>{form.location || '—'}</strong>
            </li>
            <li>
              <span>Delivery</span>
              <strong>{form.shipping || '—'}</strong>
            </li>
          </ul>
          <div className="preview-socials">
            <span>Follow the drops</span>
            <SocialLinks settings={form} tone="light" />
          </div>
        </div>
        <p className="settings-preview-note">This preview updates as you type. Save to publish it to the shop.</p>
      </aside>
    </form>
  );
}
