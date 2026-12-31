import { useState } from 'react';
import { catalogPage, INITIAL_CATALOG_FILTERS } from './catalogFilters.js';

// Keep filter state above the collapsible catalog: closing it is not a reset.
export function useCatalogFilters(tracks, used) {
  const [filters, setFilters] = useState(INITIAL_CATALOG_FILTERS);
  const change = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: 0 }));

  return {
    ...filters,
    ...catalogPage(tracks, used, filters),
    setQuery: (value) => change('query', value),
    setFilter: (value) => change('filter', value),
    setDecade: (value) => change('decade', value),
    setPage: (page) => setFilters((current) => ({ ...current, page })),
    reset: () => setFilters(INITIAL_CATALOG_FILTERS),
  };
}
