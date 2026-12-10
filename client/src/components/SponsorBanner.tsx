
import { useEffect, useState } from 'react';
import type { Sponsor } from '../../../shared/types';

interface SponsorBannerProps {
  sponsor: Sponsor;
}

export default function SponsorBanner({
  sponsor
}: SponsorBannerProps) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [sponsor.logoUrl]);

  const isSafeUrl = (() => {
    try {
      return new URL(sponsor.targetUrl).protocol === 'https:';
    } catch {
      return false;
    }
  })();

  return (
    <aside
      className="sponsor-banner"
      aria-label="Sponsored Content"
    >
      <div className="sponsor-content">
        <p className="sponsor-label">
          Sponsored
        </p>

        <div className="sponsor-details">
          {!imageFailed && sponsor.logoUrl && (
            <img
              src={sponsor.logoUrl}
              alt={sponsor.logoAlt}
              width={80}
              height={80}
              className="sponsor-logo"
              loading="lazy"
              onError={() => setImageFailed(true)}
            />
          )}

          <div className="sponsor-text">
            <h2>{sponsor.businessName}</h2>

            <p>{sponsor.headline}</p>

            {isSafeUrl && (
              <a
                href={sponsor.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sponsor-cta"
                aria-label={`${sponsor.ctaText}: ${sponsor.businessName} (opens in a new tab)`}
              >
                {sponsor.ctaText}
                <span aria-hidden="true"> ↗</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
