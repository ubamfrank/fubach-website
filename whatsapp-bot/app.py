"""Webhook server: the front door for WhatsApp messages."""

import json
import logging
import threading
from collections import defaultdict

from fastapi import BackgroundTasks, FastAPI, Request, Response
from fastapi.responses import PlainTextResponse

import notify
import whatsapp
from agent import FALLBACK, reply_to
from config import settings
from store import Store

logging.basicConfig(level=logging.INFO)
logging.getLogger("httpx").setLevel(logging.WARNING)  # its INFO lines print the Telegram token inside the URL
log = logging.getLogger("bot")

app = FastAPI()
store = Store(settings.db_path)
locks: dict[str, threading.Lock] = defaultdict(threading.Lock)

RESET_TEXT = "Fresh start! How can I help you today?"
TEXT_ONLY = (
    "I can only read text for now. Please type "
    "your question and I'll help."
)
# Reactions and edits need no answer. Every reply we send
# may be a billable message, so stay quiet.
NO_REPLY = {"reaction", "edit"}
# A picture or PDF is most likely a transfer receipt.
RECEIPT_TYPES = {"image", "document"}
RECEIPT_TEXT = (
    "Thanks, received. A Fubach rep will confirm your "
    "payment and call you about delivery shortly."
)


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.get("/webhook")
def verify(request: Request) -> Response:
    """Meta calls this once to confirm the URL is ours."""
    q = request.query_params
    if (
        q.get("hub.mode") == "subscribe"
        and q.get("hub.verify_token") == settings.verify_token
    ):
        return PlainTextResponse(q.get("hub.challenge", ""))
    return Response(status_code=403)


@app.post("/webhook")
async def receive(request: Request, tasks: BackgroundTasks) -> Response:
    body = await request.body()
    sig = request.headers.get("X-Hub-Signature-256")
    if not whatsapp.signature_ok(body, sig):
        log.warning("Rejected a request with a bad signature")
        return Response(status_code=401)
    for msg in whatsapp.extract_messages(json.loads(body)):
        if store.first_time(msg["id"]):  # Meta can resend
            tasks.add_task(handle, msg)
    return Response(status_code=200)  # answer Meta fast


def handle(msg: dict) -> None:
    user = msg["user"]  # phone number or username id
    if msg["type"] in NO_REPLY:
        return
    if user in settings.sales_reps:
        # Reps message the Zim number only to keep Meta's 24-hour
        # window open for alerts. Zim does not chat with them.
        return
    with locks[user]:  # one message at a time per customer
        try:
            if msg["type"] in RECEIPT_TYPES:
                whatsapp.send_text(user, RECEIPT_TEXT)
                notify.handoff(
                    user, msg["name"],
                    "PAYMENT PROOF: customer sent a picture/PDF, "
                    "check it in the chat",
                )
                return
            if msg["type"] != "text":
                whatsapp.send_text(user, TEXT_ONLY)
                return
            text = msg["text"].strip()
            if text.lower() == "restart":
                store.clear(user)
                whatsapp.send_text(user, RESET_TEXT)
                return
            answer = reply_to(store, user, msg["name"], text)
            whatsapp.send_text(user, answer)
        except Exception:
            log.exception("Failed on message %s", msg["id"])
            try:
                whatsapp.send_text(user, FALLBACK)
            except Exception:
                log.exception("Fallback send failed too")
