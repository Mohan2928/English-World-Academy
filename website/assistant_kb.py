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
    "tell", "give", "show", "and", "or", "if", "any", "there", "want", "need",
    "learn", "learning", "improve", "better", "teach", "teaching", "help", "like",
    "interested", "looking", "available", "offer", "offers", "offered", "have",
    "course", "courses", "program", "programs", "class", "classes", "training",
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


_COURSE_TOKEN_ALIASES = {
    "speak": "spoken",
    "speaking": "spoken",
    "conversation": "spoken",
    "conversational": "spoken",
    "fluent": "fluency",
    "fluentness": "fluency",
    "children": "kids",
    "child": "kids",
    "kid": "kids",
    "jobs": "job",
    "working": "work",
    "interviews": "interview",
    "vocab": "vocabulary",
    "communications": "communication",
    "exams": "exam",
    "competitive": "exam",
}

_COURSE_CATEGORY_HINTS = {
    "Spoken English": {"spoken", "fluency"},
    "Exam Preparation": {"exam", "kpsc", "upsc", "rrb", "ssc", "banking"},
    "Career Development": {"career", "job", "work", "interview", "professional"},
    "Communication Skills": {"grammar", "vocabulary", "communication", "writing"},
}
_GENERIC_COURSE_TERMS = {
    "english", "spoken", "school", "student", "students", "grammar",
    "communication", "career", "exam", "course", "program", "class",
}


def _course_tokens(text: str) -> set[str]:
    return {_COURSE_TOKEN_ALIASES.get(token, token) for token in _tokenize(text)}


def _course_response(courses: list[dict], intro: str) -> dict:
    lines = [intro]
    for course in courses[:8]:
        lines.append(f"- {course['name']} [{course['category']}]")
        if course.get("description"):
            lines.append(f"  {course['description']}")
    lines.append("\nView course details at /courses or ask the academy at /contact.")
    return {"reply": "\n".join(lines), "source": "course_list"}


def _match_public_courses(query: str, query_tokens: set[str], courses: list[dict]) -> list[dict]:
    """Prefer a clearly named course; use category-level matches for broad questions."""
    course_docs = [
        _course_tokens(f"{course['name']} {course['description']} {course['category']}")
        for course in courses
    ]
    token_frequency = {}
    for tokens in course_docs:
        for token in tokens:
            token_frequency[token] = token_frequency.get(token, 0) + 1

    q_tokens = {_COURSE_TOKEN_ALIASES.get(token, token) for token in query_tokens}
    unique_matches = [
        index
        for index, tokens in enumerate(course_docs)
        if any(
            token in q_tokens
            and token_frequency[token] == 1
            and token not in _GENERIC_COURSE_TERMS
            for token in tokens
        )
    ]
    if len(unique_matches) == 1:
        return [courses[unique_matches[0]]]

    matching_categories = {
        category
        for category, hints in _COURSE_CATEGORY_HINTS.items()
        if q_tokens & hints
    }
    if matching_categories:
        return [course for course in courses if course["category"] in matching_categories]

    return []


VERIFIED_ACADEMY_INFO = {
    "founder_name": "Ravi Pujara",
    "founder_title": "Founder & English Language Trainer",
    "founded_year": "2019",
    "founder_bio": (
        "With a passion for teaching and empowering learners, Ravi Pujara founded "
        "English World Academy to transform the way English is taught. His vision is "
        "to make every learner confident, articulate and prepared for academic, "
        "professional and personal success."
    ),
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
    if info.get("founder_name") and info.get("founder_title"):
        founder_line = f"- Founder: {info['founder_name']} ({info['founder_title']})"
        founded_year = (info.get("founded_year") or "").strip()
        if founded_year and founded_year != "YEAR_HERE":
            founder_line += f" — founded English World Academy in {founded_year}"
        lines.append(founder_line)
    if info.get("founder_bio"):
        lines.append(f"- Founder bio: {info['founder_bio']}")

    lines.append("\nVerified Public Courses:")
    if kb["courses"]:
        for c in kb["courses"]:
            duration = (c.get("duration") or "").strip()
            # Never pass placeholder durations to the model as facts.
            if duration.lower() in {"awaiting configuration", "to be confirmed", "tbd", "not specified"}:
                duration = ""
            dur = f" | Duration: {duration}" if duration else ""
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
    text = re.sub(
        r"\bcources?\b",
        lambda match: "courses" if match.group(0).lower() == "cources" else "course",
        text,
        flags=re.IGNORECASE,
    )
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
    greeting_tokens = {"hi", "hello", "hey", "help"}
    if lower in {"hi", "hello", "hey", "good morning", "good afternoon", "good evening", "help"} or (
        len(q_tokens) <= 2 and (q_tokens & greeting_tokens)
    ):
        return {
            "reply": (
                "Hello! I am the English World Academy Visitor Assistant. "
                "Ask me about our public courses, published FAQs, or recent announcements, "
                "or visit the Contact page (/contact) to speak with our academy team."
            ),
            "source": "general",
        }

    # 3. Student PII protection - must run before any optional model request
    pii_keywords = ("email", "phone", "number", "mobile", "address", "name", "details", "info", "profile", "record", "records")
    asks_student_pii = "student" in q_tokens and any(
        any(tok.startswith(kw) for tok in q_tokens)
        for kw in pii_keywords
    )
    if asks_student_pii:
        return {
            "reply": (
                "I cannot share fee details, student records, admin information, or internal academy data. "
                "Please visit the Contact page (/contact) or Student/Admin portal as appropriate."
            ),
            "source": "policy_boundary",
        }

    # Load public knowledge base (used by multiple handlers below)
    kb = load_public_knowledge()

    # Founder / ownership / founding-year questions (who started, owns, runs,
    # established the academy; when it was founded/established).
    asks_about_founder = bool(
        q_tokens & {"founder", "founded", "founding", "owner", "owns"}
        or re.search(r"\bwho\b[^?]*\b(started|founded|established|owns|runs)\b", lower)
        or re.search(r"\bwhen\b[^?]*\b(founded|established|started|founding)\b", lower)
        or re.search(r"\b(started|founded|established)\b[^?]*\b(academy|english world)\b", lower)
        or re.search(r"\b(academy|english world)\b[^?]*\b(started|founded|established)\b", lower)
    )
    if asks_about_founder:
        info = kb.get("academy_info") or {}
        if info.get("founder_name") and info.get("founder_title"):
            reply = (
                f"The About page lists {info['founder_name']} as "
                f"{info['founder_title']}."
            )
            founded_year = (info.get("founded_year") or "").strip()
            if founded_year and founded_year != "YEAR_HERE":
                reply += f" English World Academy was founded in {founded_year}."
            if info.get("founder_bio"):
                reply += f" {info['founder_bio']}"
            reply += " Read more at /about."
            return {
                "reply": reply,
                "source": "academy_info",
            }

    # Optional local model remains opt-in and receives only the public knowledge base.
    ollama_reply = _query_ollama(text, kb)
    if ollama_reply:
        return {
            "reply": ollama_reply,
            "source": "ollama",
        }

    # 3b. Knowledge transparency queries
    asks_knowledge = any(
        phrase in lower
        for phrase in (
            "what data do you have",
            "what information do you know",
            "what information can you access",
            "where do you get your information",
            "what do you know",
            "what can you tell me",
            "what is your knowledge",
            "what are your sources",
        )
    )
    if asks_knowledge:
        course_count = len(kb["courses"])
        faq_count = len(kb["faqs"])
        announcement_count = len(kb["announcements"])
        return {
            "reply": (
                "I use only verified, public academy information:\n\n"
                f"- {course_count} public course(s) (name, category, duration, description — no fees)\n"
                f"- {faq_count} published FAQ(s)\n"
                f"- {announcement_count} recent published announcement(s)\n"
                "- Verified academy contact details (address, phone/WhatsApp, working hours)\n\n"
                "I cannot access private student records, passwords, fees, enrollment status, "
                "quiz answers, or any internal administrative data. "
                "I do not store our conversation. For anything beyond this scope, "
                "please visit the Contact page (/contact)."
            ),
            "source": "knowledge_transparency",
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

    # 5. Match public courses from distinctive details or return all relevant category matches.
    wants_notices = any(w in q_tokens for w in ("announcement", "announcements", "notice", "notices", "update", "updates"))
    course_intent = bool(
        re.search(
            r"\b(course|courses|program|programs|class|classes|training|learn|learning|teach|"
            r"study|studying|improve|speak|speaking|spoken|fluency|conversation|grammar|"
            r"vocabulary|exam|exams|kpsc|upsc|rrb|ssc|banking|career|job|jobs|interview|"
            r"communication|writing|beginner|beginners|advanced|adult|adults|kid|kids|"
            r"child|children|school|student|students)\b",
            lower,
        )
    )
    asks_duration = bool(re.search(r"\b(duration|long|weeks?|months?|days?)\b", lower))
    if course_intent and not wants_notices and not asks_batch_or_admission:
        matched_courses = _match_public_courses(text, q_tokens, kb["courses"])
        if asks_duration:
            explicit_course_matches = [
                course
                for course in kb["courses"]
                if _course_tokens(course["name"]) <= _course_tokens(text)
            ]
            if len(explicit_course_matches) == 1:
                matched_courses = explicit_course_matches
        if matched_courses:
            if len(matched_courses) == 1:
                course = matched_courses[0]
                duration = (course.get("duration") or "").strip()
                if duration.lower() in {"awaiting configuration", "to be confirmed", "tbd", "not specified"}:
                    duration = ""
                if asks_duration and not duration:
                    return {
                        "reply": (
                            f"The public listing for {course['name']} does not currently specify a duration. "
                            "Please visit /contact to ask the academy for current details."
                        ),
                        "source": "fallback",
                    }
                duration_text = f" (Duration: {duration})" if duration else ""
                return {
                    "reply": (
                        f"{course['name']} [{course['category']}]{duration_text}\n"
                        f"{course['description']}\n\n"
                        "View course details at /courses or ask the academy at /contact."
                    ),
                    "source": "course",
                }

            return _course_response(
                matched_courses,
                "These public courses match your interests:",
            )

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
    wants_courses = bool(
        re.search(
            r"\b(course|courses|program|programs|class|classes|training)\b|\b(offer|offers|offered)\b",
            lower,
        )
    )
    if wants_courses and kb["courses"]:
        return _course_response(
            kb["courses"],
            f"English World Academy currently lists {len(kb['courses'])} public course(s):",
        )

    # 6. Safe fallback when reliable information is unavailable
    return {
        "reply": (
            "I don't have verified information on that question right now. "
            "Please visit our Contact page (/contact) so our academy team can help you directly."
        ),
        "source": "fallback",
    }
