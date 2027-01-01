import os
import uuid
import base64

import mimetypes
from decimal import Decimal
from datetime import date, timedelta
from django.http import HttpResponse
from django.utils import timezone
from django.core.cache import cache
from django.core.mail import send_mail
from django.conf import settings
import secrets
import re
from django.core.files.storage import default_storage
from django.core.exceptions import ValidationError
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from .models import Internships
from .models import ApplicantSkills
from .models import InternshipSkills
from rest_framework.permissions import IsAuthenticated
from core.recommendation_engine import generate_recommendations



import bcrypt

from django.db import transaction
from django.db.models import Q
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
    InternshipReports,
    UniversityCoordinators,
    Certificates,
    OrganizationAdmins,
    Notifications,
    Organizations,
    AuditLogs,
    RecommendationThreads,
    RecommendationMessages,
    CandidateDocuments,
    
)
from rest_framework_simplejwt.tokens import RefreshToken
from .serializers import CandidateRegistrationSerializer, CandidateLoginSerializer
from .serializers import CandidateProfileUpdateSerializer
from .serializers import CandidateSkillsUpdateSerializer
from .serializers import (ApplicationStatusUpdateSerializer,   InternshipCreateSerializer,    InternshipUpdateSerializer,  
InternshipStatusUpdateSerializer,  StudentVerificationReviewSerializer, OfferCreateSerializer, OfferResponseSerializer,
AdvisorAssignmentCreateSerializer, AttendanceRecordSerializer , ProgressRecordSerializer, EvaluationSerializer, CertificateSerializer, NotificationSerializer,
OrganizationRegistrationSerializer)



from django.db.models import Q

def phone_number_in_use(value, exclude_user_id=None):
    digits = re.sub(r'\D', '', value or '')
    if not digits:
        return False
    users = Users.objects.exclude(phone_number__isnull=True).exclude(phone_number='')
    organizations = Organizations.objects.exclude(phone__isnull=True).exclude(phone='')
    if exclude_user_id:
        users = users.exclude(user_id=exclude_user_id)
    return any(re.sub(r'\D', '', phone) == digits for phone in users.values_list('phone_number', flat=True)) or any(re.sub(r'\D', '', phone) == digits for phone in organizations.values_list('phone', flat=True))


def get_coordinator_university_q(university_name, prefix="", field="university"):
    """
    Returns a Q object that matches only students enrolled in the coordinator's university.
    Strictly isolates AAU coordinator to AAU students, Jimma to Jimma, etc.
    """
    target_field = f"{prefix}{field}" if prefix else field
    if not university_name or not university_name.strip():
        return Q(**{f"{target_field}__isnull": False, f"{target_field}__iexact": "__NONE__"})

    clean_lower = university_name.strip().lower()

    UNIVERSITY_CLUSTERS = [
        {"addis ababa university", "aau", "addis ababa univ", "addis ababa", "adiss abeba", "adis abeba", "addis abeba", "adiss ababa"},
        {"jimma university", "ju", "jimma univ", "jimma"},
        {"debre berhan university", "dbu", "debre berhan", "debre brihan", "debre birhan university", "debre brihan university", "debre birhan"},
        {"bahir dar university", "bdu", "bahir dar univ", "bahir dar"},
        {"hawassa university", "hu", "hawassa univ", "hawassa"},
        {"haramaya university", "haramaya univ", "haramaya"},
        {"adama science and technology university", "astu"},
        {"addis ababa science and technology university", "aastu"},
        {"university of gondar", "gondar university", "uog", "gondar"},
        {"mekelle university", "mu", "mekelle"},
        {"arba minch university", "amu", "arba minch"},
    ]

    matched_cluster = None
    for cluster in UNIVERSITY_CLUSTERS:
        if clean_lower in cluster or any(clean_lower == alias for alias in cluster):
            matched_cluster = cluster
            break

    if matched_cluster:
        q_expr = Q()
        for alias in matched_cluster:
            q_expr |= Q(**{f"{target_field}__iexact": alias})
        return q_expr
    return Q(**{f"{target_field}__iexact": university_name.strip()})


@api_view(['PUT', 'POST'])
@permission_classes([IsAuthenticated])
def update_candidate_skills(request):
    try:
        applicant = Applicants.objects.get(user_id=request.user.user_id)
    except Applicants.DoesNotExist:
        return Response(
            {'error': 'Candidate profile not found.'},
            status=status.HTTP_404_NOT_FOUND
        )

    skill_ids = request.data.get('skill_ids')
    skill_names = request.data.get('skills') or request.data.get('skill_names')

    selected_skills = []

    if skill_ids is not None:
        if not isinstance(skill_ids, list):
            return Response({'error': 'skill_ids must be a list.'}, status=status.HTTP_400_BAD_REQUEST)
        selected_skills = list(Skills.objects.filter(skill_id__in=skill_ids))
    elif skill_names is not None:
        if not isinstance(skill_names, list):
            return Response({'error': 'skills must be a list of skill names.'}, status=status.HTTP_400_BAD_REQUEST)
        for s in skill_names:
            name = (s.get('skill_name') or s.get('name')) if isinstance(s, dict) else str(s)
            name = name.strip()
            if name:
                skill_obj = Skills.objects.filter(skill_name__iexact=name).first()
                if not skill_obj:
                    skill_obj = Skills.objects.create(skill_name=name.title())
                if skill_obj not in selected_skills:
                    selected_skills.append(skill_obj)
    else:
        serializer = CandidateSkillsUpdateSerializer(data=request.data)
        if serializer.is_valid():
            selected_skills = list(Skills.objects.filter(skill_id__in=serializer.validated_data['skill_ids']))
        else:
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        ApplicantSkills.objects.filter(applicant=applicant).delete()
        ApplicantSkills.objects.bulk_create([
            ApplicantSkills(applicant=applicant, skill=skill)
            for skill in selected_skills
        ])

    # Re-calculate AI recommendations immediately so compatibility scores update live
    try:
        from core.recommendation_engine import generate_recommendations
        generate_recommendations(applicant.applicant_id)
    except Exception:
        pass

    return Response({
        'message': 'Candidate skills updated successfully.',
        'skills': [
            {'skill_id': skill.skill_id, 'skill_name': skill.skill_name}
            for skill in selected_skills
        ]
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def contact_form(request):
    name = (request.data.get('name') or '').strip()
    email = (request.data.get('email') or '').strip()
    subject = (request.data.get('subject') or '').strip()
    message = (request.data.get('message') or '').strip()

    if not name or not email or not subject or not message:
        return Response({'error': 'All fields are required.'}, status=status.HTTP_400_BAD_REQUEST)

    import re
    if not re.match(r"^[A-Za-z][A-Za-z\s'.,-]{1,}$", name):
        return Response({'error': 'Name must contain letters only.'}, status=status.HTTP_400_BAD_REQUEST)

    if not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email):
        return Response({'error': 'Please enter a valid email address.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        _send_reset_email.__func__ if hasattr(_send_reset_email, '__func__') else None
        full_subject = f"[InternConnect Contact] {subject}"
        full_message = (
            f"New contact form submission\n\n"
            f"Name: {name}\n"
            f"Email: {email}\n"
            f"Subject: {subject}\n\n"
            f"Message:\n{message}"
        )
        brevo_api_key = os.getenv('BREVO_API_KEY', '').strip()
        admin_email = 'dagimawitkelem129@gmail.com'
        if brevo_api_key:
            import json, urllib.request, urllib.error
            sender_email = (
                os.getenv('BREVO_SENDER_EMAIL', '').strip()
                or os.getenv('DEFAULT_FROM_EMAIL', '').strip()
                or admin_email
            )
            body = json.dumps({
                'sender': {'name': 'InternConnect Contact Form', 'email': sender_email},
                'to': [{'email': admin_email}],
                'replyTo': {'email': email, 'name': name},
                'subject': full_subject,
                'textContent': full_message,
            }).encode('utf-8')
            req = urllib.request.Request(
                'https://api.brevo.com/v3/smtp/email',
                data=body,
                headers={
                    'api-key': brevo_api_key,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                method='POST',
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                if not (200 <= resp.status < 300):
                    raise ValueError(f'Brevo returned HTTP {resp.status}')
        else:
            send_mail(full_subject, full_message, settings.DEFAULT_FROM_EMAIL, [admin_email], fail_silently=False)
    except Exception as exc:
        return Response({'error': f'Could not send message: {exc}'}, status=status.HTTP_502_BAD_GATEWAY)

    return Response({'message': 'Message sent successfully.'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([AllowAny])
def public_stats(request):
    from .models import Applicants, Organizations
    internship_count = Internships.objects.filter(status='published').count()
    candidate_count = Applicants.objects.count()
    company_count = Organizations.objects.filter(approval_status='approved').count()
    return Response({
        'internship_count': internship_count,
        'candidate_count': candidate_count,
        'company_count': company_count,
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
    include_closed = request.query_params.get('include_closed', '').lower() == 'true'
    internships = Internships.objects.select_related('organization').filter(
        organization__approval_status='approved'
    )
    if not include_closed:
        internships = internships.filter(status='published')
    internships = internships.order_by('-created_at')

    # If the request comes from an authenticated candidate, exclude
    # internships whose min_cgpa exceeds the candidate's CGPA so that
    # ineligible opportunities never appear on the dashboard.
    candidate_cgpa = None
    if request.user and request.user.is_authenticated:
        try:
            applicant = Applicants.objects.get(user_id=request.user.user_id)
            candidate_cgpa = applicant.cgpa
        except Applicants.DoesNotExist:
            pass

    if request.user and request.user.is_authenticated:
        if candidate_cgpa is not None:
            # Keep internships that have no requirement OR whose requirement
            # is at or below the candidate's CGPA.
            internships = internships.filter(
                Q(min_cgpa__isnull=True) | Q(min_cgpa__lte=candidate_cgpa)
            )
        else:
            # Authenticated candidate has no CGPA on record — only show
            # internships that have no CGPA requirement.
            internships = internships.filter(min_cgpa__isnull=True)

    results = []
    for internship in internships:
        company_logo = None
        admin_assignment = OrganizationAdmins.objects.select_related("user").filter(
            organization_id=internship.organization_id
        ).first()
        if admin_assignment:
            company_logo = admin_assignment.user.profile_picture
        application_count = Applications.objects.filter(internship_id=internship.internship_id).count()
        results.append({
            'internship_id': internship.internship_id,
            'organization_name': internship.organization.organization_name if internship.organization else None,
            'organization': {
                'organization_name': internship.organization.organization_name if internship.organization else None,
                'logo': company_logo,
                'email': internship.organization.email if internship.organization else None,
                'phone': internship.organization.phone if internship.organization else None,
                'address': internship.organization.address if internship.organization else None,
                'website': internship.organization.website if internship.organization else None,
                'description': internship.organization.description if internship.organization else None,
            } if internship.organization else None,
            'title': internship.title,
            'description': internship.description,
            'requirements': internship.requirements,
            'location': internship.location,
            'internship_type': internship.internship_type,
            'application_deadline': internship.application_deadline,
            'start_date': internship.start_date,
            'end_date': internship.end_date,
            'available_positions': internship.available_positions,
            'status': internship.status,
            'accepts_non_academic': bool(internship.accepts_non_academic),
            'requires_recommendation_letter': bool(internship.requires_recommendation_letter),
            'requires_cv': bool(internship.requires_cv),
            'min_cgpa': str(internship.min_cgpa) if internship.min_cgpa is not None else None,
            'application_count': application_count,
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
    phone = (data.get('phone_number') or '').strip()
    if phone_number_in_use(phone):
        return Response({'phone_number': ['This phone number is already registered.']}, status=status.HTTP_400_BAD_REQUEST)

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
                phone_number=phone or None,
                created_at=now,
                updated_at=now,
            )

            applicant = Applicants.objects.create(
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

    if user.role.role_name == 'Company Admin':
        organization = Organizations.objects.filter(organizationadmins__user=user).first()
        if organization and organization.approval_status != 'approved':
            message = 'This organization was rejected.' if organization.approval_status == 'rejected' else 'Organization approval is still pending.'
            return Response({'error': message}, status=status.HTTP_403_FORBIDDEN)

    if user.role.role_name == 'University Coordinator':
        coordinator = UniversityCoordinators.objects.filter(user=user).first()
        if coordinator and coordinator.approval_status == 'pending':
            return Response({'error': 'Your coordinator account is pending Platform Admin approval. Please wait for approval before signing in.'}, status=status.HTTP_403_FORBIDDEN)
        if coordinator and coordinator.approval_status == 'rejected':
            return Response({'error': 'Your coordinator account has been rejected. Please contact the platform administrator.'}, status=status.HTTP_403_FORBIDDEN)

    refresh = RefreshToken()
    refresh['user_id'] = user.user_id
    refresh['role'] = user.role.role_name

    return Response({
        'message': 'Login successful.',
        'user_id': user.user_id,
        'email': user.email,
        'role': user.role.role_name,
        'must_change_password': bool(getattr(user, 'must_change_password', False)),
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }, status=status.HTTP_200_OK)

@api_view(['POST'])
@permission_classes([AllowAny])
def token_refresh(request):
    refresh_token = request.data.get('refresh')
    if not refresh_token:
        return Response({'error': 'Refresh token is required.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        refresh = RefreshToken(refresh_token)
        user_id = refresh.get('user_id')
        if not user_id:
            return Response({'error': 'Invalid refresh token.'}, status=status.HTTP_401_UNAUTHORIZED)
        user = Users.objects.select_related('role').filter(user_id=user_id).first()
        if not user:
            return Response({'error': 'User not found.'}, status=status.HTTP_401_UNAUTHORIZED)
        if user.role.role_name == 'Company Admin':
            organization = Organizations.objects.filter(organizationadmins__user=user).first()
            if organization and organization.approval_status == 'rejected':
                return Response({'error': 'This organization was rejected and access is disabled.'}, status=status.HTTP_403_FORBIDDEN)

        new_access = refresh.access_token
        new_access['user_id'] = user.user_id
        new_access['role'] = user.role.role_name
        return Response({
            'access': str(new_access),
        }, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({'error': 'Token refresh failed.', 'detail': str(e)}, status=status.HTTP_401_UNAUTHORIZED)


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
        'profile_picture': user.profile_picture,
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

    new_phone = (data.get('phone_number') or '').strip()
    if phone_number_in_use(new_phone, exclude_user_id=user.user_id):
        return Response({'phone_number': ['This phone number is already registered.']}, status=status.HTTP_400_BAD_REQUEST)

    user_fields = []
    if 'email' in data:
        new_email = data['email'].strip().lower()
        if Users.objects.filter(email__iexact=new_email).exclude(user_id=user.user_id).exists():
            return Response({'email': ['An account with this email already exists.']}, status=status.HTTP_400_BAD_REQUEST)
        user.email = new_email
        user_fields.append('email')
    for field in ['first_name', 'last_name']:
        if field in data:
            setattr(user, field, data[field].strip())
            user_fields.append(field)
    if 'phone_number' in data:
        user.phone_number = (data['phone_number'] or '').strip() or None
        user_fields.append('phone_number')

    applicant_fields = []
    for field in ['university', 'department', 'cgpa', 'graduation_year']:
        if field in data:
            value = data[field]
            if field in ['university', 'department']:
                value = (value or '').strip() or None
            setattr(applicant, field, value)
            applicant_fields.append(field)

    if user_fields:
        user.updated_at = timezone.now()
        user_fields.append('updated_at')
    with transaction.atomic():
        if user_fields:
            user.save(update_fields=user_fields)
        if applicant_fields:
            applicant.save(update_fields=applicant_fields)

    return Response({
        'message': 'Candidate profile updated successfully.',
        'user_id': user.user_id,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'email': user.email,
        'phone_number': user.phone_number,
        'profile_picture': user.profile_picture,
        'category': applicant.category.category_name,
        'university': applicant.university,
        'department': applicant.department,
        'cgpa': str(applicant.cgpa) if applicant.cgpa is not None else None,
        'graduation_year': applicant.graduation_year,
    })


_PROFILE_PICTURE_EXTS = {'.png', '.jpg', '.jpeg', '.webp', '.gif'}
_MAX_PROFILE_PICTURE_BYTES = 2 * 1024 * 1024


@api_view(['POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def candidate_profile_picture(request):
    user = request.user

    if request.method == 'DELETE':
        user.profile_picture = None
        user.updated_at = timezone.now()
        user.save(update_fields=['profile_picture', 'updated_at'])
        return Response({'profile_picture': None, 'message': 'Profile picture removed.'})

    uploaded_file = request.FILES.get('file')
    if not uploaded_file:
        return Response({'error': 'Please choose an image file.'}, status=status.HTTP_400_BAD_REQUEST)

    filename = os.path.basename((uploaded_file.name or 'avatar.png').strip())
    _, ext = os.path.splitext(filename.lower())
    if ext not in _PROFILE_PICTURE_EXTS:
        return Response(
            {'error': 'Unsupported image format. Allowed: PNG, JPG, JPEG, WEBP, GIF.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if uploaded_file.size > _MAX_PROFILE_PICTURE_BYTES:
        return Response({'error': 'Profile picture must not exceed 2 MB.'}, status=status.HTTP_400_BAD_REQUEST)

    raw = uploaded_file.read()
    mime = getattr(uploaded_file, 'content_type', None) or mimetypes.guess_type(filename)[0] or 'image/png'
    encoded = base64.b64encode(raw).decode('ascii')
    data_uri = f'data:{mime};base64,{encoded}'

    user.profile_picture = data_uri
    user.updated_at = timezone.now()
    user.save(update_fields=['profile_picture', 'updated_at'])
    return Response({
        'profile_picture': data_uri,
        'message': 'Profile picture updated successfully.',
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
        ],
        'available_skills': [
            {'skill_id': skill.skill_id, 'skill_name': skill.skill_name}
            for skill in Skills.objects.all().order_by('skill_name')
        ],
    })

def _get_candidate_requirements_status(applicant):
    has_skills = ApplicantSkills.objects.filter(applicant=applicant).exists()
    docs = list(CandidateDocuments.objects.filter(applicant=applicant))
    cv_doc = next((d for d in docs if d.document_type == 'cv'), None)
    rec_doc = next((d for d in docs if d.document_type == 'recommendation_letter'), None)
    chat_letter = RecommendationMessages.objects.filter(
        thread__applicant=applicant,
        is_recommendation_letter=True,
    ).order_by('-created_at').first()
    has_cv = cv_doc is not None
    has_rec_letter = (rec_doc is not None) or (chat_letter is not None)
    return {
        "has_skills": has_skills,
        "has_cv": has_cv,
        "has_recommendation_letter": has_rec_letter,
        "cv_doc": cv_doc,
        "rec_doc": rec_doc,
        "chat_letter": chat_letter,
    }


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def candidate_recommendations(request):
    try:
        applicant = Applicants.objects.get(user_id=request.user.user_id)
        req_status = _get_candidate_requirements_status(applicant)
        needs_skills = not req_status["has_skills"]
        needs_cv = not req_status["has_cv"]
        needs_rec = not req_status["has_recommendation_letter"]

        if needs_skills or needs_cv or needs_rec:
            return Response({
                "count": 0,
                "recommendations": [],
                "requirements_missing": True,
                "needs_skills": needs_skills,
                "needs_cv": needs_cv,
                "needs_recommendation_letter": needs_rec,
            })

        results = generate_recommendations(
            applicant_id=applicant.applicant_id
        )

        return Response({
            "count": len(results),
            "recommendations": results,
            "requirements_missing": False,
            "needs_skills": False,
            "needs_cv": False,
            "needs_recommendation_letter": False,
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

    rec_letter_msg = None
    cv_file_name = None
    cv_file_mime = None
    cv_file_data = None
    portfolio_url = (request.data.get("portfolio_url") or "").strip() or None
    preferred_start_date = None
    availability_duration = (request.data.get("availability_duration") or "").strip() or None
    contact_phone = (request.data.get("contact_phone") or "").strip() or None
    apply_mode = (request.data.get("apply_mode") or "").strip().lower()
    is_direct_apply = (
        apply_mode == "direct"
        or (applicant.category_id == 4 and apply_mode != "coordinator_approval")
    )

    if is_direct_apply:
        if applicant.category_id not in (1, 4):
            return Response(
                {"error": "Direct self-apply with recommendation letter is only for University Students."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not internship.accepts_non_academic:
            return Response(
                {"error": "This internship requires standard Coordinator Approval and does not accept direct self-applications."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if internship.min_cgpa is not None:
            if applicant.cgpa is None or Decimal(str(applicant.cgpa)) < internship.min_cgpa:
                return Response(
                    {"error": f"This internship requires a minimum CGPA of {internship.min_cgpa}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        letters_qs = RecommendationMessages.objects.filter(
            thread__applicant=applicant,
            is_recommendation_letter=True,
        ).order_by("-created_at")
        if not letters_qs.exists():
            return Response(
                {"error": "You must request and receive a Recommendation Letter from your University Coordinator via Chat before applying."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        letter_id_raw = request.data.get("recommendation_message_id")
        if letter_id_raw:
            try:
                rec_letter_msg = letters_qs.filter(message_id=int(letter_id_raw)).first()
            except (ValueError, TypeError):
                rec_letter_msg = None
            if not rec_letter_msg:
                return Response(
                    {"error": "Selected recommendation letter was not found for your account."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        elif internship.requires_recommendation_letter:
            rec_letter_msg = letters_qs.first()

        if internship.requires_recommendation_letter and not rec_letter_msg:
            return Response(
                {"error": "A coordinator-issued Recommendation Letter is required for this internship."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not (cover_letter or "").strip():
            return Response(
                {"error": "Please provide a motivation / cover letter."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pref_start_raw = (request.data.get("preferred_start_date") or "").strip()
        if not pref_start_raw:
            return Response(
                {"error": "Preferred start date is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            preferred_start_date = date.fromisoformat(pref_start_raw)
        except ValueError:
            return Response(
                {"error": "Preferred start date must be a valid YYYY-MM-DD date."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not availability_duration:
            return Response(
                {"error": "Availability duration is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(availability_duration) > 100:
            return Response(
                {"error": "Availability duration must be at most 100 characters."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not contact_phone or len(re.sub(r'\D', '', contact_phone)) < 9:
            return Response(
                {"error": "A valid contact phone number is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if portfolio_url and not (portfolio_url.startswith("http://") or portfolio_url.startswith("https://")):
            return Response(
                {"error": "Portfolio / LinkedIn URL must start with http:// or https://."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cv_upload = request.FILES.get("cv_file")
        if cv_upload:
            try:
                cv_file_name, cv_file_mime, cv_file_data = _read_validated_upload(cv_upload)
            except ValueError as exc:
                return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        else:
            saved_cv = CandidateDocuments.objects.filter(applicant=applicant, document_type='cv').first()
            if saved_cv and saved_cv.file_data:
                cv_file_name = saved_cv.file_name
                cv_file_mime = saved_cv.file_mime
                cv_file_data = bytes(saved_cv.file_data)
            elif internship.requires_cv:
                return Response(
                    {"error": "A CV / Resume upload is required for this internship."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
    else:
        saved_cv = CandidateDocuments.objects.filter(applicant=applicant, document_type='cv').first()
        if saved_cv and saved_cv.file_data:
            cv_file_name = saved_cv.file_name
            cv_file_mime = saved_cv.file_mime
            cv_file_data = bytes(saved_cv.file_data)

    coordinator_review = (applicant.category_id == 1) and (not is_direct_apply)
    coordinator = None
    if coordinator_review:
        university = (applicant.university or '').strip()
        if university:
            q_univ = get_coordinator_university_q(university, field="university_name")
            coordinator = UniversityCoordinators.objects.filter(
                q_univ,
                department__iexact=(applicant.department or '').strip(),
            ).select_related('user').first()
        # Keep the application pending even when the university has not
        # registered a coordinator yet. Registration will surface the queue.
    application = Applications.objects.create(
        applicant=applicant,
        internship=internship,
        cover_letter=cover_letter,
        status="coordinator_pending" if coordinator_review else "pending",
        applied_at=now,
        updated_at=now,
        recommendation_message=rec_letter_msg,
        cv_file_name=cv_file_name,
        cv_file_mime=cv_file_mime,
        cv_file_data=cv_file_data,
        portfolio_url=portfolio_url,
        preferred_start_date=preferred_start_date,
        availability_duration=availability_duration,
        contact_phone=contact_phone,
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

    # University applications stay private until the coordinator approves them.
    organization_admins = OrganizationAdmins.objects.filter(
        organization_id=internship.organization_id
    ).select_related("user")

    if not coordinator_review:
        for organization_admin in organization_admins:
            create_user_notification(user=organization_admin.user, title="New Internship Application", message=f"A candidate has applied for '{internship.title}'.", notification_type="application")
    elif coordinator:
        create_user_notification(user=coordinator.user, title="Internship Application Approval Needed", message=f"{applicant.user.first_name} {applicant.user.last_name} applied for {internship.title} at {internship.organization.organization_name}.", notification_type="application_approval")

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
    ).select_related("internship", "internship__organization", "recommendation_message").order_by("-applied_at")

    offers_by_app = {o.application_id: o for o in Offers.objects.filter(application__in=applications)}

    results = []

    for application in applications:
        offer = offers_by_app.get(application.application_id)
        offer_data = None
        if offer:
            offer_data = {
                "offer_id": offer.offer_id,
                "status": offer.status,
                "offer_date": str(offer.offer_date) if offer.offer_date else None,
                "response_deadline": str(offer.response_deadline) if offer.response_deadline else None,
                "created_at": offer.created_at,
                "responded_at": offer.responded_at,
            }

        results.append({
            "application_id": application.application_id,
            "internship_id": application.internship.internship_id,
            "internship_title": application.internship.title,
            "organization_name": application.internship.organization.organization_name if application.internship and application.internship.organization else "Organization",
            "internship": {
                "internship_id": application.internship.internship_id,
                "title": application.internship.title,
                "organization": {
                    "organization_name": application.internship.organization.organization_name if application.internship and application.internship.organization else "Organization"
                }
            },
            "status": application.status,
            "cover_letter": application.cover_letter,
            "recommendation_message_id": application.recommendation_message_id,
            "recommendation_letter_name": application.recommendation_message.attachment_name if application.recommendation_message else None,
            "has_cv": bool(application.cv_file_data),
            "cv_file_name": application.cv_file_name,
            "portfolio_url": application.portfolio_url,
            "preferred_start_date": str(application.preferred_start_date) if application.preferred_start_date else None,
            "availability_duration": application.availability_duration,
            "contact_phone": application.contact_phone,
            "applied_at": application.applied_at,
            "updated_at": application.updated_at,
            "offer": offer_data,
        })

    return Response({
        "count": len(results),
        "applications": results,
    })

def get_company_admin_and_org(user):
    try:
        company_admin = OrganizationAdmins.objects.select_related("organization").get(
            user_id=user.user_id
        )
    except OrganizationAdmins.DoesNotExist:
        return None, Response(
            {"error": "You are not assigned as a Company Admin."},
            status=status.HTTP_403_FORBIDDEN,
        )
    if company_admin.organization.approval_status == 'rejected':
        return None, Response(
            {
                "error": "This organization has been rejected by the platform administrator. Access to the employer dashboard and company features is disabled.",
                "approval_status": "rejected",
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    if company_admin.organization.approval_status != 'approved':
        return None, Response(
            {
                "error": "Organization account approval is pending.",
                "approval_status": company_admin.organization.approval_status,
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    return company_admin, None


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def company_applications(request):
    company_admin, err_response = get_company_admin_and_org(request.user)
    if err_response:
        return err_response

    # Get applications only for this organization's internships.
    applications = Applications.objects.filter(
        internship__organization=company_admin.organization
    ).exclude(
        status__in=['coordinator_pending', 'coordinator_rejected']
    ).select_related(
        "applicant__user",
        "applicant__category",
        "internship",
        "recommendation_message",
    ).order_by("-applied_at")

    results = []

    for application in applications:
        applicant = application.applicant
        candidate = applicant.user
        profile_rec_doc = CandidateDocuments.objects.filter(
            applicant=applicant, document_type='recommendation_letter'
        ).first()
        profile_cv_doc = CandidateDocuments.objects.filter(
            applicant=applicant, document_type='cv'
        ).first()
        # Degree certificate — only for non-university-student categories (Graduate Intern etc.)
        is_graduate_intern = applicant.category_id not in (1, 4)
        degree_cert_doc = None
        if is_graduate_intern:
            degree_cert_doc = CandidateDocuments.objects.filter(
                applicant=applicant, document_type='degree_certificate'
            ).first()

        results.append({
            "application_id": application.application_id,
            "candidate_id": applicant.applicant_id,
            "candidate_name": (
                f"{candidate.first_name} {candidate.last_name}"
            ),
            "candidate_email": candidate.email,
            "internship_id": application.internship.internship_id,
            "internship_title": application.internship.title,
            "internship": {
                "internship_id": application.internship.internship_id,
                "title": application.internship.title,
            },
            "applicant": {
                "applicant_id": applicant.applicant_id,
                "category_id": applicant.category_id,
                "category": applicant.category.category_name if applicant.category else None,
                "university": applicant.university,
                "department": applicant.department,
                "cgpa": str(applicant.cgpa) if applicant.cgpa is not None else None,
                "graduation_year": applicant.graduation_year,
                "user": {
                    "user_id": candidate.user_id,
                    "first_name": candidate.first_name,
                    "last_name": candidate.last_name,
                    "email": candidate.email,
                    "phone_number": candidate.phone_number,
                },
            },
            "status": application.status,
            "cover_letter": application.cover_letter,
            "recommendation_message_id": application.recommendation_message_id,
            "recommendation_letter_name": application.recommendation_message.attachment_name if application.recommendation_message else None,
            "profile_rec_document_id": profile_rec_doc.document_id if profile_rec_doc else None,
            "profile_rec_document_name": profile_rec_doc.file_name if profile_rec_doc else None,
            "has_cv": bool(application.cv_file_data or (profile_cv_doc and profile_cv_doc.file_data)),
            "cv_file_name": application.cv_file_name or (profile_cv_doc.file_name if profile_cv_doc else None),
            "portfolio_url": application.portfolio_url,
            "preferred_start_date": str(application.preferred_start_date) if application.preferred_start_date else None,
            "availability_duration": application.availability_duration,
            "contact_phone": application.contact_phone,
            "applied_at": application.applied_at,
            "is_graduate_intern": is_graduate_intern,
            "has_degree_certificate": bool(degree_cert_doc),
            "degree_certificate_document_id": degree_cert_doc.document_id if degree_cert_doc else None,
            "degree_certificate_file_name": degree_cert_doc.file_name if degree_cert_doc else None,
        })

    return Response({
        "count": len(results),
        "applications": results,
    })

@api_view(["PATCH", "POST"])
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
    company_admin, err_response = get_company_admin_and_org(request.user)
    if err_response:
        return err_response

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


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def company_profile(request):
    company_admin, err_response = get_company_admin_and_org(request.user)
    if err_response:
        return err_response

    organization = company_admin.organization

    if request.method == "PATCH":
        # TIN uniqueness check
        new_tin = request.data.get('tin_number', '').strip()
        if new_tin and new_tin != (organization.tin_number or '').strip():
            if Organizations.objects.filter(tin_number=new_tin).exclude(organization_id=organization.organization_id).exists():
                return Response({"tin_number": "This TIN number is already registered by another company."}, status=status.HTTP_400_BAD_REQUEST)

        allowed = ['organization_name', 'email', 'phone', 'website', 'state', 'city', 'description', 'tin_number', 'address']
        for field in allowed:
            if field in request.data:
                setattr(organization, field, request.data[field])
        organization.save()

    return Response({
        "organization_id": organization.organization_id,
        "organization_name": organization.organization_name,
        "email": organization.email,
        "phone": organization.phone,
        "address": organization.address,
        "state": organization.state,
        "city": organization.city,
        "tin_number": organization.tin_number,
        "website": organization.website,
        "description": organization.description,
        "logo": request.user.profile_picture,
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def company_internships(request):
    company_admin, err_response = get_company_admin_and_org(request.user)
    if err_response:
        return err_response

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
            "accepts_non_academic": bool(internship.accepts_non_academic),
            "requires_recommendation_letter": bool(internship.requires_recommendation_letter),
            "requires_cv": bool(internship.requires_cv),
            "min_cgpa": str(internship.min_cgpa) if internship.min_cgpa is not None else None,
            "created_at": internship.created_at,
        })

    return Response({
        "count": len(results),
        "internships": results,
    })

@api_view(["PATCH", "POST"])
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


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def delete_internship(request, internship_id):
    try:
        company_admin = OrganizationAdmins.objects.get(user_id=request.user.user_id)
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

    if Applications.objects.filter(internship=internship).exists():
        return Response(
            {"error": "This opportunity cannot be deleted because candidates have applied."},
            status=status.HTTP_409_CONFLICT,
        )

    internship.delete()
    return Response({"message": "Internship deleted successfully."})


@api_view(["PATCH", "POST"])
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
    from .models import UniversityCoordinators

    try:
        coordinator = UniversityCoordinators.objects.select_related('user').get(
            user_id=request.user.user_id
        )
    except UniversityCoordinators.DoesNotExist:
        return Response(
            {"error": "You are not assigned as a University Coordinator."},
            status=status.HTTP_403_FORBIDDEN,
        )

    q_univ = get_coordinator_university_q(coordinator.university_name)
    pending_applicant_ids = Applications.objects.filter(
        status='coordinator_pending',
        applicant__category_id=1,
    ).filter(
        applicant__department__iexact=coordinator.department
    ).filter(
        applicant__university__isnull=False
    ).values_list('applicant_id', flat=True).distinct()

    students = Applicants.objects.select_related('user').filter(
        applicant_id__in=pending_applicant_ids,
        category_id=1,
        university__isnull=False,
        department__iexact=coordinator.department,
    ).exclude(university__exact='').filter(q_univ)

    seen_students = {student.applicant_id: {
        'applicant_id': student.applicant_id,
        'first_name': student.user.first_name,
        'last_name': student.user.last_name,
        'email': student.user.email,
        'phone_number': student.user.phone_number,
        'university': student.university,
        'department': student.department,
        'cgpa': student.cgpa,
        'graduation_year': student.graduation_year,
        'status': 'pending',
        'remarks': '',
        'applications': [],
    } for student in students}

    applications = Applications.objects.filter(
        applicant_id__in=seen_students,
        status='coordinator_pending',
    ).select_related('applicant__user', 'internship__organization').order_by('-applied_at')

    for app in applications:
        student = app.applicant
        row = seen_students[student.applicant_id]
        advisor_assignment = AdvisorAssignments.objects.select_related('advisor__user', 'placement').filter(
            placement__offer__application=app
        ).first()

        advisor_name = f"{advisor_assignment.advisor.user.first_name} {advisor_assignment.advisor.user.last_name}" if advisor_assignment else None
        advisor_email = advisor_assignment.advisor.user.email if advisor_assignment else None
        advisor_phone = advisor_assignment.advisor.user.phone_number if advisor_assignment else None

        placement = advisor_assignment.placement if advisor_assignment else Placements.objects.filter(offer__application=app).first()
        attendance_records = []
        progress_records = []
        evaluation_records = []

        if placement:
            for att in AttendanceRecords.objects.filter(placement=placement).order_by('-attendance_date'):
                attendance_records.append({
                    'attendance_id': att.attendance_id,
                    'date': str(att.attendance_date),
                    'status': att.status,
                    'remarks': att.remarks or '',
                })
            for prog in ProgressRecords.objects.filter(placement=placement).order_by('-progress_date'):
                progress_records.append({
                    'progress_id': prog.progress_id,
                    'date': str(prog.progress_date),
                    'description': prog.progress_description,
                    'challenges': prog.challenges or '',
                    'achievements': prog.achievements or '',
                })
            for ev in Evaluations.objects.filter(placement=placement).order_by('-evaluation_date'):
                evaluation_records.append({
                    'evaluation_id': ev.evaluation_id,
                    'date': str(ev.evaluation_date),
                    'type': ev.evaluation_type,
                    'score': float(ev.score) if ev.score is not None else None,
                    'feedback': ev.feedback or '',
                })

        # Gather recommendation letter from both sources for coordinator view
        rec_msg = app.recommendation_message  # chat-issued letter
        rec_doc = CandidateDocuments.objects.filter(
            applicant=app.applicant, document_type='recommendation_letter'
        ).first()  # self-uploaded letter

        row['applications'].append({
            'application_id': app.application_id,
            'internship_id': app.internship.internship_id,
            'internship_title': app.internship.title,
            'internship_type': getattr(app.internship, 'internship_type', 'on-site'),
            'internship_description': app.internship.description,
            'requirements': app.internship.requirements,
            'location': app.internship.location,
            'application_deadline': str(app.internship.application_deadline) if app.internship.application_deadline else None,
            'start_date': str(app.internship.start_date) if app.internship.start_date else None,
            'end_date': str(app.internship.end_date) if app.internship.end_date else None,
            'available_positions': app.internship.available_positions,
            'min_cgpa': str(app.internship.min_cgpa) if app.internship.min_cgpa is not None else None,
            'company_name': app.internship.organization.organization_name,
            'company_email': app.internship.organization.email,
            'company_phone': app.internship.organization.phone,
            'company_address': app.internship.organization.address,
            'company_state': app.internship.organization.state,
            'company_city': app.internship.organization.city,
            'company_website': app.internship.organization.website,
            'company_description': app.internship.organization.description,
            'status': app.status,
            'applied_at': app.applied_at,
            'cover_letter': app.cover_letter,
            'has_cv': bool(app.cv_file_data),
            'cv_file_name': app.cv_file_name or None,
            'has_recommendation_letter': bool(rec_msg) or bool(rec_doc),
            'recommendation_file_name': (
                rec_msg.attachment_name if rec_msg else (rec_doc.file_name if rec_doc else None)
            ),
            'recommendation_message_id': app.recommendation_message_id,
            'recommendation_document_id': rec_doc.document_id if rec_doc else None,
            'placement_id': placement.placement_id if placement else None,
            'company_advisor': advisor_name,
            'company_advisor_email': advisor_email,
            'company_advisor_phone': advisor_phone,
            'advisor_attendance': attendance_records,
            'advisor_progress': progress_records,
            'advisor_evaluations': evaluation_records,
        })

    results = list(seen_students.values())
    coordinator_user = coordinator.user
    return Response({
        "count": len(results),
        "coordinator_university": coordinator.university_name,
        "coordinator_department": coordinator.department,
        "coordinator": {
            "name": f"{coordinator_user.first_name} {coordinator_user.last_name}".strip(),
            "email": coordinator_user.email,
            "phone_number": coordinator_user.phone_number,
            "staff_id": coordinator.staff_id,
            "university": coordinator.university_name,
            "department": coordinator.department,
        },
        "verifications": results,
        "students": results
    })


@api_view(["PATCH", "POST"])
@permission_classes([IsAuthenticated])
def review_student_verification(request, verification_id):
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

    today = timezone.localdate()
    application_id = serializer.validated_data["application_id"]
    response_deadline = serializer.validated_data.get("response_deadline")
    offered_on = serializer.validated_data.get("offer_date") or today
    interview_date = serializer.validated_data.get("interview_date")
    interview_time = (serializer.validated_data.get("interview_time") or "").strip()
    interview_location = (serializer.validated_data.get("interview_location") or "").strip()
    offer_message = (serializer.validated_data.get("offer_message") or "").strip()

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

    if response_deadline and response_deadline < today:
        return Response(
            {"error": "The response deadline cannot be in the past."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if offered_on and offered_on < today:
        return Response(
            {"error": "Offer date cannot be in the past."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if interview_date and interview_date < today:
        return Response(
            {"error": "Interview date cannot be in the past."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    offer = Offers.objects.create(
        application=application,
        offer_date=offered_on,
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
    interview_lines = []
    if interview_date:
        interview_lines.append(f"Interview date: {interview_date.strftime('%Y-%m-%d')}")
    if interview_time:
        interview_lines.append(f"Interview time: {interview_time}")
    if interview_location:
        interview_lines.append(f"Interview location: {interview_location}")

    offer_details = "\n".join([
        f"Opportunity: {application.internship.title}",
        f"Location: {application.internship.location or 'To be confirmed'}",
        f"Offer date: {offered_on.strftime('%Y-%m-%d')}",
        f"Response deadline: {response_deadline.strftime('%Y-%m-%d') if response_deadline else 'No deadline specified'}",
        *interview_lines,
        offer_message,
    ])

    create_user_notification(
        user=application.applicant.user,
        title="Internship Offer Received",
        message=offer_details,
        notification_type="offer",
    )

    try:
        _send_direct_email(
            f"Offer for {application.internship.title}",
            f"Hello {application.applicant.user.first_name},\n\n"
            f"You have received an offer.\n\n{offer_details}\n\n"
            "Please sign in to InternConnect to accept or decline the offer.",
            application.applicant.user.email,
        )
    except Exception:
        # The in-app notification remains the reliable source if email delivery is unavailable.
        pass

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

@api_view(["PATCH", "POST"])
@permission_classes([IsAuthenticated])
def respond_to_offer(request, offer_id):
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
    company_admin, err_response = get_company_admin_and_org(request.user)
    if err_response:
        return err_response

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
            "phone": advisor.user.phone_number,
            "specialization": advisor.specialization,
            "organization_id": advisor.organization_id,
        })

    return Response({
        "count": len(data),
        "advisors": data,
    })


def _send_direct_email(subject, message, recipient_email):
    brevo_api_key = os.getenv('BREVO_API_KEY', '').strip()
    if brevo_api_key:
        import json
        import urllib.request
        sender_email = (
            os.getenv('BREVO_SENDER_EMAIL', '').strip()
            or getattr(settings, 'DEFAULT_FROM_EMAIL', '').strip()
            or getattr(settings, 'EMAIL_HOST_USER', '').strip()
        )
        if not sender_email or sender_email == 'noreply@internconnect.local':
            raise ValueError('A verified Brevo sender email is required.')
        body = json.dumps({
            'sender': {'name': 'InternConnect', 'email': sender_email},
            'to': [{'email': recipient_email}],
            'subject': subject,
            'textContent': message,
        }).encode('utf-8')
        req = urllib.request.Request(
            'https://api.brevo.com/v3/smtp/email',
            data=body,
            headers={'api-key': brevo_api_key, 'Content-Type': 'application/json', 'Accept': 'application/json'},
            method='POST',
        )
        with urllib.request.urlopen(req, timeout=15) as response:
            if not (200 <= response.status < 300):
                raise ValueError(f'Brevo API returned HTTP {response.status}.')
        return
    send_mail(subject, message, settings.DEFAULT_FROM_EMAIL, [recipient_email], fail_silently=False)


def _send_advisor_credentials(email, first, last, password, organization_name):
    subject = 'Your InternConnect Company Advisor account'
    message = (
        f'Hello {first} {last},\n\n'
        f'Your Company Advisor account for {organization_name} has been created.\n'
        f'Email: {email}\n'
        f'Temporary password: {password}\n\n'
        'Please sign in and change your password immediately.'
    )
    brevo_api_key = os.getenv('BREVO_API_KEY', '').strip()
    if brevo_api_key:
        import json
        import urllib.request
        sender_email = (
            os.getenv('BREVO_SENDER_EMAIL', '').strip()
            or getattr(settings, 'DEFAULT_FROM_EMAIL', '').strip()
            or getattr(settings, 'EMAIL_HOST_USER', '').strip()
        )
        if not sender_email or sender_email == 'noreply@internconnect.local':
            raise ValueError('A verified Brevo sender email is required.')
        body = json.dumps({
            'sender': {'name': 'InternConnect', 'email': sender_email},
            'to': [{'email': email}],
            'subject': subject,
            'textContent': message,
        }).encode('utf-8')
        req = urllib.request.Request(
            'https://api.brevo.com/v3/smtp/email',
            data=body,
            headers={
                'api-key': brevo_api_key,
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
            method='POST',
        )
        with urllib.request.urlopen(req, timeout=15) as response:
            if not (200 <= response.status < 300):
                raise ValueError(f'Brevo API returned HTTP {response.status}.')
        return
    send_mail(subject, message, settings.DEFAULT_FROM_EMAIL, [email], fail_silently=False)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def company_advisor_register(request):
    admin, err_response = get_company_admin_and_org(request.user)
    if err_response:
        return err_response
    first = (request.data.get('first_name') or '').strip(); last = (request.data.get('last_name') or '').strip()
    email = (request.data.get('email') or '').strip().lower()
    phone = (request.data.get('phone_number') or '').strip()
    if not first or not last or not email:
        return Response({'error': 'First name, last name, and email are required.'}, status=status.HTTP_400_BAD_REQUEST)
    if Users.objects.filter(email__iexact=email).exists():
        return Response({'error': 'This email is already registered.'}, status=status.HTTP_400_BAD_REQUEST)
    if phone_number_in_use(phone):
        return Response({'error': 'This phone number is already registered.'}, status=status.HTTP_400_BAD_REQUEST)
    role = Roles.objects.filter(role_name='Company Advisor').first()
    if not role:
        return Response({'error': 'Company Advisor role is not configured.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    password = secrets.token_urlsafe(12)
    now = timezone.now()
    with transaction.atomic():
        user = Users.objects.create(role=role, first_name=first, last_name=last, email=email, password_hash=bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode(), phone_number=phone or None, created_at=now, updated_at=now)
        advisor = CompanyAdvisors.objects.create(user=user, organization=admin.organization, specialization=(request.data.get('specialization') or '').strip() or None, created_at=now)
    try:
        _send_advisor_credentials(
            email,
            first,
            last,
            password,
            admin.organization.organization_name,
        )
    except Exception as exc:
        return Response(
            {'error': f'Advisor was created, but the password email could not be sent: {exc}'},
            status=status.HTTP_502_BAD_GATEWAY,
        )
    return Response({'message': 'Company advisor registered and credentials sent by email.', 'advisor_id': advisor.advisor_id}, status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def delete_company_advisor(request, advisor_id):
    admin, err_response = get_company_admin_and_org(request.user)
    if err_response:
        return err_response

    try:
        advisor = CompanyAdvisors.objects.select_related("user").get(
            advisor_id=advisor_id,
            organization_id=admin.organization_id,
        )
    except CompanyAdvisors.DoesNotExist:
        return Response(
            {"error": "Advisor not found in your organization."},
            status=status.HTTP_404_NOT_FOUND,
        )

    user = advisor.user
    with transaction.atomic():
        AdvisorAssignments.objects.filter(advisor=advisor).delete()
        AttendanceRecords.objects.filter(recorded_by=user).delete()
        ProgressRecords.objects.filter(recorded_by=user).delete()
        Evaluations.objects.filter(evaluator=user).delete()
        Certificates.objects.filter(issued_by=user).delete()
        advisor.delete()
        user.delete()

    return Response({"message": "Company advisor deleted successfully."})

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def company_placements(request):
    company_admin, err_response = get_company_admin_and_org(request.user)
    if err_response:
        return err_response

    placements = Placements.objects.select_related(
        "offer",
        "offer__application",
        "offer__application__applicant",
        "offer__application__applicant__user",
        "offer__application__internship",
    ).filter(
        offer__application__internship__organization_id=
        company_admin.organization_id,
    )

    data = []

    for placement in placements:
        application = placement.offer.application
        applicant = application.applicant
        internship = application.internship

        # Get assigned advisor
        assignment = AdvisorAssignments.objects.select_related('advisor__user').filter(placement=placement).first()
        advisor_name = None
        advisor_id = None
        if assignment and assignment.advisor:
            advisor_name = f"{assignment.advisor.user.first_name} {assignment.advisor.user.last_name}".strip()
            advisor_id = assignment.advisor.advisor_id

        # Check if certificate already issued
        has_certificate = Certificates.objects.filter(placement=placement).exists()

        data.append({
            "placement_id": placement.placement_id,
            "status": placement.status,
            "applicant_id": applicant.applicant_id,
            "candidate_name": f"{applicant.user.first_name} {applicant.user.last_name}".strip(),
            "candidate_email": applicant.user.email,
            "internship_id": internship.internship_id,
            "internship_title": internship.title,
            "start_date": str(internship.start_date) if internship.start_date else str(placement.actual_start_date) if placement.actual_start_date else None,
            "end_date": str(internship.end_date) if internship.end_date else str(placement.actual_end_date) if placement.actual_end_date else None,
            "organization_id": internship.organization_id,
            "advisor_name": advisor_name,
            "advisor_id": advisor_id,
            "has_certificate": has_certificate,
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
            "advisor_name": f"{advisor.user.first_name} {advisor.user.last_name}",
            "advisor_email": advisor.user.email,
            "advisor_specialization": advisor.specialization,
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
            "advisor_name": f"{advisor.user.first_name} {advisor.user.last_name}",
            "advisor_email": advisor.user.email,
            "advisor_specialization": advisor.specialization,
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


def _completed_week_periods(start_date, end_date):
    if not start_date or not end_date or end_date < start_date:
        return []

    completed_weeks = ((end_date - start_date).days + 1) // 7
    periods = []
    for week_number in range(1, completed_weeks + 1):
        week_start = start_date + timedelta(days=(week_number - 1) * 7)
        periods.append((week_number, week_start, week_start + timedelta(days=6)))
    return periods


def _weekly_report_details(
    placement,
    week_number,
    advisor,
    attendance_records=None,
    progress_records=None,
):
    applicant = placement.offer.application.applicant
    today = timezone.localdate()
    report_end = min(placement.actual_end_date or today, today)
    periods = _completed_week_periods(placement.actual_start_date, report_end)
    period = next((item for item in periods if item[0] == week_number), None)
    if period is None:
        return None

    _, week_start, week_end = period
    if attendance_records is None:
        attendance = list(AttendanceRecords.objects.filter(
            placement=placement,
            attendance_date__range=(week_start, week_end),
        ).order_by("attendance_date"))
    else:
        attendance = [
            record for record in attendance_records
            if week_start <= record.attendance_date <= week_end
        ]
    if progress_records is None:
        progress = list(ProgressRecords.objects.filter(
            placement=placement,
            progress_date__range=(week_start, week_end),
        ).order_by("progress_date", "created_at"))
    else:
        progress = [
            record for record in progress_records
            if week_start <= record.progress_date <= week_end
        ]

    attendance_counts = {
        "present": sum(record.status == "present" for record in attendance),
        "late": sum(record.status == "late" for record in attendance),
        "absent": sum(record.status == "absent" for record in attendance),
        "excused": sum(record.status == "excused" for record in attendance),
    }
    return {
        "week_number": week_number,
        "start_date": week_start,
        "end_date": week_end,
        "student_name": (
            f"{applicant.user.first_name} {applicant.user.last_name}".strip()
        ),
        "advisor_name": f"{advisor.user.first_name} {advisor.user.last_name}".strip(),
        "attendance": [
            {
                "date": record.attendance_date,
                "status": record.status,
                "remarks": record.remarks,
            }
            for record in attendance
        ],
        "attendance_summary": {
            "recorded_days": len(attendance),
            **attendance_counts,
        },
        "progress": [
            {
                "date": record.progress_date,
                "description": record.progress_description,
                "achievements": record.achievements,
                "challenges": record.challenges,
            }
            for record in progress
        ],
        "progress_summary": {
            "log_count": len(progress),
            "achievements_count": sum(bool(record.achievements) for record in progress),
            "challenges_count": sum(bool(record.challenges) for record in progress),
        },
    }


def _weekly_report_content(details, placement):
    attendance_summary = details["attendance_summary"]
    progress_summary = details["progress_summary"]
    lines = [
        f"Student: {details['student_name']}",
        f"Placement: {placement.offer.application.internship.title}",
        f"Organization: {placement.offer.application.internship.organization.organization_name}",
        f"Advisor: {details['advisor_name']}",
        f"Reporting period: {details['start_date']} to {details['end_date']}",
        "",
        "Attendance summary:",
        f"Recorded days: {attendance_summary['recorded_days']}",
        f"Present: {attendance_summary['present']}",
        f"Late: {attendance_summary['late']}",
        f"Absent: {attendance_summary['absent']}",
        f"Excused: {attendance_summary['excused']}",
        "Attendance records:",
    ]
    lines.extend(
        f"- {record['date']}: {record['status']}"
        + (f" - {record['remarks']}" if record["remarks"] else "")
        for record in details["attendance"]
    )
    if not details["attendance"]:
        lines.append("- No attendance records.")

    lines.extend([
        "",
        "Milestone and progress summary:",
        f"Progress logs: {progress_summary['log_count']}",
        f"Logs with achievements: {progress_summary['achievements_count']}",
        f"Logs with challenges: {progress_summary['challenges_count']}",
        "Progress records:",
    ])
    for record in details["progress"]:
        lines.append(f"- {record['date']}: {record['description']}")
        if record["achievements"]:
            lines.append(f"  Achievements: {record['achievements']}")
        if record["challenges"]:
            lines.append(f"  Challenges: {record['challenges']}")
    if not details["progress"]:
        lines.append("- No progress records.")
    return "\n".join(lines)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def advisor_weekly_reports(request, placement_id):
    try:
        advisor = CompanyAdvisors.objects.select_related("user").get(
            user_id=request.user.user_id
        )
    except CompanyAdvisors.DoesNotExist:
        return Response(
            {"error": "You are not registered as a Company Advisor."},
            status=status.HTTP_403_FORBIDDEN,
        )

    assignment = AdvisorAssignments.objects.select_related(
        "placement__offer__application__applicant__user",
        "placement__offer__application__internship__organization",
    ).filter(placement_id=placement_id, advisor=advisor).first()
    if assignment is None:
        return Response(
            {"error": "You are not assigned to this placement."},
            status=status.HTTP_403_FORBIDDEN,
        )

    placement = assignment.placement
    if not placement.actual_start_date:
        return Response(
            {"error": "Weekly reports are available after the placement starts."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if request.method == "GET":
        today = timezone.localdate()
        report_end = min(placement.actual_end_date or today, today)
        periods = _completed_week_periods(placement.actual_start_date, report_end)
        if periods:
            first_date = periods[0][1]
            last_date = periods[-1][2]
            attendance_records = list(AttendanceRecords.objects.filter(
                placement=placement,
                attendance_date__range=(first_date, last_date),
            ).order_by("attendance_date"))
            progress_records = list(ProgressRecords.objects.filter(
                placement=placement,
                progress_date__range=(first_date, last_date),
            ).order_by("progress_date", "created_at"))
        else:
            attendance_records = []
            progress_records = []
        sent_reports = {
            report.report_title: report
            for report in InternshipReports.objects.filter(
                placement=placement,
                report_title__startswith="Weekly Report - Week ",
            )
        }
        reports = []
        for week_number, _, _ in periods:
            details = _weekly_report_details(
                placement,
                week_number,
                advisor,
                attendance_records,
                progress_records,
            )
            report_title = (
                f"Weekly Report - Week {week_number} "
                f"({details['start_date']} to {details['end_date']})"
            )
            sent_report = sent_reports.get(report_title)
            reports.append({
                **details,
                "sent": sent_report is not None,
                "submitted_at": sent_report.submitted_at if sent_report else None,
            })
        return Response({"reports": reports}, status=status.HTTP_200_OK)

    raw_week_number = request.data.get("week_number")
    try:
        if isinstance(raw_week_number, bool):
            raise ValueError
        week_number = int(raw_week_number)
    except (TypeError, ValueError):
        return Response(
            {"error": "A valid week_number is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if str(week_number) != str(raw_week_number).strip() or week_number < 1:
        return Response(
            {"error": "A valid week_number is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    details = _weekly_report_details(placement, week_number, advisor)
    if details is None:
        return Response(
            {"error": "That seven-day reporting period has not been completed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    report_title = (
        f"Weekly Report - Week {week_number} "
        f"({details['start_date']} to {details['end_date']})"
    )
    applicant = placement.offer.application.applicant
    if applicant.category_id != 1 or not applicant.university:
        return Response(
            {"error": "This placement is not linked to a university student."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    coordinator = UniversityCoordinators.objects.select_related("user").filter(
        get_coordinator_university_q(applicant.university, field="university_name"),
        department__iexact=(applicant.department or "").strip(),
    ).first()
    if coordinator is None:
        return Response(
            {"error": "No University Coordinator is registered for this student's university and department."},
            status=status.HTTP_404_NOT_FOUND,
        )

    with transaction.atomic():
        Placements.objects.select_for_update().get(
            placement_id=placement.placement_id
        )
        if InternshipReports.objects.filter(
            placement=placement,
            report_title=report_title,
        ).exists():
            return Response(
                {"error": "This weekly report has already been sent."},
                status=status.HTTP_409_CONFLICT,
            )
        report = InternshipReports.objects.create(
            placement=placement,
            report_title=report_title,
            report_content=_weekly_report_content(details, placement),
            submitted_at=timezone.now(),
            status="submitted",
        )
        create_user_notification(
            user=coordinator.user,
            title="Weekly Internship Report Received",
            message=(
                f"Week {week_number} report for {details['student_name']} "
                f"({details['start_date']} to {details['end_date']}) is ready to review."
            ),
            notification_type="weekly_report",
        )
        create_audit_log(
            user=request.user,
            action="weekly_report_submitted",
            entity_type="internship_report",
            entity_id=report.report_id,
            details=(
                f"Submitted week {week_number} report for placement "
                f"{placement.placement_id}."
            ),
            ip_address=request.META.get("REMOTE_ADDR"),
        )

    return Response(
        {
            "message": "Weekly report sent to the University Coordinator.",
            "report_id": report.report_id,
            "report_title": report.report_title,
            "submitted_at": report.submitted_at,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def coordinator_weekly_reports(request):
    try:
        coordinator = UniversityCoordinators.objects.get(
            user_id=request.user.user_id
        )
    except UniversityCoordinators.DoesNotExist:
        return Response(
            {"error": "You are not registered as a University Coordinator."},
            status=status.HTTP_403_FORBIDDEN,
        )

    university_filter = get_coordinator_university_q(
        coordinator.university_name,
        prefix="placement__offer__application__applicant__",
        field="university",
    )
    reports = InternshipReports.objects.select_related(
        "placement__offer__application__applicant__user",
        "placement__offer__application__internship__organization",
    ).filter(
        university_filter,
        placement__offer__application__applicant__category_id=1,
        placement__offer__application__applicant__department__iexact=coordinator.department,
        report_title__startswith="Weekly Report - Week ",
    ).order_by("-submitted_at")

    data = []
    for report in reports:
        application = report.placement.offer.application
        applicant = application.applicant
        data.append({
            "report_id": report.report_id,
            "placement_id": report.placement_id,
            "applicant_id": applicant.applicant_id,
            "student_name": (
                f"{applicant.user.first_name} {applicant.user.last_name}".strip()
            ),
            "student_email": applicant.user.email,
            "department": applicant.department,
            "organization_name": application.internship.organization.organization_name,
            "internship_title": application.internship.title,
            "report_title": report.report_title,
            "report_content": report.report_content,
            "submitted_at": report.submitted_at,
            "status": report.status,
            "feedback": report.feedback,
        })
    return Response({"count": len(data), "reports": data}, status=status.HTTP_200_OK)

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
            "advisor_name": f"{advisor.user.first_name} {advisor.user.last_name}",
            "advisor_email": advisor.user.email,
            "advisor_specialization": advisor.specialization,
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

@api_view(["PATCH", "POST"])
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
            "address": organization.address,
            "city": organization.city,
            "state": organization.state,
            "website": organization.website,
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

@api_view(["PATCH", "POST"])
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

    if approval_status == "rejected":
        Internships.objects.filter(organization=organization).update(status="closed")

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
            "user_email": log.user.email if log.user else None,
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

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def platform_coordinator_list(request):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

    coordinators = UniversityCoordinators.objects.select_related("user").all().order_by("-coordinator_id")
    data = []
    for c in coordinators:
        verifications_count = StudentVerifications.objects.filter(coordinator=c).count()
        data.append({
            "coordinator_id": c.coordinator_id,
            "staff_id": c.staff_id,
            "user_id": c.user.user_id,
            "first_name": c.user.first_name,
            "last_name": c.user.last_name,
            "email": c.user.email,
            "phone_number": c.user.phone_number,
            "university_name": c.university_name,
            "department": c.department,
            "verifications_count": verifications_count,
            "created_at": c.user.created_at,
            "approval_status": c.approval_status,
        })
    return Response({"count": len(data), "coordinators": data}, status=status.HTTP_200_OK)


@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def platform_coordinator_approval(request, coordinator_id):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)
    try:
        coordinator = UniversityCoordinators.objects.select_related('user').get(coordinator_id=coordinator_id)
    except UniversityCoordinators.DoesNotExist:
        return Response({"error": "Coordinator not found."}, status=status.HTTP_404_NOT_FOUND)
    new_status = request.data.get("approval_status", "").strip()
    if new_status not in ("approved", "rejected"):
        return Response({"error": "approval_status must be 'approved' or 'rejected'."}, status=status.HTTP_400_BAD_REQUEST)
    coordinator.approval_status = new_status
    coordinator.save(update_fields=["approval_status"])
    # Notify the coordinator
    create_user_notification(
        user=coordinator.user,
        title="Coordinator Account " + ("Approved" if new_status == "approved" else "Rejected"),
        message=f"Your University Coordinator account has been {'approved. You can now sign in.' if new_status == 'approved' else 'rejected. Please contact the platform administrator.'}",
        notification_type="approval",
    )
    return Response({"coordinator_id": coordinator_id, "approval_status": new_status}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def platform_coordinator_create(request):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

    first_name = request.data.get("first_name", "").strip()
    last_name = request.data.get("last_name", "").strip()
    email = request.data.get("email", "").strip().lower()
    password = request.data.get("password", "")
    phone_number = request.data.get("phone_number", "").strip()
    university_name = request.data.get("university_name", "").strip()
    department = request.data.get("department", "").strip()

    if not all([first_name, last_name, email, password, university_name]):
        return Response(
            {"error": "First name, last name, email, password, and university name are required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if Users.objects.filter(email__iexact=email).exists():
        return Response({"error": "A user with this email already exists."}, status=status.HTTP_400_BAD_REQUEST)

    coordinator_role = Roles.objects.filter(role_name="University Coordinator").first()
    if not coordinator_role:
        return Response({"error": "University Coordinator role not found."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    now = timezone.now()

    try:
        with transaction.atomic():
            user = Users.objects.create(
                role=coordinator_role,
                first_name=first_name,
                last_name=last_name,
                email=email,
                password_hash=password_hash,
                phone_number=phone_number or None,
                created_at=now,
                updated_at=now,
            )
            coordinator = UniversityCoordinators.objects.create(
                user=user,
                university_name=university_name,
                department=department or None,
            )
            create_audit_log(
                user=request.user,
                action="create_coordinator",
                entity_type="university_coordinator",
                entity_id=coordinator.coordinator_id,
                details=f"Onboarded University Coordinator '{first_name} {last_name}' for {university_name}.",
                ip_address=request.META.get("REMOTE_ADDR"),
            )

        return Response({
            "message": "University Coordinator created successfully.",
            "coordinator_id": coordinator.coordinator_id,
            "email": user.email,
            "university_name": coordinator.university_name,
            "department": coordinator.department,
        }, status=status.HTTP_201_CREATED)
    except Exception as e:
        return Response({"error": f"Failed to create coordinator: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def platform_organization_delete(request, organization_id):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)
    try:
        org = Organizations.objects.get(organization_id=organization_id)
    except Organizations.DoesNotExist:
        return Response({"error": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
    org_name = org.organization_name
    with transaction.atomic():
        # Get all internship IDs for this org
        internship_ids = list(Internships.objects.filter(organization=org).values_list('internship_id', flat=True))

        if internship_ids:
            # Delete in reverse dependency order
            # Placements → Offers → Applications → Internships
            from .models import Recommendations, InternshipSkills
            placement_ids = list(Placements.objects.filter(offer__application__internship_id__in=internship_ids).values_list('placement_id', flat=True))
            if placement_ids:
                Certificates.objects.filter(placement_id__in=placement_ids).delete()
                AdvisorAssignments.objects.filter(placement_id__in=placement_ids).delete()
                AttendanceRecords.objects.filter(placement_id__in=placement_ids).delete()
                ProgressRecords.objects.filter(placement_id__in=placement_ids).delete()
                Evaluations.objects.filter(placement_id__in=placement_ids).delete()
                InternshipReports.objects.filter(placement_id__in=placement_ids).delete()
                Placements.objects.filter(placement_id__in=placement_ids).delete()

            app_ids = list(Applications.objects.filter(internship_id__in=internship_ids).values_list('application_id', flat=True))
            if app_ids:
                Offers.objects.filter(application_id__in=app_ids).delete()
                Applications.objects.filter(application_id__in=app_ids).delete()

            Recommendations.objects.filter(internship_id__in=internship_ids).delete()
            InternshipSkills.objects.filter(internship_id__in=internship_ids).delete()
            Internships.objects.filter(internship_id__in=internship_ids).delete()

        # Delete org admins and their user accounts
        admin_user_ids = list(OrganizationAdmins.objects.filter(organization=org).values_list('user_id', flat=True))
        # Delete company advisors linked to this org
        advisor_user_ids = list(CompanyAdvisors.objects.filter(organization=org).values_list('user_id', flat=True))
        CompanyAdvisors.objects.filter(organization=org).delete()
        OrganizationAdmins.objects.filter(organization=org).delete()
        if advisor_user_ids:
            Users.objects.filter(user_id__in=advisor_user_ids).delete()
        if admin_user_ids:
            Users.objects.filter(user_id__in=admin_user_ids).delete()
        org.delete()
    create_audit_log(user=request.user, action="organization_deleted", entity_type="organization",
                     entity_id=organization_id, details=f"Organization '{org_name}' deleted by admin.",
                     ip_address=request.META.get("REMOTE_ADDR"))
    return Response({"message": f"Organization '{org_name}' deleted successfully."})


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def platform_coordinator_delete(request, coordinator_id):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)
    try:
        coord = UniversityCoordinators.objects.select_related('user').get(coordinator_id=coordinator_id)
    except UniversityCoordinators.DoesNotExist:
        return Response({"error": "Coordinator not found."}, status=status.HTTP_404_NOT_FOUND)
    coord_name = f"{coord.user.first_name} {coord.user.last_name}".strip()
    user = coord.user
    with transaction.atomic():
        coord.delete()
        user.delete()
    create_audit_log(user=request.user, action="coordinator_deleted", entity_type="coordinator",
                     entity_id=coordinator_id, details=f"Coordinator '{coord_name}' deleted by admin.",
                     ip_address=request.META.get("REMOTE_ADDR"))
    return Response({"message": f"Coordinator '{coord_name}' deleted successfully."})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def platform_organization_create(request):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

    org_name = request.data.get("organization_name", "").strip()
    org_email = request.data.get("org_email", "").strip().lower()
    phone = request.data.get("phone", "").strip()
    address = request.data.get("address", "").strip()
    website = request.data.get("website", "").strip()
    description = request.data.get("description", "").strip()

    # Admin account fields — use org email as admin email if not provided
    admin_first_name = request.data.get("admin_first_name", "").strip() or org_name.split()[0] if org_name else "Admin"
    admin_last_name = request.data.get("admin_last_name", "").strip() or "Admin"
    admin_email = request.data.get("admin_email", "").strip().lower() or org_email

    if not all([org_name, org_email]):
        return Response(
            {"error": "Organization name and org email are required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if Users.objects.filter(email__iexact=admin_email).exists():
        return Response({"error": "A user with this admin email already exists."}, status=status.HTTP_400_BAD_REQUEST)

    if Organizations.objects.filter(email__iexact=org_email).exists():
        return Response({"error": "An organization with this contact email already exists."}, status=status.HTTP_400_BAD_REQUEST)

    company_role = Roles.objects.filter(role_name="Company Admin").first()
    if not company_role:
        return Response({"error": "Company Admin role not found."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    # Auto-generate temporary password
    temp_password = secrets.token_urlsafe(12)
    password_hash = bcrypt.hashpw(temp_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    now = timezone.now()

    try:
        with transaction.atomic():
            admin_user = Users.objects.create(
                role=company_role,
                first_name=admin_first_name,
                last_name=admin_last_name,
                email=admin_email,
                password_hash=password_hash,
                phone_number=phone or None,
                must_change_password=True,
                created_at=now,
                updated_at=now,
            )
            organization = Organizations.objects.create(
                organization_name=org_name,
                email=org_email,
                phone=phone or None,
                address=address or None,
                website=website or None,
                description=description or None,
                approval_status="approved",
                created_at=now,
            )
            OrganizationAdmins.objects.create(
                organization=organization,
                user=admin_user,
                assigned_at=now,
            )
            create_audit_log(
                user=request.user,
                action="platform_create_organization",
                entity_type="organization",
                entity_id=organization.organization_id,
                details=f"Platform Admin onboarded and authorized organization '{org_name}'.",
                ip_address=request.META.get("REMOTE_ADDR"),
            )
        # Send credentials email
        try:
            _send_advisor_credentials(admin_email, admin_first_name, admin_last_name, temp_password, org_name)
        except Exception:
            pass  # Don't fail if email fails

        return Response({
            "message": "Organization and Company Admin created. Login credentials sent to admin email.",
            "organization_id": organization.organization_id,
            "organization_name": organization.organization_name,
            "admin_email": admin_user.email,
        }, status=status.HTTP_201_CREATED)
    except Exception as e:
        return Response({"error": f"Failed to create organization: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def platform_skill_list(request):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

    skills = Skills.objects.all().order_by("skill_name")
    data = []
    for s in skills:
        cand_count = ApplicantSkills.objects.filter(skill=s).count()
        intern_count = InternshipSkills.objects.filter(skill=s).count()
        data.append({
            "skill_id": s.skill_id,
            "skill_name": s.skill_name,
            "usage_count": cand_count + intern_count,
        })
    return Response({"count": len(data), "skills": data}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def platform_skill_create(request):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

    skill_name = request.data.get("skill_name", "").strip()
    if not skill_name:
        return Response({"error": "Skill name is required."}, status=status.HTTP_400_BAD_REQUEST)

    if Skills.objects.filter(skill_name__iexact=skill_name).exists():
        return Response({"error": f"Skill '{skill_name}' already exists."}, status=status.HTTP_400_BAD_REQUEST)

    skill = Skills.objects.create(skill_name=skill_name)
    create_audit_log(
        user=request.user,
        action="create_skill",
        entity_type="skill",
        entity_id=skill.skill_id,
        details=f"Added '{skill_name}' to system skill taxonomy.",
        ip_address=request.META.get("REMOTE_ADDR"),
    )
    return Response({
        "message": f"Skill '{skill_name}' added successfully.",
        "skill_id": skill.skill_id,
        "skill_name": skill.skill_name,
    }, status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def platform_skill_delete(request, skill_id):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

    try:
        skill = Skills.objects.get(skill_id=skill_id)
    except Skills.DoesNotExist:
        return Response({"error": "Skill not found."}, status=status.HTTP_404_NOT_FOUND)

    skill_name = skill.skill_name
    skill.delete()
    create_audit_log(
        user=request.user,
        action="delete_skill",
        entity_type="skill",
        entity_id=skill_id,
        details=f"Deleted skill '{skill_name}' from taxonomy.",
        ip_address=request.META.get("REMOTE_ADDR"),
    )
    return Response({"message": f"Skill '{skill_name}' deleted successfully."}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def platform_broadcast_notification(request):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

    title = request.data.get("title", "").strip()
    message = request.data.get("message", "").strip()
    target_role = request.data.get("target_role", "all").strip()

    if not title or not message:
        return Response({"error": "Title and message are required."}, status=status.HTTP_400_BAD_REQUEST)

    query = Users.objects.all()
    if target_role != "all":
        query = query.filter(role__role_name=target_role)

    target_users = list(query)
    now = timezone.now()

    notifications_to_create = [
        Notifications(
            user=u,
            title=title,
            message=message,
            is_read=False,
            created_at=now,
        )
        for u in target_users
    ]
    Notifications.objects.bulk_create(notifications_to_create)

    create_audit_log(
        user=request.user,
        action="broadcast_notification",
        entity_type="broadcast",
        entity_id=None,
        details=f"Sent broadcast '{title}' to {len(target_users)} users (target: {target_role}).",
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response({
        "message": f"Broadcast sent to {len(target_users)} users successfully.",
        "recipient_count": len(target_users),
    }, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def platform_user_reset_password(request, user_id):
    if request.user.role_id != 5:
        return Response({"error": "Only Platform Admins can access this endpoint."}, status=status.HTTP_403_FORBIDDEN)

    new_password = request.data.get("new_password", "").strip()
    if not new_password:
        return Response({"error": "New password is required."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = Users.objects.get(user_id=user_id)
    except Users.DoesNotExist:
        return Response({"error": "User not found."}, status=status.HTTP_404_NOT_FOUND)

    user.password_hash = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    user.updated_at = timezone.now()
    user.save(update_fields=["password_hash", "updated_at"])

    create_audit_log(
        user=request.user,
        action="reset_user_password",
        entity_type="user",
        entity_id=user.user_id,
        details=f"Password was reset for user {user.email} (#{user.user_id}).",
        ip_address=request.META.get("REMOTE_ADDR"),
    )

    return Response({"message": f"Password for {user.email} has been updated successfully."}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def first_login_change_password(request):
    """Called by any authenticated user to change their password. Verifies current password if provided."""
    new_password = request.data.get("new_password", "").strip()
    current_password = request.data.get("current_password", "").strip()

    if not new_password or len(new_password) < 8:
        return Response({"error": "New password must be at least 8 characters."}, status=status.HTTP_400_BAD_REQUEST)

    user = request.user

    # If current_password provided, verify it (regular password change flow)
    if current_password:
        if not bcrypt.checkpw(current_password.encode('utf-8'), user.password_hash.encode('utf-8')):
            return Response({"error": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)

    user.password_hash = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    user.must_change_password = False
    user.updated_at = timezone.now()
    user.save(update_fields=["password_hash", "must_change_password", "updated_at"])
    return Response({"message": "Password updated successfully."}, status=status.HTTP_200_OK)


@api_view(["PATCH", "POST"])
@permission_classes([IsAuthenticated])
def complete_placement(request, placement_id):
    # Check authorization — Company Admin, Platform Admin, or the assigned advisor
    role_name = request.user.role.role_name if request.user.role else ''
    is_platform_admin = role_name == "Platform Admin"
    is_company_admin = role_name == "Company Admin"
    is_advisor = role_name == "Company Advisor"

    company_admin = None

    if not is_platform_admin and not is_company_admin and not is_advisor:
        return Response(
            {"error": "Only Company Admins, Advisors, or Platform Admins can complete placements."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if is_company_admin:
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

    # Check advisor is assigned to this placement
    if is_advisor:
        from .models import CompanyAdvisors, AdvisorAssignments
        try:
            advisor = CompanyAdvisors.objects.get(user_id=request.user.user_id)
            if not AdvisorAssignments.objects.filter(placement=placement, advisor=advisor).exists():
                return Response(
                    {"error": "You are not assigned to this placement."},
                    status=status.HTTP_403_FORBIDDEN,
                )
        except CompanyAdvisors.DoesNotExist:
            return Response(
                {"error": "Advisor profile not found."},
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

@api_view(["PATCH", "POST"])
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


@api_view(["POST"])
@permission_classes([AllowAny])
def organization_register(request):
    serializer = OrganizationRegistrationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    org_email = data["org_email"].strip().lower()

    if Users.objects.filter(email__iexact=org_email).exists():
        return Response({'org_email': ['This email is already used by an account.']}, status=status.HTTP_400_BAD_REQUEST)

    if Organizations.objects.filter(email__iexact=org_email).exists():
        return Response(
            {"error": "An organization with this contact email already exists."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    phone = (data.get('phone') or '').strip()
    if phone_number_in_use(phone):
        return Response({'phone': ['This phone number is already registered.']}, status=status.HTTP_400_BAD_REQUEST)

    tin = (data.get('tin_number') or '').strip()
    if tin and Organizations.objects.filter(tin_number=tin).exists():
        return Response({'tin_number': ['A company with this TIN number is already registered.']}, status=status.HTTP_400_BAD_REQUEST)

    company_role = Roles.objects.filter(role_name="Company Admin").first()
    if not company_role:
        return Response(
            {"error": "Company Admin role is not configured."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    password_hash = bcrypt.hashpw(
        data["admin_password"].encode("utf-8"),
        bcrypt.gensalt(),
    ).decode("utf-8")

    now = timezone.now()

    try:
        with transaction.atomic():
            admin_user = Users.objects.create(
                role=company_role,
                first_name="Company",
                last_name="Administrator",
                email=org_email,
                password_hash=password_hash,
                phone_number=data.get("phone") or None,
                created_at=now,
                updated_at=now,
            )

            organization = Organizations.objects.create(
                organization_name=data["organization_name"],
                email=org_email,
                phone=data.get("phone") or None,
                website=data.get("website") or None,
                state=data.get("state") or None,
                city=data.get("city") or None,
                tin_number=data.get("tin_number") or None,
                description=data.get("description") or None,
                approval_status="pending",
                created_at=now,
            )

            OrganizationAdmins.objects.create(
                organization=organization,
                user=admin_user,
                assigned_at=now,
            )

            create_audit_log(
                user=admin_user,
                action="organization_registered",
                entity_type="organization",
                entity_id=organization.organization_id,
                details=f"Organization '{organization.organization_name}' registered and awaiting approval.",
                ip_address=request.META.get("REMOTE_ADDR"),
            )

            # Notify Platform Admin
            platform_admins = Users.objects.filter(role__role_name="Platform Admin")
            for admin in platform_admins:
                create_user_notification(
                    user=admin,
                    title="New Organization Awaiting Approval",
                    message=f"Organization '{organization.organization_name}' registered and requires vetting.",
                    notification_type="approval_required",
                )

    except Exception as e:
        return Response(
            {"error": f"Registration failed: {str(e)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    return Response(
        {
            "message": "Organization registration submitted successfully. Your account is pending Platform Admin review.",
            "organization_id": organization.organization_id,
            "organization_name": organization.organization_name,
            "admin_email": admin_user.email,
            "approval_status": "pending",
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def coordinator_register(request):
    from .serializers import CoordinatorRegistrationSerializer
    serializer = CoordinatorRegistrationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    if Users.objects.filter(email__iexact=data['email']).exists():
        return Response({'email': ['An account with this email already exists.']}, status=status.HTTP_400_BAD_REQUEST)
    phone = data.get('phone_number', '').strip()
    if phone_number_in_use(phone):
        return Response({'phone_number': ['This phone number is already registered.']}, status=status.HTTP_400_BAD_REQUEST)
    staff_id = data['staff_id'].strip()
    if UniversityCoordinators.objects.filter(staff_id__iexact=staff_id).exists():
        return Response({'staff_id': ['This coordinator ID is already registered.']}, status=status.HTTP_400_BAD_REQUEST)
    # One coordinator per university+department
    if UniversityCoordinators.objects.filter(
        university_name__iexact=data['university_name'],
        department__iexact=data['department'],
    ).exists():
        return Response({'error': f"A coordinator for {data['university_name']} - {data['department']} department is already registered. Each university department can only have one coordinator."}, status=status.HTTP_400_BAD_REQUEST)
    role = Roles.objects.filter(role_name='University Coordinator').first()
    if not role:
        return Response({'error': 'University Coordinator role is not configured.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    now = timezone.now()
    with transaction.atomic():
        user = Users.objects.create(role=role, first_name=data['first_name'], last_name=data['last_name'], email=data['email'], password_hash=bcrypt.hashpw(data['password'].encode(), bcrypt.gensalt()).decode(), phone_number=phone, created_at=now, updated_at=now)
        coordinator = UniversityCoordinators.objects.create(user=user, staff_id=staff_id, university_name=data['university_name'], department=data['department'], approval_status='pending')
        q_univ = get_coordinator_university_q(coordinator.university_name, prefix="applicant__")
        waiting = Applications.objects.filter(
            status='coordinator_pending', applicant__category_id=1,
        ).filter(
            q_univ,
            applicant__department__iexact=coordinator.department,
        ).select_related('applicant__user', 'internship__organization')
        for application in waiting:
            create_user_notification(
                user=user,
                title='Internship Application Approval Needed',
                message=f"{application.applicant.user.first_name} {application.applicant.user.last_name} applied for {application.internship.title} at {application.internship.organization.organization_name}.",
                notification_type='application_approval',
            )
        q_thread_univ = get_coordinator_university_q(coordinator.university_name, field="university_name")
        unassigned_threads = RecommendationThreads.objects.filter(
            q_thread_univ, coordinator__isnull=True
        ).select_related('applicant__user')
        for thread in unassigned_threads:
            thread.coordinator = coordinator
            thread.save(update_fields=['coordinator'])
            create_user_notification(
                user=user,
                title='Recommendation Letter Request',
                message=f"{thread.applicant.user.first_name} {thread.applicant.user.last_name} requested a recommendation letter via chat.",
                notification_type='recommendation_chat',
            )
    return Response({'message': 'University Coordinator account submitted. A Platform Admin must approve your account before you can sign in.', 'coordinator_id': coordinator.coordinator_id, 'approval_status': 'pending'}, status=status.HTTP_201_CREATED)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def coordinator_review_application(request, application_id):
    try:
        coordinator = UniversityCoordinators.objects.get(user_id=request.user.user_id)
        q_univ = get_coordinator_university_q(coordinator.university_name, prefix="applicant__")
        application = Applications.objects.select_related('applicant', 'internship__organization').filter(
            q_univ,
            application_id=application_id,
            applicant__category_id=1,
            applicant__department__iexact=coordinator.department,
        ).first()
        if not application:
            return Response({'error': 'Application not found for this coordinator.'}, status=status.HTTP_404_NOT_FOUND)
    except UniversityCoordinators.DoesNotExist:
        return Response({'error': 'Application not found for this coordinator.'}, status=status.HTTP_404_NOT_FOUND)
    decision = request.data.get('status')
    if decision not in ('approved', 'rejected'):
        return Response({'error': "Status must be 'approved' or 'rejected'."}, status=status.HTTP_400_BAD_REQUEST)
    if application.status != 'coordinator_pending':
        return Response({'error': 'This application has already been reviewed.'}, status=status.HTTP_400_BAD_REQUEST)
    application.status = 'coordinator_approved' if decision == 'approved' else 'coordinator_rejected'
    application.updated_at = timezone.now()
    application.save(update_fields=['status', 'updated_at'])
    if decision == 'approved':
        for assignment in OrganizationAdmins.objects.filter(organization=application.internship.organization).select_related('user'):
            create_user_notification(user=assignment.user, title='New Internship Application', message=f"A coordinator approved an application for '{application.internship.title}'.", notification_type='application')
    return Response({'application_id': application_id, 'status': application.status})


def _send_reset_email(recipient_email, code):
    """Send password reset code via Brevo HTTP API when configured, else Django email backend."""
    subject = 'InternConnect password reset code'
    message = f'Your password reset code is {code}. It expires in 10 minutes.'
    brevo_api_key = os.getenv('BREVO_API_KEY', '').strip()
    if brevo_api_key:
        import json
        import urllib.error
        import urllib.request

        if brevo_api_key.startswith('xsmtpsib-'):
            raise ValueError('BREVO_API_KEY is an SMTP key (xsmtpsib-...). Generate an API key (xkeysib-...) under Brevo > SMTP & API > API Keys.')

        sender_email = (
            os.getenv('BREVO_SENDER_EMAIL', '').strip()
            or getattr(settings, 'DEFAULT_FROM_EMAIL', '').strip()
            or getattr(settings, 'EMAIL_HOST_USER', '').strip()
        )
        if not sender_email or sender_email == 'noreply@internconnect.local':
            raise ValueError('A verified Brevo sender email (DEFAULT_FROM_EMAIL or BREVO_SENDER_EMAIL) is required.')
        body = json.dumps({
            'sender': {'name': 'InternConnect', 'email': sender_email},
            'to': [{'email': recipient_email}],
            'subject': subject,
            'textContent': message,
        }).encode('utf-8')
        req = urllib.request.Request(
            'https://api.brevo.com/v3/smtp/email',
            data=body,
            headers={
                'api-key': brevo_api_key,
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'User-Agent': 'InternConnect/1.0',
            },
            method='POST',
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as response:
                if not (200 <= response.status < 300):
                    raise ValueError(f'Brevo API returned HTTP {response.status}.')
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode('utf-8', errors='replace')
            try:
                err_msg = json.loads(err_body).get('message') or err_body
            except Exception:
                err_msg = err_body
            raise ValueError(f'Brevo rejected email ({exc.code}): {err_msg}') from exc
        return
    send_mail(subject, message, settings.DEFAULT_FROM_EMAIL, [recipient_email], fail_silently=False)


@api_view(['POST'])
@permission_classes([AllowAny])
def password_reset_request(request):
    channel = request.data.get('channel') or 'email'
    destination = (request.data.get('destination') or request.data.get('email') or '').strip()
    if channel != 'email' or not destination:
        return Response({'error': 'Provide the account email address.'}, status=status.HTTP_400_BAD_REQUEST)
    user = Users.objects.filter(email__iexact=destination).first()
    if not user:
        return Response({'error': 'No account uses that email address.'}, status=status.HTTP_404_NOT_FOUND)
    if cache.get(f'password_reset_cooldown:{user.user_id}'):
        return Response({'error': 'A reset code was sent recently. Wait a minute before requesting another.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    code = f'{secrets.randbelow(1000000):06d}'
    cache.set(f'password_reset:{user.user_id}', code, timeout=600)
    cache.set(f'password_reset_cooldown:{user.user_id}', True, timeout=60)
    try:
        _send_reset_email(user.email, code)
    except Exception as exc:
        cache.delete(f'password_reset:{user.user_id}')
        cache.delete(f'password_reset_cooldown:{user.user_id}')
        return Response({'error': f'Could not send reset email: {exc}'}, status=status.HTTP_502_BAD_GATEWAY)
    return Response({'message': 'Reset code sent to your email.'})


@api_view(['POST'])
@permission_classes([AllowAny])
def password_reset_confirm(request):
    destination = (request.data.get('destination') or request.data.get('email') or '').strip()
    channel = request.data.get('channel') or 'email'
    code = request.data.get('code', '').strip()
    password = request.data.get('password', '')
    user = Users.objects.filter(email__iexact=destination).first() if channel == 'email' else None
    if not user or not code or cache.get(f'password_reset:{user.user_id}') != code:
        if user:
            attempts_key = f'password_reset_attempts:{user.user_id}'
            attempts = cache.get(attempts_key, 0) + 1
            cache.set(attempts_key, attempts, timeout=600)
            if attempts >= 5:
                cache.delete(f'password_reset:{user.user_id}')
        return Response({'error': 'Invalid or expired reset code.'}, status=status.HTTP_400_BAD_REQUEST)
    from rest_framework import serializers as drf_serializers
    from .serializers import _validate_password_strength

    try:
        _validate_password_strength(password)
    except drf_serializers.ValidationError as exc:
        msg = exc.detail[0] if isinstance(exc.detail, list) else str(exc.detail)
        return Response({'error': str(msg)}, status=status.HTTP_400_BAD_REQUEST)
    user.password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode(); user.updated_at = timezone.now()
    user.save(update_fields=['password_hash', 'updated_at']); cache.delete(f'password_reset:{user.user_id}'); cache.delete(f'password_reset_attempts:{user.user_id}')
    return Response({'message': 'Password updated successfully.'})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def candidate_verification_status(request):
    try:
        applicant = Applicants.objects.select_related("category", "user").get(user=request.user)
    except Applicants.DoesNotExist:
        return Response({"error": "Applicant profile not found."}, status=status.HTTP_404_NOT_FOUND)

    if applicant.category_id not in (1, 4):
        return Response({
            "category_id": applicant.category_id,
            "is_university_student": False,
            "can_use_coordinator_chat": False,
            "status": "not_required",
            "category": applicant.category.category_name,
            "has_recommendation_letter": False,
            "recommendation_letters": [],
        }, status=status.HTTP_200_OK)

    letters = list(
        RecommendationMessages.objects.filter(
            thread__applicant=applicant,
            is_recommendation_letter=True,
        )
        .select_related("sender_user")
        .order_by("-created_at")
    )
    letter_items = [
        {
            "message_id": msg.message_id,
            "file_name": msg.attachment_name or f"recommendation_letter_{msg.message_id}.pdf",
            "issued_by": f"{msg.sender_user.first_name} {msg.sender_user.last_name}",
            "issued_at": msg.created_at,
        }
        for msg in letters
    ]

    verification = StudentVerifications.objects.select_related("coordinator__user").filter(applicant=applicant).order_by("-verification_id").first()
    if not verification:
        return Response({
            "category_id": applicant.category_id,
            "is_university_student": True,
            "can_use_coordinator_chat": True,
            "status": "letter_received" if letters else "unverified",
            "category": applicant.category.category_name,
            "university": applicant.university,
            "department": applicant.department,
            "has_recommendation_letter": bool(letters),
            "recommendation_letters": letter_items,
        }, status=status.HTTP_200_OK)

    return Response({
        "category_id": applicant.category_id,
        "is_university_student": True,
        "can_use_coordinator_chat": True,
        "verification_id": verification.verification_id,
        "status": verification.status,
        "category": applicant.category.category_name,
        "university_name": verification.coordinator.university_name,
        "department": verification.coordinator.department,
        "coordinator_name": f"{verification.coordinator.user.first_name} {verification.coordinator.user.last_name}",
        "remarks": verification.remarks,
        "reviewed_at": verification.reviewed_at,
        "has_recommendation_letter": bool(letters),
        "recommendation_letters": letter_items,
    }, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def candidate_request_verification(request):
    try:
        applicant = Applicants.objects.select_related("category", "user").get(user=request.user)
    except Applicants.DoesNotExist:
        return Response({"error": "Applicant profile not found."}, status=status.HTTP_404_NOT_FOUND)

    university_name = request.data.get("university_name", applicant.university or "").strip()
    if not university_name:
        return Response({"error": "University name is required."}, status=status.HTTP_400_BAD_REQUEST)

    q_coord = get_coordinator_university_q(university_name, field="university_name")
    coordinator = UniversityCoordinators.objects.filter(
        q_coord,
        department__iexact=(applicant.department or '').strip(),
    ).first()

    if not coordinator:
        applicant.university = university_name
        applicant.save(update_fields=['university'])
        return Response({
            "message": f"University '{university_name}' recorded. Once your university coordinator registers, your profile and applications will be reviewed by them.",
            "status": "pending",
            "university_name": university_name,
        }, status=status.HTTP_200_OK)

    verification, created = StudentVerifications.objects.get_or_create(
        applicant=applicant,
        coordinator=coordinator,
        defaults={
            "status": "pending",
            "remarks": "Student requested university verification for academic placements."
        }
    )
    if not created and verification.status != "approved":
        verification.status = "pending"
        verification.save(update_fields=["status"])

    return Response({
        "message": "Verification request submitted to your University Coordinator.",
        "verification_id": verification.verification_id,
        "status": verification.status,
        "coordinator_university": coordinator.university_name,
    }, status=status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def advisor_placements(request):
    try:
        advisor = CompanyAdvisors.objects.get(user_id=request.user.user_id)
    except CompanyAdvisors.DoesNotExist:
        return Response({"error": "You are not registered as a Company Advisor."}, status=status.HTTP_403_FORBIDDEN)

    assignments = AdvisorAssignments.objects.select_related(
        "placement__offer__application__applicant__user",
        "placement__offer__application__internship__organization",
    ).filter(advisor=advisor)

    data = []
    for a in assignments:
        p = a.placement
        app = p.offer.application
        u = app.applicant.user
        data.append({
            "placement_id": p.placement_id,
            "assignment_id": a.assignment_id,
            "intern_name": f"{u.first_name} {u.last_name}",
            "intern_email": u.email,
            "intern_phone": u.phone_number,
            "internship_title": app.internship.title,
            "intern_department": app.applicant.department,
            "intern_university": app.applicant.university,
            "organization_name": app.internship.organization.organization_name,
            "placement_status": p.status,
            "actual_start_date": p.actual_start_date,
            "actual_end_date": p.actual_end_date,
        })
    return Response({
        "count": len(data),
        "advisor": {
            "advisor_id": advisor.advisor_id,
            "name": f"{advisor.user.first_name} {advisor.user.last_name}",
            "email": advisor.user.email,
            "phone": advisor.user.phone_number,
            "specialization": advisor.specialization,
            "organization": advisor.organization.organization_name,
        },
        "placements": data,
    }, status=status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def coordinator_placements(request):
    try:
        coordinator = UniversityCoordinators.objects.get(user_id=request.user.user_id)
    except UniversityCoordinators.DoesNotExist:
        return Response({"error": "You are not registered as a University Coordinator."}, status=status.HTTP_403_FORBIDDEN)

    q_univ = get_coordinator_university_q(coordinator.university_name, prefix="offer__application__applicant__")
    placements = Placements.objects.select_related(
        "offer__application__applicant__user",
        "offer__application__internship__organization",
    ).filter(
        offer__application__applicant__category_id=1,
        offer__application__applicant__university__isnull=False,
        offer__application__applicant__department__iexact=coordinator.department,
    ).filter(q_univ)

    data = []
    for p in placements:
        app = p.offer.application
        applicant = app.applicant
        user = applicant.user
        internship = app.internship
        org = internship.organization

        # Fetch evaluations for this placement (final evaluations sent by advisor)
        eval_records = []
        for ev in Evaluations.objects.filter(placement=p).order_by('-evaluation_date'):
            eval_records.append({
                'evaluation_id': ev.evaluation_id,
                'date': str(ev.evaluation_date),
                'type': ev.evaluation_type,
                'score': float(ev.score) if ev.score is not None else None,
                'feedback': ev.feedback or '',
            })

        data.append({
            "placement_id": p.placement_id,
            "applicant_id": applicant.applicant_id,
            "student_name": f"{user.first_name} {user.last_name}",
            "student_email": user.email,
            "department": applicant.department,
            "organization_name": org.organization_name,
            "internship_title": internship.title,
            "start_date": str(p.actual_start_date) if p.actual_start_date else None,
            "end_date": str(p.actual_end_date) if p.actual_end_date else None,
            "status": p.status,
            "evaluations": eval_records,
        })
    return Response({"count": len(data), "placements": data}, status=status.HTTP_200_OK)


_CHAT_ALLOWED_EXTS = {'.pdf', '.png', '.jpg', '.jpeg', '.doc', '.docx'}
_MAX_UPLOAD_BYTES = 5 * 1024 * 1024


def _read_validated_upload(uploaded_file, allowed_exts=None):
    """Validate file extension and size (max 5 MB) and return (name, mime, bytes)."""
    allowed = allowed_exts or _CHAT_ALLOWED_EXTS
    filename = os.path.basename((uploaded_file.name or 'document').strip())
    _, ext = os.path.splitext(filename.lower())
    if ext not in allowed:
        allowed_str = ', '.join(sorted(allowed))
        raise ValueError(f"Unsupported file format. Allowed formats: {allowed_str}.")
    if uploaded_file.size > _MAX_UPLOAD_BYTES:
        raise ValueError("Uploaded file must not exceed 5 MB.")
    raw = uploaded_file.read()
    mime = (
        getattr(uploaded_file, 'content_type', None)
        or mimetypes.guess_type(filename)[0]
        or 'application/octet-stream'
    )
    return filename, mime, raw


def _pdf_escape_ascii(text):
    clean = str(text or '').encode('ascii', 'replace').decode('ascii')
    return clean.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')


def _build_recommendation_pdf_bytes(applicant, coordinator, custom_note=''):
    """Generate a clean single-page official PDF recommendation letter without external deps."""
    today_str = timezone.localdate().isoformat()
    student_name = f"{applicant.user.first_name} {applicant.user.last_name}".strip()
    coord_name = f"{coordinator.user.first_name} {coordinator.user.last_name}".strip()
    uni_name = coordinator.university_name or applicant.university or 'University'
    dept_name = applicant.department or coordinator.department or 'Academic Department'
    cgpa_str = str(applicant.cgpa) if applicant.cgpa is not None else 'N/A'
    grad_str = str(applicant.graduation_year) if applicant.graduation_year else 'N/A'

    raw_lines = [
        f"{uni_name} - Office of the University Coordinator",
        "OFFICIAL INTERNSHIP RECOMMENDATION LETTER (NON-ACADEMIC TRACK)",
        f"Date Issued: {today_str}",
        "------------------------------------------------------------------------",
        "To Whom It May Concern,",
        "",
        f"This letter confirms that {student_name} (Email: {applicant.user.email})",
        f"is a registered student at {uni_name} in the",
        f"{dept_name} department (Expected Graduation: {grad_str}, CGPA: {cgpa_str}).",
        "",
        "The student is applying for a personal/non-academic internship opportunity",
        "to gain practical industry experience outside mandatory academic credit.",
        "Our office verifies their enrollment status and recommends them for",
        "consideration based on your organization's internship requirements.",
    ]
    if custom_note and custom_note.strip():
        note = custom_note.strip()
        raw_lines.append("")
        raw_lines.append("Coordinator Remarks:")
        for start in range(0, min(len(note), 320), 74):
            raw_lines.append(note[start:start + 74])

    raw_lines.extend([
        "",
        "Sincerely,",
        coord_name,
        f"University Coordinator ({coordinator.staff_id or 'Verified Staff'})",
        uni_name,
    ])

    stream_cmds = ["BT", "/F1 11 Tf", "56 760 Td", "16 TL"]
    for idx, line in enumerate(raw_lines):
        if idx == 0:
            stream_cmds.append("/F1 13 Tf")
        elif idx == 1:
            stream_cmds.append("/F1 11 Tf")
        stream_cmds.append(f"({_pdf_escape_ascii(line)}) Tj T*")
    stream_cmds.append("ET")
    content_bytes = "\n".join(stream_cmds).encode('ascii')

    objects = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        (
            b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n"
        ),
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        (
            f"5 0 obj << /Length {len(content_bytes)} >>\nstream\n".encode('ascii')
            + content_bytes
            + b"\nendstream\nendobj\n"
        ),
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = []
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)
    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode('ascii'))
    for off in offsets:
        pdf.extend(f"{off:010d} 00000 n \n".encode('ascii'))
    pdf.extend(
        f"trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode('ascii')
    )
    return bytes(pdf)


def _serialize_thread_summary(thread, viewer_user_id):
    last_msg = (
        RecommendationMessages.objects.filter(thread=thread)
        .select_related('sender_user')
        .order_by('-created_at')
        .first()
    )
    unread_count = RecommendationMessages.objects.filter(
        thread=thread,
        is_read=False,
    ).exclude(sender_user_id=viewer_user_id).count()
    letters = list(
        RecommendationMessages.objects.filter(
            thread=thread,
            is_recommendation_letter=True,
        )
        .select_related('sender_user')
        .order_by('-created_at')
    )
    applicant = thread.applicant
    student_user = applicant.user
    coord = thread.coordinator
    return {
        "thread_id": thread.thread_id,
        "status": thread.status,
        "university_name": thread.university_name,
        "created_at": thread.created_at,
        "updated_at": thread.updated_at,
        "unread_count": unread_count,
        "has_received_letter": bool(letters),
        "recommendation_letters": [
            {
                "message_id": msg.message_id,
                "file_name": msg.attachment_name or f"recommendation_letter_{msg.message_id}.pdf",
                "issued_by": f"{msg.sender_user.first_name} {msg.sender_user.last_name}",
                "issued_at": msg.created_at,
            }
            for msg in letters
        ],
        "student": {
            "applicant_id": applicant.applicant_id,
            "user_id": student_user.user_id,
            "name": f"{student_user.first_name} {student_user.last_name}",
            "email": student_user.email,
            "phone_number": student_user.phone_number,
            "university": applicant.university,
            "department": applicant.department,
            "cgpa": str(applicant.cgpa) if applicant.cgpa is not None else None,
            "graduation_year": applicant.graduation_year,
        },
        "coordinator": (
            {
                "coordinator_id": coord.coordinator_id,
                "user_id": coord.user_id,
                "name": f"{coord.user.first_name} {coord.user.last_name}",
                "email": coord.user.email,
                "university_name": coord.university_name,
                "department": coord.department,
            }
            if coord
            else None
        ),
        "last_message": (
            {
                "message_id": last_msg.message_id,
                "message_text": last_msg.message_text,
                "attachment_name": last_msg.attachment_name,
                "is_recommendation_letter": last_msg.is_recommendation_letter,
                "sender_name": f"{last_msg.sender_user.first_name} {last_msg.sender_user.last_name}",
                "created_at": last_msg.created_at,
            }
            if last_msg
            else None
        ),
    }


def _get_authorized_chat_thread(user, thread_id):
    thread = (
        RecommendationThreads.objects.select_related(
            'applicant__user',
            'applicant__category',
            'coordinator__user',
        )
        .filter(thread_id=thread_id)
        .first()
    )
    if not thread:
        return None, None, Response({"error": "Chat thread not found."}, status=status.HTTP_404_NOT_FOUND)

    if thread.applicant.user_id == user.user_id and thread.applicant.category_id in (1, 4):
        return thread, "student", None

    coordinator = UniversityCoordinators.objects.select_related('user').filter(user_id=user.user_id).first()
    if coordinator:
        q_univ = get_coordinator_university_q(coordinator.university_name, field="university_name")
        if RecommendationThreads.objects.filter(thread_id=thread.thread_id).filter(q_univ).exists():
            return thread, "coordinator", None

    return None, None, Response({"error": "You are not authorized to access this chat thread."}, status=status.HTTP_403_FORBIDDEN)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def recommendation_chat_threads(request):
    applicant = Applicants.objects.select_related('user', 'category').filter(user_id=request.user.user_id).first()
    if applicant:
        if applicant.category_id not in (1, 4):
            return Response(
                {"error": "Recommendation letter chat is only for University Students."},
                status=status.HTTP_403_FORBIDDEN,
            )
        uni_name = (applicant.university or '').strip()
        q_coord = get_coordinator_university_q(uni_name, field="university_name")
        matched_coord = UniversityCoordinators.objects.select_related('user').filter(
            q_coord,
            department__iexact=(applicant.department or '').strip(),
        ).first() if uni_name else None
        now = timezone.now()
        thread, created = RecommendationThreads.objects.get_or_create(
            applicant=applicant,
            defaults={
                "coordinator": matched_coord,
                "university_name": uni_name or "University",
                "status": "requested",
                "created_at": now,
                "updated_at": now,
            },
        )
        if not created and matched_coord and thread.coordinator_id is None:
            thread.coordinator = matched_coord
            thread.save(update_fields=['coordinator'])
        elif not created and matched_coord and thread.coordinator_id != matched_coord.coordinator_id:
            thread.coordinator = matched_coord
            thread.save(update_fields=['coordinator'])
        thread = RecommendationThreads.objects.select_related(
            'applicant__user', 'coordinator__user'
        ).get(thread_id=thread.thread_id)
        return Response({"threads": [_serialize_thread_summary(thread, request.user.user_id)]}, status=status.HTTP_200_OK)

    coordinator = UniversityCoordinators.objects.select_related('user').filter(user_id=request.user.user_id).first()
    if coordinator:
        q_univ = get_coordinator_university_q(coordinator.university_name, field="university_name")
        threads = (
            RecommendationThreads.objects.select_related('applicant__user', 'coordinator__user')
            .filter(
                q_univ,
                applicant__department__iexact=coordinator.department,
            )
            .order_by('-updated_at')
        )
        return Response(
            {"threads": [_serialize_thread_summary(t, request.user.user_id) for t in threads]},
            status=status.HTTP_200_OK,
        )

    return Response(
        {"error": "Chat is only available for University Students and University Coordinators."},
        status=status.HTTP_403_FORBIDDEN,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def recommendation_chat_messages(request, thread_id):
    thread, actor_role, err = _get_authorized_chat_thread(request.user, thread_id)
    if err:
        return err

    RecommendationMessages.objects.filter(
        thread=thread,
        is_read=False,
    ).exclude(sender_user_id=request.user.user_id).update(is_read=True)

    messages = (
        RecommendationMessages.objects.filter(thread=thread)
        .select_related('sender_user__role')
        .order_by('created_at', 'message_id')
    )
    return Response({
        "thread": _serialize_thread_summary(thread, request.user.user_id),
        "actor_role": actor_role,
        "messages": [
            {
                "message_id": msg.message_id,
                "sender_user_id": msg.sender_user_id,
                "sender_name": f"{msg.sender_user.first_name} {msg.sender_user.last_name}",
                "sender_role": msg.sender_user.role.role_name,
                "is_mine": msg.sender_user_id == request.user.user_id,
                "message_text": msg.message_text,
                "has_attachment": bool(msg.attachment_data),
                "attachment_name": msg.attachment_name,
                "attachment_mime": msg.attachment_mime,
                "is_recommendation_letter": bool(msg.is_recommendation_letter),
                "is_read": bool(msg.is_read),
                "created_at": msg.created_at,
            }
            for msg in messages
        ],
    }, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def recommendation_chat_send(request, thread_id):
    thread, actor_role, err = _get_authorized_chat_thread(request.user, thread_id)
    if err:
        return err

    message_text = (request.data.get('message_text') or '').strip()
    uploaded = request.FILES.get('attachment')
    generate_official_pdf = str(request.data.get('generate_official_letter', '')).lower() in ('1', 'true', 'yes')
    mark_letter_flag = str(request.data.get('is_recommendation_letter', '')).lower() in ('1', 'true', 'yes')

    att_name = None
    att_mime = None
    att_bytes = None
    is_letter = False

    if actor_role == "coordinator":
        coordinator = UniversityCoordinators.objects.select_related('user').get(user_id=request.user.user_id)
        if thread.coordinator_id is None:
            thread.coordinator = coordinator
        if generate_official_pdf:
            att_bytes = _build_recommendation_pdf_bytes(thread.applicant, coordinator, custom_note=message_text)
            safe_student = re.sub(r'[^a-zA-Z0-9_-]+', '_', f"{thread.applicant.user.first_name}_{thread.applicant.user.last_name}").strip('_') or 'student'
            att_name = f"Recommendation_Letter_{safe_student}.pdf"
            att_mime = "application/pdf"
            is_letter = True
            if not message_text:
                message_text = "Official recommendation letter issued. You may now apply for internships."
        elif uploaded:
            try:
                att_name, att_mime, att_bytes = _read_validated_upload(uploaded)
            except ValueError as exc:
                return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
            is_letter = mark_letter_flag
    else:
        if uploaded:
            try:
                att_name, att_mime, att_bytes = _read_validated_upload(uploaded)
            except ValueError as exc:
                return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    if not message_text and not att_bytes:
        return Response({"error": "Please enter a message or attach a file."}, status=status.HTTP_400_BAD_REQUEST)

    now = timezone.now()
    with transaction.atomic():
        msg = RecommendationMessages.objects.create(
            thread=thread,
            sender_user=request.user,
            message_text=message_text or None,
            attachment_name=att_name,
            attachment_mime=att_mime,
            attachment_data=att_bytes,
            is_recommendation_letter=is_letter,
            is_read=False,
            created_at=now,
        )
        if is_letter:
            thread.status = 'letter_issued'
        elif actor_role == 'coordinator' and thread.status == 'requested':
            thread.status = 'in_discussion'
        thread.updated_at = now
        thread.save(update_fields=['coordinator', 'status', 'updated_at'])

    if actor_role == 'student':
        q_coord = get_coordinator_university_q(thread.university_name, field="university_name")
        coords = UniversityCoordinators.objects.filter(
            q_coord,
            department__iexact=(thread.applicant.department or '').strip(),
        ).select_related('user')
        for coord in coords:
            create_user_notification(
                user=coord.user,
                title='Recommendation Letter Message',
                message=f"{thread.applicant.user.first_name} {thread.applicant.user.last_name}: {message_text[:120] or 'Sent an attachment'}",
                notification_type='recommendation_chat',
            )
    else:
        notif_title = 'Recommendation Letter Received' if is_letter else 'Coordinator Chat Reply'
        notif_msg = (
            f"{request.user.first_name} {request.user.last_name} issued your official recommendation letter."
            if is_letter
            else f"{request.user.first_name} {request.user.last_name}: {message_text[:120] or 'Sent an attachment'}"
        )
        create_user_notification(
            user=thread.applicant.user,
            title=notif_title,
            message=notif_msg,
            notification_type='recommendation_letter' if is_letter else 'recommendation_chat',
        )

    return Response({
        "message_id": msg.message_id,
        "thread_status": thread.status,
        "is_recommendation_letter": bool(msg.is_recommendation_letter),
        "attachment_name": msg.attachment_name,
        "created_at": msg.created_at,
    }, status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def recommendation_chat_message_detail(request, thread_id, message_id):
    thread, _, err = _get_authorized_chat_thread(request.user, thread_id)
    if err:
        return err

    msg = RecommendationMessages.objects.filter(
        thread=thread,
        message_id=message_id,
    ).first()
    if not msg:
        return Response({"error": "Message not found."}, status=status.HTTP_404_NOT_FOUND)

    if msg.sender_user_id != request.user.user_id:
        return Response(
            {"error": "You can only edit or delete your own messages."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == "PATCH":
        new_text = (request.data.get("message_text") or "").strip()
        if not new_text and not msg.attachment_data:
            return Response(
                {"error": "Message text cannot be empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        msg.message_text = new_text or None
        msg.save(update_fields=["message_text"])
        thread.updated_at = timezone.now()
        thread.save(update_fields=["updated_at"])
        return Response({
            "message_id": msg.message_id,
            "message_text": msg.message_text,
            "thread_status": thread.status,
        }, status=status.HTTP_200_OK)

    if Applications.objects.filter(recommendation_message=msg).exists():
        return Response(
            {"error": "This recommendation letter is already linked to a submitted application and cannot be deleted."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    msg.delete()
    if RecommendationMessages.objects.filter(thread=thread, is_recommendation_letter=True).exists():
        new_status = "letter_issued"
    elif RecommendationMessages.objects.filter(thread=thread).exclude(sender_user_id=thread.applicant.user_id).exists():
        new_status = "in_discussion"
    else:
        new_status = "requested"

    thread.status = new_status
    thread.updated_at = timezone.now()
    thread.save(update_fields=["status", "updated_at"])
    return Response({
        "deleted": True,
        "message_id": message_id,
        "thread_status": thread.status,
    }, status=status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def recommendation_chat_download(request, message_id):
    msg = (
        RecommendationMessages.objects.select_related('thread__applicant')
        .filter(message_id=message_id)
        .first()
    )
    if not msg or not msg.attachment_data:
        return Response({"error": "Attachment not found."}, status=status.HTTP_404_NOT_FOUND)

    allowed = False
    if msg.thread.applicant.user_id == request.user.user_id:
        allowed = True
    else:
        coordinator = UniversityCoordinators.objects.filter(user_id=request.user.user_id).first()
        if coordinator:
            q_univ = get_coordinator_university_q(coordinator.university_name, field="university_name")
            if RecommendationThreads.objects.filter(thread_id=msg.thread_id).filter(q_univ).exists():
                allowed = True
        if not allowed:
            company_admin = OrganizationAdmins.objects.filter(user_id=request.user.user_id).first()
            if company_admin and Applications.objects.filter(
                recommendation_message=msg,
                internship__organization=company_admin.organization,
            ).exists():
                allowed = True

    if not allowed:
        return Response({"error": "You are not authorized to download this file."}, status=status.HTTP_403_FORBIDDEN)

    raw_bytes = bytes(msg.attachment_data)
    response = HttpResponse(raw_bytes, content_type=msg.attachment_mime or 'application/octet-stream')
    safe_name = (msg.attachment_name or f"recommendation_letter_{message_id}.pdf").replace('"', '')
    response['Content-Disposition'] = f'attachment; filename="{safe_name}"'
    return response


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def application_cv_download(request, application_id):
    app = (
        Applications.objects.select_related('applicant', 'internship__organization')
        .filter(application_id=application_id)
        .first()
    )
    if not app:
        return Response({"error": "Application not found."}, status=status.HTTP_404_NOT_FOUND)

    allowed = app.applicant.user_id == request.user.user_id
    if not allowed:
        company_admin = OrganizationAdmins.objects.filter(user_id=request.user.user_id).first()
        if company_admin and app.internship.organization_id == company_admin.organization_id:
            allowed = True

    if not allowed:
        return Response({"error": "You are not authorized to download this CV."}, status=status.HTTP_403_FORBIDDEN)

    raw_bytes = bytes(app.cv_file_data) if app.cv_file_data else None
    mime_type = app.cv_file_mime
    file_name = app.cv_file_name
    if not raw_bytes:
        saved_cv = CandidateDocuments.objects.filter(applicant=app.applicant, document_type='cv').first()
        if saved_cv and saved_cv.file_data:
            raw_bytes = bytes(saved_cv.file_data)
            mime_type = saved_cv.file_mime
            file_name = saved_cv.file_name

    if not raw_bytes:
        return Response({"error": "CV file not found."}, status=status.HTTP_404_NOT_FOUND)

    response = HttpResponse(raw_bytes, content_type=mime_type or 'application/octet-stream')
    safe_name = (file_name or f"cv_application_{application_id}.pdf").replace('"', '')
    response['Content-Disposition'] = f'attachment; filename="{safe_name}"'
    return response


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def candidate_documents_list(request):
    try:
        applicant = Applicants.objects.select_related('category').get(user_id=request.user.user_id)
    except Applicants.DoesNotExist:
        return Response({"error": "Candidate profile not found."}, status=status.HTTP_404_NOT_FOUND)

    req = _get_candidate_requirements_status(applicant)
    cv_doc = req["cv_doc"]
    rec_doc = req["rec_doc"]
    chat_letter = req["chat_letter"]
    degree_doc = CandidateDocuments.objects.filter(applicant=applicant, document_type='degree_certificate').first()
    return Response({
        "category_id": applicant.category_id,
        "can_use_coordinator_chat": applicant.category_id in (1, 4),
        "has_skills": req["has_skills"],
        "has_cv": req["has_cv"],
        "has_recommendation_letter": req["has_recommendation_letter"],
        "has_degree_certificate": degree_doc is not None,
        "cv_document": (
            {
                "document_id": cv_doc.document_id,
                "file_name": cv_doc.file_name,
                "uploaded_at": cv_doc.uploaded_at,
            }
            if cv_doc
            else None
        ),
        "recommendation_document": (
            {
                "message_id": chat_letter.message_id,
                "file_name": chat_letter.attachment_name or f"recommendation_letter_{chat_letter.message_id}.pdf",
                "uploaded_at": chat_letter.created_at,
                "source": "coordinator_chat",
            }
            if chat_letter
            else (
                {
                    "document_id": rec_doc.document_id,
                    "file_name": rec_doc.file_name,
                    "uploaded_at": rec_doc.uploaded_at,
                    "source": "upload",
                }
                if rec_doc
                else None
            )
        ),
        "degree_certificate": (
            {
                "document_id": degree_doc.document_id,
                "file_name": degree_doc.file_name,
                "uploaded_at": degree_doc.uploaded_at,
            }
            if degree_doc
            else None
        ),
    }, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def candidate_document_upload(request):
    try:
        applicant = Applicants.objects.get(user_id=request.user.user_id)
    except Applicants.DoesNotExist:
        return Response({"error": "Candidate profile not found."}, status=status.HTTP_404_NOT_FOUND)

    doc_type = (request.data.get("document_type") or "").strip().lower()
    if doc_type not in ("cv", "recommendation_letter", "degree_certificate"):
        return Response(
            {"error": "document_type must be 'cv', 'recommendation_letter', or 'degree_certificate'."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    uploaded_file = request.FILES.get("file")
    if not uploaded_file:
        return Response({"error": "Please select a file to upload."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        file_name, file_mime, file_bytes = _read_validated_upload(uploaded_file)
    except ValueError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    now = timezone.now()
    with transaction.atomic():
        CandidateDocuments.objects.filter(applicant=applicant, document_type=doc_type).delete()
        doc = CandidateDocuments.objects.create(
            applicant=applicant,
            document_type=doc_type,
            file_name=file_name,
            file_path=f"db://candidate_documents/{applicant.applicant_id}/{doc_type}",
            file_mime=file_mime,
            file_data=file_bytes,
            uploaded_at=now,
        )

    return Response({
        "message": "Document uploaded successfully.",
        "document_id": doc.document_id,
        "document_type": doc.document_type,
        "file_name": doc.file_name,
        "uploaded_at": doc.uploaded_at,
    }, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def candidate_document_download(request, document_id):
    doc = (
        CandidateDocuments.objects.select_related('applicant')
        .filter(document_id=document_id)
        .first()
    )
    if not doc or not doc.file_data:
        return Response({"error": "Document not found."}, status=status.HTTP_404_NOT_FOUND)

    allowed = doc.applicant.user_id == request.user.user_id
    if not allowed:
        company_admin = OrganizationAdmins.objects.filter(user_id=request.user.user_id).first()
        if company_admin and Applications.objects.filter(
            applicant=doc.applicant,
            internship__organization=company_admin.organization,
        ).exists():
            allowed = True
    if not allowed:
        coordinator = UniversityCoordinators.objects.filter(user_id=request.user.user_id).first()
        if coordinator and doc.applicant.university:
            q_univ = get_coordinator_university_q(coordinator.university_name, field="university")
            if Applicants.objects.filter(applicant_id=doc.applicant_id).filter(q_univ).exists():
                allowed = True

    if not allowed:
        return Response({"error": "You are not authorized to download this document."}, status=status.HTTP_403_FORBIDDEN)

    response = HttpResponse(bytes(doc.file_data), content_type=doc.file_mime or 'application/octet-stream')
    safe_name = (doc.file_name or f"document_{document_id}.pdf").replace('"', '')
    response['Content-Disposition'] = f'attachment; filename="{safe_name}"'
    return response


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def candidate_document_delete(request, document_id):
    user_id = getattr(request.user, 'user_id', None) or getattr(request.user, 'pk', None)
    try:
        applicant = Applicants.objects.get(user_id=user_id)
    except Applicants.DoesNotExist:
        return Response({"error": "Candidate profile not found."}, status=status.HTTP_404_NOT_FOUND)

    doc = CandidateDocuments.objects.filter(
        document_id=document_id,
        applicant=applicant,
    ).first()
    if not doc:
        return Response({"error": "Document not found or does not belong to you."}, status=status.HTTP_404_NOT_FOUND)

    try:
        doc.delete()
    except Exception as e:
        return Response({"error": f"Delete failed: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return Response({"message": "Document deleted."}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def candidate_certificates(request):
    try:
        applicant = Applicants.objects.get(user_id=request.user.user_id)
    except Applicants.DoesNotExist:
        return Response({'error': 'Candidate profile not found.'}, status=status.HTTP_404_NOT_FOUND)

    certs = Certificates.objects.filter(
        placement__offer__application__applicant=applicant
    ).select_related(
        'placement__offer__application__internship__organization',
        'issued_by'
    ).order_by('-issue_date')

    data = []
    for cert in certs:
        try:
            internship = cert.placement.offer.application.internship
            org = internship.organization
            data.append({
                'certificate_id': cert.certificate_id,
                'certificate_number': cert.certificate_number,
                'certificate_file': cert.certificate_file,
                'issue_date': str(cert.issue_date) if cert.issue_date else None,
                'internship_title': internship.title,
                'organization_name': org.organization_name if org else None,
            })
        except Exception:
            continue

    return Response({'certificates': data})
