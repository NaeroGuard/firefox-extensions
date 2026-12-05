<script lang="ts">
  import { onMount } from "svelte";
  import { getWhitelist, isWhitelisted, setSiteWhitelisted } from "$lib/domains";
  import { getActiveSite, type ActiveSite } from "$lib/tab";

  let site = $state<ActiveSite>({ host: "", url: "", title: "" });
  let whitelist = $state<string[]>([]);
  let loading = $state(true);
  let busy = $state(false);

  let whitelisted = $derived(site.host !== "" && isWhitelisted(whitelist, site.host));
  let canToggle = $derived(site.host !== "" && !busy);

  onMount(async () => {
    try {
      const [active, list] = await Promise.all([getActiveSite(), getWhitelist()]);
      site = active;
      whitelist = list;
    } catch (err) {
      console.error("[naeroguard] popup init failed", err);
    } finally {
      loading = false;
    }
  });

  async function toggleSite() {
    if (!canToggle || !site.host) return;
    busy = true;
    try {
      const next = !whitelisted;
      await setSiteWhitelisted(site.host, next);
      whitelist = await getWhitelist();
    } catch (err) {
      console.error("[naeroguard] toggle failed", err);
    } finally {
      busy = false;
    }
  }
</script>

<main class="flex min-h-[220px] flex-col gap-3 p-3 text-sm">
  <header class="flex items-center gap-2">
    <img src="/brand.svg" alt="" width="24" height="24" class="size-6 shrink-0" />
    <div class="min-w-0 flex-1">
      <h1 class="truncate text-base font-semibold leading-tight text-foreground">
        NaeroGuard
      </h1>
      <p class="truncate text-xs text-muted-foreground" title={site.url}>
        {loading ? "Loading…" : site.host || "No site"}
      </p>
    </div>
  </header>

  <section
    class="rounded-lg border border-border bg-card p-3 text-card-foreground shadow-sm"
  >
    <div class="flex items-center justify-between gap-3">
      <div class="min-w-0">
        <p class="font-medium">
          {#if loading}
            …
          {:else if !site.host}
            Unsupported page
          {:else if whitelisted}
            Blocking off here
          {:else}
            Blocking on
          {/if}
        </p>
        <p class="mt-0.5 text-xs text-muted-foreground">
          {#if loading}
            Checking site…
          {:else if !site.host}
            Open a normal http(s) page to toggle.
          {:else if whitelisted}
            This domain is on the quick-whitelist.
          {:else}
            Ads and trackers are blocked on this domain.
          {/if}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={!whitelisted}
        aria-label="Toggle blocking for this site"
        class="relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-50 {whitelisted
          ? 'border-border bg-muted'
          : 'border-transparent bg-primary'}"
        disabled={!canToggle || !site.host}
        onclick={toggleSite}
      >
        <span
          class="absolute top-0.5 size-6 rounded-full bg-background shadow transition-all {whitelisted
            ? 'left-0.5'
            : 'left-[22px]'}"
        ></span>
      </button>
    </div>
  </section>

  <footer
    class="flex items-center justify-between gap-2 px-0.5 text-xs text-muted-foreground"
  >
    <span>webRequest · MV2</span>
    <span>
      {whitelist.length === 0 ? "Whitelist empty" : `${whitelist.length} whitelisted`}
    </span>
  </footer>
</main>
