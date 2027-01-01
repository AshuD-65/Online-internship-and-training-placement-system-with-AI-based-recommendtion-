import os
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.utils import timezone
from core.models import Users, Roles

old_email = "admin@internconnect.com"
new_email = "dagimawitkelem129@gmail.com"

platform_role = Roles.objects.filter(role_name="Platform Admin").first()
if not platform_role:
    raise SystemExit("Platform Admin role is not configured.")

platform_admin = Users.objects.filter(
    role=platform_role,
    email__iexact=old_email,
).first()
if platform_admin is None:
    raise SystemExit(
        f"No Platform Admin account with email {old_email} was found."
    )

conflicting_user = Users.objects.filter(email__iexact=new_email).exclude(
    user_id=platform_admin.user_id
).first()
if conflicting_user is not None:
    if conflicting_user.role_id == platform_role.role_id:
        raise SystemExit(
            f"{new_email} already belongs to another Platform Admin. "
            "No account was changed."
        )
    fallback_email = f"dagimawitkelem129+account{conflicting_user.user_id}@gmail.com"
    suffix = 2
    while Users.objects.filter(email__iexact=fallback_email).exclude(
        user_id=conflicting_user.user_id
    ).exists():
        fallback_email = (
            f"dagimawitkelem129+account{conflicting_user.user_id}-{suffix}@gmail.com"
        )
        suffix += 1
    conflicting_user.email = fallback_email
    conflicting_user.updated_at = timezone.now()
    conflicting_user.save(update_fields=["email", "updated_at"])
    print(
        f"Moved conflicting {conflicting_user.role.role_name} account "
        f"to {fallback_email}"
    )

platform_admin.email = new_email
platform_admin.updated_at = timezone.now()
platform_admin.save(update_fields=["email", "updated_at"])
print(f"SUCCESS: Changed Platform Admin email from {old_email} to {new_email}")
