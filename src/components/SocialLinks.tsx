import type { ComponentType, SVGProps } from 'react';
import type { StoreSettings } from '../shared/types';
import { FacebookIcon, InstagramIcon, ThreadsIcon, TikTokIcon } from './Icons';

type SocialKey = 'facebookUrl' | 'instagramUrl' | 'tiktokUrl' | 'threadsUrl';

const NETWORKS: Array<{
  key: SocialKey;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}> = [
  { key: 'facebookUrl', label: 'Facebook', Icon: FacebookIcon },
  { key: 'instagramUrl', label: 'Instagram', Icon: InstagramIcon },
  { key: 'tiktokUrl', label: 'TikTok', Icon: TikTokIcon },
  { key: 'threadsUrl', label: 'Threads', Icon: ThreadsIcon },
];

type SocialLinksProps = {
  settings: StoreSettings;
  tone?: 'light' | 'dark';
};

export function SocialLinks({ settings, tone = 'light' }: SocialLinksProps) {
  return (
    <div className={`social-links social-links--${tone}`}>
      {NETWORKS.map(({ key, label, Icon }) => {
        const url = settings[key].trim();
        if (!url) {
          return (
            <span
              key={key}
              className="social-link is-placeholder"
              role="img"
              aria-label={`${label} link coming soon`}
              title={`${label} — link coming soon`}
            >
              <Icon />
            </span>
          );
        }
        return (
          <a
            key={key}
            className={`social-link social-link--${key.replace('Url', '')}`}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Blue Jeans Baby on ${label}`}
            title={label}
          >
            <Icon />
          </a>
        );
      })}
    </div>
  );
}
