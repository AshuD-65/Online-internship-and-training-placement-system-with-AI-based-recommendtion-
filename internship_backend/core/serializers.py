
from rest_framework import serializers
from .models import Internships
from .models import Offers, Placements, Notifications



class CandidateRegistrationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    email = serializers.EmailField()
    password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False,
    )
    phone_number = serializers.CharField(
        max_length=30,
        required=False,
        allow_blank=True,
    )
    category_id = serializers.IntegerField(min_value=1)
    university = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
    )
    department = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
    )
    cgpa = serializers.DecimalField(
        max_digits=4,
        decimal_places=2,
        required=False,
        allow_null=True,
    )
    graduation_year = serializers.IntegerField(
        required=False,
        allow_null=True,
    )

    def validate_email(self, value):
        value = value.strip().lower()
        from core.models import Users
        if Users.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_phone_number(self, value):
        from core.models import Users
        value = value.strip()
        if value and Users.objects.filter(phone_number__iexact=value).exists():
            raise serializers.ValidationError("This phone number is already registered.")
        return value

    def validate_category_id(self, value):
        from core.models import CandidateCategories

        if not CandidateCategories.objects.filter(
            category_id=value
        ).exists():
            raise serializers.ValidationError(
                "Invalid candidate category."
            )

        return value


class CandidateLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )

    def validate_email(self, value):
        return value.strip().lower()



class CandidateProfileUpdateSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100, required=False)
    last_name = serializers.CharField(max_length=100, required=False)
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
        ]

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
        ]
        extra_kwargs = {
            "title": {"required": False},
            "description": {"required": False},
            "available_positions": {"required": False},
        }

    def validate_available_positions(self, value):
        if value < 1:
            raise serializers.ValidationError(
                "Available positions must be at least 1."
            )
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
    response_deadline = serializers.DateField(
        required=False,
        allow_null=True
    )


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
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    website = serializers.CharField(max_length=255, required=False, allow_blank=True)
    address = serializers.CharField(required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True)
    admin_password = serializers.CharField(min_length=8, write_only=True)


class CoordinatorRegistrationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(min_length=8, write_only=True)
    phone_number = serializers.CharField(max_length=20, required=False, allow_blank=True)
    university_name = serializers.CharField(max_length=255)
    department = serializers.CharField(max_length=255, required=False, allow_blank=True)

    def validate_email(self, value):
        return value.strip().lower()

    def validate_phone_number(self, value):
        from core.models import Users
        value = value.strip()
        if value and Users.objects.filter(phone_number__iexact=value).exists():
            raise serializers.ValidationError("This phone number is already registered.")
        return value
