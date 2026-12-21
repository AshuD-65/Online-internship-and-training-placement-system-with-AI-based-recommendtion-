import os
import bcrypt
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.utils import timezone
from core.models import Users, Roles

email = "dagimawitkelem129@gmail.com"
new_password = "Admin@12345"

try:
    admin_user = Users.objects.get(email=email)
    hashed = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    admin_user.password_hash = hashed
    admin_user.updated_at = timezone.now()
    admin_user.save(update_fields=["password_hash", "updated_at"])
    print(f"SUCCESS: Password for {email} has been updated to: {new_password}")
except Users.DoesNotExist:
    role = Roles.objects.filter(role_name="Platform Admin").first()
    existing_admin = Users.objects.filter(role=role).exclude(email=email).first()
    if existing_admin:
        hashed = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        existing_admin.email = email
        existing_admin.password_hash = hashed
        existing_admin.updated_at = timezone.now()
        existing_admin.save(update_fields=["email", "password_hash", "updated_at"])
        print(f"SUCCESS: Updated existing Platform Admin email to: {email}")
    else:
        hashed = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
        now = timezone.now()
        Users.objects.create(
            role=role,
            first_name="Platform",
            last_name="Admin",
            email=email,
            password_hash=hashed,
            created_at=now,
            updated_at=now,
        )
        print(f"SUCCESS: Created new Platform Admin {email}")
