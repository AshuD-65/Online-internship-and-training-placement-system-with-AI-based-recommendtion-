from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0002_coordinator_staff_id'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
            ALTER TABLE candidate_documents
                ADD COLUMN IF NOT EXISTS file_mime VARCHAR(120),
                ADD COLUMN IF NOT EXISTS file_data BYTEA;
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
