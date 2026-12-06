export interface SeedFounder {
  slug: string;
  fullName: string;
  role: string;
  bio: string;
  previousCompanies: string[];
  education: string[];
  relevantExperience: string;
  achievements: string[];
  linkedinUrl: string | null;
  twitterUrl: string | null;
  sourceUrl: string;
  publicEmail?: string | null;
  emailVerificationStatus?: "verified" | "invalid" | "risky" | "catch_all" | "unknown";
  emailSource?: string | null;
  emailNotes?: string | null;
}

export interface SeedStartup {
  slug: string;
  name: string;
  website: string;
  description: string;
  industry: string;
  subIndustry: string;
  headquarters: string;
  foundedYear: number;
  companySize: string;
  fundingStage: string;
  fundingSummary: string;
  techStack: string[];
  linkedinUrl: string;
  sourceUrl: string;
  founders: SeedFounder[];
}

export const STARTUPS_FINTECH_SAAS: SeedStartup[] = [
  {
    slug: "slice",
    name: "slice",
    website: "https://www.sliceit.com",
    description:
      "Consumer payments and banking fintech offering UPI, credit lines, and digital banking services following its merger with North East Small Finance Bank.",
    industry: "Fintech",
    subIndustry: "Consumer Banking & Credit",
    headquarters: "Bengaluru",
    foundedYear: 2016,
    companySize: "501–1,000",
    fundingStage: "Series C+",
    fundingSummary: "Backed by Tiger Global, Insight Partners, and Blume Ventures",
    techStack: ["Go", "Node.js", "TypeScript", "React Native", "PostgreSQL", "Kafka", "AWS"],
    linkedinUrl: "https://www.linkedin.com/company/sliceit/",
    sourceUrl: "https://www.sliceit.com/about",
    founders: [
      {
        slug: "rajan-bajaj",
        fullName: "Rajan Bajaj",
        role: "Founder & CEO",
        bio: "IIT Kharagpur alumnus who founded slice to redesign banking and credit access for young Indians.",
        previousCompanies: ["Flipkart", "Mesh"],
        education: ["IIT Kharagpur"],
        relevantExperience: "Consumer credit, product engineering, regulated banking",
        achievements: ["Led slice's merger with North East Small Finance Bank"],
        linkedinUrl: "https://www.linkedin.com/in/rajan-bajaj/",
        twitterUrl: "https://x.com/rajanbajaj",
        sourceUrl: "https://www.sliceit.com/about",
        publicEmail: "rajan@sliceit.com",
        emailVerificationStatus: "risky",
        emailSource:
          "https://www.linkedin.com/posts/rajanbajaj_3-months-back-we-launched-slice-account-primarily-activity-7160167373201723392-y3F1",
        emailNotes:
          "Self-published on LinkedIn; slice has transitioned to Slice Small Finance Bank (slice.bank.in).",
      },
    ],
  },
  {
    slug: "navi",
    name: "Navi",
    website: "https://navi.com",
    description:
      "Financial services group offering UPI payments, digital personal and home loans, mutual funds, and health insurance.",
    industry: "Fintech",
    subIndustry: "Lending, UPI & AMC",
    headquarters: "Bengaluru",
    foundedYear: 2018,
    companySize: "1,000+",
    fundingStage: "Series C+",
    fundingSummary: "Founded and capitalized by Sachin Bansal and Ankit Agarwal",
    techStack: ["Java", "Go", "Python", "Kotlin", "React", "PostgreSQL", "Kafka", "AWS"],
    linkedinUrl: "https://www.linkedin.com/company/navi-technologies/",
    sourceUrl: "https://navi.com/about-us",
    founders: [
      {
        slug: "sachin-bansal",
        fullName: "Sachin Bansal",
        role: "Co-founder",
        bio: "Co-founder of Flipkart and Navi, focusing on automated credit underwriting and low-cost consumer financial products.",
        previousCompanies: ["Flipkart", "Amazon"],
        education: ["IIT Delhi"],
        relevantExperience: "Large-scale consumer internet, automated underwriting, fintech systems",
        achievements: ["Co-founded Flipkart and Navi Technologies"],
        linkedinUrl: "https://www.linkedin.com/in/sachinbansal/",
        twitterUrl: "https://x.com/_sachinbansal",
        sourceUrl: "https://navi.com/about-us",
      },
      {
        slug: "ankit-agarwal-navi",
        fullName: "Ankit Agarwal",
        role: "Co-founder",
        bio: "Co-founded Navi with Sachin Bansal after banking leadership roles at Bank of America and Deutsche Bank.",
        previousCompanies: ["Bank of America", "Deutsche Bank"],
        education: ["IIT Delhi", "IIM Ahmedabad"],
        relevantExperience: "Fintech capital markets, credit risk, regulated financial services",
        achievements: ["Co-built Navi's lending, UPI, and asset management businesses"],
        linkedinUrl: "https://www.linkedin.com/in/ankit-agarwal-navi/",
        twitterUrl: null,
        sourceUrl: "https://navi.com/about-us",
        publicEmail: "ankit.agarwal@navi.com",
        emailVerificationStatus: "verified",
        emailSource: "https://disclosures.ifc.org/project-detail/SII/43114/apollo",
        emailNotes: "Listed as official company contact in IFC disclosure.",
      },
    ],
  },
];
