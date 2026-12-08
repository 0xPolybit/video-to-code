import { debounce } from '../lib/debounce.js';

/** Re-runs the catalog query when the price slider settles, not on every drag event. */
export class PriceFilter {
  constructor(runCatalogQuery) {
    this.onSliderChange = debounce((min, max) => runCatalogQuery({ min, max }), 250);
  }
}
