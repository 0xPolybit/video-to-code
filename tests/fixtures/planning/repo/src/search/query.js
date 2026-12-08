/** Sends one search request. Callers decide how often to call it. */
export async function runQuery(text) {
  const response = await fetch(`/api/search?q=${encodeURIComponent(text)}`);
  return response.json();
}
