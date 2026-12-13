from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0004_candidate_documents_binary'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
            ALTER TABLE organizations
                ADD COLUMN IF NOT EXISTS state VARCHAR(100),
                ADD COLUMN IF NOT EXISTS city VARCHAR(100),
                ADD COLUMN IF NOT EXISTS tin_number VARCHAR(10);
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
