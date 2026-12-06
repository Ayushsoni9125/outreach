const robotsCache = new Map<string, string[]>();

export function parseDisallowRules(robotsTxt: string, userAgent = "OutreachResearchBot"): string[] {
  const lines = robotsTxt.split(/\r?\n/);
  const disallows: string[] = [];
  let activeForUs = false;

  for (const raw of lines) {
    const line = raw.split("#")[0]?.trim() || "";
    if (!line) continue;
    const [keyPart, ...rest] = line.split(":");
    const key = keyPart?.trim().toLowerCase();
    const val = rest.join(":").trim();

    if (key === "user-agent") {
      const ua = val.toLowerCase();
      activeForUs = ua === "*" || ua.includes(userAgent.toLowerCase());
    } else if (key === "disallow" && activeForUs && val) {
      disallows.push(val);
    }
  }

  return disallows;
}

export function isPathAllowedByRules(pathname: string, disallows: string[]): boolean {
  for (const rule of disallows) {
    if (rule === "/") return false;
    if (pathname.startsWith(rule)) return false;
  }
  return true;
}

export async function isUrlAllowedByRobots(
  targetUrl: string,
  fetcher: typeof fetch = fetch
): Promise<{ allowed: boolean; reason?: string }> {
  try {
    const u = new URL(targetUrl);
    const origin = u.origin;
    let rules = robotsCache.get(origin);

    if (!rules) {
      const res = await fetcher(`${origin}/robots.txt`, {
        headers: { "User-Agent": "OutreachResearchBot/1.0 (+https://outreach.app)" },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const txt = await res.text();
        rules = parseDisallowRules(txt);
      } else {
        rules = [];
      }
      robotsCache.set(origin, rules);
    }

    const allowed = isPathAllowedByRules(u.pathname || "/", rules);
    return allowed ? { allowed: true } : { allowed: false, reason: `Disallowed by ${origin}/robots.txt` };
  } catch {
    // If robots.txt cannot be fetched due to network timeout, allow conservative single-page check
    return { allowed: true };
  }
}

export function clearRobotsCache() {
  robotsCache.clear();
}
