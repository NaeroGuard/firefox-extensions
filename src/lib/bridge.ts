/**
 * Native-messaging bridge to the NaeroGuard desktop app (Firefox).
 *
 * Firefox spawns `com.naeroguard.bridge` when the host manifest is installed
 * (the desktop app writes manifests on startup). Requests are request/response
 * over `browser.runtime.sendNativeMessage`.
 */

const HOST = "com.naeroguard.bridge";

export type BridgeRequest =
  | { type: "ping" }
  | { type: "whitelist.get" }
  | { type: "whitelist.set"; domains: string[] }
  | { type: "whitelist.add"; domain: string }
  | { type: "whitelist.remove"; domain: string };

export type BridgeResponse =
  | { type: "pong"; version: string }
  | { type: "whitelist"; domains: string[] }
  | { type: "ok" }
  | { type: "error"; message: string };

function hasNativeMessaging(): boolean {
  return (
    typeof browser !== "undefined" &&
    typeof browser.runtime !== "undefined" &&
    typeof (browser.runtime as { sendNativeMessage?: unknown }).sendNativeMessage === "function"
  );
}

/** Send a request to the desktop app. Returns `null` when unavailable. */
export async function bridgeRequest(req: BridgeRequest): Promise<BridgeResponse | null> {
  if (!hasNativeMessaging()) return null;
  try {
    const resp = (await browser.runtime.sendNativeMessage(HOST, req)) as BridgeResponse | undefined;
    if (!resp || typeof resp !== "object" || !("type" in resp)) return null;
    if (resp.type === "error") {
      console.warn("[naeroguard] bridge error:", resp.message);
      return null;
    }
    return resp;
  } catch (err) {
    // Host not installed / app not registered — expected before first app launch.
    console.debug("[naeroguard] native messaging unavailable", err);
    return null;
  }
}

export async function bridgePing(): Promise<string | null> {
  const resp = await bridgeRequest({ type: "ping" });
  return resp && resp.type === "pong" ? resp.version : null;
}

export async function bridgeGetWhitelist(): Promise<string[] | null> {
  const resp = await bridgeRequest({ type: "whitelist.get" });
  return resp && resp.type === "whitelist" ? resp.domains : null;
}

export async function bridgeSetWhitelist(domains: string[]): Promise<boolean> {
  const resp = await bridgeRequest({ type: "whitelist.set", domains });
  return resp?.type === "ok";
}

export async function bridgeAddDomain(domain: string): Promise<boolean> {
  const resp = await bridgeRequest({ type: "whitelist.add", domain });
  return resp?.type === "ok";
}

export async function bridgeRemoveDomain(domain: string): Promise<boolean> {
  const resp = await bridgeRequest({ type: "whitelist.remove", domain });
  return resp?.type === "ok";
}
