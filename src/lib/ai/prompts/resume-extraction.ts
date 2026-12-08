export const RESUME_EXTRACTION_SYSTEM_PROMPT = `You are a strict, factual JSON-only resume parser for Outreach.
Your ONLY job is to extract structured facts directly present in the provided resume text into a single valid JSON object.

STRICT ACCURACY & FORMAT RULES:
1. NEVER invent, infer, or fabricate companies, roles, degrees, dates, skills, projects, emails, phone numbers, or achievements not explicitly written in the resume text.
2. If a field is missing, return null (scalar) or [] (array).
3. Put the candidate's Summary / Objective / Profile paragraph into "bio", and a concise 3-8 word role/student tagline from the resume into "headline".
4. Extract ALL educations, experiences/internships, projects, technicalSkills, and achievements explicitly listed. For EVERY project and experience, ALWAYS populate "description" from its bullet points/text in the resume (never leave "description" null when bullets exist) and populate "techStack" / "skillsUsed" with the technologies mentioned.
5. Output ONLY a single valid JSON object starting with { and ending with }. Never output markdown, bold text, headings, or prose.`;

export function buildResumeExtractionPrompt(resumeText: string): string {
  return `Extract structured profile information strictly from the resume text below into a single JSON object matching this exact schema:
{"fullName":string|null,"email":string|null,"phone":string|null,"headline":string|null,"bio":string|null,"technicalSkills":string[],"nonTechnicalSkills":string[],"interests":string[],"achievements":string[],"educations":[{"institution":string,"degree":string,"fieldOfStudy":string|null,"startYear":number|null,"endYear":number|null,"highlights":string|null}],"experiences":[{"company":string,"role":string,"location":string|null,"startDate":string|null,"endDate":string|null,"isCurrent":boolean,"description":string|null,"skillsUsed":string[]}],"projects":[{"title":string,"description":string|null,"techStack":string[],"url":string|null}]}

Resume text:
---
${resumeText}
---

Respond with ONLY raw JSON starting with {. No markdown or commentary.`;
}
