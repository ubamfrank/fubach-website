"""Talking to the WhatsApp Cloud API."""

import hashlib
import hmac
import logging

import httpx

from config import settings

log = logging.getLogger("bot.whatsapp")


def signature_ok(body: bytes, header: str | None) -> bool:
    """Check Meta's X-Hub-Signature-256 header."""
    if not header or not header.startswith("sha256="):
        return False
    expected = hmac.new(
        settings.app_secret.encode(), body, hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(header[7:], expected)


def is_phone(user: str) -> bool:
    """Phone numbers are all digits. Username IDs are not."""
    return user.isdigit()


def extract_messages(payload: dict) -> list[dict]:
    """Pull customer messages out of a webhook payload.

    Status updates (sent, delivered, read) have no "messages"
    key, so they are skipped automatically. A customer who
    uses a WhatsApp username may arrive without a phone
    number. Then we use their user id instead.
    """
    found = []
    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            names = {}
            for c in value.get("contacts", []):
                key = c.get("wa_id") or c.get("user_id")
                profile = c.get("profile", {})
                names[key] = profile.get("name", "")
            for msg in value.get("messages", []):
                user = msg.get("from") or msg.get("from_user_id")
                if not user:
                    continue
                found.append(
                    {
                        "id": msg["id"],
                        "user": user,
                        "name": names.get(user, ""),
                        "type": msg.get("type", ""),
                        "text": msg.get("text", {}).get("body", ""),
                    }
                )
    return found


def send_text(user: str, body: str) -> None:
    url = (
        f"https://graph.facebook.com/{settings.graph_version}"
        f"/{settings.phone_number_id}/messages"
    )
    data = {
        "messaging_product": "whatsapp",
        "recipient_type": "individual",
        "type": "text",
        "text": {"body": body[:4096]},
    }
    # Phone numbers go in "to", username IDs in "recipient".
    data["to" if is_phone(user) else "recipient"] = user
    headers = {"Authorization": f"Bearer {settings.access_token}"}
    r = httpx.post(url, json=data, headers=headers, timeout=20)
    if r.status_code >= 400:
        log.error("Send failed %s: %s", r.status_code, r.text)
        r.raise_for_status()
