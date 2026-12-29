// For server pages: the business email from Admin -> Settings (the one printed on invoices).
const API = process.env.API_URL || 'http://localhost:4000';
const FALLBACK = 'hello@orbio.in';

/** The address people write to. When the API can't be asked, or none is set: the usual one. */
export async function contactEmail() {
  try {
    const res = await fetch(`${API}/api/site`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(4000) });
    return (res.ok && (await res.json()).site?.contact?.email) || FALLBACK;
  } catch {
    return FALLBACK;
  }
}
