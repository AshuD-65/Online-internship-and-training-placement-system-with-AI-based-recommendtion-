import os
import uuid

from django.utils import timezone
from django.core.files.storage import default_storage
from django.core.exceptions import ValidationError
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from .models import Internships
from .models import ApplicantSkills
from rest_framework.permissions import IsAuthenticated
from core.recommendation_engine import generate_recommendations



import bcrypt

from django.db import transaction
from django.utils import timezone
from rest_framework import status
from .models import (
    Users,
    Roles,
    Applicants,
    Skills,
    CandidateCategories,
    Applications,
    StudentVerifications,
    OrganizationAdmins,
    CompanyAdvisors,
    AdvisorAssignments,
    Placements,
    Offers,
    AttendanceRecords,
    ProgressRecords,
    Evaluations,
    UniversityCoordinators,
    Certificates,
    OrganizationAdmins,
    Notifications,
    Organizations,
    AuditLogs,
    
)
from rest_framework_simplejwt.tokens import RefreshToken
from .serializers import CandidateRegistrationSerializer, CandidateLoginSerializer
from .serializers import CandidateProfileUpdateSerializer
from .serializers import CandidateSkillsUpdateSerializer
from .serializers import (ApplicationStatusUpdateSerializer,   InternshipCreateSerializer,    InternshipUpdateSerializer,  
InternshipStatusUpdateSerializer,  StudentVerificationReviewSerializer, OfferCreateSerializer, OfferResponseSerializer,
AdvisorAssignmentCreateSerializer, AttendanceRecordSerializer , ProgressRecordSerializer, EvaluationSerializer, CertificateSerializer, NotificationSerializer)



@api_view(['PUT'])
def update_candidate_skills(request):
    serializer = CandidateSkillsUpdateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    skill_ids = serializer.validated_data['skill_ids']

    if len(skill_ids) != len(set(skill_ids)):
        return Response(
            {'error': 'Duplicate skill IDs are not allowed.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        applicant = Applicants.objects.get(user_id=request.user.user_id)
    except Applicants.DoesNotExist:
        return Response(
            {'error': 'Candidate profile not found.'},
            status=status.HTTP_404_NOT_FOUND
        )

    selected_skills = list(Skills.objects.filter(skill_id__in=skill_ids))

    if len(selected_skills) != len(skill_ids):
        return Response(
            {'error': 'One or more skill IDs do not exist.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    from django.db import transaction

    with transaction.atomic():
        ApplicantSkills.objects.filter(applicant=applicant).delete()

        ApplicantSkills.objects.bulk_create([
            ApplicantSkills(applicant=applicant, skill=skill)
            for skill in selected_skills
        ])

    return Response({
        'message': 'Candidate skills updated successfully.',
        'skills': [
            {'skill_id': skill.skill_id, 'skill_name': skill.skill_name}
            for skill in selected_skills
        ]
    })

@api_view(['GET'])
@permission_classes([AllowAny])
def api_home(request):
    return Response({
        'message': 'Internship and Training Placement API is running!',
        'status': 'success',
    })

@api_view(['GET'])
@permission_classes([AllowAny])
def internship_list(request):
    internships = Internships.objects.all().order_by('-created_at')

    results = []
    for internship in internships:
        results.append({
            'internship_id': internship.internship_id,
            'title': internship.title,
            'description': internship.description,
            'requirements': internship.requirements,
            'location': internship.location,
            'internship_type': internship.internship_type,
            'application_deadline': internship.application_deadline,
            'available_positions': internship.available_positions,
            'status': internship.status,
        })

    return Response(results)

@api_view(['POST'])
@permission_classes([AllowAny])
def candidate_register(request):
    serializer = CandidateRegistrationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    email = data['email']

    if Users.objects.filter(email__iexact=email).exists():
        return Response(
            {'email': ['An account with this email already exists.']},
            status=status.HTTP_400_BAD_REQUEST,
        )

    role = Roles.objects.filter(role_name='Candidate').first()
    if role is None:
        return Response(
            {'error': 'Candidate role is not configured.'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    category = CandidateCategories.objects.get(
        category_id=data['category_id']
    )

    password_hash = bcrypt.hashpw(
        data['password'].encode('utf-8'),
        bcrypt.gensalt()
    ).decode('utf-8')

    now = timezone.now()

    try:
        with transaction.atomic():
            user = Users.objects.create(
                role=role,
                first_name=data['first_name'],
                last_name=data['last_name'],
                email=email,
                password_hash=password_hash,
                phone_number=data.get('phone_number') or None,
                created_at=now,
                updated_at=now,
            )

            Applicants.objects.create(
                user=user,
                category=category,
                university=data.get('university') or None,
                department=data.get('department') or None,
                cgpa=data.get('cgpa'),
                graduation_year=data.get('graduation_year'),
            )
            create_audit_log(
                user=user,
                action="candidate_registered",
                entity_type="user",
                entity_id=user.user_id,
                details="A new candidate account was registered.",
                ip_address=request.META.get("REMOTE_ADDR"),
            )

    except Exception:
        return Response(
            {'error': 'Registration could not be completed.'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    return Response(
        {
            'message': 'Candidate registered successfully.',
            'user_id': user.user_id,
            'applicant_id': user.applicants.applicant_id,
            'email': user.email,
            'category': category.category_name,
        },
        status=status.HTTP_201_CREATED,
    )

@api_view(['POST'])
@permission_classes([AllowAny])
def candidate_login(request):
    serializer = CandidateLoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    email = data['email']
    password = data['password']

    user = Users.objects.filter(email__iexact=email).first()

    if user is None or not bcrypt.checkpw(
        password.encode('utf-8'),
        user.password_hash.encode('utf-8'),
    ):
        return Response(
            {'error': 'Invalid email or password.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    refresh = RefreshToken()
    refresh['user_id'] = user.user_id
    refresh['role'] = user.role.role_name

    return Response({
        'message': 'Login successful.',
        'user_id': user.user_id,
        'email': user.email,
        'role': user.role.role_name,
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }, status=status.HTTP_200_OK)

@api_view(['GET'])
def protected_test(request):
    return Response({
        'message': 'You are authenticated!',
        'user_id': request.auth['user_id'],
        'role': request.auth['role'],
    })

@api_view(['GET'])
def candidate_profile(request):
    user = request.user

    try:
        applicant = Applicants.objects.select_related(
            'user', 'category'
        ).get(user_id=user.user_id)
    except Applicants.DoesNotExist:
        return Response(
            {'error': 'Candidate profile not found.'},
            status=status.HTTP_404_NOT_FOUND,
        )

    return Response({
        'user_id': user.user_id,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'email': user.email,
        'phone_number': user.phone_number,
        'category': applicant.category.category_name,
        'university': applicant.university,
        'department': applicant.department,
        'cgpa': str(applicant.cgpa) if applicant.cgpa is not None else None,
        'graduation_year': applicant.graduation_year,
    })


@api_view(['PATCH'])
def update_candidate_profile(request):
    user = request.user

    try:
        applicant = Applicants.objects.select_related(
            'user', 'category'
        ).get(user_id=user.user_id)
    except Applicants.DoesNotExist:
        return Response(
            {'error': 'Candidate profile not found.'},
            status=status.HTTP_404_NOT_FOUND,
        )

    serializer = CandidateProfileUpdateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    for field in ['first_name', 'last_name', 'phone_number']:
        if field in data:
            setattr(
                user,
                field,
                data[field] or None if field == 'phone_number' else data[field],
            )

    for field in [
        'university', 'department', 'cgpa', 'graduation_year'
    ]:
        if field in data:
            setattr(applicant, field, data[field])

    if any(field in data for field in ['first_name', 'last_name', 'phone_number']):
        from django.utils import timezone
        user.updated_at = timezone.now()
        user.save(update_fields=[
            field for field in ['first_name', 'last_name', 'phone_number', 'updated_at']
            if field == 'updated_at' or field in data
        ])

    if any(field in data for field in [
        'university', 'department', 'cgpa', 'graduation_year'
    ]):
        applicant.save(update_fields=[
            field for field in [
                'university', 'department', 'cgpa', 'graduation_year'
            ] if field in data
        ])

    return Response({
        'message': 'Candidate profile updated successfully.',
        'user_id': user.user_id,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'email': user.email,
        'phone_number': user.phone_number,
        'category': applicant.category.category_name,
        'university': applicant.university,
        'department': applicant.department,
        'cgpa': str(applicant.cgpa) if applicant.cgpa is not None else None,
        'graduation_year': applicant.graduation_year,
    })

@api_view(['GET'])
def candidate_skills(request):
    try:
        applicant = Applicants.objects.get(user_id=request.user.user_id)
    except Applicants.DoesNotExist:
        return Response(
            {'error': 'Candidate profile not found.'},
            status=status.HTTP_404_NOT_FOUND
        )

    skills = ApplicantSkills.objects.filter(
        applicant=applicant
    ).select_related('skill')

    return Response({
        'applicant_id': applicant.applicant_id,
        'skills': [
            {
                'skill_id': item.skill.skill_id,
                'skill_name': item.skill.skill_name
            }
            for item in skills
        ]
    })

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def candidate_recommendations(request):
    try:
        applicant = Applicants.objects.get(user_id=request.user.user_id)

        results = generate_recommendations(
            applicant_id=applicant.applicant_id
        )

        return Response({
            "count": len(results),
            "recommendations": results,
        })

    except Applicants.DoesNotExist:
        return Response(
            {"error": "Candidate profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def submit_application(request):
    try:
        applicant = Applicants.objects.get(
            user_id=request.user.user_id
        )
    except Applicants.DoesNotExist:
        return Response(
            {"error": "Candidate profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    # University Student verification
    if applicant.category_id == 1:
        verification = StudentVerifications.objects.filter(
            applicant=applicant
        ).order_by("-verification_id").first()

        if verification is None or verification.status != "approved":
            return Response(
                {
                    "error": (
                        "University Student verification approval "
                        "is required before applying."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

    internship_id = request.data.get("internship_id")
    cover_letter = request.data.get("cover_letter", "")

    if not internship_id:
        return Response(
            {"error": "internship_id is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        internship = Internships.objects.get(
            internship_id=internship_id,
            status="published",
        )
    except (Internships.DoesNotExist, ValueError, TypeError):
        return Response(
            {"error": "Published internship not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    # Application deadline
    if (
        internship.application_deadline is not None
        and internship.application_deadline < timezone.localdate()
    ):
        return Response(
            {"error": "The application deadline has passed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Prevent duplicate applications
    if Applications.objects.filter(
        applicant=applicant,
        internship=internship,
    ).exists():
        return Response(
            {"error": "You have already applied for this internship."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    now = timezone.now()

    application = Applications.objects.create(
        applicant=applicant,
        internship=internship,
        cover_letter=cover_letter,
        status="pending",
        applied_at=now,
        updated_at=now,
    )

    create_audit_log(
        user=request.user,
        action="application_submitted",
        entity_type="application",
        entity_id=application.application_id,
        details=(
            f"Candidate submitted an application "
            f"for internship '{internship.title}'."
        ),
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    # Notify the Company Admin(s) of this organization
    organization_admins = OrganizationAdmins.objects.filter(
        organization_id=internship.organization_id
    ).select_related("user")

    for organization_admin in organization_admins:
        create_user_notification(
            user=organization_admin.user,
            title="New Internship Application",
            message=(
                f"A candidate has applied for "
                f"'{internship.title}'."
            ),
            notification_type="application",
        )

    return Response(
        {
            "message": "Application submitted successfully.",
            "application_id": application.application_id,
            "internship_id": internship.internship_id,
            "status": application.status,
            "applied_at": application.applied_at,
        },
        status=status.HTTP_201_CREATED,
    )
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def candidate_applications(request):
    try:
        applicant = Applicants.objects.get(
            user_id=request.user.user_id
        )
    except Applicants.DoesNotExist:
        return Response(
            {"error": "Candidate profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    applications = Applications.objects.filter(
        applicant=applicant
    ).select_related("internship").order_by("-applied_at")

    results = []

    for application in applications:
        results.append({
            "application_id": application.application_id,
            "internship_id": application.internship.internship_id,
            "internship_title": application.internship.title,
            "status": application.status,
            "cover_letter": application.cover_letter,
            "applied_at": application.applied_at,
            "updated_at": application.updated_at,
        })

    return Response({
        "count": len(results),
        "applications": results,
    })

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def company_applications(request):
    # Find the organization assigned to this company admin.
    try:
        company_admin = OrganizationAdmins.objects.select_related(
            "organization"
        ).get(user_id=request.user.user_id)
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    # Get applications only for this organization's internships.
    applications = Applications.objects.filter(
        internship__organization=company_admin.organization
    ).select_related(
        "applicant__user",
        "internship",
    ).order_by("-applied_at")

    results = []

    for application in applications:
        candidate = application.applicant.user

        results.append({
            "application_id": application.application_id,
            "candidate_id": application.applicant.applicant_id,
            "candidate_name": (
                f"{candidate.first_name} {candidate.last_name}"
            ),
            "candidate_email": candidate.email,
            "internship_id": application.internship.internship_id,
            "internship_title": application.internship.title,
            "status": application.status,
            "cover_letter": application.cover_letter,
            "applied_at": application.applied_at,
        })

    return Response({
        "count": len(results),
        "applications": results,
    })

@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def update_application_status(request, application_id):
    serializer = ApplicationStatusUpdateSerializer(data=request.data)

    if not serializer.is_valid():
        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        company_admin = OrganizationAdmins.objects.get(
            user_id=request.user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        application = Applications.objects.select_related(
            "internship"
        ).get(
            application_id=application_id,
            internship__organization=company_admin.organization,
        )
    except Applications.DoesNotExist:
        return Response(
            {"error": "Application not found for your organization."},
            status=status.HTTP_404_NOT_FOUND,
        )

    old_status = application.status
    new_status = serializer.validated_data["status"]

    application.status = new_status
    application.updated_at = timezone.now()
    application.save(update_fields=["status", "updated_at"])

    create_audit_log(
        user=request.user,
        action="application_status_updated",
        entity_type="application",
        entity_id=application.application_id,
        details=(
            f"Application status changed from '{old_status}' "
            f"to '{new_status}'."
        ),
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response({
        "message": "Application status updated successfully.",
        "application_id": application.application_id,
        "status": application.status,
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_internship(request):
    try:
        company_admin = OrganizationAdmins.objects.get(
            user_id=request.user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    serializer = InternshipCreateSerializer(data=request.data)

    if not serializer.is_valid():
        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST,
        )

    internship = serializer.save(
        organization=company_admin.organization,
        status="draft",
        created_at=timezone.now(),
    )

    return Response(
        {
            "message": "Internship created successfully.",
            "internship_id": internship.internship_id,
            "organization_id": internship.organization_id,
            "title": internship.title,
            "status": internship.status,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def company_internships(request):
    try:
        company_admin = OrganizationAdmins.objects.get(
            user_id=request.user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    internships = Internships.objects.filter(
        organization=company_admin.organization
    ).order_by("-created_at")

    results = []

    for internship in internships:
        results.append({
            "internship_id": internship.internship_id,
            "organization_id": internship.organization_id,
            "title": internship.title,
            "description": internship.description,
            "requirements": internship.requirements,
            "location": internship.location,
            "internship_type": internship.internship_type,
            "application_deadline": internship.application_deadline,
            "start_date": internship.start_date,
            "end_date": internship.end_date,
            "available_positions": internship.available_positions,
            "status": internship.status,
            "created_at": internship.created_at,
        })

    return Response({
        "count": len(results),
        "internships": results,
    })

@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def update_internship(request, internship_id):
    try:
        company_admin = OrganizationAdmins.objects.get(
            user_id=request.user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        internship = Internships.objects.get(
            internship_id=internship_id,
            organization=company_admin.organization,
        )
    except Internships.DoesNotExist:
        return Response(
            {"error": "Internship not found for your organization."},
            status=status.HTTP_404_NOT_FOUND,
        )

    serializer = InternshipUpdateSerializer(
        internship,
        data=request.data,
        partial=True,
    )

    if not serializer.is_valid():
        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST,
        )

    serializer.save()

    return Response({
        "message": "Internship updated successfully.",
        "internship_id": internship.internship_id,
        "organization_id": internship.organization_id,
        "title": internship.title,
        "available_positions": internship.available_positions,
        "status": internship.status,
    })


@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def update_internship_status(request, internship_id):
    try:
        company_admin = OrganizationAdmins.objects.get(
            user_id=request.user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        internship = Internships.objects.get(
            internship_id=internship_id,
            organization=company_admin.organization,
        )
    except Internships.DoesNotExist:
        return Response(
            {"error": "Internship not found for your organization."},
            status=status.HTTP_404_NOT_FOUND,
        )

    serializer = InternshipStatusUpdateSerializer(data=request.data)

    if not serializer.is_valid():
        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST,
        )

    internship.status = serializer.validated_data["status"]
    internship.save(update_fields=["status"])

    return Response({
        "message": "Internship status updated successfully.",
        "internship_id": internship.internship_id,
        "organization_id": internship.organization_id,
        "title": internship.title,
        "status": internship.status,
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def coordinator_student_verifications(request):
    from .models import UniversityCoordinators, StudentVerifications

    try:
        coordinator = UniversityCoordinators.objects.get(
            user_id=request.user.user_id
        )
    except UniversityCoordinators.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a University Coordinator."},
            status=status.HTTP_403_FORBIDDEN,
        )

    verifications = (
        StudentVerifications.objects
        .filter(coordinator=coordinator, status="pending")
        .select_related("applicant__user")
        .order_by("verification_id")
    )

    results = [
        {
            "verification_id": item.verification_id,
            "applicant_id": item.applicant_id,
            "first_name": item.applicant.user.first_name,
            "last_name": item.applicant.user.last_name,
            "email": item.applicant.user.email,
            "university": item.applicant.university,
            "department": item.applicant.department,
            "status": item.status,
            "remarks": item.remarks,
        }
        for item in verifications
    ]

    return Response({
        "count": len(results),
        "verifications": results,
    })


@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def review_student_verification(request, verification_id):
    from django.utils import timezone
    from .models import UniversityCoordinators, StudentVerifications
    from .serializers import StudentVerificationReviewSerializer

    # Confirm that the logged-in user is a University Coordinator.
    try:
        coordinator = UniversityCoordinators.objects.get(
            user_id=request.user.user_id
        )
    except UniversityCoordinators.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a University Coordinator."},
            status=status.HTTP_403_FORBIDDEN,
        )

    # Validate the review decision.
    serializer = StudentVerificationReviewSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Only allow this coordinator to review their own assigned records.
    try:
        verification = StudentVerifications.objects.get(
            verification_id=verification_id,
            coordinator=coordinator,
        )
    except StudentVerifications.DoesNotExist:
        return Response(
            {"error": "Verification request not found for your assignment."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if verification.status != "pending":
        return Response(
            {"error": "This verification request has already been reviewed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    verification.status = serializer.validated_data["status"]
    verification.remarks = serializer.validated_data["remarks"]
    verification.reviewed_at = timezone.now()
    verification.save(
        update_fields=["status", "remarks", "reviewed_at"]
    )

    return Response({
        "message": "Student verification reviewed successfully.",
        "verification_id": verification.verification_id,
        "applicant_id": verification.applicant_id,
        "status": verification.status,
        "remarks": verification.remarks,
        "reviewed_at": verification.reviewed_at,
    })

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_offer(request):
    from django.utils import timezone
    from core.models import Applications, Offers, OrganizationAdmins

    user_id = request.user.user_id

    try:
        admin_assignment = OrganizationAdmins.objects.get(user_id=user_id)
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    serializer = OfferCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    application_id = serializer.validated_data["application_id"]
    response_deadline = serializer.validated_data.get("response_deadline")

    try:
        application = Applications.objects.select_related(
            "internship",
            "applicant",
            "applicant__user",
        ).get(application_id=application_id)
    except Applications.DoesNotExist:
        return Response(
            {"error": "Application not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if application.internship.organization_id != admin_assignment.organization_id:
        return Response(
            {"error": "You cannot issue an offer for another organization's application."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if application.status not in ["shortlisted", "offered"]:
        return Response(
            {"error": "Only shortlisted applications can receive offers."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if Offers.objects.filter(application_id=application_id).exists():
        return Response(
            {"error": "An offer already exists for this application."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    today = timezone.localdate()

    if response_deadline and response_deadline < today:
        return Response(
            {"error": "The response deadline cannot be in the past."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    offer = Offers.objects.create(
        application=application,
        offer_date=today,
        response_deadline=response_deadline,
        status="pending",
        created_at=timezone.now(),
    )

    create_audit_log(
        user=request.user,
        action="offer_created",
        entity_type="offer",
        entity_id=offer.offer_id,
        details=(
            f"Company Admin created an offer for application "
            f"{application.application_id} and internship "
            f"'{application.internship.title}'."
        ),
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    application.status = "offered"
    application.updated_at = timezone.now()
    application.save(update_fields=["status", "updated_at"])

    # Notify the candidate about the new offer
    create_user_notification(
        user=application.applicant.user,
        title="Internship Offer Received",
        message=(
            f"You have received an internship offer for "
            f"'{application.internship.title}'."
        ),
        notification_type="offer",
    )

    return Response(
        {
            "message": "Offer issued successfully.",
            "offer_id": offer.offer_id,
            "application_id": application.application_id,
            "status": offer.status,
            "offer_date": offer.offer_date,
            "response_deadline": offer.response_deadline,
        },
        status=status.HTTP_201_CREATED,
    )

@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def respond_to_offer(request, offer_id):
    from django.utils import timezone
    from django.db import transaction
    from core.models import Offers, Placements

    serializer = OfferResponseSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    try:
        offer = Offers.objects.select_related(
            "application",
            "application__applicant",
        ).get(offer_id=offer_id)
    except Offers.DoesNotExist:
        return Response(
            {"error": "Offer not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    # Candidates may respond only to their own offers.
    if offer.application.applicant.user_id != request.user.user_id:
        return Response(
            {"error": "You cannot respond to another candidate's offer."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if offer.status != "pending":
        return Response(
            {"error": "Only pending offers can be answered."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    today = timezone.localdate()

    if offer.response_deadline and today > offer.response_deadline:
        offer.status = "expired"
        offer.save(update_fields=["status"])
        return Response(
            {"error": "The offer response deadline has passed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    new_status = serializer.validated_data["status"]

    with transaction.atomic():
        offer.status = new_status
        offer.responded_at = timezone.now()
        offer.save(update_fields=["status", "responded_at"])
        create_audit_log(
            user=request.user,
            action="offer_responded",
            entity_type="offer",
            entity_id=offer.offer_id,
            details=(
                f"Candidate {new_status} offer {offer.offer_id} "
                f"for application {offer.application.application_id}."
            ),
            ip_address=request.META.get("REMOTE_ADDR"),
        )

        placement = None

        if new_status == "accepted":
            placement, created = Placements.objects.get_or_create(
                offer=offer,
                defaults={
                    "status": "scheduled",
                    "created_at": timezone.now(),
                },
            )

    response_data = {
        "message": f"Offer {offer.status} successfully.",
        "offer_id": offer.offer_id,
        "application_id": offer.application.application_id,
        "status": offer.status,
        "responded_at": offer.responded_at,
    }

    if placement is not None:
        response_data["placement"] = {
            "placement_id": placement.placement_id,
            "status": placement.status,
        }

    return Response(response_data)

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def company_advisors(request):
    try:
        company_admin = OrganizationAdmins.objects.get(
            user_id=request.user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    advisors = CompanyAdvisors.objects.select_related(
        "user",
        "organization",
    ).filter(
        organization_id=company_admin.organization_id
    )

    data = []

    for advisor in advisors:
        data.append({
            "advisor_id": advisor.advisor_id,
            "user_id": advisor.user_id,
            "first_name": advisor.user.first_name,
            "last_name": advisor.user.last_name,
            "email": advisor.user.email,
            "specialization": advisor.specialization,
            "organization_id": advisor.organization_id,
        })

    return Response({
        "count": len(data),
        "advisors": data,
    })

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def company_placements(request):
    try:
        company_admin = OrganizationAdmins.objects.get(
            user_id=request.user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    placements = Placements.objects.select_related(
        "offer",
        "offer__application",
        "offer__application__applicant",
        "offer__application__applicant__user",
        "offer__application__internship",
    ).filter(
        offer__application__internship__organization_id=
        company_admin.organization_id,
        status__in=["scheduled", "active"],
    )

    data = []

    for placement in placements:
        application = placement.offer.application
        applicant = application.applicant
        internship = application.internship

        data.append({
            "placement_id": placement.placement_id,
            "status": placement.status,
            "applicant_id": applicant.applicant_id,
            "candidate_name": (
                applicant.user.first_name + " " +
                applicant.user.last_name
            ),
            "internship_id": internship.internship_id,
            "internship_title": internship.title,
            "organization_id": internship.organization_id,
        })

    return Response({
        "count": len(data),
        "placements": data,
    })

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def assign_advisor(request):
    serializer = AdvisorAssignmentCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    try:
        company_admin = OrganizationAdmins.objects.get(
            user_id=request.user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    organization_id = company_admin.organization_id
    placement_id = serializer.validated_data["placement_id"]
    advisor_id = serializer.validated_data["advisor_id"]

    try:
        placement = Placements.objects.select_related(
            "offer__application__internship"
        ).get(
            placement_id=placement_id,
            offer__application__internship__organization_id=organization_id,
        )
    except Placements.DoesNotExist:
        return Response(
            {"error": "Placement not found in your organization."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if placement.status not in ["scheduled", "active"]:
        return Response(
            {"error": "Only scheduled or active placements can be assigned."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        advisor = CompanyAdvisors.objects.get(
            advisor_id=advisor_id,
            organization_id=organization_id,
        )
    except CompanyAdvisors.DoesNotExist:
        return Response(
            {"error": "Advisor not found in your organization."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if AdvisorAssignments.objects.filter(placement_id=placement_id).exists():
        return Response(
            {"error": "This placement already has an advisor assigned."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    assignment = AdvisorAssignments.objects.create(
        placement=placement,
        advisor=advisor,
        assigned_at=timezone.now(),
    )

    return Response(
        {
            "message": "Advisor assigned successfully.",
            "assignment_id": assignment.assignment_id,
            "placement_id": placement.placement_id,
            "advisor_id": advisor.advisor_id,
            "advisor_name": (
                advisor.user.first_name + " " + advisor.user.last_name
            ),
            "organization_id": organization_id,
            "assigned_at": assignment.assigned_at,
        },
        status=status.HTTP_201_CREATED,
    )

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def company_advisor_assignments(request):
    try:
        company_admin = OrganizationAdmins.objects.get(
            user_id=request.user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )

    assignments = AdvisorAssignments.objects.select_related(
        "advisor__user",
        "placement__offer__application__applicant__user",
        "placement__offer__application__internship",
    ).filter(
        placement__offer__application__internship__organization_id=
        company_admin.organization_id
    )

    data = []

    for assignment in assignments:
        placement = assignment.placement
        application = placement.offer.application
        applicant = application.applicant
        internship = application.internship
        advisor = assignment.advisor

        data.append({
            "assignment_id": assignment.assignment_id,
            "placement_id": placement.placement_id,
            "placement_status": placement.status,
            "candidate_name": (
                applicant.user.first_name + " " +
                applicant.user.last_name
            ),
            "internship_title": internship.title,
            "advisor_id": advisor.advisor_id,
            "advisor_name": (
                advisor.user.first_name + " " +
                advisor.user.last_name
            ),
            "assigned_at": assignment.assigned_at,
        })

    return Response({
        "count": len(data),
        "assignments": data,
    })

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def record_attendance(request):
    serializer = AttendanceRecordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    placement_id = serializer.validated_data["placement_id"]

    try:
        advisor = CompanyAdvisors.objects.get(
            user_id=request.user.user_id
        )
    except CompanyAdvisors.DoesNotExist:
        return Response(
            {"error": "You are not registered as a Company Advisor."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        assignment = AdvisorAssignments.objects.select_related(
            "placement"
        ).get(
            placement_id=placement_id,
            advisor=advisor,
        )
    except AdvisorAssignments.DoesNotExist:
        return Response(
            {"error": "You are not assigned to this placement."},
            status=status.HTTP_403_FORBIDDEN,
        )

    placement = assignment.placement

    if placement.status not in ["scheduled", "active"]:
        return Response(
            {"error": "Attendance cannot be recorded for this placement."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    attendance_date = serializer.validated_data["attendance_date"]

    if AttendanceRecords.objects.filter(
        placement_id=placement_id,
        attendance_date=attendance_date,
    ).exists():
        return Response(
            {"error": "Attendance has already been recorded for this date."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    attendance = AttendanceRecords.objects.create(
        placement=placement,
        recorded_by=request.user,
        attendance_date=attendance_date,
        status=serializer.validated_data["status"],
        remarks=serializer.validated_data.get("remarks"),
        created_at=timezone.now(),
    )
    create_audit_log(
        user=request.user,
        action="attendance_recorded",
        entity_type="attendance",
        entity_id=attendance.attendance_id,
        details=(
            f"Advisor recorded attendance for placement "
            f"{placement_id} on {attendance_date}: "
            f"{attendance.status}."
        ),
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response(
        {
            "message": "Attendance recorded successfully.",
            "attendance_id": attendance.attendance_id,
            "placement_id": placement_id,
            "attendance_date": attendance.attendance_date,
            "status": attendance.status,
            "recorded_by": request.user.user_id,
        },
        status=status.HTTP_201_CREATED,
    )

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def advisor_attendance_history(request):
    try:
        advisor = CompanyAdvisors.objects.get(
            user_id=request.user.user_id
        )
    except CompanyAdvisors.DoesNotExist:
        return Response(
            {"error": "You are not registered as a Company Advisor."},
            status=status.HTTP_403_FORBIDDEN,
        )

    attendance_records = AttendanceRecords.objects.select_related(
        "placement",
        "recorded_by",
        "placement__offer__application__applicant__user",
        "placement__offer__application__internship",
    ).filter(
        placement__advisorassignments__advisor=advisor
    ).order_by("-attendance_date")

    data = []

    for record in attendance_records:
        application = record.placement.offer.application
        applicant = application.applicant
        internship = application.internship

        data.append({
            "attendance_id": record.attendance_id,
            "placement_id": record.placement_id,
            "candidate_name": (
                applicant.user.first_name + " " +
                applicant.user.last_name
            ),
            "internship_title": internship.title,
            "attendance_date": record.attendance_date,
            "status": record.status,
            "remarks": record.remarks,
            "recorded_by": record.recorded_by_id,
        })

    return Response({
        "count": len(data),
        "attendance_records": data,
    })

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def record_progress(request):
    serializer = ProgressRecordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    placement_id = serializer.validated_data["placement_id"]

    try:
        advisor = CompanyAdvisors.objects.get(
            user_id=request.user.user_id
        )
    except CompanyAdvisors.DoesNotExist:
        return Response(
            {"error": "You are not registered as a Company Advisor."},
            status=status.HTTP_403_FORBIDDEN,
        )

    try:
        assignment = AdvisorAssignments.objects.get(
            placement_id=placement_id,
            advisor=advisor,
        )
    except AdvisorAssignments.DoesNotExist:
        return Response(
            {"error": "You are not assigned to this placement."},
            status=status.HTTP_403_FORBIDDEN,
        )

    placement = assignment.placement

    if placement.status not in ["scheduled", "active"]:
        return Response(
            {"error": "Progress cannot be recorded for this placement."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    progress = ProgressRecords.objects.create(
        placement=placement,
        recorded_by=request.user,
        progress_date=serializer.validated_data["progress_date"],
        progress_description=serializer.validated_data["progress_description"],
        challenges=serializer.validated_data.get("challenges"),
        achievements=serializer.validated_data.get("achievements"),
        created_at=timezone.now(),
    )

    create_audit_log(
        user=request.user,
        action="progress_recorded",
        entity_type="progress",
        entity_id=progress.progress_id,
        details=(
            f"Advisor recorded progress for placement {placement_id} "
            f"on {progress.progress_date}."
        ),
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response(
        {
            "message": "Progress recorded successfully.",
            "progress_id": progress.progress_id,
            "placement_id": placement_id,
            "progress_date": progress.progress_date,
            "progress_description": progress.progress_description,
            "challenges": progress.challenges,
            "achievements": progress.achievements,
            "recorded_by": request.user.user_id,
        },
        status=status.HTTP_201_CREATED,
    )

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def advisor_progress_history(request):
    try:
        advisor = CompanyAdvisors.objects.get(
            user_id=request.user.user_id
        )
    except CompanyAdvisors.DoesNotExist:
        return Response(
            {"error": "You are not registered as a Company Advisor."},
            status=status.HTTP_403_FORBIDDEN,
        )

    progress_records = ProgressRecords.objects.filter(
        placement__advisorassignments__advisor=advisor
    ).select_related(
        "placement",
        "recorded_by",
        "placement__offer__application__applicant__user",
        "placement__offer__application__internship",
    ).order_by("-progress_date", "-created_at")

    data = []

    for record in progress_records:
        application = record.placement.offer.application
        applicant = application.applicant

        data.append({
            "progress_id": record.progress_id,
            "placement_id": record.placement_id,
            "candidate_name": (
                applicant.user.first_name + " " +
                applicant.user.last_name
            ),
            "internship_title": application.internship.title,
            "progress_date": record.progress_date,
            "progress_description": record.progress_description,
            "challenges": record.challenges,
            "achievements": record.achievements,
            "recorded_by": record.recorded_by_id,
        })

    return Response({
        "count": len(data),
        "progress_records": data,
    })

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_evaluation(request):
    serializer = EvaluationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    placement_id = serializer.validated_data["placement_id"]
    evaluation_type = serializer.validated_data["evaluation_type"]

    try:
        placement = Placements.objects.get(
            placement_id=placement_id
        )
    except Placements.DoesNotExist:
        return Response(
            {"error": "Placement not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    try:
        evaluator = Users.objects.get(
            user_id=request.user.user_id
        )
    except Users.DoesNotExist:
        return Response(
            {"error": "Evaluator not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if evaluation_type == "advisor":
        try:
            advisor = CompanyAdvisors.objects.get(
                user_id=request.user.user_id
            )
        except CompanyAdvisors.DoesNotExist:
            return Response(
                {"error": "Only registered Company Advisors can submit advisor evaluations."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not AdvisorAssignments.objects.filter(
            placement=placement,
            advisor=advisor,
        ).exists():
            return Response(
                {"error": "You are not assigned to this placement."},
                status=status.HTTP_403_FORBIDDEN,
            )

    else:
        try:
            UniversityCoordinators.objects.get(
                user_id=request.user.user_id
            )
        except UniversityCoordinators.DoesNotExist:
            return Response(
                {"error": "Only registered University Coordinators can submit academic final evaluations."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if placement.status != "completed":
            return Response(
                {"error": "Academic final evaluations are only allowed for completed placements."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    evaluation = Evaluations.objects.create(
        placement=placement,
        evaluator=evaluator,
        evaluation_type=evaluation_type,
        score=serializer.validated_data.get("score"),
        feedback=serializer.validated_data.get("feedback"),
        evaluation_date=serializer.validated_data["evaluation_date"],
        created_at=timezone.now(),
    )

    create_audit_log(
        user=request.user,
        action="evaluation_created",
        entity_type="evaluation",
        entity_id=evaluation.evaluation_id,
        details=(
            f"{evaluation_type.capitalize()} evaluation created "
            f"for placement {placement_id}."
        ),
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response(
        {
            "message": "Evaluation recorded successfully.",
            "evaluation_id": evaluation.evaluation_id,
            "placement_id": placement_id,
            "evaluator_id": evaluator.user_id,
            "evaluation_type": evaluation.evaluation_type,
            "score": evaluation.score,
            "feedback": evaluation.feedback,
            "evaluation_date": evaluation.evaluation_date,
        },
        status=status.HTTP_201_CREATED,
    )
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def advisor_evaluation_history(request):
    try:
        advisor = CompanyAdvisors.objects.get(
            user_id=request.user.user_id
        )
    except CompanyAdvisors.DoesNotExist:
        return Response(
            {"error": "You are not registered as a Company Advisor."},
            status=status.HTTP_403_FORBIDDEN,
        )

    evaluations = Evaluations.objects.filter(
        placement__advisorassignments__advisor=advisor
    ).select_related(
        "placement",
        "evaluator",
        "placement__offer__application__applicant__user",
        "placement__offer__application__internship",
    ).order_by("-evaluation_date", "-created_at")

    data = []

    for evaluation in evaluations:
        application = evaluation.placement.offer.application
        applicant = application.applicant

        data.append({
            "evaluation_id": evaluation.evaluation_id,
            "placement_id": evaluation.placement_id,
            "candidate_name": (
                applicant.user.first_name + " " +
                applicant.user.last_name
            ),
            "internship_title": application.internship.title,
            "evaluator_id": evaluation.evaluator_id,
            "evaluation_type": evaluation.evaluation_type,
            "score": evaluation.score,
            "feedback": evaluation.feedback,
            "evaluation_date": evaluation.evaluation_date,
        })

    return Response({
        "count": len(data),
        "evaluations": data,
    })

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_certificate(request):
    serializer = CertificateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    user_id = request.user.user_id

    # Check user authorization
    is_platform_admin = (
        request.user.role is not None
        and request.user.role.role_name == "Platform Admin"
    )

    organization_admin = None

    if not is_platform_admin:
        try:
            organization_admin = OrganizationAdmins.objects.get(
                user_id=user_id
            )
        except OrganizationAdmins.DoesNotExist:
            return Response(
                {
                    "error": (
                        "Only Company Admins or Platform Admins "
                        "can issue certificates."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

    placement_id = serializer.validated_data["placement_id"]

    try:
        placement = Placements.objects.select_related(
            "offer__application__internship"
        ).get(placement_id=placement_id)
    except Placements.DoesNotExist:
        return Response(
            {"error": "Placement not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if placement.status != "completed":
        return Response(
            {
                "error": (
                    "Certificates can only be issued "
                    "for completed placements."
                )
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    if organization_admin:
        if (
            placement.offer.application.internship.organization_id
            != organization_admin.organization_id
        ):
            return Response(
                {
                    "error": (
                        "You can only issue certificates "
                        "for your organization."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

    if Certificates.objects.filter(placement=placement).exists():
        return Response(
            {"error": "A certificate already exists for this placement."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    certificate_number = serializer.validated_data["certificate_number"]

    if Certificates.objects.filter(
        certificate_number=certificate_number
    ).exists():
        return Response(
            {"error": "Certificate number already exists."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    uploaded_file = serializer.validated_data["certificate_file"]

    if not uploaded_file.name.lower().endswith(".pdf"):
        return Response(
            {"error": "Only PDF certificate files are allowed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if uploaded_file.size > 5 * 1024 * 1024:
        return Response(
            {"error": "Certificate file must not exceed 5 MB."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    safe_filename = f"{uuid.uuid4().hex}.pdf"

    file_path = default_storage.save(
        f"certificates/{safe_filename}",
        uploaded_file,
    )

    try:
        certificate = Certificates.objects.create(
            placement=placement,
            issued_by=request.user,
            certificate_number=certificate_number,
            certificate_file=file_path,
            issue_date=serializer.validated_data["issue_date"],
        )
    except Exception:
        default_storage.delete(file_path)
        raise

    create_audit_log(
        user=request.user,
        action="certificate_issued",
        entity_type="certificate",
        entity_id=certificate.certificate_id,
        details=(
            f"Certificate '{certificate.certificate_number}' "
            f"issued for placement {placement.placement_id}."
        ),
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response(
        {
            "message": "Certificate issued successfully.",
            "certificate_id": certificate.certificate_id,
            "placement_id": placement.placement_id,
            "certificate_number": certificate.certificate_number,
            "certificate_file": certificate.certificate_file,
            "issue_date": certificate.issue_date,
        },
        status=status.HTTP_201_CREATED,
    )

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def notification_list(request):
    notifications = Notifications.objects.filter(
        user_id=request.user.user_id
    ).order_by("-created_at")

    serializer = NotificationSerializer(
        notifications,
        many=True
    )

    return Response({
        "count": notifications.count(),
        "notifications": serializer.data,
    }, status=status.HTTP_200_OK)
def create_audit_log(
    user,
    action,
    entity_type=None,
    entity_id=None,
    details=None,
    ip_address=None,
):
    AuditLogs.objects.create(
        user=user,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
        ip_address=ip_address,
        created_at=timezone.now(),
    )

def create_user_notification(user, title, message, notification_type=None):
    return Notifications.objects.create(
        user=user,
        title=title,
        message=message,
        notification_type=notification_type,
        is_read=False,
        created_at=timezone.now(),
    )

@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def mark_notification_read(request, notification_id):
    notification = Notifications.objects.filter(
        notification_id=notification_id,
        user_id=request.user.user_id,
    ).first()

    if notification is None:
        return Response(
            {"error": "Notification not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    notification.is_read = True
    notification.save(update_fields=["is_read"])

    return Response(
        {
            "message": "Notification marked as read.",
            "notification_id": notification.notification_id,
            "is_read": notification.is_read,
        },
        status=status.HTTP_200_OK,
    )

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def platform_organization_list(request):
    # Only Platform Admins can view all organizations
    if request.user.role_id != 5:
        return Response(
            {"error": "Only Platform Admins can access this endpoint."},
            status=status.HTTP_403_FORBIDDEN,
        )

    organizations = Organizations.objects.all().order_by(
        "-created_at"
    )

    data = []

    for organization in organizations:
        data.append({
            "organization_id": organization.organization_id,
            "organization_name": organization.organization_name,
            "email": organization.email,
            "phone": organization.phone,
            "approval_status": organization.approval_status,
            "created_at": organization.created_at,
        })

    return Response(
        {
            "count": len(data),
            "organizations": data,
        },
        status=status.HTTP_200_OK,
    )

@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def platform_organization_approval(request, organization_id):
    # Only Platform Admins can approve or reject organizations
    if request.user.role_id != 5:
        return Response(
            {"error": "Only Platform Admins can access this endpoint."},
            status=status.HTTP_403_FORBIDDEN,
        )

    approval_status = request.data.get("approval_status")

    # Validate the requested status
    if approval_status not in ["approved", "rejected"]:
        return Response(
            {"error": "Status must be 'approved' or 'rejected'."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        organization = Organizations.objects.get(
            organization_id=organization_id
        )
    except Organizations.DoesNotExist:
        return Response(
            {"error": "Organization not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    organization.approval_status = approval_status
    organization.save(update_fields=["approval_status"])

    create_audit_log(
        user=request.user,
        action=f"organization_{approval_status}",
        entity_type="organization",
        entity_id=organization.organization_id,
        details=f"Organization '{organization.organization_name}' was {approval_status}.",
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response(
        {
            "message": f"Organization {approval_status} successfully.",
            "organization_id": organization.organization_id,
            "organization_name": organization.organization_name,
            "approval_status": organization.approval_status,
        },
        status=status.HTTP_200_OK,
    )

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def platform_user_list(request):
    # Only Platform Admins can view all users
    if request.user.role_id != 5:
        return Response(
            {"error": "Only Platform Admins can access this endpoint."},
            status=status.HTTP_403_FORBIDDEN,
        )

    users = Users.objects.select_related("role").all().order_by("-created_at")

    data = []

    for user in users:
        data.append({
            "user_id": user.user_id,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "phone_number": user.phone_number,
            "role": user.role.role_name,
            "created_at": user.created_at,
        })

    return Response(
        {
            "count": len(data),
            "users": data,
        },
        status=status.HTTP_200_OK,
    )

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def platform_audit_logs(request):
    # Only Platform Admins can view audit logs
    if request.user.role_id != 5:
        return Response(
            {"error": "Only Platform Admins can access this endpoint."},
            status=status.HTTP_403_FORBIDDEN,
        )

    logs = AuditLogs.objects.select_related("user").order_by("-created_at")[:100]

    data = []

    for log in logs:
        data.append({
            "audit_id": log.audit_id,
            "user_id": log.user_id,
            "user_name": (
                f"{log.user.first_name} {log.user.last_name}"
                if log.user else None
            ),
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "details": log.details,
            "ip_address": log.ip_address,
            "created_at": log.created_at,
        })

    return Response({
        "count": len(data),
        "audit_logs": data,
    })

@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def complete_placement(request, placement_id):
    # Check authorization
    is_platform_admin = (
        request.user.role is not None
        and request.user.role.role_name == "Platform Admin"
    )

    company_admin = None

    if not is_platform_admin:
        if (
            request.user.role is None
            or request.user.role.role_name != "Company Admin"
        ):
            return Response(
                {"error": "Only Company Admins or Platform Admins can complete placements."},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            company_admin = OrganizationAdmins.objects.get(
                user_id=request.user.user_id
            )
        except OrganizationAdmins.DoesNotExist:
            return Response(
                {"error": "You are not assigned as a Company Admin."},
                status=status.HTTP_403_FORBIDDEN,
            )

    # Find placement
    try:
        placement = Placements.objects.select_related(
            "offer__application__internship"
        ).get(placement_id=placement_id)
    except Placements.DoesNotExist:
        return Response(
            {"error": "Placement not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    # Check company ownership
    if company_admin:
        organization_id = (
            placement.offer.application.internship.organization_id
        )

        if organization_id != company_admin.organization_id:
            return Response(
                {"error": "You can only complete placements belonging to your organization."},
                status=status.HTTP_403_FORBIDDEN,
            )

    # Only active placements can be completed
    if placement.status != "active":
        return Response(
            {"error": "Only active placements can be completed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Require actual end date
    end_date_value = request.data.get("actual_end_date")

    if not end_date_value:
        return Response(
            {"error": "actual_end_date is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        from datetime import date
        actual_end_date = date.fromisoformat(end_date_value)
    except (ValueError, TypeError):
        return Response(
            {"error": "Use a valid date in YYYY-MM-DD format."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if (
        placement.actual_start_date
        and actual_end_date < placement.actual_start_date
    ):
        return Response(
            {"error": "End date cannot be earlier than the start date."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Complete placement
    placement.status = "completed"
    placement.actual_end_date = actual_end_date
    placement.save(
        update_fields=["status", "actual_end_date"]
    )

    # Record audit log
    create_audit_log(
        user=request.user,
        action="placement_completed",
        entity_type="placement",
        entity_id=placement.placement_id,
        details=(
            f"Placement {placement.placement_id} completed "
            f"with end date {actual_end_date}."
        ),
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response(
        {
            "message": "Placement completed successfully.",
            "placement_id": placement.placement_id,
            "status": placement.status,
            "actual_end_date": placement.actual_end_date,
        },
        status=status.HTTP_200_OK,
    )

@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def activate_placement(request, placement_id):
    is_platform_admin = (
        request.user.role is not None
        and request.user.role.role_name == "Platform Admin"
    )

    company_admin = None

    if not is_platform_admin:
        if (
            request.user.role is None
            or request.user.role.role_name != "Company Admin"
        ):
            return Response(
                {
                    "error": (
                        "Only Company Admins or Platform Admins "
                        "can activate placements."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            company_admin = OrganizationAdmins.objects.get(
                user_id=request.user.user_id
            )
        except OrganizationAdmins.DoesNotExist:
            return Response(
                {"error": "You are not assigned as a Company Admin."},
                status=status.HTTP_403_FORBIDDEN,
            )

    try:
        placement = Placements.objects.select_related(
            "offer__application__internship"
        ).get(placement_id=placement_id)
    except Placements.DoesNotExist:
        return Response(
            {"error": "Placement not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if company_admin:
        organization_id = (
            placement.offer.application.internship.organization_id
        )

        if organization_id != company_admin.organization_id:
            return Response(
                {
                    "error": (
                        "You can only activate placements belonging "
                        "to your organization."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

    if placement.status != "scheduled":
        return Response(
            {"error": "Only scheduled placements can be activated."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    start_date_value = request.data.get("actual_start_date")

    if not start_date_value:
        return Response(
            {"error": "actual_start_date is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        from datetime import date
        actual_start_date = date.fromisoformat(start_date_value)
    except (ValueError, TypeError):
        return Response(
            {"error": "Use a valid date in YYYY-MM-DD format."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    placement.status = "active"
    placement.actual_start_date = actual_start_date
    placement.save(
        update_fields=["status", "actual_start_date"]
    )

    create_audit_log(
        user=request.user,
        action="placement_activated",
        entity_type="placement",
        entity_id=placement.placement_id,
        details=(
            f"Placement {placement.placement_id} activated "
            f"with start date {actual_start_date}."
        ),
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response(
        {
            "message": "Placement activated successfully.",
            "placement_id": placement.placement_id,
            "status": placement.status,
            "actual_start_date": placement.actual_start_date,
        },
        status=status.HTTP_200_OK,
    )