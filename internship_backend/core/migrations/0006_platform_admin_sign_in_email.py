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
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM users
                    WHERE email = 'dagimawitkelem129@gmail.com'
                ) THEN
                    SELECT user_id INTO target_admin_id
                    FROM users
                    WHERE role_id = 5
                    ORDER BY user_id
                    LIMIT 1;

                    IF target_admin_id IS NOT NULL THEN
                        UPDATE users
                        SET email = 'dagimawitkelem129@gmail.com',
                            updated_at = now()
                        WHERE user_id = target_admin_id;
                    END IF;
                END IF;
            END $$;
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
