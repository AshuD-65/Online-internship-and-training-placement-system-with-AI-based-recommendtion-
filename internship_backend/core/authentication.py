
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import Users


class ExistingUsersJWTAuthentication(JWTAuthentication):
    def get_user(self, validated_token):
        user_id = validated_token.get('user_id')

        if user_id is None:
            raise AuthenticationFailed('Token contains no user ID.')

        try:
            user = Users.objects.select_related('role').get(user_id=user_id)
        except Users.DoesNotExist:
            raise AuthenticationFailed('User not found.')

        if user.role.role_name == 'Company Admin':
            from .models import Organizations
            organization = Organizations.objects.filter(organizationadmins__user=user).first()
            if organization and organization.approval_status == 'rejected':
                raise AuthenticationFailed('This organization was rejected and access is disabled.')

        return user
