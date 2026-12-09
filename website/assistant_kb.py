"""
Read-only public knowledge loader and deterministic grounded responder for the
optional English World Academy Visitor Assistant (Phase A).

Strict data boundaries:
- Reads ONLY active+public Courses (no fee, no internal courses) and published FAQs/Announcements.
- Never reads StudentProfile, CourseEnrollment, AuditLog, Contact, or learning/quiz data.
- Never hardcodes unverified academy contact details, addresses, or timings.
- Never executes SQL, ORM mutations, or tool calls from user input.
"""
import json
import logging
import re
import urllib.error
import urllib.request

from django.conf import settings

from .models import Announcement, Course, FAQ

logger = logging.getLogger("website")

_STOPWORDS = {
    "a", "an", "the", "is", "are", "was", "were", "am", "be", "to", "of", "in",
    "on", "at", "for", "with", "about", "what", "which", "who", "how", "when",
    "where", "why", "can", "you", "i", "me", "my", "we", "do", "does", "please",
    "tell", "give", "show", "and", "or", "if", "any", "do", "there",
}

_RESTRICTED_KEYWORDS = (
    "fee", "fees", "price", "cost", "tuition", "payment",
    "password", "reset token", "student record", "student profile",
    "marks", "score", "grade", "quiz answer", "admin", "staff",
    "database", "sql", "enrollment status",
)


def _tokenize(text: str) -> set[str]:
    tokens = set(re.findall(r"[a-z0-9]+", (text or "").lower()))
    return {t for t in tokens if len(t) > 1 and t not in _STOPWORDS}


VERIFIED_ACADEMY_INFO = {
    "address": (
        "#66 Srinivas Nilaya, Lingyat Bhavan, Near Kadamba PG, "
        "2nd Cross, Jay Nagar, Dharwad – 580001, Karnataka."
    ),
    "phone_whatsapp": "+91 96066 12772",
    "working_hours": "Monday–Saturday, 9:00 AM–7:00 PM.",
}


def load_public_knowledge() -> dict:
    """Load read-only, public-safe academy courses, FAQs, and announcements."""
    courses = [
        {
            "name": c.name,
            "category": c.get_category_display() if hasattr(c, "get_category_display") else c.category,
            "duration": c.duration,
            "description": c.description,
        }
        for c in Course.objects.filter(is_active=True, is_public=True).order_by("id")
    ]

    faqs = [
        {"question": f.question, "answer": f.answer}
        for f in FAQ.objects.filter(is_published=True).order_by("display_order", "id")
    ]

    announcements = [
        {
            "title": a.title,
            "badge": a.badge_label,
            "content": a.content,
            "published_date": str(a.published_date) if a.published_date else "",
        }
        for a in Announcement.objects.filter(is_published=True).order_by("-published_date", "-id")[:10]
    ]

    return {
        "academy_info": dict(VERIFIED_ACADEMY_INFO),
        "courses": courses,
        "faqs": faqs,
        "announcements": announcements,
    }


def build_public_context_text(kb: dict) -> str:
    """Format public-only academy knowledge into a safe plain-text prompt context."""
    info = kb.get("academy_info") or {}
    lines = ["Verified Academy Information:"]
    if info.get("address"):
        lines.append(f"- Address: {info['address']}")
    if info.get("phone_whatsapp"):
        lines.append(f"- Phone / WhatsApp: {info['phone_whatsapp']}")
    if info.get("working_hours"):
        lines.append(f"- Working Hours: {info['working_hours']}")

    lines.append("\nVerified Public Courses:")
    if kb["courses"]:
        for c in kb["courses"]:
            dur = f" | Duration: {c['duration']}" if c.get("duration") else ""
            lines.append(f"- {c['name']} ({c['category']}{dur}): {c['description']}")
    else:
        lines.append("- None currently listed.")

    lines.append("\nPublished FAQs:")
    if kb["faqs"]:
        for f in kb["faqs"]:
            lines.append(f"- Q: {f['question']} | A: {f['answer']}")
    else:
        lines.append("- None published.")

    lines.append("\nPublished Announcements:")
    if kb["announcements"]:
        for a in kb["announcements"]:
            lines.append(f"- {a['title']}: {a['content']}")
    else:
        lines.append("- None published.")

    return "\n".join(lines)


def _query_ollama(user_message: str, kb: dict) -> str | None:
    """
    Optionally query a local Ollama HTTP server (/api/chat) using public-only context.
    Returns plain-text reply or None if disabled, unreachable, timed out, or invalid.
    """
    if not getattr(settings, "AI_OLLAMA_ENABLED", False):
        return None

    base_url = (getattr(settings, "AI_PROVIDER_URL", "") or "").strip().rstrip("/")
    if not (base_url.startswith("http://") or base_url.startswith("https://")):
        return None

    model_name = (getattr(settings, "AI_MODEL_NAME", "") or "llama3.2:3b").strip()
    timeout_sec = max(1, int(getattr(settings, "AI_REQUEST_TIMEOUT_SECONDS", 8)))

    system_prompt = (
        "You are the English World Academy Visitor Assistant. "
        "Answer visitor questions using ONLY the verified public academy information below, "
        "or give brief, helpful answers to small general questions. "
        "STRICT RULES: "
        "1) Never act as an English tutor, never grade quizzes, and never manage student progress. "
        "2) Never invent fees, timings, addresses, phone numbers, or policies. "
        "3) If verified information is not present below, advise the visitor to visit /contact. "
        "4) Reply in plain text only.\n\n"
        + build_public_context_text(kb)
    )

    payload = json.dumps({
        "model": model_name,
        "stream": False,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
    }).encode("utf-8")

    req = urllib.request.Request(
        url=f"{base_url}/api/chat",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
        data = json.loads(raw)
        if not isinstance(data, dict):
            return None
        msg = data.get("message")
        content = msg.get("content") if isinstance(msg, dict) else data.get("response")
        if not isinstance(content, str):
            return None
        cleaned = "".join(ch for ch in content if ch in ("\n", "\t") or (ord(ch) >= 32 and ord(ch) != 127)).strip()
        if not cleaned:
            return None
        return cleaned[:1500]
    except (urllib.error.URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError) as exc:
        logger.warning("Ollama assistant unavailable (%s)", type(exc).__name__)
        return None


def answer_visitor_question(query: str) -> dict:
    """
    Answer a visitor question deterministically from public-safe academy data.
    Returns {"reply": str, "source": str}.
    """
    text = (query or "").strip()
    lower = text.lower()
    q_tokens = _tokenize(text)

    # 1. Refuse fee, student/admin private data, grading, or credential queries
    if any(kw in lower for kw in _RESTRICTED_KEYWORDS):
        return {
            "reply": (
                "I can only share general information about public courses, published FAQs, "
                "and announcements. Fee details, admissions, and account-specific requests are "
                "handled directly by the academy office. Please visit the Contact page (/contact) for assistance."
            ),
            "source": "policy_boundary",
        }

    # 2. Small general greetings / help queries
    if lower in {"hi", "hello", "hey", "good morning", "good afternoon", "good evening", "help"} or (
        len(q_tokens) <= 2 and any(g in lower for g in ("hello", "hi", "help", "who are you"))
    ):
        return {
            "reply": (
                "Hello! I am the English World Academy Visitor Assistant. "
                "Ask me about our public courses, published FAQs, or recent announcements, "
                "or visit the Contact page (/contact) to speak with our academy team."
            ),
            "source": "general",
        }

    kb = load_public_knowledge()

    # Optional Phase B local Ollama model (falls back cleanly to Phase A if unavailable)
    ollama_reply = _query_ollama(text, kb)
    if ollama_reply:
        return {
            "reply": ollama_reply,
            "source": "ollama",
        }

    # 3. Verified academy contact/location/working-hours info
    asks_student_pii = "student" in q_tokens and any(
        w in q_tokens
        for w in ("email", "phone", "number", "mobile", "address", "name", "details", "info", "profile", "record", "records")
    )
    if asks_student_pii:
        return {
            "reply": (
                "I cannot share fee details, student records, admin information, or internal academy data. "
                "Please visit the Contact page (/contact) or Student/Admin portal as appropriate."
            ),
            "source": "policy_boundary",
        }

    asks_email = any(w in q_tokens for w in ("email", "mail")) or "e-mail" in lower
    asks_batch_or_admission = any(
        w in q_tokens
        for w in ("batch", "batches", "admission", "admissions", "enroll", "enrol", "enrollment", "enrolment")
    )
    asks_address = (not asks_email) and any(
        w in q_tokens for w in ("address", "location", "located", "where", "dharwad", "directions", "map", "maps")
    )
    asks_phone = (
        any(w in q_tokens for w in ("phone", "whatsapp", "call", "mobile", "number", "telephone"))
        or "contact number" in lower
    )
    asks_hours = (not asks_batch_or_admission) and (
        any(
            w in q_tokens
            for w in ("hours", "timing", "timings", "open", "opens", "close", "closes", "monday", "saturday", "sunday", "weekend")
        )
        or "working hours" in lower
        or "opening hours" in lower
        or "office hours" in lower
    )

    if asks_address or asks_phone or asks_hours:
        info = kb.get("academy_info") or {}
        parts = []
        if asks_address and info.get("address"):
            parts.append(f"Address: {info['address']}")
        if asks_phone and info.get("phone_whatsapp"):
            parts.append(f"Phone / WhatsApp: {info['phone_whatsapp']}")
        if asks_hours and info.get("working_hours"):
            parts.append(f"Working hours: {info['working_hours']}")
        if parts:
            return {
                "reply": "\n".join(parts),
                "source": "academy_info",
            }

    if asks_email:
        return {
            "reply": (
                "I don't have verified information on that question right now. "
                "Please visit our Contact page (/contact) so our academy team can help you directly."
            ),
            "source": "fallback",
        }

    # 4. Match published FAQs
    best_faq = None
    best_faq_score = 0
    for faq in kb["faqs"]:
        f_tokens = _tokenize(faq["question"] + " " + faq["answer"])
        score = len(q_tokens & f_tokens)
        if score > best_faq_score:
            best_faq_score = score
            best_faq = faq
    if best_faq and best_faq_score >= 2:
        return {
            "reply": f"{best_faq['question']}\n{best_faq['answer']}",
            "source": "faq",
        }

    # 5. Match specific public courses (unless asking specifically about notices, batch timings, or admissions)
    wants_notices = any(w in q_tokens for w in ("announcement", "announcements", "notice", "notices", "update", "updates"))
    wants_courses = any(w in q_tokens for w in ("course", "courses", "program", "programs", "class", "classes", "batch", "batches"))
    if not wants_notices and not asks_batch_or_admission:
        best_course = None
        best_course_score = 0
        for c in kb["courses"]:
            c_tokens = _tokenize(f"{c['name']} {c['category']} {c['description']}")
            score = len(q_tokens & c_tokens)
            if score > best_course_score:
                best_course_score = score
                best_course = c

        if best_course and best_course_score >= 2:
            dur = f" (Duration: {best_course['duration']})" if best_course.get("duration") else ""
            return {
                "reply": (
                    f"{best_course['name']} [{best_course['category']}]{dur}\n"
                    f"{best_course['description']}\n\n"
                    "For admission guidance or batch enquiries, please visit /courses or /contact."
                ),
                "source": "course",
            }

    # 6. Match published announcements / notices
    best_notice = None
    best_notice_score = 0
    for n in kb["announcements"]:
        n_tokens = _tokenize(f"{n['title']} {n['content']}")
        score = len(q_tokens & n_tokens)
        if score > best_notice_score:
            best_notice_score = score
            best_notice = n
    if best_notice and best_notice_score >= 2:
        return {
            "reply": f"{best_notice['title']}: {best_notice['content']}",
            "source": "announcement",
        }
    if wants_notices and kb["announcements"]:
        latest = kb["announcements"][0]
        return {
            "reply": f"Latest announcement - {latest['title']}: {latest['content']}",
            "source": "announcement",
        }

    # Do not invent batch timings or admission details via generic course list
    if asks_batch_or_admission:
        return {
            "reply": (
                "I don't have verified information on that question right now. "
                "Please visit our Contact page (/contact) so our academy team can help you directly."
            ),
            "source": "fallback",
        }

    # 6. General course list query
    if wants_courses and kb["courses"]:
        names = ", ".join(c["name"] for c in kb["courses"][:8])
        return {
            "reply": (
                f"English World Academy currently lists {len(kb['courses'])} public course(s): {names}. "
                "You can view full course details at /courses or send an enquiry at /contact."
            ),
            "source": "course_list",
        }

    # 6. Safe fallback when reliable information is unavailable
    return {
        "reply": (
            "I don't have verified information on that question right now. "
            "Please visit our Contact page (/contact) so our academy team can help you directly."
        ),
        "source": "fallback",
    }
