from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0006_platform_admin_sign_in_email'),
    ]

    operations = [
        migrations.RunSQL(
            sql=r"""
            DO $$
            DECLARE
                target_admin_id BIGINT;
                conflicting_user_id BIGINT;
                fallback_email TEXT;
                suffix INTEGER;
            BEGIN
                SELECT user_id INTO target_admin_id
                FROM users
                WHERE role_id = 5
                  AND LOWER(email) = 'admin@internconnect.com'
                LIMIT 1;

                IF target_admin_id IS NULL THEN
                    RETURN;
                END IF;

                SELECT user_id INTO conflicting_user_id
                FROM users
                WHERE LOWER(email) = 'dagimawitkelem129@gmail.com'
                  AND user_id <> target_admin_id
                LIMIT 1;

                IF conflicting_user_id IS NOT NULL THEN
                    IF EXISTS (
                        SELECT 1 FROM users
                        WHERE user_id = conflicting_user_id
                          AND role_id = 5
                    ) THEN
                        RETURN;
                    END IF;

                    fallback_email := 'dagimawitkelem129+account' || conflicting_user_id || '@gmail.com';
                    suffix := 2;
                    WHILE EXISTS (
                        SELECT 1 FROM users
                        WHERE LOWER(email) = LOWER(fallback_email)
                          AND user_id <> conflicting_user_id
                    ) LOOP
                        fallback_email := 'dagimawitkelem129+account' || conflicting_user_id || '-' || suffix || '@gmail.com';
                        suffix := suffix + 1;
                    END LOOP;

                    UPDATE users
                    SET email = fallback_email,
                        updated_at = now()
                    WHERE user_id = conflicting_user_id;
                END IF;

                UPDATE users
                SET email = 'dagimawitkelem129@gmail.com',
                    updated_at = now()
                WHERE user_id = target_admin_id;
            END $$;
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
