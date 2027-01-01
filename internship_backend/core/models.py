# This is an auto-generated Django model module.
# You'll have to do the following manually to clean this up:
#   * Rearrange models' order
#   * Make sure each model has one field with primary_key=True
#   * Make sure each ForeignKey and OneToOneField has `on_delete` set to the desired behavior
#   * Remove `managed = False` lines if you wish to allow Django to create, modify, and delete the table
# Feel free to rename the models, but don't rename db_table values or field names.
from django.db import models


class AdvisorAssignments(models.Model):
    assignment_id = models.BigAutoField(primary_key=True)
    placement = models.OneToOneField('Placements', models.CASCADE)
    advisor = models.ForeignKey('CompanyAdvisors', models.DO_NOTHING)
    assigned_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'advisor_assignments'


class ApplicantInterests(models.Model):
    pk = models.CompositePrimaryKey('applicant_id', 'interest_id')
    applicant = models.ForeignKey('Applicants', models.CASCADE)
    interest = models.ForeignKey('Interests', models.CASCADE)

    class Meta:
        managed = False
        db_table = 'applicant_interests'


class ApplicantSkills(models.Model):
    pk = models.CompositePrimaryKey('applicant_id', 'skill_id')
    applicant = models.ForeignKey('Applicants', models.CASCADE)
    skill = models.ForeignKey('Skills', models.CASCADE)

    class Meta:
        managed = False
        db_table = 'applicant_skills'


class Applicants(models.Model):
    applicant_id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField('Users', models.DO_NOTHING)
    category = models.ForeignKey('CandidateCategories', models.DO_NOTHING)
    university = models.CharField(max_length=255, blank=True, null=True)
    department = models.CharField(max_length=255, blank=True, null=True)
    cgpa = models.DecimalField(max_digits=4, decimal_places=2, blank=True, null=True)
    graduation_year = models.SmallIntegerField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'applicants'


class Applications(models.Model):
    application_id = models.BigAutoField(primary_key=True)
    applicant = models.ForeignKey(Applicants, models.DO_NOTHING)
    internship = models.ForeignKey('Internships', models.DO_NOTHING)
    cover_letter = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=20)
    applied_at = models.DateTimeField()
    updated_at = models.DateTimeField()
    recommendation_message = models.ForeignKey('RecommendationMessages', models.SET_NULL, blank=True, null=True)
    cv_file_name = models.CharField(max_length=255, blank=True, null=True)
    cv_file_mime = models.CharField(max_length=120, blank=True, null=True)
    cv_file_data = models.BinaryField(blank=True, null=True)
    portfolio_url = models.TextField(blank=True, null=True)
    preferred_start_date = models.DateField(blank=True, null=True)
    availability_duration = models.CharField(max_length=100, blank=True, null=True)
    contact_phone = models.CharField(max_length=30, blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'applications'
        unique_together = (('applicant', 'internship'),)


class AttendanceRecords(models.Model):
    attendance_id = models.BigAutoField(primary_key=True)
    placement = models.ForeignKey('Placements', models.CASCADE)
    recorded_by = models.ForeignKey('Users', models.DO_NOTHING, db_column='recorded_by')
    attendance_date = models.DateField()
    status = models.CharField(max_length=20)
    remarks = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'attendance_records'
        unique_together = (('placement', 'attendance_date'),)


class AuditLogs(models.Model):
    audit_id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey('Users', models.SET_NULL, blank=True, null=True)
    action = models.CharField(max_length=100)
    entity_type = models.CharField(max_length=100, blank=True, null=True)
    entity_id = models.BigIntegerField(blank=True, null=True)
    details = models.TextField(blank=True, null=True)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'audit_logs'


class CandidateCategories(models.Model):
    category_id = models.BigAutoField(primary_key=True)
    category_name = models.CharField(unique=True, max_length=50)

    class Meta:
        managed = False
        db_table = 'candidate_categories'


class CandidateDocuments(models.Model):
    document_id = models.BigAutoField(primary_key=True)
    applicant = models.ForeignKey(Applicants, models.CASCADE)
    document_type = models.CharField(max_length=50)
    file_name = models.CharField(max_length=255)
    file_path = models.TextField()
    file_mime = models.CharField(max_length=120, blank=True, null=True)
    file_data = models.BinaryField(blank=True, null=True)
    uploaded_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'candidate_documents'


class Certificates(models.Model):
    certificate_id = models.BigAutoField(primary_key=True)
    placement = models.OneToOneField('Placements', models.DO_NOTHING)
    issued_by = models.ForeignKey('Users', models.DO_NOTHING, db_column='issued_by')
    certificate_number = models.CharField(unique=True, max_length=100)
    certificate_file = models.TextField()
    issue_date = models.DateField()

    class Meta:
        managed = False
        db_table = 'certificates'


class CompanyAdvisors(models.Model):
    advisor_id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField('Users', models.DO_NOTHING)
    organization = models.ForeignKey('Organizations', models.DO_NOTHING)
    specialization = models.CharField(max_length=255, blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'company_advisors'


class Evaluations(models.Model):
    evaluation_id = models.BigAutoField(primary_key=True)
    placement = models.ForeignKey('Placements', models.CASCADE)
    evaluator = models.ForeignKey('Users', models.DO_NOTHING)
    evaluation_type = models.CharField(max_length=30)
    score = models.DecimalField(max_digits=5, decimal_places=2, blank=True, null=True)
    feedback = models.TextField(blank=True, null=True)
    evaluation_date = models.DateField()
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'evaluations'


class Interests(models.Model):
    interest_id = models.BigAutoField(primary_key=True)
    interest_name = models.CharField(unique=True, max_length=100)

    class Meta:
        managed = False
        db_table = 'interests'


class InternshipReports(models.Model):
    report_id = models.BigAutoField(primary_key=True)
    placement = models.ForeignKey('Placements', models.CASCADE)
    report_title = models.CharField(max_length=255)
    report_content = models.TextField()
    submitted_at = models.DateTimeField()
    status = models.CharField(max_length=20)
    feedback = models.TextField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'internship_reports'


class InternshipSkills(models.Model):
    pk = models.CompositePrimaryKey('internship_id', 'skill_id')
    internship = models.ForeignKey('Internships', models.CASCADE)
    skill = models.ForeignKey('Skills', models.CASCADE)

    class Meta:
        managed = False
        db_table = 'internship_skills'


class Internships(models.Model):
    internship_id = models.BigAutoField(primary_key=True)
    organization = models.ForeignKey('Organizations', models.DO_NOTHING)
    title = models.CharField(max_length=255)
    description = models.TextField()
    requirements = models.TextField(blank=True, null=True)
    location = models.CharField(max_length=255, blank=True, null=True)
    internship_type = models.CharField(max_length=50, blank=True, null=True)
    application_deadline = models.DateField(blank=True, null=True)
    start_date = models.DateField(blank=True, null=True)
    end_date = models.DateField(blank=True, null=True)
    available_positions = models.IntegerField()
    status = models.CharField(max_length=20)
    created_at = models.DateTimeField()
    accepts_non_academic = models.BooleanField(default=True)
    requires_recommendation_letter = models.BooleanField(default=True)
    requires_cv = models.BooleanField(default=True)
    min_cgpa = models.DecimalField(max_digits=3, decimal_places=2, blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'internships'


class Notifications(models.Model):
    notification_id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey('Users', models.CASCADE)
    title = models.CharField(max_length=255)
    message = models.TextField()
    notification_type = models.CharField(max_length=50, blank=True, null=True)
    is_read = models.BooleanField()
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'notifications'


class Offers(models.Model):
    offer_id = models.BigAutoField(primary_key=True)
    application = models.OneToOneField(Applications, models.DO_NOTHING)
    offer_date = models.DateField()
    response_deadline = models.DateField(blank=True, null=True)
    status = models.CharField(max_length=20)
    responded_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'offers'


class OrganizationAdmins(models.Model):
    organization_admin_id = models.BigAutoField(primary_key=True)
    organization = models.ForeignKey('Organizations', models.DO_NOTHING)
    user = models.OneToOneField('Users', models.DO_NOTHING)
    assigned_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'organization_admins'


class Organizations(models.Model):
    organization_id = models.BigAutoField(primary_key=True)
    organization_name = models.CharField(max_length=255)
    email = models.CharField(unique=True, max_length=255)
    phone = models.CharField(max_length=20, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    tin_number = models.CharField(max_length=10, blank=True, null=True)
    website = models.CharField(max_length=255, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    approval_status = models.CharField(max_length=20)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'organizations'


class Placements(models.Model):
    placement_id = models.BigAutoField(primary_key=True)
    offer = models.OneToOneField(Offers, models.DO_NOTHING)
    actual_start_date = models.DateField(blank=True, null=True)
    actual_end_date = models.DateField(blank=True, null=True)
    status = models.CharField(max_length=20)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'placements'


class ProgressRecords(models.Model):
    progress_id = models.BigAutoField(primary_key=True)
    placement = models.ForeignKey(Placements, models.CASCADE)
    recorded_by = models.ForeignKey('Users', models.DO_NOTHING, db_column='recorded_by')
    progress_date = models.DateField()
    progress_description = models.TextField()
    challenges = models.TextField(blank=True, null=True)
    achievements = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'progress_records'


class Recommendations(models.Model):
    recommendation_id = models.BigAutoField(primary_key=True)
    applicant = models.ForeignKey(Applicants, models.CASCADE)
    internship = models.ForeignKey(Internships, models.CASCADE)
    similarity_score = models.DecimalField(max_digits=6, decimal_places=5)
    generated_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'recommendations'
        unique_together = (('applicant', 'internship'),)


class RecommendationThreads(models.Model):
    thread_id = models.BigAutoField(primary_key=True)
    applicant = models.OneToOneField(Applicants, models.CASCADE)
    coordinator = models.ForeignKey('UniversityCoordinators', models.SET_NULL, blank=True, null=True)
    university_name = models.CharField(max_length=255)
    status = models.CharField(max_length=30)
    created_at = models.DateTimeField()
    updated_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'recommendation_threads'


class RecommendationMessages(models.Model):
    message_id = models.BigAutoField(primary_key=True)
    thread = models.ForeignKey(RecommendationThreads, models.CASCADE)
    sender_user = models.ForeignKey('Users', models.CASCADE, db_column='sender_user_id')
    message_text = models.TextField(blank=True, null=True)
    attachment_name = models.CharField(max_length=255, blank=True, null=True)
    attachment_mime = models.CharField(max_length=120, blank=True, null=True)
    attachment_data = models.BinaryField(blank=True, null=True)
    is_recommendation_letter = models.BooleanField(default=False)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'recommendation_messages'


class Roles(models.Model):
    role_id = models.BigAutoField(primary_key=True)
    role_name = models.CharField(unique=True, max_length=50)

    class Meta:
        managed = False
        db_table = 'roles'


class Skills(models.Model):
    skill_id = models.BigAutoField(primary_key=True)
    skill_name = models.CharField(unique=True, max_length=100)

    class Meta:
        managed = False
        db_table = 'skills'


class StudentVerifications(models.Model):
    verification_id = models.BigAutoField(primary_key=True)
    applicant = models.ForeignKey(Applicants, models.DO_NOTHING)
    coordinator = models.ForeignKey('UniversityCoordinators', models.DO_NOTHING)
    status = models.CharField(max_length=20)
    remarks = models.TextField(blank=True, null=True)
    reviewed_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'student_verifications'


class UniversityCoordinators(models.Model):
    coordinator_id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField('Users', models.DO_NOTHING)
    staff_id = models.CharField(max_length=100, blank=True, null=True)
    university_name = models.CharField(max_length=255)
    department = models.CharField(max_length=255, blank=True, null=True)
    approval_status = models.CharField(max_length=20, default='approved')

    class Meta:
        managed = False
        db_table = 'university_coordinators'


class Users(models.Model):
    user_id = models.BigAutoField(primary_key=True)
    role = models.ForeignKey(Roles, models.DO_NOTHING)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    email = models.CharField(unique=True, max_length=255)
    password_hash = models.TextField()
    phone_number = models.CharField(max_length=20, blank=True, null=True)
    profile_picture = models.TextField(blank=True, null=True)
    must_change_password = models.BooleanField(default=False)
    created_at = models.DateTimeField()
    updated_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'users'
    @property
    def is_authenticated(self):
        return True

    @property
    def is_anonymous(self):
        return False
