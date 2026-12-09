from .models import AuditLog


SENSITIVE_KEYS = {"password", "temporary_password", "temp_password", "token", "reset_token", "secret", "csrfmiddlewaretoken"}


def _safe_metadata(meta):
    if not isinstance(meta, dict):
        return {}
    cleaned = {}
    for k, v in meta.items():
        if str(k).lower() in SENSITIVE_KEYS:
            continue
        cleaned[str(k)] = v
    return cleaned


def log_action(*, actor=None, action, target_type="", target_id="", summary="", metadata=None):
    try:
        AuditLog.objects.create(
            actor=actor if getattr(actor, "is_authenticated", False) else None,
            action=action,
            target_type=str(target_type or "")[:64],
            target_id=str(target_id or "")[:64],
            summary=(summary or "")[:2000],
            metadata=_safe_metadata(metadata or {}),
        )
    except Exception:
        # Audit logging must never break primary flow; failures are intentionally silent here.
        return None
