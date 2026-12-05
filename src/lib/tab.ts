/** Active-tab helpers for the popup. */

export interface ActiveSite {
  host: string;
  url: string;
  title: string;
}

function hostnameFromUrl(url: string | undefined): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.hostname.toLowerCase();
  } catch {
    return "";
  }
}

export async function getActiveSite(): Promise<ActiveSite> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? "";
  return {
    host: hostnameFromUrl(url),
    url,
    title: tab?.title ?? "",
  };
}
