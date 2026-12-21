from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0007_resolve_platform_admin_email_conflict'),
    ]

    operations = [
        migrations.RunSQL(
            sql=r"""
            DO $$
            DECLARE
                advisor_user_id BIGINT;
                advisor_record_id BIGINT;
            BEGIN
                FOR advisor_user_id IN
                    SELECT u.user_id
                    FROM users u
                    JOIN roles r ON r.role_id = u.role_id
                    WHERE r.role_name = 'Company Advisor'
                      AND LOWER(u.email) = 'dagimawitkelem129@gmail.com'
                LOOP
                    SELECT ca.advisor_id INTO advisor_record_id
                    FROM company_advisors ca
                    WHERE ca.user_id = advisor_user_id
                    LIMIT 1;

                    IF advisor_record_id IS NOT NULL THEN
                        DELETE FROM advisor_assignments
                        WHERE advisor_id = advisor_record_id;

                        DELETE FROM attendance_records
                        WHERE recorded_by = advisor_user_id;

                        DELETE FROM progress_records
                        WHERE recorded_by = advisor_user_id;

                        DELETE FROM evaluations
                        WHERE evaluator_id = advisor_user_id;

                        DELETE FROM certificates
                        WHERE issued_by = advisor_user_id;

                        DELETE FROM company_advisors
                        WHERE advisor_id = advisor_record_id;
                    END IF;

                    DELETE FROM users
                    WHERE user_id = advisor_user_id;
                END LOOP;
            END $$;
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
