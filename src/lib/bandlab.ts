export function normalizeBandLabEmbedUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (
      url.protocol !== "https:" ||
      !["bandlab.com", "www.bandlab.com"].includes(url.hostname.toLowerCase()) ||
      !/^\/embed\/?$/i.test(url.pathname) ||
      !url.searchParams.get("id")?.trim() ||
      url.username ||
      url.password
    ) {
      return null;
    }

    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}
