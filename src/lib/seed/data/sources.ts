export interface SeedDataSource {
  name: string;
  sourceType:
    | "official_website"
    | "public_directory"
    | "press_release"
    | "regulator_filing"
    | "manual_research";
  baseUrl: string;
  termsChecked: boolean;
  notes: string;
}

export const SEED_DATA_SOURCES: SeedDataSource[] = [
  {
    name: "Official Company Websites & About Pages",
    sourceType: "official_website",
    baseUrl: "https://razorpay.com",
    termsChecked: true,
    notes:
      "Primary company websites, leadership/about pages, and official engineering blogs.",
  },
  {
    name: "Startup India & Public Ecosystem Directories",
    sourceType: "public_directory",
    baseUrl: "https://www.startupindia.gov.in",
    termsChecked: true,
    notes:
      "Public Indian startup ecosystem registries and open startup company pages.",
  },
  {
    name: "Official Press Releases & Newsrooms",
    sourceType: "press_release",
    baseUrl: "https://inc42.com",
    termsChecked: true,
    notes:
      "Public company announcements for funding stage, headquarters, and founder attribution.",
  },
];
