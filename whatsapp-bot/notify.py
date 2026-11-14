"""Tell a human about a handoff: Telegram and/or email.

Every channel is optional and independent. A failure in one is
logged and never stops the others or the customer's reply.
"""

import logging
import smtplib
from email.message import EmailMessage

import httpx

from config import settings

log = logging.getLogger("bot.notify")


def _text(user: str, name: str, reason: str) -> str:
    who = name or "Unknown name"
    lines = ["Zim handoff", f"Customer: {who}", f"Reason: {reason}"]
    if user.isdigit():
        lines.insert(2, f"Phone: +{user}")
        lines.append(f"Open chat: https://wa.me/{user}")
    else:
        lines.insert(2, f"WhatsApp username id: {user} (no phone number)")
    return "\n".join(lines)


def telegram(message: str) -> None:
    if not (settings.telegram_token and settings.telegram_chat_id):
        return
    r = httpx.post(
        f"https://api.telegram.org/bot{settings.telegram_token}/sendMessage",
        json={"chat_id": settings.telegram_chat_id, "text": message},
        timeout=10,
    )
    if r.is_error:
        # Not raise_for_status(): its message contains the URL, which
        # contains the bot token, and handoff() logs the exception.
        raise RuntimeError(f"Telegram sendMessage failed: HTTP {r.status_code}")


def email(subject: str, message: str) -> None:
    if not (settings.smtp_user and settings.smtp_password
            and settings.handoff_email_to):
        return
    msg = EmailMessage()
    msg["From"] = settings.smtp_user
    msg["To"] = settings.handoff_email_to
    if settings.handoff_email_cc:
        msg["Cc"] = settings.handoff_email_cc
    msg["Subject"] = subject
    msg.set_content(message)
    with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port,
                          timeout=15) as s:
        s.login(settings.smtp_user, settings.smtp_password)
        s.send_message(msg)


def whatsapp_reps(message: str) -> None:
    """Alert each sales rep on WhatsApp.

    Free-form messages only reach a rep who messaged the Zim
    number in the last 24 hours (Meta's rule). Outside that,
    Meta refuses with code 131047 and Telegram still covers it.
    """
    import whatsapp  # late import: whatsapp imports nothing from here

    for rep in settings.sales_reps:
        try:
            whatsapp.send_text(rep, message)
        except Exception:
            log.exception("WhatsApp alert to rep %s failed", rep)


def handoff(user: str, name: str, reason: str) -> None:
    log.warning("ALERT %s: %s", user, reason)
    message = _text(user, name, reason)
    kind = "PAYMENT" if reason.upper().startswith("PAYMENT") else "Handoff"
    subject = f"Zim {kind}: {name or user}"
    for channel, send in (
        ("Telegram", lambda: telegram(message)),
        ("email", lambda: email(subject, message)),
        ("WhatsApp", lambda: whatsapp_reps(message)),
    ):
        try:
            send()
        except Exception:
            log.exception("Handoff %s alert failed", channel)
