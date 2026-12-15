const BANDLAB_TRACK_ID =
  /[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i;

export function normalizeBandLabEmbedUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (
      url.protocol !== "https:" ||
      !["bandlab.com", "www.bandlab.com"].includes(url.hostname.toLowerCase()) ||
      url.username ||
      url.password
    ) {
      return null;
    }

    if (/^\/embed\/?$/i.test(url.pathname)) {
      if (!url.searchParams.get("id")?.trim()) return null;
    } else if (/^\/(?:post|track|song)\//i.test(url.pathname)) {
      const trackId = url.pathname.match(BANDLAB_TRACK_ID)?.[0];
      if (!trackId) return null;
      url.pathname = "/embed/";
      url.search = "";
      url.searchParams.set("id", trackId);
    } else {
      return null;
    }

    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}
