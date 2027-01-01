from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0005_company_location_and_tin'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
            DO $$
            DECLARE
                target_admin_id BIGINT;
                conflicting_account_count INTEGER;
            BEGIN
                SELECT user_id INTO target_admin_id
                FROM users
                WHERE role_id = 5
                  AND LOWER(email) = 'admin@internconnect.com'
                LIMIT 1;

                IF target_admin_id IS NULL THEN
                    RETURN;
                END IF;

                SELECT COUNT(*) INTO conflicting_account_count
                FROM users
                WHERE LOWER(email) = 'dagimawitkelem129@gmail.com'
                  AND user_id <> target_admin_id;

                IF conflicting_account_count = 0 THEN
                    UPDATE users
                    SET email = 'dagimawitkelem129@gmail.com',
                        updated_at = now()
                    WHERE user_id = target_admin_id;
                END IF;
            END $$;
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
