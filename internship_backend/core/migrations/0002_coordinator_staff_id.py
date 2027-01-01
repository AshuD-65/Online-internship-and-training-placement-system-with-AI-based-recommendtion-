from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0001_initial_schema'),
    ]

    operations = [
        migrations.RunSQL(
            sql="ALTER TABLE university_coordinators ADD COLUMN IF NOT EXISTS staff_id VARCHAR(100);",
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
