
import { useEffect, useState } from 'react';
import type { Property } from '../../../shared/types';

interface PropertyCardProps {
  property: Property;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
}

const FALLBACK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='450' viewBox='0 0 800 450'%3E%3Crect fill='%23e2e8f0' width='800' height='450'/%3E%3Ctext fill='%23475569' font-family='sans-serif' font-size='24' x='50%25' y='50%25' text-anchor='middle' dominant-baseline='middle'%3EProperty Photo Unavailable%3C/text%3E%3C/svg%3E";

export default function PropertyCard({
  property,
  isFavorite,
  onToggleFavorite
}: PropertyCardProps) {
  const [imgSrc, setImgSrc] = useState(
    property.imageUrl || FALLBACK_IMAGE
  );

  useEffect(() => {
    setImgSrc(property.imageUrl || FALLBACK_IMAGE);
  }, [property.imageUrl]);

  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(property.price);

  return (
    <article
      className="property-card"
      aria-labelledby={`title-${property.id}`}
    >
      <div className="property-image-container">
        <img
          src={imgSrc}
          alt={property.imageAlt}
          width={800}
          height={450}
          loading="lazy"
          className="property-image"
          onError={() => {
            if (imgSrc !== FALLBACK_IMAGE) {
              setImgSrc(FALLBACK_IMAGE);
            }
          }}
        />
      </div>

      <div className="property-card-content">
        <p className="property-price">
          {formattedPrice}
        </p>

        <h3 id={`title-${property.id}`}>
          {property.title}
        </h3>

        <p className="property-address">
          {property.address.street}, {property.address.city},{' '}
          {property.address.state} {property.address.zipCode}
        </p>

        <ul
          className="property-specs"
          aria-label="Property features"
        >
          <li>{property.bedrooms} beds</li>
          <li>{property.bathrooms} baths</li>
          <li>{property.squareFeet.toLocaleString('en-US')} sqft</li>
        </ul>

        <button
          type="button"
          className={`favorite-button ${isFavorite ? 'active' : ''}`}
          aria-label={`${isFavorite ? 'Saved' : 'Save Favorite'}: ${property.address.street}`}
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite(property.id)}
        >
          <span aria-hidden="true">
            {isFavorite ? '♥' : '♡'}
          </span>
          {' '}
          {isFavorite ? 'Saved' : 'Save Favorite'}
        </button>
      </div>
    </article>
  );
}
