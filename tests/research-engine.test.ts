import { describe, expect, it } from "vitest";
import { classifyEmailEvidence } from "@/research/email/email-classifier";
import { matchEmailToFounder } from "@/research/email/founder-matcher";
import { deduplicateStartups, mergeDuplicateEmailMatches } from "@/research/pipeline/deduplication";
import { evaluateCandidateStartup } from "@/research/pipeline/research-runner";
import { extractHtmlMetadataAndEmails } from "@/research/scraping/html-parser";
import { isPathAllowedByRules, parseDisallowRules } from "@/research/scraping/robots-check";
import type { StartupCandidate } from "@/research/types";

describe("Founder Email Discovery & Scraping Engine", () => {
  it("extracts mailto: and visible emails with surrounding context from HTML", () => {
    const html = `
      <html><head><title>Agnikul About</title><meta name="description" content="SpaceTech startup" /></head>
      <body>
        <p>Co-founder & CEO Srinath Ravichandran can be reached at <a href="mailto:srinath@agnikul.in">srinath@agnikul.in</a>.</p>
        <p>General queries: info@agnikul.in</p>
      </body></html>
    `;
    const res = extractHtmlMetadataAndEmails(html, "https://agnikul.in/about");
    expect(res.title).toBe("Agnikul About");
    expect(res.emails.map((e) => e.email)).toContain("srinath@agnikul.in");
    expect(res.emails.map((e) => e.email)).toContain("info@agnikul.in");
  });

  it("matches an email to the right founder and rejects non-founder employee emails", () => {
    const founders = [
      {
        fullName: "Kalyanasundaram Sivasailam",
        designation: "Founder & CEO",
        founderType: "founder" as const,
        sourceUrl: "https://5cnetwork.com",
      },
    ];

    const founderMatch = matchEmailToFounder(
      {
        email: "kalyan@5cnetwork.com",
        sourceUrl: "https://5cnetwork.com/about",
        sourceTitle: "About",
        sourceType: "official_website",
        surroundingText: "Kalyanasundaram Sivasailam | Founder & CEO | kalyan@5cnetwork.com",
        extractionMethod: "html_visible",
      },
      founders
    );
    expect(founderMatch.matched).toBe(true);

    const employeeReject = matchEmailToFounder(
      {
        email: "satish@5cnetwork.com",
        sourceUrl: "https://5cnetwork.com/team",
        sourceTitle: "Team",
        sourceType: "official_website",
        surroundingText: "Satish Gangwar | Head of Sales | satish@5cnetwork.com",
        extractionMethod: "html_visible",
      },
      founders
    );
    expect(employeeReject.matched).toBe(false);
  });

  it("excludes generic company inboxes and personal Gmail unless explicitly founder-published", () => {
    const founder = {
      fullName: "Nikhil Ramaswamy",
      designation: "Co-founder & CEO",
      founderType: "co_founder" as const,
      sourceUrl: "https://cynlr.com",
    };

    const genericRes = classifyEmailEvidence({
      evidence: {
        email: "info@cynlr.com",
        sourceUrl: "https://cynlr.com/contact",
        sourceTitle: "Contact",
        sourceType: "official_website",
        surroundingText: "Nikhil Ramaswamy general contact info@cynlr.com",
        extractionMethod: "html_visible",
      },
      founder,
      startupCanonicalDomain: "cynlr.com",
    });
    expect(genericRes.eligible).toBe(false);
    expect(genericRes.emailClass).toBe("company_general");

    const gmailRes = classifyEmailEvidence({
      evidence: {
        email: "nikhil123@gmail.com",
        sourceUrl: "https://example-dir.in",
        sourceTitle: "Dir",
        sourceType: "public_directory",
        surroundingText: "Nikhil Ramaswamy nikhil123@gmail.com",
        extractionMethod: "pdf_text",
      },
      founder,
      startupCanonicalDomain: "cynlr.com",
    });
    expect(gmailRes.eligible).toBe(false);
  });

  it("detects historical company domains", () => {
    const founder = {
      fullName: "Niraj Singh",
      designation: "Founder & CEO",
      founderType: "founder" as const,
      sourceUrl: "https://www.spinny.com",
    };

    const res = classifyEmailEvidence({
      evidence: {
        email: "niraj@myspinny.com",
        sourceUrl: "https://www.linkedin.com/posts/niraj",
        sourceTitle: "LinkedIn",
        sourceType: "press_release",
        surroundingText: "Niraj Singh Founder niraj@myspinny.com",
        extractionMethod: "html_visible",
      },
      founder,
      startupCanonicalDomain: "spinny.com",
    });
    expect(res.eligible).toBe(true);
    expect(res.emailClass).toBe("historical");
  });

  it("excludes startups with only generic inbox or no founder email and preserves multi-source evidence", async () => {
    const noFounderEmailCandidate: StartupCandidate = {
      slug: "no-email-co",
      name: "NoEmailCo",
      website: "https://noemailco.in",
      canonicalDomain: "noemailco.in",
      description: "Test startup",
      industry: "SaaS",
      headquarters: "Bengaluru",
      sourceUrl: "https://noemailco.in",
      sourceType: "official_website",
      founders: [
        {
          fullName: "Ravi Kumar",
          designation: "Founder",
          founderType: "founder",
          sourceUrl: "https://noemailco.in",
        },
      ],
      extractedEmails: [
        {
          email: "support@noemailco.in",
          sourceUrl: "https://noemailco.in/contact",
          sourceTitle: "Contact",
          sourceType: "official_website",
          surroundingText: "Ravi Kumar support@noemailco.in",
          extractionMethod: "html_visible",
        },
      ],
    };

    const evalRes = await evaluateCandidateStartup(noFounderEmailCandidate, { checkMx: false });
    expect(evalRes.eligibleMatches).toHaveLength(0);
    expect(evalRes.rejectedMatches).toHaveLength(1);

    // Multi-source deduplication preserves both URLs and upgrades confidence
    const merged = mergeDuplicateEmailMatches([
      {
        email: "geetha@niramai.com",
        founderName: "Dr. Geetha Manjunath",
        founderDesignation: "Founder & CEO",
        startupName: "Niramai",
        startupSlug: "niramai",
        emailClass: "founder_direct",
        emailStatus: "directory_listed",
        confidence: "medium",
        eligible: true,
        rejectionReason: null,
        supportingEvidence: "Bharat Innovates 2026",
        sourceUrls: ["https://www.ugc.gov.in/pdfnews/9774173_Bharat-Innovates-2026.pdf"],
        primarySourceUrl: "https://www.ugc.gov.in/pdfnews/9774173_Bharat-Innovates-2026.pdf",
        sourceType: "public_directory",
        mxValid: true,
        discoveredAt: new Date().toISOString(),
      },
      {
        email: "geetha@niramai.com",
        founderName: "Dr. Geetha Manjunath",
        founderDesignation: "Founder & CEO",
        startupName: "Niramai",
        startupSlug: "niramai",
        emailClass: "founder_direct",
        emailStatus: "official_website",
        confidence: "high",
        eligible: true,
        rejectionReason: null,
        supportingEvidence: "Niramai contact page",
        sourceUrls: ["https://www.niramai.com/contact/"],
        primarySourceUrl: "https://www.niramai.com/contact/",
        sourceType: "official_website",
        mxValid: true,
        discoveredAt: new Date().toISOString(),
      },
    ]);

    expect(merged.merged).toHaveLength(1);
    expect(merged.merged[0]?.sourceUrls).toHaveLength(2);
    expect(merged.merged[0]?.confidence).toBe("high");
  });

  it("parses robots.txt disallow rules and deduplicates startups by canonical domain", () => {
    const rules = parseDisallowRules("User-agent: *\nDisallow: /private/\nDisallow: /admin");
    expect(isPathAllowedByRules("/about", rules)).toBe(true);
    expect(isPathAllowedByRules("/private/team", rules)).toBe(false);

    const deduped = deduplicateStartups([
      {
        slug: "a",
        name: "A",
        website: "https://a.in",
        canonicalDomain: "a.in",
        description: "desc",
        industry: "AI",
        headquarters: "Bengaluru",
        sourceUrl: "https://a.in",
        sourceType: "official_website",
        founders: [],
        extractedEmails: [],
      },
      {
        slug: "a-dup",
        name: "A",
        website: "https://www.a.in",
        canonicalDomain: "a.in",
        description: "desc",
        industry: "AI",
        headquarters: "Bengaluru",
        sourceUrl: "https://dir.in",
        sourceType: "public_directory",
        founders: [],
        extractedEmails: [],
      },
    ]);
    expect(deduped.unique).toHaveLength(1);
    expect(deduped.duplicatesSkipped).toBe(1);
  });
});
