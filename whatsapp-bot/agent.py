"""The conversation loop: prompt, memory, model, tools."""

import json
import logging
import re
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import httpx

import calcom
import llm
import notify
from config import settings
from store import Store

log = logging.getLogger("bot.agent")

INTERNAL_NOTE = re.compile(r"\[internal:.*?(\]|$)", re.IGNORECASE | re.DOTALL)

FALLBACK = (
    "Sorry, I couldn't finish that. A member of our "
    "team will get back to you shortly."
)


def tool(title: str, about: str, **fields: str) -> dict:
    """Describe a tool. Every field is a required string."""
    props = {
        f: {"type": "string", "description": d}
        for f, d in fields.items()
    }
    return {
        "type": "function",
        "function": {
            "name": title,
            "description": about,
            "parameters": {
                "type": "object",
                "properties": props,
                "required": list(fields),
            },
        },
    }


TOOLS = [
    tool(
        "check_slots",
        "List open delivery slots between two dates.",
        start_date="First day, YYYY-MM-DD",
        end_date="Last day, YYYY-MM-DD",
    ),
    tool(
        "book_slot",
        "Book a delivery slot. Only call this after the "
        "customer has clearly said yes.",
        start="Slot start exactly as check_slots gave it",
        name="Customer's full name",
        email="Customer's email address, or none",
        address="Delivery address",
        order_summary="Products and quantities",
        area="ajah if the address is in Ajah environs, else outside",
    ),
    tool(
        "handoff",
        "Pass the chat to a human: complaints, discount or "
        "bulk requests, or anything you are unsure about.",
        reason="Why a human is needed",
    ),
]

PHONE_KNOWN = "We already have their phone number. Never ask."
PHONE_UNKNOWN = (
    "They use a WhatsApp username, so we do not have their "
    "phone number. Before offering slots, ask for a number "
    "the driver can call and add it to the end of the "
    "delivery address."
)


PAY_WITH_DETAILS = (
    "Send the goods total and these payment details EXACTLY "
    "as written, then ask them to send a screenshot of the "
    "transfer here when done:\n{details}"
)
PAY_NO_DETAILS = (
    "You do not have bank details. Never give any. Tell them "
    "a Fubach rep will message them shortly with payment "
    "details."
)


def _account_text() -> str:
    path = Path(settings.payment_file)
    lines = path.read_text("utf-8").splitlines() if path.exists() else []
    return "\n".join(
        ln for ln in lines if ln.strip() and not ln.lstrip().startswith("#")
    )


def payment_message() -> str:
    """The exact text the code appends after a booking."""
    account = _account_text()
    if not account:
        return ("A Fubach rep will message you shortly with payment "
                "details and call to agree the delivery fee.")
    return (f"To pay for the goods, transfer to:\n{account}\n\n"
            "Send a screenshot of the transfer here when done. "
            "A Fubach rep will call to agree the delivery fee.")


def payment_details() -> str:
    path = Path(settings.payment_file)
    lines = path.read_text("utf-8").splitlines() if path.exists() else []
    text = "\n".join(
        ln for ln in lines if ln.strip() and not ln.lstrip().startswith("#")
    )
    if not text:
        return PAY_NO_DETAILS
    return PAY_WITH_DETAILS.format(details=text)


def build_prompt(name: str, user: str) -> str:
    """Read the prompt files fresh on every message."""
    now = datetime.now(ZoneInfo(settings.timezone))
    prompt = Path(settings.prompt_file).read_text("utf-8")
    catalogue = Path(settings.catalogue_file).read_text("utf-8")
    prompt = prompt.replace("{{PAYMENT_DETAILS}}", payment_details())
    stamp = now.strftime("%A %d %B %Y, %H:%M")
    note = PHONE_KNOWN if user.isdigit() else PHONE_UNKNOWN
    return (
        prompt.replace("{{NOW}}", stamp)
        .replace("{{CATALOGUE}}", catalogue)
        .replace("{{CUSTOMER_NAME}}", name or "unknown")
        .replace("{{PHONE_NOTE}}", note)
    )


def run_tool(call: dict, user: str, name: str) -> dict:
    """Run one tool call and return a result for the model."""
    fn = call["function"]["name"]
    try:
        args = json.loads(call["function"].get("arguments") or "{}")
        if fn == "check_slots":
            slots = calcom.open_slots(args["start_date"], args["end_date"])
            return {"slots": slots}
        if fn == "book_slot":
            return calcom.book(
                args["start"],
                args["name"],
                args["email"],
                user,
                args["address"],
                args["order_summary"],
                args.get("area", "outside"),
            )
        if fn == "handoff":
            reason = args["reason"]
            log.warning("HANDOFF %s: %s", user, reason)
            notify.handoff(user, name, reason)
            if settings.handoff_url:
                httpx.post(
                    settings.handoff_url,
                    timeout=10,
                    json={"user": user, "name": name, "reason": reason},
                )
            return {"ok": True}
        return {"error": f"unknown tool {fn}"}
    except Exception as exc:
        # Hand the error to the model so it can tell the
        # customer something sensible.
        log.exception("Tool %s failed", fn)
        return {"error": str(exc)[:300]}


def reply_to(store: Store, user: str, name: str, text: str) -> str:
    """Produce Ada's reply to one customer message."""
    prompt = build_prompt(name, user)
    messages = [{"role": "system", "content": prompt}]
    messages += store.history(user, settings.memory_size)
    messages.append({"role": "user", "content": text})
    store.add(user, "user", text)

    reply = FALLBACK
    offered: list[str] = []  # exact slot values seen this turn
    booked: dict | None = None  # a successful book_slot this turn
    for _ in range(5):  # at most five tool rounds
        msg = llm.chat(messages, TOOLS)
        calls = msg.get("tool_calls") or []
        if not calls:
            content = (msg.get("content") or "").strip()
            reply = content or FALLBACK
            break
        messages.append(
            {
                "role": "assistant",
                "content": msg.get("content") or "",
                "tool_calls": calls,
            }
        )
        for call in calls:
            result = run_tool(call, user, name)
            offered += result.get("slots", [])
            if (call["function"]["name"] == "book_slot"
                    and result.get("reference")):
                args = json.loads(call["function"].get("arguments") or "{}")
                booked = {**result, **args}
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": call["id"],
                    "content": json.dumps(result),
                }
            )
    # The model sometimes copies the private slot note from
    # memory into its reply. Strip it so customers never see it.
    reply = INTERNAL_NOTE.sub("", reply).strip() or FALLBACK

    if booked:
        # Payment is too important to leave to the model: the
        # code always adds the exact details and alerts a rep.
        reply = reply.rstrip() + "\n\n" + payment_message()
        notify.handoff(user, name, (
            f"PAYMENT: {booked.get('order_summary', '')}, "
            f"{booked.get('address', '')}, delivery "
            f"{booked.get('start', '')} (ref {booked['reference']})"
        ))

    # Memory keeps only text, so tool results are lost by the
    # next message. Save the exact slot values with the reply
    # (memory only; the customer never sees this note) so
    # book_slot can use them after the customer says yes.
    saved = reply
    if offered:
        saved += "\n[internal: exact slot values for book_slot: " + (
            ", ".join(offered) + "]"
        )
    store.add(user, "assistant", saved)
    return reply
