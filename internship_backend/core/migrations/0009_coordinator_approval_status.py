from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0006_platform_admin_sign_in_email'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
            ALTER TABLE university_coordinators
            ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'approved';
            """,
            reverse_sql="""
            ALTER TABLE university_coordinators
            DROP COLUMN IF EXISTS approval_status;
            """
        ),
    ]
