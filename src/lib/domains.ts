/** Domain-set types and parent-domain matching (Firefox MV2). */

export interface FirefoxDomains {
  block: string[];
  allow: string[];
  /** Path/parameter network rules from the core (`urlFilter` + exception). */
  urlRules?: UrlRule[];
}

/** One browser-bucket network rule as a DNR-style `urlFilter`. */
export interface UrlRule {
  urlFilter: string;
  exception: boolean;
}

/**
 * Translate an ABP/DNR-style `urlFilter` into a RegExp.
 *
 * - `||host/path` → URL must start with that host (subdomains included)
 * - leading `|` → anchored at the start of the URL, trailing `|` → at the end
 * - `*` → any run of characters, `^` → a URL separator (or end of URL)
 * - anything else matches as a substring
 *
 * Returns `null` for an unusable pattern (caller skips it).
 */
export function urlFilterToRegExp(filter: string): RegExp | null {
  let pattern = filter;
  let prefix = "";
  let suffix = "";
  if (pattern.startsWith("||")) {
    prefix = "^[a-z][a-z0-9+.-]*://([^/]*\\.)?";
    pattern = pattern.slice(2);
  } else if (pattern.startsWith("|")) {
    prefix = "^";
    pattern = pattern.slice(1);
  }
  if (pattern.endsWith("|")) {
    suffix = "$";
    pattern = pattern.slice(0, -1);
  }
  let body = "";
  for (const ch of pattern) {
    if (ch === "*") {
      body += ".*";
    } else if (ch === "^") {
      body += "(?:[^a-zA-Z0-9_\\-%.]|$)";
    } else if ("\\.+?()[]{} $|".includes(ch)) {
      body += `\\${ch}`;
    } else {
      body += ch;
    }
  }
  try {
    return new RegExp(prefix + body + suffix, "i");
  } catch {
    return null;
  }
}

/** Compile `urlRules` once per load; unusable patterns are dropped. */
export function compileUrlRules(
  rules: UrlRule[] | undefined,
): { re: RegExp; exception: boolean }[] {
  if (!rules) return [];
  const out: { re: RegExp; exception: boolean }[] = [];
  for (const r of rules) {
    const re = urlFilterToRegExp(r.urlFilter);
    if (re) out.push({ re, exception: r.exception });
  }
  return out;
}

/**
 * Decide a URL against compiled `urlFilter` rules: any matching exception
 * allows the request, otherwise any matching block rule blocks it.
 * Returns `true` when the URL should be blocked, `false` otherwise.
 */
export function shouldBlockUrl(
  url: string,
  compiled: { re: RegExp; exception: boolean }[],
): boolean {
  let blocked = false;
  for (const { re, exception } of compiled) {
    if (!re.test(url)) continue;
    if (exception) return false;
    blocked = true;
  }
  return blocked;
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
