-- Enable Row Level Security across all application tables

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_educations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_experiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE resume_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE resume_extractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_founders ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_test_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE outreach_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE startups ENABLE ROW LEVEL SECURITY;
ALTER TABLE founders ENABLE ROW LEVEL SECURITY;
ALTER TABLE founder_email_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE research_logs ENABLE ROW LEVEL SECURITY;

-- Users policies
DROP POLICY IF EXISTS "users_select_own" ON users;
CREATE POLICY "users_select_own" ON users
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "users_insert_own" ON users;
CREATE POLICY "users_insert_own" ON users
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "users_update_own" ON users;
CREATE POLICY "users_update_own" ON users
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Helper macro pattern for user_id owned tables
DROP POLICY IF EXISTS "user_profiles_own_all" ON user_profiles;
CREATE POLICY "user_profiles_own_all" ON user_profiles
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "profile_educations_own_all" ON profile_educations;
CREATE POLICY "profile_educations_own_all" ON profile_educations
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "profile_experiences_own_all" ON profile_experiences;
CREATE POLICY "profile_experiences_own_all" ON profile_experiences
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "profile_projects_own_all" ON profile_projects;
CREATE POLICY "profile_projects_own_all" ON profile_projects
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "resume_files_own_all" ON resume_files;
CREATE POLICY "resume_files_own_all" ON resume_files
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "resume_extractions_own_all" ON resume_extractions;
CREATE POLICY "resume_extractions_own_all" ON resume_extractions
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "saved_founders_own_all" ON saved_founders;
CREATE POLICY "saved_founders_own_all" ON saved_founders
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "email_drafts_own_all" ON email_drafts;
CREATE POLICY "email_drafts_own_all" ON email_drafts
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "email_test_events_own_select" ON email_test_events;
CREATE POLICY "email_test_events_own_select" ON email_test_events
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "email_test_events_own_insert" ON email_test_events;
CREATE POLICY "email_test_events_own_insert" ON email_test_events
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "outreach_logs_own_all" ON outreach_logs;
CREATE POLICY "outreach_logs_own_all" ON outreach_logs
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Public/authenticated read-only policies for startup directory tables
DROP POLICY IF EXISTS "data_sources_read_all" ON data_sources;
CREATE POLICY "data_sources_read_all" ON data_sources
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "startups_read_all" ON startups;
CREATE POLICY "startups_read_all" ON startups
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "founders_read_all" ON founders;
CREATE POLICY "founders_read_all" ON founders
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "founder_email_verifications_read_auth" ON founder_email_verifications;
CREATE POLICY "founder_email_verifications_read_auth" ON founder_email_verifications
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "research_sources_read_all" ON research_sources;
CREATE POLICY "research_sources_read_all" ON research_sources
  FOR SELECT TO anon, authenticated
  USING (true);
