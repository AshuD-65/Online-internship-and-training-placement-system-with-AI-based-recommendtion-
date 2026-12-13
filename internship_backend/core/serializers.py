
import re
from decimal import Decimal
from django.utils import timezone
from rest_framework import serializers
from .models import Internships
from .models import Offers, Placements, Notifications


def _validate_person_name(value, label):
    cleaned = (value or "").strip()
    if len(cleaned) < 2:
        raise serializers.ValidationError(f"{label} must be at least 2 characters.")
    if not re.fullmatch(r"[A-Za-z][A-Za-z\s'.-]*", cleaned):
        raise serializers.ValidationError(f"{label} must contain valid letters only.")
    return cleaned


def _validate_non_empty_text(value, label, min_len=2):
    cleaned = (value or "").strip()
    if len(cleaned) < min_len:
        raise serializers.ValidationError(f"{label} must be at least {min_len} characters.")
    return cleaned


def _validate_phone_number_field(value):
    cleaned = (value or "").strip()
    if not cleaned:
        raise serializers.ValidationError("Phone number is required.")
    if not re.fullmatch(r"\+?[0-9\s\-()]+", cleaned):
        raise serializers.ValidationError("Enter a valid phone number.")
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) < 9 or len(digits) > 15:
        raise serializers.ValidationError("Phone number must contain between 9 and 15 digits.")
    from core.models import Users, Organizations
    for existing in Users.objects.exclude(phone_number__isnull=True).exclude(phone_number="").values_list("phone_number", flat=True):
        if re.sub(r"\D", "", existing) == digits:
            raise serializers.ValidationError("This phone number is already registered.")
    for existing in Organizations.objects.exclude(phone__isnull=True).exclude(phone="").values_list("phone", flat=True):
        if re.sub(r"\D", "", existing) == digits:
            raise serializers.ValidationError("This phone number is already registered.")
    return cleaned


def _validate_password_strength(value):
    if not value or len(value) < 8:
        raise serializers.ValidationError("Password must be at least 8 characters long.")
    if not value.strip():
        raise serializers.ValidationError("Password cannot be blank spaces.")
    if not re.search(r"[A-Za-z]", value) or not re.search(r"\d", value):
        raise serializers.ValidationError("Password must include at least one letter and one number.")
    return value


class CandidateRegistrationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False,
    )
    phone_number = serializers.CharField(
        max_length=20,
        required=True,
        allow_blank=False,
    )
    category_id = serializers.IntegerField(min_value=1)
    university = serializers.CharField(
        max_length=255,
        required=True,
        allow_blank=False,
    )
    department = serializers.CharField(
        max_length=255,
        required=True,
        allow_blank=False,
    )
    cgpa = serializers.DecimalField(
        max_digits=4,
        decimal_places=2,
        min_value=Decimal('1.50'),
        max_value=Decimal('4.00'),
        required=True,
        allow_null=False,
        error_messages={
            'min_value': 'CGPA must be between 1.50 and 4.00.',
            'max_value': 'CGPA must be between 1.50 and 4.00.',
        },
    )
    graduation_year = serializers.IntegerField(
        required=True,
        allow_null=False,
    )

    def validate_first_name(self, value):
        return _validate_person_name(value, "First name")

    def validate_last_name(self, value):
        return _validate_person_name(value, "Last name")

    def validate_email(self, value):
        value = value.strip().lower()
        from core.models import Users
        if Users.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_phone_number(self, value):
        return _validate_phone_number_field(value)

    def validate_university(self, value):
        return _validate_non_empty_text(value, "University", min_len=2)

    def validate_department(self, value):
        return _validate_non_empty_text(value, "Department / Major", min_len=2)

    def validate_password(self, value):
        return _validate_password_strength(value)

    def validate_category_id(self, value):
        from core.models import CandidateCategories

        if value not in (1, 2, 4) or not CandidateCategories.objects.filter(
            category_id=value
        ).exists():
            raise serializers.ValidationError(
                "Invalid candidate category."
            )

        return value

    def validate(self, attrs):
        category_id = attrs.get("category_id")
        grad_year = attrs.get("graduation_year")
        current_year = timezone.now().year
        if category_id in (1, 4):
            if grad_year < current_year or grad_year > current_year + 8:
                raise serializers.ValidationError({
                    "graduation_year": f"Expected graduation year must be between {current_year} and {current_year + 8}."
                })
        else:
            if grad_year < 1995 or grad_year > current_year:
                raise serializers.ValidationError({
                    "graduation_year": f"Graduation year must be between 1995 and {current_year}."
                })
        return attrs


class CandidateLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )

    def validate_email(self, value):
        return value.strip().lower()



class CandidateProfileUpdateSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=150, required=False)
    first_name = serializers.CharField(max_length=100, required=False)
    last_name = serializers.CharField(max_length=100, required=False)

    def validate_email(self, value):
        return value.strip().lower()
    phone_number = serializers.CharField(
        max_length=20,
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    university = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    department = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    cgpa = serializers.DecimalField(
        max_digits=4,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=0,
        max_value=4,
    )
    graduation_year = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=1950,
        max_value=2100,
    )

class CandidateSkillsUpdateSerializer(serializers.Serializer):
    skill_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=True
    )

class ApplicationStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            "under_review",
            "shortlisted",
            "rejected",
            "offered",
        ]
    )


from rest_framework import serializers
from .models import Internships


class FlexibleDateField(serializers.DateField):
    """
    Accepts ISO formats as well as DD/MM/YYYY, MM/DD/YYYY, and treats
    empty strings or whitespace as None (free/optional).
    """
    def to_internal_value(self, value):
        if value in (None, '', 'null', 'None'):
            return None
        if isinstance(value, str):
            value = value.strip()
            if not value:
                return None
        return super().to_internal_value(value)


class InternshipCreateSerializer(serializers.ModelSerializer):
    description = serializers.CharField(required=False, allow_blank=True)
    requirements = serializers.CharField(required=True, allow_blank=False)
    location = serializers.CharField(required=True, allow_blank=False, max_length=255)
    application_deadline = FlexibleDateField(
        required=True,
        allow_null=False,
        input_formats=['%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%m/%d/%Y', '%Y/%m/%d', 'iso-8601']
    )
    accepts_non_academic = serializers.BooleanField(required=False, default=True)
    requires_recommendation_letter = serializers.BooleanField(required=False, default=True)
    requires_cv = serializers.BooleanField(required=False, default=True)
    min_cgpa = serializers.DecimalField(
        max_digits=3,
        decimal_places=2,
        required=False,
        allow_null=True,
    )
    start_date = FlexibleDateField(
        required=False,
        allow_null=True,
        input_formats=['%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%m/%d/%Y', '%Y/%m/%d', 'iso-8601']
    )
    end_date = FlexibleDateField(
        required=False,
        allow_null=True,
        input_formats=['%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%m/%d/%Y', '%Y/%m/%d', 'iso-8601']
    )

    class Meta:
        model = Internships
        fields = [
            "title",
            "description",
            "requirements",
            "location",
            "internship_type",
            "application_deadline",
            "start_date",
            "end_date",
            "available_positions",
            "accepts_non_academic",
            "requires_recommendation_letter",
            "requires_cv",
            "min_cgpa",
        ]

    def validate_min_cgpa(self, value):
        if value is not None and (value < 1.5 or value > 4.0):
            raise serializers.ValidationError("Minimum CGPA must be between 1.50 and 4.00.")
        return value

    def validate_available_positions(self, value):
        if value < 1:
            raise serializers.ValidationError(
                "Available positions must be at least 1."
            )
        return value

    def validate_requirements(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError("Requirements and required skills are required.")
        return value.strip()

    def validate_location(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError("Location is required.")
        return value.strip()

    def validate_application_deadline(self, value):
        if value is None:
            raise serializers.ValidationError("Application deadline is required.")
        if value < timezone.localdate():
            raise serializers.ValidationError("Application deadline cannot be in the past.")
        return value

    def validate_internship_type(self, value):
        if not value:
            return "on-site"
        val = str(value).strip().lower()
        mapping = {
            "paid": "paid",
            "unpaid": "unpaid",
            "on-site": "on-site",
            "onsite": "on-site",
            "remote": "remote",
            "full-time": "full-time",
            "fulltime": "full-time",
            "part-time": "part-time",
            "hybrid": "hybrid",
        }
        if val in mapping:
            return mapping[val]
        return "on-site"

    def validate(self, attrs):
        start_date = attrs.get("start_date")
        end_date = attrs.get("end_date")
        deadline = attrs.get("application_deadline")

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({
                "end_date": "End date must be on or after the start date."
            })

        if deadline and start_date and deadline > start_date:
            raise serializers.ValidationError({
                "application_deadline": (
                    "Application deadline should not be after the start date."
                )
            })

        return attrs


class InternshipUpdateSerializer(serializers.ModelSerializer):
    location = serializers.CharField(required=False, allow_blank=False, max_length=255)
    accepts_non_academic = serializers.BooleanField(required=False)
    requires_recommendation_letter = serializers.BooleanField(required=False)
    requires_cv = serializers.BooleanField(required=False)
    min_cgpa = serializers.DecimalField(
        max_digits=3,
        decimal_places=2,
        required=False,
        allow_null=True,
    )
    application_deadline = FlexibleDateField(
        required=False,
        allow_null=True,
        input_formats=['%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%m/%d/%Y', '%Y/%m/%d', 'iso-8601']
    )
    start_date = FlexibleDateField(
        required=False,
        allow_null=True,
        input_formats=['%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%m/%d/%Y', '%Y/%m/%d', 'iso-8601']
    )
    end_date = FlexibleDateField(
        required=False,
        allow_null=True,
        input_formats=['%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%m/%d/%Y', '%Y/%m/%d', 'iso-8601']
    )

    class Meta:
        model = Internships
        fields = [
            "title",
            "description",
            "requirements",
            "location",
            "internship_type",
            "application_deadline",
            "start_date",
            "end_date",
            "available_positions",
            "accepts_non_academic",
            "requires_recommendation_letter",
            "requires_cv",
            "min_cgpa",
        ]
        extra_kwargs = {
            "title": {"required": False},
            "description": {"required": False},
            "available_positions": {"required": False},
        }

    def validate_min_cgpa(self, value):
        if value is not None and (value < 1.5 or value > 4.0):
            raise serializers.ValidationError("Minimum CGPA must be between 1.50 and 4.00.")
        return value

    def validate_available_positions(self, value):
        if value < 1:
            raise serializers.ValidationError(
                "Available positions must be at least 1."
            )
        return value

    def validate_location(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError("Location is required.")
        return value.strip()

    def validate_application_deadline(self, value):
        if value is not None and value < timezone.localdate():
            raise serializers.ValidationError("Application deadline cannot be in the past.")
        return value

    def validate(self, attrs):
        start_date = attrs.get(
            "start_date",
            getattr(self.instance, "start_date", None),
        )
        end_date = attrs.get(
            "end_date",
            getattr(self.instance, "end_date", None),
        )
        deadline = attrs.get(
            "application_deadline",
            getattr(self.instance, "application_deadline", None),
        )

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({
                "end_date": "End date must be on or after the start date."
            })

        if deadline and start_date and deadline > start_date:
            raise serializers.ValidationError({
                "application_deadline": (
                    "Application deadline should not be after the start date."
                )
            })

        return attrs


class InternshipStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=["published", "closed"]
    )


class StudentVerificationReviewSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=["approved", "rejected"]
    )
    remarks = serializers.CharField(
        required=False,
        allow_blank=True,
        default=""
    )

class OfferCreateSerializer(serializers.Serializer):
    application_id = serializers.IntegerField(min_value=1)
    offer_date = serializers.DateField(required=False, allow_null=True)
    response_deadline = serializers.DateField(
        required=False,
        allow_null=True
    )
    interview_date = serializers.DateField(required=False, allow_null=True)
    interview_time = serializers.CharField(required=False, allow_blank=True, max_length=20)
    interview_location = serializers.CharField(required=False, allow_blank=True, max_length=255)
    offer_message = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class OfferResponseSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=["accepted", "declined"]
    )


class PlacementStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=["scheduled", "active", "completed", "terminated"]
    )
class AdvisorAssignmentCreateSerializer(serializers.Serializer):
    placement_id = serializers.IntegerField(min_value=1)
    advisor_id = serializers.IntegerField(min_value=1)

class AttendanceRecordSerializer(serializers.Serializer):
    placement_id = serializers.IntegerField(min_value=1)
    attendance_date = serializers.DateField()
    status = serializers.ChoiceField(
        choices=["present", "absent", "late", "excused"]
    )
    remarks = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True
    )

class ProgressRecordSerializer(serializers.Serializer):
    placement_id = serializers.IntegerField(min_value=1)
    progress_date = serializers.DateField()
    progress_description = serializers.CharField()
    challenges = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True
    )
    achievements = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True
    )

class EvaluationSerializer(serializers.Serializer):
    placement_id = serializers.IntegerField(min_value=1)

    evaluation_type = serializers.ChoiceField(
        choices=["advisor", "academic_final"]
    )

    score = serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        min_value=0,
        max_value=100,
        required=False,
        allow_null=True,
    )

    feedback = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
    )

    evaluation_date = serializers.DateField()

class CertificateSerializer(serializers.Serializer):
    placement_id = serializers.IntegerField(min_value=1)

    certificate_number = serializers.CharField(
        max_length=100
    )

    certificate_file = serializers.FileField(
        allow_empty_file=False
    )

    issue_date = serializers.DateField()

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notifications
        fields = [
            "notification_id",
            "title",
            "message",
            "notification_type",
            "is_read",
            "created_at",
        ]
        read_only_fields = [
            "notification_id",
            "created_at",
        ]


class OrganizationRegistrationSerializer(serializers.Serializer):
    organization_name = serializers.CharField(max_length=255)
    org_email = serializers.EmailField(max_length=255)
    phone = serializers.CharField(max_length=20, required=True, allow_blank=False)
    website = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)
    address = serializers.CharField(required=True, allow_blank=False)
    state = serializers.CharField(max_length=100, required=True, allow_blank=False)
    city = serializers.CharField(max_length=100, required=True, allow_blank=False)
    tin_number = serializers.CharField(max_length=10, required=True, allow_blank=False)
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True, allow_null=True)
    admin_password = serializers.CharField(min_length=8, write_only=True, trim_whitespace=False)

    def validate_organization_name(self, value):
        return _validate_non_empty_text(value, "Company name", min_len=2)

    def validate_org_email(self, value):
        return value.strip().lower()

    def validate_phone(self, value):
        return _validate_phone_number_field(value)

    def validate_address(self, value):
        return _validate_non_empty_text(value, "Company location", min_len=2)

    def validate_tin_number(self, value):
        cleaned = (value or "").strip()
        if not re.fullmatch(r"\d{10}", cleaned):
            raise serializers.ValidationError("TIN number must contain 10 digits.")
        return cleaned

    def validate_website(self, value):
        cleaned = (value or "").strip()
        if not cleaned:
            return ""
        if not re.match(r"^https?://[^\s/$.?#].[^\s]*$", cleaned, re.IGNORECASE):
            raise serializers.ValidationError("Enter a valid website URL starting with http:// or https://.")
        return cleaned

    def validate_description(self, value):
        return (value or "").strip()

    def validate_admin_password(self, value):
        return _validate_password_strength(value)


class CoordinatorRegistrationSerializer(serializers.Serializer):
    staff_id = serializers.CharField(max_length=100, required=True, allow_blank=False)
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(min_length=8, write_only=True, trim_whitespace=False)
    phone_number = serializers.CharField(max_length=20, required=True, allow_blank=False)
    university_name = serializers.CharField(max_length=255, required=True, allow_blank=False)
    department = serializers.CharField(max_length=255, required=True, allow_blank=False)

    def validate_staff_id(self, value):
        cleaned = (value or "").strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("Coordinator ID must be at least 2 characters.")
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9/_-]*", cleaned):
            raise serializers.ValidationError("Coordinator ID may only contain letters, numbers, '/', '-', and '_'.")
        from core.models import UniversityCoordinators
        if UniversityCoordinators.objects.filter(staff_id__iexact=cleaned).exists():
            raise serializers.ValidationError("This coordinator ID is already registered.")
        return cleaned

    def validate_first_name(self, value):
        return _validate_person_name(value, "First name")

    def validate_last_name(self, value):
        return _validate_person_name(value, "Last name")

    def validate_email(self, value):
        return value.strip().lower()

    def validate_phone_number(self, value):
        return _validate_phone_number_field(value)

    def validate_university_name(self, value):
        return _validate_non_empty_text(value, "University name", min_len=2)

    def validate_department(self, value):
        return _validate_non_empty_text(value, "Department", min_len=2)

    def validate_password(self, value):
        return _validate_password_strength(value)
