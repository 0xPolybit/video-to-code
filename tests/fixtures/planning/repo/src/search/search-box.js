import { runQuery } from './query.js';

/** Owns the search input's query. Every call runs a query right away. */
export class SearchBox {
  constructor(query = runQuery) {
    this.query = query;
  }

  /** Called for every input event. Returns the query result. */
  onInput(text) {
    return this.query(text);
  }
}
