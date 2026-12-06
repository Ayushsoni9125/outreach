import { loadAndValidateReviewedDataset } from "@/lib/research/validate";

const { dataset, errors } = loadAndValidateReviewedDataset();
const totalFounders = dataset.startups.reduce((acc, s) => acc + s.founders.length, 0);
const totalEmails = dataset.startups.reduce(
  (acc, s) => acc + s.founders.reduce((fAcc, f) => fAcc + f.emails.length, 0),
  0
);

if (errors.length > 0) {
  console.error("Validation failed with errors:");
  for (const e of errors) console.error(" -", e);
  process.exit(1);
}

console.log(
  `Validation passed: ${dataset.startups.length} startups, ${totalFounders} founders, ${totalEmails} documented email records.`
);
