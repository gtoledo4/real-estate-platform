
import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Property } from '../../../shared/types';

export interface FilterValues {
    minPrice: string;
    propertyType: 'all' | Property['propertyType'];
}

interface SearchFiltersProps {
    onSearch: (filters: FilterValues) => void;
}

export default function SearchFilters({
    onSearch
}: SearchFiltersProps) {
    const [minPrice, setMinPrice] = useState('0');

    const [propertyType, setPropertyType] =
        useState<FilterValues['propertyType']>('all');

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        onSearch({
            minPrice,
            propertyType
        });
    }

    function handleReset() {
        setMinPrice('0');
        setPropertyType('all');

        onSearch({
            minPrice: '0',
            propertyType: 'all'
        });
    }

    return (
        <form
            role="search"
            aria-label="Property search filters"
            className="search-filters"
            onSubmit={handleSubmit}
        >
            <div className="filter-field">
                <label htmlFor="min-price">
                    Min Price
                </label>

                <select
                    id="min-price"
                    name="minPrice"
                    value={minPrice}
                    onChange={(event) =>
                        setMinPrice(event.target.value)
                    }
                >
                    <option value="0">Any Price</option>
                    <option value="500000">$500,000</option>
                    <option value="750000">$750,000</option>
                    <option value="1000000">$1,000,000</option>
                    <option value="1250000">$1,250,000</option>
                    <option value="1500000">$1,500,000</option>
                </select>
            </div>

            <div className="filter-field">
                <label htmlFor="property-type">
                    Property Type
                </label>

                <select
                    id="property-type"
                    name="propertyType"
                    value={propertyType}
                    onChange={(event) =>
                        setPropertyType(
                            event.target.value as FilterValues['propertyType']
                        )
                    }
                >
                    <option value="all">All Types</option>
                    <option value="single-family">Single Family</option>
                    <option value="condo">Condo</option>
                    <option value="townhouse">Townhouse</option>
                </select>
            </div>

            <button
                type="submit"
                className="search-button"
            >
                Search Properties
            </button>

            <button
                type="button"
                className="reset-button"
                onClick={handleReset}
            >
                Reset Filters
            </button>
        </form>
    );
}
