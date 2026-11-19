import os
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")


import getpass
import bcrypt
import django

django.setup()

from django.utils import timezone
from core.models import Users, Roles, UniversityCoordinators

email = "coordinator.test@example.com"

if Users.objects.filter(email=email).exists():
    print("A user with this email already exists. No changes made.")
else:
    password = getpass.getpass("Create a test coordinator password: ")

    if len(password) < 8:
        print("Password must contain at least 8 characters.")
    else:
        role = Roles.objects.get(role_name="University Coordinator")
        hashed_password = bcrypt.hashpw(
            password.encode("utf-8"),
            bcrypt.gensalt()
        ).decode("utf-8")

        user = Users.objects.create(
            role=role,
            first_name="Test",
            last_name="Coordinator",
            email=email,
            password_hash=hashed_password,
            created_at=timezone.now(),
            updated_at=timezone.now(),
        )

        UniversityCoordinators.objects.create(
            user=user,
            university_name="Demo University",
            department="Computer Science",
        )

        print("Coordinator created successfully.")
        print("User ID:", user.user_id)
        print("Email:", email)

