from datetime import timedelta
from django.utils import timezone
from .models import LoginAttemptTracker

MAX_FAILED_ATTEMPTS = 5
WINDOW_SECONDS = 300       # 5 minutes
BLOCK_SECONDS = 3600       # 1 hour


def normalize_identifier(identifier: str) -> str:
    """Normalize identifier (email/username) for consistent tracking."""
    return (identifier or "").strip().lower()


def check_login_blocked(scope: str, identifier: str) -> tuple[bool, int]:
    """
    Check if the account/identifier is currently blocked due to excess failed attempts.
    Returns (is_blocked: bool, remaining_seconds: int).
    """
    norm_id = normalize_identifier(identifier)
    if not norm_id:
        return False, 0

    try:
        tracker = LoginAttemptTracker.objects.filter(scope=scope, identifier=norm_id).first()
        if not tracker or not tracker.blocked_until:
            return False, 0

        now = timezone.now()
        if now < tracker.blocked_until:
            remaining = int((tracker.blocked_until - now).total_seconds())
            return True, max(1, remaining)

        # Block duration has expired -> clear block and reset counter
        tracker.failed_attempts = 0
        tracker.first_failed_at = None
        tracker.blocked_until = None
        tracker.save(update_fields=["failed_attempts", "first_failed_at", "blocked_until"])
        return False, 0
    except Exception:
        # Fallback safely if database encounters transient error
        return False, 0


def record_failed_login(scope: str, identifier: str) -> tuple[bool, int, int]:
    """
    Record a failed login attempt within the 5-minute rolling window.
    If failed attempts reach 5, blocks login for 1 hour.
    Returns (is_blocked: bool, failed_attempts: int, block_duration_seconds: int).
    """
    norm_id = normalize_identifier(identifier)
    if not norm_id:
        return False, 0, 0

    now = timezone.now()
    tracker, _ = LoginAttemptTracker.objects.get_or_create(
        scope=scope,
        identifier=norm_id,
        defaults={"first_failed_at": now, "failed_attempts": 0},
    )

    # If already blocked and still within block window
    if tracker.blocked_until and now < tracker.blocked_until:
        remaining = int((tracker.blocked_until - now).total_seconds())
        return True, tracker.failed_attempts, max(1, remaining)

    # Check if the existing attempts fall outside the 5-minute window
    if tracker.first_failed_at and (now - tracker.first_failed_at).total_seconds() > WINDOW_SECONDS:
        # Window expired -> start a new 5-minute window starting with this failed attempt
        tracker.failed_attempts = 1
        tracker.first_failed_at = now
        tracker.last_failed_at = now
        tracker.blocked_until = None
    else:
        # Within the 5-minute window
        tracker.failed_attempts += 1
        tracker.last_failed_at = now
        if not tracker.first_failed_at:
            tracker.first_failed_at = now

    if tracker.failed_attempts >= MAX_FAILED_ATTEMPTS:
        # 5 or more failures within 5 minutes -> block for 1 hour
        tracker.blocked_until = now + timedelta(seconds=BLOCK_SECONDS)
        tracker.save()
        return True, tracker.failed_attempts, BLOCK_SECONDS

    tracker.save()
    return False, tracker.failed_attempts, 0


def record_successful_login(scope: str, identifier: str) -> None:
    """
    Successful login resets the failed-attempt counter and removes any block.
    """
    norm_id = normalize_identifier(identifier)
    if not norm_id:
        return

    try:
        LoginAttemptTracker.objects.filter(scope=scope, identifier=norm_id).delete()
    except Exception:
        pass
