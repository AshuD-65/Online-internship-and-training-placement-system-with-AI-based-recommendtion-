import os
import bcrypt
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.utils import timezone
from core.models import Users, Roles

email = "admin@internconnect.com"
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
    print(f"SUCCESS: Created new Platform Admin {email} with password: {new_password}")
