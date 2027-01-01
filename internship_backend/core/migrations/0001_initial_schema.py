from django.db import migrations


SCHEMA_AND_SEED_SQL = """
CREATE TABLE IF NOT EXISTS candidate_categories (
    category_id BIGSERIAL,
    category_name VARCHAR(50) NOT NULL,
    CONSTRAINT candidate_categories_pkey PRIMARY KEY (category_id),
    CONSTRAINT candidate_categories_category_name_key UNIQUE (category_name)
);

CREATE TABLE IF NOT EXISTS interests (
    interest_id BIGSERIAL,
    interest_name VARCHAR(100) NOT NULL,
    CONSTRAINT interests_pkey PRIMARY KEY (interest_id),
    CONSTRAINT interests_interest_name_key UNIQUE (interest_name)
);

CREATE TABLE IF NOT EXISTS organizations (
    organization_id BIGSERIAL,
    organization_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    website VARCHAR(255),
    description TEXT,
    approval_status VARCHAR(20) NOT NULL DEFAULT 'pending'::character varying,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT organizations_pkey PRIMARY KEY (organization_id),
    CONSTRAINT organizations_email_key UNIQUE (email),
    CONSTRAINT organizations_approval_status_check CHECK (approval_status::text = ANY (ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying]::text[]))
);

CREATE TABLE IF NOT EXISTS roles (
    role_id BIGSERIAL,
    role_name VARCHAR(50) NOT NULL,
    CONSTRAINT roles_pkey PRIMARY KEY (role_id),
    CONSTRAINT roles_role_name_key UNIQUE (role_name)
);

CREATE TABLE IF NOT EXISTS skills (
    skill_id BIGSERIAL,
    skill_name VARCHAR(100) NOT NULL,
    CONSTRAINT skills_pkey PRIMARY KEY (skill_id),
    CONSTRAINT skills_skill_name_key UNIQUE (skill_name)
);

CREATE TABLE IF NOT EXISTS internships (
    internship_id BIGSERIAL,
    organization_id BIGINT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    requirements TEXT,
    location VARCHAR(255),
    internship_type VARCHAR(50),
    application_deadline DATE,
    start_date DATE,
    end_date DATE,
    available_positions INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draft'::character varying,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT internships_pkey PRIMARY KEY (internship_id),
    CONSTRAINT chk_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
    CONSTRAINT internships_available_positions_check CHECK (available_positions >= 1),
    CONSTRAINT internships_internship_type_check CHECK (internship_type::text = ANY (ARRAY['remote'::character varying, 'on-site'::character varying, 'hybrid'::character varying]::text[])),
    CONSTRAINT internships_status_check CHECK (status::text = ANY (ARRAY['draft'::character varying, 'published'::character varying, 'closed'::character varying]::text[])),
    CONSTRAINT internships_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS users (
    user_id BIGSERIAL,
    role_id BIGINT NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash TEXT NOT NULL,
    phone_number VARCHAR(20),
    profile_picture TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT users_pkey PRIMARY KEY (user_id),
    CONSTRAINT users_email_key UNIQUE (email),
    CONSTRAINT users_role_id_fkey FOREIGN KEY (role_id) REFERENCES roles(role_id)
);

CREATE TABLE IF NOT EXISTS applicants (
    applicant_id BIGSERIAL,
    user_id BIGINT NOT NULL,
    category_id BIGINT NOT NULL,
    university VARCHAR(255),
    department VARCHAR(255),
    cgpa NUMERIC(4, 2),
    graduation_year SMALLINT,
    CONSTRAINT applicants_pkey PRIMARY KEY (applicant_id),
    CONSTRAINT applicants_user_id_key UNIQUE (user_id),
    CONSTRAINT applicants_cgpa_check CHECK (cgpa >= 0::numeric AND cgpa <= 4::numeric),
    CONSTRAINT applicants_category_id_fkey FOREIGN KEY (category_id) REFERENCES candidate_categories(category_id),
    CONSTRAINT applicants_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    audit_id BIGSERIAL,
    user_id BIGINT,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100),
    entity_id BIGINT,
    details TEXT,
    ip_address INET,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT audit_logs_pkey PRIMARY KEY (audit_id),
    CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS company_advisors (
    advisor_id BIGSERIAL,
    user_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL,
    specialization VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT company_advisors_pkey PRIMARY KEY (advisor_id),
    CONSTRAINT company_advisors_user_id_key UNIQUE (user_id),
    CONSTRAINT company_advisors_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    CONSTRAINT company_advisors_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS internship_skills (
    internship_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    CONSTRAINT internship_skills_pkey PRIMARY KEY (internship_id, skill_id),
    CONSTRAINT internship_skills_internship_id_fkey FOREIGN KEY (internship_id) REFERENCES internships(internship_id) ON DELETE CASCADE,
    CONSTRAINT internship_skills_skill_id_fkey FOREIGN KEY (skill_id) REFERENCES skills(skill_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
    notification_id BIGSERIAL,
    user_id BIGINT NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50),
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT notifications_pkey PRIMARY KEY (notification_id),
    CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS organization_admins (
    organization_admin_id BIGSERIAL,
    organization_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT organization_admins_pkey PRIMARY KEY (organization_admin_id),
    CONSTRAINT organization_admins_user_id_key UNIQUE (user_id),
    CONSTRAINT organization_admins_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    CONSTRAINT organization_admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS university_coordinators (
    coordinator_id BIGSERIAL,
    user_id BIGINT NOT NULL,
    university_name VARCHAR(255) NOT NULL,
    department VARCHAR(255),
    CONSTRAINT university_coordinators_pkey PRIMARY KEY (coordinator_id),
    CONSTRAINT university_coordinators_user_id_key UNIQUE (user_id),
    CONSTRAINT university_coordinators_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS applicant_interests (
    applicant_id BIGINT NOT NULL,
    interest_id BIGINT NOT NULL,
    CONSTRAINT applicant_interests_pkey PRIMARY KEY (applicant_id, interest_id),
    CONSTRAINT applicant_interests_applicant_id_fkey FOREIGN KEY (applicant_id) REFERENCES applicants(applicant_id) ON DELETE CASCADE,
    CONSTRAINT applicant_interests_interest_id_fkey FOREIGN KEY (interest_id) REFERENCES interests(interest_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS applicant_skills (
    applicant_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    CONSTRAINT applicant_skills_pkey PRIMARY KEY (applicant_id, skill_id),
    CONSTRAINT applicant_skills_applicant_id_fkey FOREIGN KEY (applicant_id) REFERENCES applicants(applicant_id) ON DELETE CASCADE,
    CONSTRAINT applicant_skills_skill_id_fkey FOREIGN KEY (skill_id) REFERENCES skills(skill_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS applications (
    application_id BIGSERIAL,
    applicant_id BIGINT NOT NULL,
    internship_id BIGINT NOT NULL,
    cover_letter TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'::character varying,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT applications_pkey PRIMARY KEY (application_id),
    CONSTRAINT applications_applicant_id_internship_id_key UNIQUE (applicant_id, internship_id),
    CONSTRAINT applications_status_check CHECK (status::text = ANY (ARRAY['pending'::character varying, 'under_review'::character varying, 'shortlisted'::character varying, 'rejected'::character varying, 'offered'::character varying, 'coordinator_pending'::character varying, 'coordinator_approved'::character varying, 'coordinator_rejected'::character varying, 'placed'::character varying, 'withdrawn'::character varying]::text[])),
    CONSTRAINT applications_applicant_id_fkey FOREIGN KEY (applicant_id) REFERENCES applicants(applicant_id),
    CONSTRAINT applications_internship_id_fkey FOREIGN KEY (internship_id) REFERENCES internships(internship_id)
);

CREATE TABLE IF NOT EXISTS candidate_documents (
    document_id BIGSERIAL,
    applicant_id BIGINT NOT NULL,
    document_type VARCHAR(50) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT candidate_documents_pkey PRIMARY KEY (document_id),
    CONSTRAINT candidate_documents_applicant_id_fkey FOREIGN KEY (applicant_id) REFERENCES applicants(applicant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recommendations (
    recommendation_id BIGSERIAL,
    applicant_id BIGINT NOT NULL,
    internship_id BIGINT NOT NULL,
    similarity_score NUMERIC(6, 5) NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT recommendations_pkey PRIMARY KEY (recommendation_id),
    CONSTRAINT recommendations_applicant_id_internship_id_key UNIQUE (applicant_id, internship_id),
    CONSTRAINT recommendations_similarity_score_check CHECK (similarity_score >= 0::numeric AND similarity_score <= 1::numeric),
    CONSTRAINT recommendations_applicant_id_fkey FOREIGN KEY (applicant_id) REFERENCES applicants(applicant_id) ON DELETE CASCADE,
    CONSTRAINT recommendations_internship_id_fkey FOREIGN KEY (internship_id) REFERENCES internships(internship_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS student_verifications (
    verification_id BIGSERIAL,
    applicant_id BIGINT NOT NULL,
    coordinator_id BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'::character varying,
    remarks TEXT,
    reviewed_at TIMESTAMPTZ,
    CONSTRAINT student_verifications_pkey PRIMARY KEY (verification_id),
    CONSTRAINT student_verifications_status_check CHECK (status::text = ANY (ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying]::text[])),
    CONSTRAINT student_verifications_applicant_id_fkey FOREIGN KEY (applicant_id) REFERENCES applicants(applicant_id),
    CONSTRAINT student_verifications_coordinator_id_fkey FOREIGN KEY (coordinator_id) REFERENCES university_coordinators(coordinator_id)
);

CREATE TABLE IF NOT EXISTS offers (
    offer_id BIGSERIAL,
    application_id BIGINT NOT NULL,
    offer_date DATE NOT NULL,
    response_deadline DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'::character varying,
    responded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT offers_pkey PRIMARY KEY (offer_id),
    CONSTRAINT offers_application_id_key UNIQUE (application_id),
    CONSTRAINT offers_status_check CHECK (status::text = ANY (ARRAY['pending'::character varying, 'accepted'::character varying, 'declined'::character varying, 'expired'::character varying]::text[])),
    CONSTRAINT offers_application_id_fkey FOREIGN KEY (application_id) REFERENCES applications(application_id)
);

CREATE TABLE IF NOT EXISTS placements (
    placement_id BIGSERIAL,
    offer_id BIGINT NOT NULL,
    actual_start_date DATE,
    actual_end_date DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled'::character varying,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT placements_pkey PRIMARY KEY (placement_id),
    CONSTRAINT placements_offer_id_key UNIQUE (offer_id),
    CONSTRAINT chk_placement_dates CHECK (actual_end_date IS NULL OR actual_start_date IS NULL OR actual_end_date >= actual_start_date),
    CONSTRAINT placements_status_check CHECK (status::text = ANY (ARRAY['scheduled'::character varying, 'active'::character varying, 'completed'::character varying, 'terminated'::character varying]::text[])),
    CONSTRAINT placements_offer_id_fkey FOREIGN KEY (offer_id) REFERENCES offers(offer_id)
);

CREATE TABLE IF NOT EXISTS advisor_assignments (
    assignment_id BIGSERIAL,
    placement_id BIGINT NOT NULL,
    advisor_id BIGINT NOT NULL,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT advisor_assignments_pkey PRIMARY KEY (assignment_id),
    CONSTRAINT advisor_assignments_placement_id_key UNIQUE (placement_id),
    CONSTRAINT advisor_assignments_advisor_id_fkey FOREIGN KEY (advisor_id) REFERENCES company_advisors(advisor_id),
    CONSTRAINT advisor_assignments_placement_id_fkey FOREIGN KEY (placement_id) REFERENCES placements(placement_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS attendance_records (
    attendance_id BIGSERIAL,
    placement_id BIGINT NOT NULL,
    recorded_by BIGINT NOT NULL,
    attendance_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL,
    remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT attendance_records_pkey PRIMARY KEY (attendance_id),
    CONSTRAINT attendance_records_placement_id_attendance_date_key UNIQUE (placement_id, attendance_date),
    CONSTRAINT attendance_records_status_check CHECK (status::text = ANY (ARRAY['present'::character varying, 'absent'::character varying, 'late'::character varying, 'excused'::character varying]::text[])),
    CONSTRAINT attendance_records_placement_id_fkey FOREIGN KEY (placement_id) REFERENCES placements(placement_id) ON DELETE CASCADE,
    CONSTRAINT attendance_records_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS certificates (
    certificate_id BIGSERIAL,
    placement_id BIGINT NOT NULL,
    issued_by BIGINT NOT NULL,
    certificate_number VARCHAR(100) NOT NULL,
    certificate_file TEXT NOT NULL,
    issue_date DATE NOT NULL,
    CONSTRAINT certificates_pkey PRIMARY KEY (certificate_id),
    CONSTRAINT certificates_certificate_number_key UNIQUE (certificate_number),
    CONSTRAINT certificates_placement_id_key UNIQUE (placement_id),
    CONSTRAINT certificates_issued_by_fkey FOREIGN KEY (issued_by) REFERENCES users(user_id),
    CONSTRAINT certificates_placement_id_fkey FOREIGN KEY (placement_id) REFERENCES placements(placement_id)
);

CREATE TABLE IF NOT EXISTS evaluations (
    evaluation_id BIGSERIAL,
    placement_id BIGINT NOT NULL,
    evaluator_id BIGINT NOT NULL,
    evaluation_type VARCHAR(30) NOT NULL,
    score NUMERIC(5, 2),
    feedback TEXT,
    evaluation_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT evaluations_pkey PRIMARY KEY (evaluation_id),
    CONSTRAINT evaluations_evaluation_type_check CHECK (evaluation_type::text = ANY (ARRAY['advisor'::character varying, 'academic_final'::character varying]::text[])),
    CONSTRAINT evaluations_score_check CHECK (score >= 0::numeric AND score <= 100::numeric),
    CONSTRAINT evaluations_evaluator_id_fkey FOREIGN KEY (evaluator_id) REFERENCES users(user_id),
    CONSTRAINT evaluations_placement_id_fkey FOREIGN KEY (placement_id) REFERENCES placements(placement_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS internship_reports (
    report_id BIGSERIAL,
    placement_id BIGINT NOT NULL,
    report_title VARCHAR(255) NOT NULL,
    report_content TEXT NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    status VARCHAR(20) NOT NULL DEFAULT 'submitted'::character varying,
    feedback TEXT,
    CONSTRAINT internship_reports_pkey PRIMARY KEY (report_id),
    CONSTRAINT internship_reports_status_check CHECK (status::text = ANY (ARRAY['submitted'::character varying, 'reviewed'::character varying, 'rejected'::character varying]::text[])),
    CONSTRAINT internship_reports_placement_id_fkey FOREIGN KEY (placement_id) REFERENCES placements(placement_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS progress_records (
    progress_id BIGSERIAL,
    placement_id BIGINT NOT NULL,
    recorded_by BIGINT NOT NULL,
    progress_date DATE NOT NULL,
    progress_description TEXT NOT NULL,
    challenges TEXT,
    achievements TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT progress_records_pkey PRIMARY KEY (progress_id),
    CONSTRAINT progress_records_placement_id_fkey FOREIGN KEY (placement_id) REFERENCES placements(placement_id) ON DELETE CASCADE,
    CONSTRAINT progress_records_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES users(user_id)
);

CREATE INDEX IF NOT EXISTS idx_applicants_user_id ON applicants USING btree (user_id);

CREATE INDEX IF NOT EXISTS idx_applications_applicant ON applications USING btree (applicant_id);

CREATE INDEX IF NOT EXISTS idx_applications_internship ON applications USING btree (internship_id);

CREATE INDEX IF NOT EXISTS idx_applications_status ON applications USING btree (status);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs USING btree (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs USING btree (user_id);

CREATE INDEX IF NOT EXISTS idx_docs_applicant ON candidate_documents USING btree (applicant_id);

CREATE INDEX IF NOT EXISTS idx_advisors_org ON company_advisors USING btree (organization_id);

CREATE INDEX IF NOT EXISTS idx_evaluations_placement ON evaluations USING btree (placement_id);

CREATE INDEX IF NOT EXISTS idx_reports_placement ON internship_reports USING btree (placement_id);

CREATE INDEX IF NOT EXISTS idx_internships_org ON internships USING btree (organization_id);

CREATE INDEX IF NOT EXISTS idx_internships_status ON internships USING btree (status);

CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications USING btree (user_id) WHERE (is_read = false);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications USING btree (user_id);

CREATE INDEX IF NOT EXISTS idx_organizations_status ON organizations USING btree (approval_status);

CREATE INDEX IF NOT EXISTS idx_placements_status ON placements USING btree (status);

CREATE INDEX IF NOT EXISTS idx_progress_placement ON progress_records USING btree (placement_id);

CREATE INDEX IF NOT EXISTS idx_recs_applicant ON recommendations USING btree (applicant_id);

CREATE INDEX IF NOT EXISTS idx_verifications_status ON student_verifications USING btree (status);

CREATE INDEX IF NOT EXISTS idx_users_email ON users USING btree (email);

CREATE INDEX IF NOT EXISTS idx_users_role_id ON users USING btree (role_id);

-- Seed lookup tables
INSERT INTO roles (role_id, role_name) VALUES (1, 'Candidate') ON CONFLICT DO NOTHING;
INSERT INTO roles (role_id, role_name) VALUES (2, 'Company Admin') ON CONFLICT DO NOTHING;
INSERT INTO roles (role_id, role_name) VALUES (3, 'Company Advisor') ON CONFLICT DO NOTHING;
INSERT INTO roles (role_id, role_name) VALUES (4, 'University Coordinator') ON CONFLICT DO NOTHING;
INSERT INTO roles (role_id, role_name) VALUES (5, 'Platform Admin') ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('roles', 'role_id'), COALESCE((SELECT MAX(role_id) FROM roles), 1), true);
INSERT INTO candidate_categories (category_id, category_name) VALUES (1, 'University Student') ON CONFLICT DO NOTHING;
INSERT INTO candidate_categories (category_id, category_name) VALUES (2, 'Graduate Intern') ON CONFLICT DO NOTHING;
INSERT INTO candidate_categories (category_id, category_name) VALUES (3, 'Independent Applicant') ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('candidate_categories', 'category_id'), COALESCE((SELECT MAX(category_id) FROM candidate_categories), 1), true);
INSERT INTO skills (skill_id, skill_name) VALUES (1, 'Python') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (2, 'Django') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (3, 'JavaScript') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (4, 'React') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (5, 'SQL') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (6, 'Machine Learning') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (7, 'Data Analysis') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (8, 'Java') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (9, 'Node.js') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (10, 'UI/UX Design') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (11, 'Project Management') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (12, 'Communication') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (13, 'Excel') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (14, 'PowerBI') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (15, 'Networking') ON CONFLICT DO NOTHING;
INSERT INTO skills (skill_id, skill_name) VALUES (16, 'Cloud Computing') ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('skills', 'skill_id'), COALESCE((SELECT MAX(skill_id) FROM skills), 1), true);
"""


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.RunSQL(
            sql=SCHEMA_AND_SEED_SQL,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
