import type { ClassifiedEmailMatch, StartupCandidate } from "../types";

export function deduplicateStartups(candidates: StartupCandidate[]): {
  unique: StartupCandidate[];
  duplicatesSkipped: number;
} {
  const byDomain = new Map<string, StartupCandidate>();
  let duplicatesSkipped = 0;

  for (const c of candidates) {
    const existing = byDomain.get(c.canonicalDomain);
    if (!existing) {
      byDomain.set(c.canonicalDomain, {
        ...c,
        founders: [...c.founders],
        extractedEmails: [...c.extractedEmails],
      });
      continue;
    }

    duplicatesSkipped++;
    // Merge founders and extracted emails without duplicating
    const existingFounderNames = new Set(existing.founders.map((f) => f.fullName.toLowerCase()));
    for (const f of c.founders) {
      if (!existingFounderNames.has(f.fullName.toLowerCase())) {
        existing.founders.push(f);
        existingFounderNames.add(f.fullName.toLowerCase());
      }
    }

    const existingEvidenceKeys = new Set(
      existing.extractedEmails.map((e) => `${e.email}::${e.sourceUrl}`)
    );
    for (const em of c.extractedEmails) {
      const k = `${em.email}::${em.sourceUrl}`;
      if (!existingEvidenceKeys.has(k)) {
        existing.extractedEmails.push(em);
        existingEvidenceKeys.add(k);
      }
    }
  }

  return { unique: [...byDomain.values()], duplicatesSkipped };
}

export function mergeDuplicateEmailMatches(matches: ClassifiedEmailMatch[]): {
  merged: ClassifiedEmailMatch[];
  duplicatesMerged: number;
} {
  const byKey = new Map<string, ClassifiedEmailMatch>();
  let duplicatesMerged = 0;

  for (const m of matches) {
    const key = `${m.startupSlug}::${m.founderName.toLowerCase()}::${m.email.toLowerCase()}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...m, sourceUrls: [...new Set(m.sourceUrls)] });
      continue;
    }

    duplicatesMerged++;
    for (const url of m.sourceUrls) {
      if (!existing.sourceUrls.includes(url)) {
        existing.sourceUrls.push(url);
      }
    }
    // Upgrade confidence if corroborated by multiple independent sources
    if (existing.sourceUrls.length >= 2 && existing.confidence === "medium") {
      existing.confidence = "high";
    }
  }

  return { merged: [...byKey.values()], duplicatesMerged };
}
