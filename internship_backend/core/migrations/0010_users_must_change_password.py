from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0009_coordinator_approval_status'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
            ALTER TABLE users
            ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
            """,
            reverse_sql="""
            ALTER TABLE users
            DROP COLUMN IF EXISTS must_change_password;
            """
        ),
    ]
