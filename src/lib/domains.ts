/** Domain-set types and parent-domain matching (Firefox MV2). */

export interface FirefoxDomains {
  block: string[];
  allow: string[];
}

/** storage.sync key for the quick-whitelist (array of hostnames). */
export const WHITELIST_KEY = "whitelist";

export async function getWhitelist(): Promise<string[]> {
  const stored = await browser.storage.sync.get(WHITELIST_KEY);
  const value = stored[WHITELIST_KEY];
  return Array.isArray(value) ? (value as string[]) : [];
}

export async function setWhitelist(domains: string[]): Promise<void> {
  const unique = [...new Set(domains.map((d) => d.toLowerCase()).filter(Boolean))];
  await browser.storage.sync.set({ [WHITELIST_KEY]: unique });
}

export function isWhitelisted(whitelist: string[], host: string): boolean {
  return domainInList(host, whitelist);
}

/**
 * True when `host` equals any list entry or is a subdomain of one.
 * Walks parent labels: sub.ads.example.com → ads.example.com → example.com → com.
 */
export function domainInList(host: string, list: Iterable<string>): boolean {
  const h = host.toLowerCase();
  const set = list instanceof Set ? list : new Set(list);
  let candidate = h;
  for (;;) {
    if (set.has(candidate)) return true;
    const dot = candidate.indexOf(".");
    if (dot < 0) return false;
    candidate = candidate.slice(dot + 1);
  }
}

export async function setSiteWhitelisted(host: string, allowed: boolean): Promise<void> {
  const current = await getWhitelist();
  const h = host.toLowerCase();
  const next = allowed ? [...new Set([...current, h])] : current.filter((d) => d !== h);
  await setWhitelist(next);
}
