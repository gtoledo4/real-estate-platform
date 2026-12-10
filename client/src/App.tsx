
import { useEffect, useRef, useState } from 'react';
import type { Property, Sponsor } from '../../shared/types';

import PropertyCard from './components/PropertyCard';
import SearchFilters from './components/SearchFilters';
import type { FilterValues } from './components/SearchFilters';
import SponsorBanner from './components/SponsorBanner';

import './styles.css';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000/api';

const DEFAULT_FILTERS: FilterValues = {
  minPrice: '0',
  propertyType: 'all'
};

function App() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [sponsor, setSponsor] = useState<Sponsor | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [filters, setFilters] =
    useState<FilterValues>(DEFAULT_FILTERS);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('favoriteProperties');
      const parsed = saved ? JSON.parse(saved) : [];

      return Array.isArray(parsed)
        ? parsed.filter((id) => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
  });

  const requestRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);

  async function fetchProperties(
    selectedFilters: FilterValues
  ) {
    requestRef.current?.abort();

    const controller = new AbortController();
    requestRef.current = controller;

    setIsLoading(true);
    setError(null);

    const timeout = window.setTimeout(() => {
      controller.abort();
    }, 10000);

    try {
      const params = new URLSearchParams({
        minPrice: selectedFilters.minPrice,
        propertyType: selectedFilters.propertyType
      });

      const response = await fetch(
        `${API_BASE_URL}/properties?${params.toString()}`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        throw new Error(
          `Server responded with status ${response.status}`
        );
      }

      const data: Property[] = await response.json();

      if (!Array.isArray(data)) {
        throw new Error('Invalid property response');
      }

      if (requestRef.current === controller) {
        setProperties(data);
      }
    } catch (err) {
      if (requestRef.current === controller) {
        console.error('Property request failed:', err);

        setProperties([]);

        setError(
          'Unable to load property listings right now. ' +
          'Our database may be temporarily offline. ' +
          'Please try again.'
        );
      }
    } finally {
      window.clearTimeout(timeout);

      if (requestRef.current === controller) {
        setIsLoading(false);
      }
    }
  }

  async function fetchSponsor() {
    const controller = new AbortController();

    const timeout = window.setTimeout(() => {
      controller.abort();
    }, 10000);

    try {
      const response = await fetch(
        `${API_BASE_URL}/sponsors`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        throw new Error('Sponsor unavailable');
      }

      const data: Sponsor = await response.json();
      setSponsor(data);
    } catch (err) {
      console.warn('Sponsor request failed:', err);
      setSponsor(null);
    } finally {
      window.clearTimeout(timeout);
    }
  }

  useEffect(() => {
    void fetchProperties(DEFAULT_FILTERS);
    void fetchSponsor();

    return () => {
      const controller = requestRef.current;
      requestRef.current = null;
      controller?.abort();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        'favoriteProperties',
        JSON.stringify(favorites)
      );
    } catch {
      console.warn('Unable to persist favorites');
    }
  }, [favorites]);

  function handleSearch(selectedFilters: FilterValues) {
    setFilters(selectedFilters);
    void fetchProperties(selectedFilters);
  }

  function handleRetry() {
    resultsRef.current?.focus();
    void fetchProperties(filters);
    void fetchSponsor();
  }

  function toggleFavorite(id: string) {
    setFavorites((previous) =>
      previous.includes(id)
        ? previous.filter((favoriteId) => favoriteId !== id)
        : [...previous, id]
    );
  }

  return (
    <>
      <a
        href="#main-content"
        className="skip-link"
      >
        Skip to main content
      </a>

      <header className="site-header">
        <div className="header-content">
          <h1>Featured Real Estate</h1>

          <p>
            Find your next home with our real estate
            listing platform.
          </p>

          <p className="favorite-count" aria-live="polite">
            Saved favorites: {favorites.length}
          </p>
        </div>
      </header>

      <main
        id="main-content"
        className="main-container"
        tabIndex={-1}
      >
        <SearchFilters onSearch={handleSearch} />

        {sponsor && (
          <SponsorBanner sponsor={sponsor} />
        )}

        <section aria-labelledby="listings-heading">
          <h2
            id="listings-heading"
            ref={resultsRef}
            tabIndex={-1}
          >
            Available Properties
          </h2>

          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="error-alert"
            >
              <h3>Service Temporarily Unavailable</h3>

              <p>{error}</p>

              <button
                type="button"
                className="retry-button"
                onClick={handleRetry}
              >
                Retry Connection
              </button>
            </div>
          )}

          <div role="status" aria-live="polite">
            {isLoading
              ? 'Loading property listings...'
              : !error
                ? `${properties.length} ${
                    properties.length === 1
                      ? 'property'
                      : 'properties'
                  } found`
                : ''}
          </div>

          <div aria-busy={isLoading}>
            {!isLoading && !error && properties.length === 0 && (
              <p className="empty-state">
                No properties match your search criteria.
                Try changing your filters.
              </p>
            )}

            {!isLoading && !error && (
              <div className="property-grid">
                {properties.map((property) => (
                  <PropertyCard
                    key={property.id}
                    property={property}
                    isFavorite={favorites.includes(property.id)}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <p>Real Estate Platform — Educational Project</p>
      </footer>
    </>
  );
}

export default App;
