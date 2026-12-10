from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0002_coordinator_staff_id'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
            INSERT INTO candidate_categories (category_id, category_name)
            VALUES (4, 'Non-Academic Student')
            ON CONFLICT DO NOTHING;

            SELECT setval(
                pg_get_serial_sequence('candidate_categories', 'category_id'),
                COALESCE((SELECT MAX(category_id) FROM candidate_categories), 1),
                true
            );

            ALTER TABLE internships
                ADD COLUMN IF NOT EXISTS accepts_non_academic BOOLEAN NOT NULL DEFAULT true,
                ADD COLUMN IF NOT EXISTS requires_recommendation_letter BOOLEAN NOT NULL DEFAULT true,
                ADD COLUMN IF NOT EXISTS requires_cv BOOLEAN NOT NULL DEFAULT true,
                ADD COLUMN IF NOT EXISTS min_cgpa NUMERIC(3, 2);

            CREATE TABLE IF NOT EXISTS recommendation_threads (
                thread_id BIGSERIAL,
                applicant_id BIGINT NOT NULL,
                coordinator_id BIGINT,
                university_name VARCHAR(255) NOT NULL,
                status VARCHAR(30) NOT NULL DEFAULT 'requested'::character varying,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                CONSTRAINT recommendation_threads_pkey PRIMARY KEY (thread_id),
                CONSTRAINT recommendation_threads_applicant_id_key UNIQUE (applicant_id),
                CONSTRAINT recommendation_threads_status_check CHECK (
                    status::text = ANY (
                        ARRAY[
                            'requested'::character varying,
                            'in_discussion'::character varying,
                            'letter_issued'::character varying,
                            'declined'::character varying
                        ]::text[]
                    )
                ),
                CONSTRAINT recommendation_threads_applicant_id_fkey FOREIGN KEY (applicant_id)
                    REFERENCES applicants(applicant_id) ON DELETE CASCADE,
                CONSTRAINT recommendation_threads_coordinator_id_fkey FOREIGN KEY (coordinator_id)
                    REFERENCES university_coordinators(coordinator_id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS recommendation_messages (
                message_id BIGSERIAL,
                thread_id BIGINT NOT NULL,
                sender_user_id BIGINT NOT NULL,
                message_text TEXT,
                attachment_name VARCHAR(255),
                attachment_mime VARCHAR(120),
                attachment_data BYTEA,
                is_recommendation_letter BOOLEAN NOT NULL DEFAULT false,
                is_read BOOLEAN NOT NULL DEFAULT false,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                CONSTRAINT recommendation_messages_pkey PRIMARY KEY (message_id),
                CONSTRAINT recommendation_messages_thread_id_fkey FOREIGN KEY (thread_id)
                    REFERENCES recommendation_threads(thread_id) ON DELETE CASCADE,
                CONSTRAINT recommendation_messages_sender_user_id_fkey FOREIGN KEY (sender_user_id)
                    REFERENCES users(user_id) ON DELETE CASCADE
            );

            ALTER TABLE applications
                ADD COLUMN IF NOT EXISTS recommendation_message_id BIGINT,
                ADD COLUMN IF NOT EXISTS cv_file_name VARCHAR(255),
                ADD COLUMN IF NOT EXISTS cv_file_mime VARCHAR(120),
                ADD COLUMN IF NOT EXISTS cv_file_data BYTEA,
                ADD COLUMN IF NOT EXISTS portfolio_url TEXT,
                ADD COLUMN IF NOT EXISTS preferred_start_date DATE,
                ADD COLUMN IF NOT EXISTS availability_duration VARCHAR(100),
                ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(30);

            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1
                    FROM pg_constraint
                    WHERE conname = 'applications_recommendation_message_id_fkey'
                ) THEN
                    ALTER TABLE applications
                        ADD CONSTRAINT applications_recommendation_message_id_fkey
                        FOREIGN KEY (recommendation_message_id)
                        REFERENCES recommendation_messages(message_id) ON DELETE SET NULL;
                END IF;
            END $$;
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
