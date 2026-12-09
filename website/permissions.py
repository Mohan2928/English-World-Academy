from rest_framework.permissions import BasePermission

ROLE_SUPER_ADMIN = "super_admin"
ROLE_ADMIN = "admin"
ROLE_STAFF = "staff"
ROLE_STUDENT = "student"


def get_user_role(user):
    """
    Returns the role identifier for an authenticated user.
    Extensible architecture: additional roles (such as Teacher) can be added here
    in the future without rewriting view permission classes.
    """
    if not user or not user.is_authenticated:
        return None
    if user.is_superuser:
        return ROLE_SUPER_ADMIN
    if user.groups.filter(name="Super Admin").exists():
        return ROLE_SUPER_ADMIN
    if user.groups.filter(name="Admin").exists():
        return ROLE_ADMIN
    if user.is_staff or user.groups.filter(name="Staff").exists():
        return ROLE_STAFF
    if hasattr(user, "student_profile"):
        return ROLE_STUDENT
    return None


def is_admin_portal_user(user):
    return get_user_role(user) in {ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_STAFF}


class IsAcademyAdmin(BasePermission):
    """Admin portal access for administrative APIs.

    SUPER ADMIN / ADMIN / STAFF (including Django staff users) are allowed unless
    an endpoint applies stricter permissions.
    """
    message = "Access denied. Administrator privileges required."

    def has_permission(self, request, view):
        return bool(request.user and is_admin_portal_user(request.user))


class IsAcademySuperOrAdmin(BasePermission):
    message = "Access denied. Admin or super admin privileges required."

    def has_permission(self, request, view):
        return get_user_role(request.user) in {ROLE_SUPER_ADMIN, ROLE_ADMIN}


class IsAcademySuperAdmin(BasePermission):
    message = "Access denied. Super admin privileges required."

    def has_permission(self, request, view):
        return get_user_role(request.user) == ROLE_SUPER_ADMIN


def student_must_change_password(user):
    try:
        profile = user.student_profile
    except Exception:
        return False
    try:
        return bool(profile.security.must_change_password)
    except Exception:
        return False


def student_must_agree_to_terms(user):
    """Returns True if the user is an authenticated student who has not yet accepted terms."""
    try:
        profile = user.student_profile
    except Exception:
        return False
    try:
        return not bool(profile.security.agreed_to_terms)
    except Exception:
        return True


class IsStudentPasswordCurrent(BasePermission):
    """Blocks protected student functionality until mandatory first-login password change is completed."""
    message = "Password change required before accessing this resource."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return False
        if student_must_change_password(user):
            return False
        return True


class IsStudentTermsAgreed(BasePermission):
    """Blocks protected student functionality until Terms & Conditions and Privacy Policy are accepted."""
    message = "You must agree to the Terms & Conditions and Privacy Policy before accessing this resource."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return False
        if student_must_agree_to_terms(user):
            return False
        return True

