export const SUGGESTED_INDUSTRIES = [
  "Fintech",
  "SaaS & Enterprise Software",
  "AI & Developer Tools",
  "E-commerce & D2C",
  "Logistics & Supply Chain",
  "Healthtech",
  "Edtech",
  "Agritech & Climate",
  "B2B Marketplaces",
  "Mobility & EV",
  "Gaming & Media",
  "Cybersecurity",
];

export const SUGGESTED_ROLES = [
  "Full-Stack Engineer",
  "Backend Engineer",
  "Frontend Engineer",
  "AI / ML Engineer",
  "Product Manager",
  "Founder's Office",
  "Product Designer",
  "Growth & Marketing",
  "Data Scientist",
  "Software Engineering Intern",
];

export const SUGGESTED_STAGES = [
  "Pre-Seed",
  "Seed",
  "Series A",
  "Series B",
  "Series C+",
  "Growth / Unicorn",
  "Bootstrapped",
];

export const SUGGESTED_LOCATIONS = [
  "Bengaluru",
  "Mumbai",
  "Delhi NCR",
  "Gurugram",
  "Noida",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Remote (India)",
];

export const SUGGESTED_TECH_SKILLS = [
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "Python",
  "Go",
  "PostgreSQL",
  "FastAPI",
  "Docker",
  "Kubernetes",
  "AWS",
  "PyTorch",
  "LLMs",
];

export const SUGGESTED_NON_TECH_SKILLS = [
  "Product Strategy",
  "User Research",
  "Technical Writing",
  "Cross-functional Collaboration",
  "Stakeholder Communication",
  "Growth Analytics",
  "Operations",
];

export interface EditableEducation {
  institution: string;
  degree: string;
  fieldOfStudy?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  highlights?: string | null;
  source?: "manual" | "resume";
}

export interface EditableExperience {
  company: string;
  role: string;
  location?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isCurrent?: boolean;
  description?: string | null;
  skillsUsed?: string[];
  source?: "manual" | "resume";
}

export interface EditableProject {
  title: string;
  description?: string | null;
  techStack?: string[];
  url?: string | null;
  source?: "manual" | "resume";
}

export interface ProfileFormState {
  fullName: string;
  email: string;
  phone: string;
  headline: string;
  bio: string;
  degree: string;
  institution: string;
  graduationYear: string;
  previousCompanies: string[];
  technicalSkills: string[];
  nonTechnicalSkills: string[];
  interests: string[];
  preferredIndustries: string[];
  preferredRoles: string[];
  preferredStages: string[];
  preferredLocations: string[];
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  educations: EditableEducation[];
  experiences: EditableExperience[];
  projects: EditableProject[];
}

export function buildProfileFormState(data: {
  user: { email: string; fullName: string | null } | null;
  profile: {
    fullName: string;
    email: string;
    phone: string | null;
    headline: string | null;
    bio: string | null;
    degree: string | null;
    institution: string | null;
    graduationYear: number | null;
    previousCompanies: string[];
    technicalSkills: string[];
    nonTechnicalSkills: string[];
    interests: string[];
    preferredIndustries: string[];
    preferredRoles: string[];
    preferredStages: string[];
    preferredLocations: string[];
    linkedinUrl: string | null;
    githubUrl: string | null;
    portfolioUrl: string | null;
  } | null;
  educations: EditableEducation[];
  experiences: EditableExperience[];
  projects: EditableProject[];
}): ProfileFormState {
  return {
    fullName: data.profile?.fullName || data.user?.fullName || "",
    email: data.profile?.email || data.user?.email || "",
    phone: data.profile?.phone || "",
    headline: data.profile?.headline || "",
    bio: data.profile?.bio || "",
    degree: data.profile?.degree || "",
    institution: data.profile?.institution || "",
    graduationYear: data.profile?.graduationYear
      ? String(data.profile.graduationYear)
      : "",
    previousCompanies: data.profile?.previousCompanies ?? [],
    technicalSkills: data.profile?.technicalSkills ?? [],
    nonTechnicalSkills: data.profile?.nonTechnicalSkills ?? [],
    interests: data.profile?.interests ?? [],
    preferredIndustries: data.profile?.preferredIndustries ?? [],
    preferredRoles: data.profile?.preferredRoles ?? [],
    preferredStages: data.profile?.preferredStages ?? [],
    preferredLocations: data.profile?.preferredLocations ?? [],
    linkedinUrl: data.profile?.linkedinUrl || "",
    githubUrl: data.profile?.githubUrl || "",
    portfolioUrl: data.profile?.portfolioUrl || "",
    educations: data.educations ?? [],
    experiences: data.experiences ?? [],
    projects: data.projects ?? [],
  };
}

export function serializeProfileForm(
  form: ProfileFormState,
  markOnboardingComplete?: boolean
) {
  const gradYearNum = form.graduationYear.trim()
    ? Number(form.graduationYear.trim())
    : null;

  return {
    fullName: form.fullName.trim(),
    email: form.email.trim(),
    phone: form.phone.trim() || null,
    headline: form.headline.trim() || null,
    bio: form.bio.trim() || null,
    degree: form.degree.trim() || null,
    institution: form.institution.trim() || null,
    graduationYear:
      gradYearNum && Number.isInteger(gradYearNum) ? gradYearNum : null,
    previousCompanies: form.previousCompanies,
    technicalSkills: form.technicalSkills,
    nonTechnicalSkills: form.nonTechnicalSkills,
    interests: form.interests,
    preferredIndustries: form.preferredIndustries,
    preferredRoles: form.preferredRoles,
    preferredStages: form.preferredStages,
    preferredLocations: form.preferredLocations,
    linkedinUrl: form.linkedinUrl.trim() || null,
    githubUrl: form.githubUrl.trim() || null,
    portfolioUrl: form.portfolioUrl.trim() || null,
    educations: form.educations.filter(
      (e) => e.institution.trim() && e.degree.trim()
    ),
    experiences: form.experiences.filter(
      (e) => e.company.trim() && e.role.trim()
    ),
    projects: form.projects.filter((p) => p.title.trim()),
    ...(markOnboardingComplete !== undefined ? { markOnboardingComplete } : {}),
  };
}
