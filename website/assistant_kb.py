"""
Read-only public knowledge loader and deterministic grounded responder for the
optional English World Academy Visitor Assistant (Phase A).

Strict data boundaries:
- Reads ONLY active+public Courses (no fee, no internal courses) and published FAQs/Announcements.
- Never reads StudentProfile, CourseEnrollment, AuditLog, Contact, or learning/quiz data.
- Never hardcodes unverified academy contact details, addresses, or timings.
- Never executes SQL, ORM mutations, or tool calls from user input.
"""
import re

from .models import Announcement, Course, FAQ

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
        "courses": courses,
        "faqs": faqs,
        "announcements": announcements,
    }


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

    # 3. Match published FAQs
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

    # 4. Match public courses (specific course or general course list)
    wants_courses = any(w in q_tokens for w in ("course", "courses", "program", "programs", "class", "classes", "batch", "batches"))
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

    # 5. Match published announcements / notices
    wants_notices = any(w in q_tokens for w in ("announcement", "announcements", "notice", "notices", "update", "updates"))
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
