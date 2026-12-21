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
    conflicting_user = Users.objects.filter(email__iexact=email).first()
    if conflicting_user is not None:
        if conflicting_user.role_id == platform_role.role_id:
            platform_admin = conflicting_user
        else:
            raise SystemExit(
                f"{email} belongs to another account role "
                f"({conflicting_user.role.role_name}). The Company Admin account "
                "must not be changed automatically."
            )

if platform_admin is None:
    platform_admin = Users.objects.filter(role=platform_role).order_by("user_id").first()

if platform_admin is None:
    hashed = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    now = timezone.now()
    Users.objects.create(
        role=platform_role,
        first_name="Platform",
        last_name="Admin",
        email=email,
        password_hash=hashed,
        created_at=now,
        updated_at=now,
    )
    print(f"SUCCESS: Created Platform Admin {email}")
else:
    hashed = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    platform_admin.email = email
    platform_admin.password_hash = hashed
    platform_admin.updated_at = timezone.now()
    platform_admin.save(update_fields=["email", "password_hash", "updated_at"])
    print(f"SUCCESS: Updated Platform Admin {email}")
