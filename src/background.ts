/**
 * NaeroGuard Firefox MV2 background (event page).
 *
 * Loads `rules/firefox_domains.json` (block/allow Sets from the core) and
 * enforces them via blocking `webRequest`. Quick-whitelist entries from
 * chrome-free `browser.storage.sync` are checked first (allow wins).
 *
 * When the NaeroGuard desktop app is running, the whitelist is also
 * synchronized over native messaging (`com.naeroguard.bridge`).
 */

import { bridgeGetWhitelist, bridgeSetWhitelist } from "./lib/bridge";
import {
  compileUrlRules,
  domainInList,
  getWhitelist,
  setWhitelist,
  shouldBlockUrl,
  type FirefoxDomains,
  WHITELIST_KEY,
} from "./lib/domains";

let blockSet = new Set<string>();
let allowSet = new Set<string>();
let whitelistSet = new Set<string>();
let urlRules: { re: RegExp; exception: boolean }[] = [];

async function loadDomainLists(): Promise<void> {
  const res = await fetch(browser.runtime.getURL("rules/firefox_domains.json"));
  const data = (await res.json()) as FirefoxDomains;
  blockSet = new Set((data.block ?? []).map((d) => d.toLowerCase()));
  allowSet = new Set((data.allow ?? []).map((d) => d.toLowerCase()));
  urlRules = compileUrlRules(data.urlRules);
}

async function loadWhitelist(): Promise<void> {
  whitelistSet = new Set(await getWhitelist());
}

function hostnameOf(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** Allow wins: whitelist → list allow → list block → urlFilter rules. */
function shouldBlock(url: string): boolean {
  const host = hostnameOf(url);
  if (!host) return false;
  if (domainInList(host, whitelistSet)) return false;
  if (domainInList(host, allowSet)) return false;
  if (domainInList(host, blockSet)) return true;
  // Path/parameter rules only apply to full URLs, not bare hostnames.
  return shouldBlockUrl(url, urlRules);
}

function onBeforeRequest(
  details: browser.webRequest._OnBeforeRequestDetails,
): browser.webRequest.BlockingResponse {
  if (shouldBlock(details.url)) {
    return { cancel: true };
  }
  return {};
}

async function pullFromApp(): Promise<void> {
  const remote = await bridgeGetWhitelist();
  if (!remote) return;
  const local = await getWhitelist();
  const merged = [...new Set([...local, ...remote.map((d) => d.toLowerCase())])].sort();
  if (merged.join("\n") !== local.join("\n")) {
    await setWhitelist(merged);
  }
}

async function pushToApp(): Promise<void> {
  const local = await getWhitelist();
  await bridgeSetWhitelist(local);
}

async function bootstrap(): Promise<void> {
  await loadDomainLists();
  await pullFromApp();
  await loadWhitelist();
}

browser.runtime.onInstalled.addListener(() => {
  void bootstrap();
});
browser.runtime.onStartup.addListener(() => {
  void bootstrap();
});

browser.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes[WHITELIST_KEY]) {
    void loadWhitelist();
    void pushToApp();
  }
});

browser.webRequest.onBeforeRequest.addListener(onBeforeRequest, { urls: ["<all_urls>"] }, [
  "blocking",
]);

void bootstrap();
