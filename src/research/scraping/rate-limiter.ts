export interface FetchOptions {
  timeoutMs?: number;
  maxRetries?: number;
  minIntervalMs?: number;
  fetcher?: typeof fetch;
}

export interface CachedFetchResult {
  ok: boolean;
  status: number;
  finalUrl: string;
  contentType: string;
  bodyText?: string;
  bodyBuffer?: Buffer;
  fromCache: boolean;
  error?: string;
}

const domainLastRequest = new Map<string, number>();
const pageCache = new Map<string, CachedFetchResult>();

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function rateLimitedFetch(
  url: string,
  options: FetchOptions = {}
): Promise<CachedFetchResult> {
  const {
    timeoutMs = 8000,
    maxRetries = 2,
    minIntervalMs = 250,
    fetcher = fetch,
  } = options;

  const cached = pageCache.get(url);
  if (cached) {
    return { ...cached, fromCache: true };
  }

  let domain = "unknown";
  try {
    domain = new URL(url).hostname;
  } catch {
    return { ok: false, status: 0, finalUrl: url, contentType: "", fromCache: false, error: "Invalid URL" };
  }

  const last = domainLastRequest.get(domain) ?? 0;
  const waitMs = minIntervalMs - (Date.now() - last);
  if (waitMs > 0) {
    await sleep(waitMs);
  }

  let lastError = "";
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    domainLastRequest.set(domain, Date.now());
    try {
      const res = await fetcher(url, {
        headers: {
          "User-Agent": "OutreachResearchBot/1.0 (compatible; PublicStartupResearch)",
          Accept: "text/html,application/pdf,text/plain,*/*",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
      });

      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      if (!res.ok) {
        const failRes: CachedFetchResult = {
          ok: false,
          status: res.status,
          finalUrl: res.url || url,
          contentType,
          fromCache: false,
          error: `HTTP ${res.status}`,
        };
        if (res.status === 429 || res.status >= 500) {
          lastError = `HTTP ${res.status}`;
          if (attempt < maxRetries) {
            await sleep(400 * 2 ** attempt);
            continue;
          }
        }
        pageCache.set(url, failRes);
        return failRes;
      }

      if (contentType.includes("application/pdf")) {
        const buf = Buffer.from(await res.arrayBuffer());
        const okRes: CachedFetchResult = {
          ok: true,
          status: res.status,
          finalUrl: res.url || url,
          contentType,
          bodyBuffer: buf,
          fromCache: false,
        };
        pageCache.set(url, okRes);
        return okRes;
      }

      const text = await res.text();
      const okRes: CachedFetchResult = {
        ok: true,
        status: res.status,
        finalUrl: res.url || url,
        contentType,
        bodyText: text,
        fromCache: false,
      };
      pageCache.set(url, okRes);
      return okRes;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt < maxRetries) {
        await sleep(300 * 2 ** attempt);
      }
    }
  }

  const errRes: CachedFetchResult = {
    ok: false,
    status: 0,
    finalUrl: url,
    contentType: "",
    fromCache: false,
    error: lastError || "Fetch failed",
  };
  pageCache.set(url, errRes);
  return errRes;
}

export function clearPageCache() {
  pageCache.clear();
  domainLastRequest.clear();
}
