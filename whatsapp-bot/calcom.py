"""Checking and booking delivery slots with Cal.com API v2."""

import re
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import httpx

from config import settings

BASE = "https://api.cal.com/v2"


def _headers(version: str) -> dict:
    return {
        "Authorization": f"Bearer {settings.cal_api_key}",
        "cal-api-version": version,
    }


def open_slots(start_date: str, end_date: str) -> list[str]:
    """Open slot start times between two YYYY-MM-DD dates."""
    # A date-only end means the end of that day.
    params = {
        "eventTypeId": settings.cal_event_type_id,
        "start": start_date,
        "end": end_date,
        "timeZone": settings.timezone,
    }
    r = httpx.get(
        f"{BASE}/slots",
        params=params,
        timeout=20,
        headers=_headers(settings.cal_slots_version),
    )
    r.raise_for_status()
    days = r.json().get("data", {})
    starts = [s["start"] for day in sorted(days) for s in days[day]]
    return starts[:8]  # a short list keeps replies short


def to_utc(stamp: str) -> str:
    """Convert a slot time with an offset to UTC.

    2026-10-05T09:00:00.000+01:00 becomes 2026-10-05T08:00:00Z
    A plain "2026-10-05 12:00" is read as business time.
    """
    try:
        when = datetime.fromisoformat(stamp.strip().replace("Z", "+00:00"))
    except ValueError:
        when = _parse_loose(stamp)
    if when.tzinfo is None:
        when = when.replace(tzinfo=ZoneInfo(settings.timezone))
    return when.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse_loose(stamp: str) -> datetime:
    """Safety net for 'Monday 5 October 2026, 12:00' style text."""
    text = re.sub(r"^[A-Za-z]+day\s+", "", stamp.strip()).replace(",", "")
    for fmt in ("%d %B %Y %H:%M", "%d %b %Y %H:%M", "%d %B %Y %I%p",
                "%d %B %Y %I:%M%p", "%Y-%m-%d %H:%M"):
        try:
            return datetime.strptime(text.replace(" pm", "pm")
                                     .replace(" am", "am"), fmt)
        except ValueError:
            continue
    raise ValueError(f"Could not read slot time {stamp!r}; "
                     "call check_slots again and use an exact value")


# Truck capacity per day: an Ajah-area drop uses 1 point, a
# trip outside Ajah uses 2, and a day holds DAY_POINTS.
# So: two Ajah deliveries, or one outside delivery, per day.
POINTS = {"ajah": 1, "outside": 2}
DAY_POINTS = 2
# Decided by the code, never by the model (it once called VI "Ajah").
AJAH_AREAS = (
    "ajah", "addo", "abraham adesanya", "thomas estate", "badore",
    "langbasa", "sangotedo", "abijo", "lekki gardens", "ilaje", "majek",
)


def area_of(address: str) -> str:
    text = address.lower()
    return "ajah" if any(a in text for a in AJAH_AREAS) else "outside"


def points_used(day: str) -> int:
    """Points already booked on a YYYY-MM-DD (business time)."""
    r = httpx.get(
        f"{BASE}/bookings",
        params={"status": "upcoming", "eventTypeId":
                settings.cal_event_type_id, "take": 100},
        timeout=20,
        headers=_headers(settings.cal_bookings_version),
    )
    r.raise_for_status()
    tz = ZoneInfo(settings.timezone)
    used = 0
    for b in r.json().get("data", []):
        if b.get("status") not in ("accepted", "pending"):
            continue
        when = datetime.fromisoformat(b["start"].replace("Z", "+00:00"))
        if when.astimezone(tz).strftime("%Y-%m-%d") != day:
            continue
        area = (b.get("metadata") or {}).get("area", "outside")
        used += POINTS.get(area, 2)  # unknown area: assume far
    return used


def book(
    start: str, name: str, email: str, user: str, address: str,
    order: str, area: str = "outside",
) -> dict:
    area = area_of(address)  # the model's guess is ignored on purpose
    utc = to_utc(start)
    day = (datetime.fromisoformat(utc.replace("Z", "+00:00"))
           .astimezone(ZoneInfo(settings.timezone)).strftime("%Y-%m-%d"))
    if points_used(day) + POINTS[area] > DAY_POINTS:
        return {"error": (
            f"Truck is full on {day} for an {area} delivery. "
            "Offer the customer another day from check_slots."
        )}
    # Cal.com needs an email. Many customers have none, so
    # fall back to the business inbox instead of blocking.
    if "@" not in (email or ""):
        email = settings.booking_fallback_email
    attendee = {
        "name": name,
        "email": email,
        "timeZone": settings.timezone,
    }
    if user.isdigit():  # a phone number, not a username id
        attendee["phoneNumber"] = f"+{user}"
    body = {
        "start": utc,
        "eventTypeId": settings.cal_event_type_id,
        "attendee": attendee,
        "location": {"type": "attendeeAddress", "address": address},
        "metadata": {"order": order[:500], "whatsapp": user,
                     "area": area},
    }
    r = httpx.post(
        f"{BASE}/bookings",
        json=body,
        timeout=20,
        headers=_headers(settings.cal_bookings_version),
    )
    r.raise_for_status()
    data = r.json()["data"]
    return {
        "status": data.get("status"),
        "start": data.get("start"),
        "reference": data.get("uid"),
    }
