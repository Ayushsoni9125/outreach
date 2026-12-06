import { relations } from "drizzle-orm";
import {
  emailDrafts,
  emailTestEvents,
  outreachLogs,
  savedFounders,
} from "./outreach";
import { resumeExtractions, resumeFiles } from "./resumes";
import {
  dataSources,
  founderEmailVerifications,
  founders,
  researchSources,
  startups,
} from "./startups";
import {
  profileEducations,
  profileExperiences,
  profileProjects,
  userProfiles,
  users,
} from "./users";

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(userProfiles, {
    fields: [users.id],
    references: [userProfiles.userId],
  }),
  educations: many(profileEducations),
  experiences: many(profileExperiences),
  projects: many(profileProjects),
  resumeFiles: many(resumeFiles),
  resumeExtractions: many(resumeExtractions),
  savedFounders: many(savedFounders),
  emailDrafts: many(emailDrafts),
  emailTestEvents: many(emailTestEvents),
  outreachLogs: many(outreachLogs),
}));

export const startupsRelations = relations(startups, ({ one, many }) => ({
  dataSource: one(dataSources, {
    fields: [startups.dataSourceId],
    references: [dataSources.id],
  }),
  founders: many(founders),
  researchSources: many(researchSources),
  emailDrafts: many(emailDrafts),
  outreachLogs: many(outreachLogs),
}));

export const foundersRelations = relations(founders, ({ one, many }) => ({
  startup: one(startups, {
    fields: [founders.startupId],
    references: [startups.id],
  }),
  dataSource: one(dataSources, {
    fields: [founders.dataSourceId],
    references: [dataSources.id],
  }),
  emailVerifications: many(founderEmailVerifications),
  researchSources: many(researchSources),
  savedBy: many(savedFounders),
  emailDrafts: many(emailDrafts),
  outreachLogs: many(outreachLogs),
}));

export const founderEmailVerificationsRelations = relations(
  founderEmailVerifications,
  ({ one }) => ({
    founder: one(founders, {
      fields: [founderEmailVerifications.founderId],
      references: [founders.id],
    }),
  })
);

export const researchSourcesRelations = relations(researchSources, ({ one }) => ({
  startup: one(startups, {
    fields: [researchSources.startupId],
    references: [startups.id],
  }),
  founder: one(founders, {
    fields: [researchSources.founderId],
    references: [founders.id],
  }),
}));

export const emailDraftsRelations = relations(emailDrafts, ({ one, many }) => ({
  user: one(users, {
    fields: [emailDrafts.userId],
    references: [users.id],
  }),
  founder: one(founders, {
    fields: [emailDrafts.founderId],
    references: [founders.id],
  }),
  startup: one(startups, {
    fields: [emailDrafts.startupId],
    references: [startups.id],
  }),
  testEvents: many(emailTestEvents),
}));

export const outreachLogsRelations = relations(outreachLogs, ({ one }) => ({
  user: one(users, {
    fields: [outreachLogs.userId],
    references: [users.id],
  }),
  founder: one(founders, {
    fields: [outreachLogs.founderId],
    references: [founders.id],
  }),
  startup: one(startups, {
    fields: [outreachLogs.startupId],
    references: [startups.id],
  }),
  draft: one(emailDrafts, {
    fields: [outreachLogs.draftId],
    references: [emailDrafts.id],
  }),
}));
