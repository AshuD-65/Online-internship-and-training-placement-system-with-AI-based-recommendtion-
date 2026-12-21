import os
import bcrypt
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.utils import timezone
from core.models import Users, Roles

email = "dagimawitkelem129@gmail.com"
new_password = "Admin@12345"

platform_role = Roles.objects.filter(role_name="Platform Admin").first()
if not platform_role:
    raise SystemExit("Platform Admin role is not configured.")

platform_admin = Users.objects.filter(role=platform_role, email__iexact=email).first()
if platform_admin is None:
    platform_admin = Users.objects.filter(role=platform_role).order_by("user_id").first()

if platform_admin is None:
    raise SystemExit("No existing Platform Admin account found. No account was created.")

conflicting_user = Users.objects.filter(email__iexact=email).exclude(
    user_id=platform_admin.user_id
).first()
if conflicting_user is not None:
    raise SystemExit(
        f"{email} belongs to another account "
        f"({conflicting_user.role.role_name}). No account was changed."
    )

hashed = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
platform_admin.email = email
platform_admin.password_hash = hashed
platform_admin.updated_at = timezone.now()
platform_admin.save(update_fields=["email", "password_hash", "updated_at"])
print(f"SUCCESS: Updated existing Platform Admin sign-in email to {email}")
