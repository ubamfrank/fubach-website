"""Offline tests: Meta, OpenRouter and Cal.com are all faked."""

import hashlib
import hmac
import itertools
import json

import pytest
from fastapi.testclient import TestClient

import agent
import app as app_module
import calcom
import whatsapp

client = TestClient(app_module.app)
ids = itertools.count()


def sign(body: bytes) -> str:
    return "sha256=" + hmac.new(b"test-secret", body, hashlib.sha256).hexdigest()


def payload(text="hi", user="2348012345678", mtype="text", msg_id=None):
    msg = {"id": msg_id or f"wamid.{next(ids)}", "from": user, "type": mtype}
    if mtype == "text":
        msg["text"] = {"body": text}
    return {
        "entry": [{"changes": [{"value": {
            "contacts": [{"wa_id": user, "profile": {"name": "Tunde"}}],
            "messages": [msg],
        }}]}]
    }


def post(data: dict, signature: str | None = None):
    body = json.dumps(data).encode()
    return client.post(
        "/webhook",
        content=body,
        headers={"X-Hub-Signature-256": signature or sign(body)},
    )


class FakeResp:
    def __init__(self, data, status=200):
        self._data, self.status_code, self.text = data, status, json.dumps(data)

    def json(self):
        return self._data

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(f"HTTP {self.status_code}")


@pytest.fixture
def sent(monkeypatch):
    """Capture outgoing WhatsApp messages instead of sending them."""
    out = []
    monkeypatch.setattr(whatsapp, "send_text", lambda u, b: out.append((u, b)))
    return out


@pytest.fixture
def model(monkeypatch):
    """A scripted fake language model."""
    script, seen = [], []

    def chat(messages, tools):
        seen.append([dict(m) for m in messages])
        return script.pop(0) if script else {"content": "OK from Ada"}

    monkeypatch.setattr(agent.llm, "chat", chat)
    return script, seen


# --- Webhook basics --------------------------------------------------------

def test_health():
    assert client.get("/health").json() == {"ok": True}


def test_handshake_ok():
    r = client.get("/webhook", params={
        "hub.mode": "subscribe", "hub.verify_token": "verify-me",
        "hub.challenge": "12345"})
    assert r.status_code == 200 and r.text == "12345"


def test_handshake_wrong_token():
    r = client.get("/webhook", params={
        "hub.mode": "subscribe", "hub.verify_token": "nope",
        "hub.challenge": "1"})
    assert r.status_code == 403


def test_bad_signature_rejected(sent):
    r = post(payload("hi"), signature="sha256=" + "0" * 64)
    assert r.status_code == 401 and sent == []


def test_missing_signature_rejected(sent):
    body = json.dumps(payload()).encode()
    assert client.post("/webhook", content=body).status_code == 401


def test_status_update_ignored(sent, model):
    status = {"entry": [{"changes": [{"value": {
        "statuses": [{"id": "x", "status": "delivered"}]}}]}]}
    assert post(status).status_code == 200
    assert sent == []


def test_duplicate_answered_once(sent, model):
    p = payload("hello", msg_id="wamid.dup")
    post(p)
    post(p)
    assert len(sent) == 1


# --- Message handling ------------------------------------------------------

def test_echo_reply_reaches_customer(sent, model):
    post(payload("How much is tile adhesive?", user="2348000000001"))
    assert sent == [("2348000000001", "OK from Ada")]


def test_voice_note_gets_text_only(sent, model):
    post(payload(mtype="audio", user="2348000000002"))
    assert sent == [("2348000000002", app_module.TEXT_ONLY)]


def test_reaction_gets_no_reply(sent, model):
    post(payload(mtype="reaction"))
    assert sent == []


def test_restart_clears_memory(sent, model):
    u = "2348000000003"
    post(payload("first message", user=u))
    assert app_module.store.history(u, 15)
    post(payload("Restart", user=u))
    assert sent[-1] == (u, app_module.RESET_TEXT)
    assert app_module.store.history(u, 15) == []


def test_memory_window_is_15(sent, model):
    _, seen = model
    u = "2348000000004"
    for i in range(12):
        post(payload(f"msg {i}", user=u))
    last = seen[-1]
    # system + 15 history + the new message
    assert len(last) == 17
    assert last[0]["role"] == "system"


def test_model_error_sends_apology(sent, monkeypatch):
    def boom(*a):
        raise RuntimeError("OpenRouter down")
    monkeypatch.setattr(agent.llm, "chat", boom)
    post(payload("hi", user="2348000000005"))
    assert sent == [("2348000000005", agent.FALLBACK)]


def test_username_user_uses_recipient(monkeypatch):
    captured = {}

    def fake_post(url, json, headers, timeout):
        captured.update(json)
        return FakeResp({})
    monkeypatch.setattr(whatsapp.httpx, "post", fake_post)
    whatsapp.send_text("NG.user.abc", "hello")
    assert captured["recipient"] == "NG.user.abc" and "to" not in captured
    whatsapp.send_text("2348012345678", "hello")
    assert captured["to"] == "2348012345678"


# --- Prompt ----------------------------------------------------------------

def test_prompt_reloads_each_message(tmp_path, monkeypatch):
    cat = tmp_path / "cat.md"
    cat.write_text("POP cement: NGN 9,000", "utf-8")
    monkeypatch.setattr(agent.settings, "catalogue_file", str(cat))
    assert "9,000" in agent.build_prompt("Tunde", "234801")
    cat.write_text("POP cement: NGN 9,500", "utf-8")
    p = agent.build_prompt("Tunde", "234801")
    assert "9,500" in p and "{{" not in p
    assert agent.PHONE_KNOWN in p
    assert agent.PHONE_UNKNOWN in agent.build_prompt("", "NG.user.x")


# --- Cal.com ---------------------------------------------------------------

def test_to_utc():
    assert calcom.to_utc("2026-10-05T09:00:00.000+01:00") == "2026-10-05T08:00:00Z"


def test_open_slots_headers_and_limit(monkeypatch):
    got = {}

    def fake_get(url, params, timeout, headers):
        got.update(url=url, params=params, headers=headers)
        day = [{"start": f"2026-10-05T{h:02d}:00:00.000+01:00"} for h in range(8, 18)]
        return FakeResp({"data": {"2026-10-05": day}})
    monkeypatch.setattr(calcom.httpx, "get", fake_get)
    slots = calcom.open_slots("2026-10-05", "2026-10-05")
    assert len(slots) == 8
    assert got["url"].endswith("/v2/slots")
    assert got["headers"]["cal-api-version"] == "2024-09-04"
    assert got["params"]["eventTypeId"] == 42


def test_full_booking_via_tools(sent, model, monkeypatch, tmp_path):
    script, _ = model
    booked = {}

    def fake_get(url, params, timeout, headers):
        return FakeResp({"data": {"2026-10-05": [
            {"start": "2026-10-05T09:00:00.000+01:00"}]}})

    def fake_post(url, json, timeout, headers):
        booked.update(url=url, body=json, headers=headers)
        return FakeResp({"data": {"status": "accepted",
                                  "start": json["start"], "uid": "bk_1"}})
    monkeypatch.setattr(calcom.httpx, "get", fake_get)
    monkeypatch.setattr(calcom.httpx, "post", fake_post)
    monkeypatch.setattr(calcom, "points_used", lambda day: 0)

    def call(tool_name, **args):
        return {"tool_calls": [{"id": f"c_{tool_name}", "type": "function",
                "function": {"name": tool_name, "arguments": json.dumps(args)}}]}
    script += [
        call("check_slots", start_date="2026-10-05", end_date="2026-10-05"),
        call("book_slot", start="2026-10-05T09:00:00.000+01:00",
             name="Tunde Bello", email="t@example.com",
             address="12 Admiralty Way, Lekki",
             order_summary="10 bags POP cement"),
        {"content": "Booked! Monday 9am. Reference bk_1."},
    ]
    alerts = []
    monkeypatch.setattr(agent.notify, "handoff", lambda u, n, r: alerts.append(r))
    pay = tmp_path / "pay.txt"
    pay.write_text("Account number: 0123456789\n", "utf-8")
    monkeypatch.setattr(agent.settings, "payment_file", str(pay))
    post(payload("yes book it", user="2348000000006"))
    user, text = sent[-1]
    assert user == "2348000000006"
    assert text.startswith("Booked! Monday 9am.")
    assert "0123456789" in text and "screenshot" in text
    assert alerts and alerts[0].startswith("PAYMENT:") and "bk_1" in alerts[0]
    assert booked["url"].endswith("/v2/bookings")
    assert booked["headers"]["cal-api-version"] == "2026-02-25"
    b = booked["body"]
    assert b["start"] == "2026-10-05T08:00:00Z"
    assert b["attendee"]["phoneNumber"] == "+2348000000006"
    assert b["location"] == {"type": "attendeeAddress",
                             "address": "12 Admiralty Way, Lekki"}


def test_handoff_logged(sent, model, caplog):
    script, _ = model
    script += [
        {"tool_calls": [{"id": "h1", "type": "function", "function": {
            "name": "handoff", "arguments": json.dumps({"reason": "discount"})}}]},
        {"content": "A sales person will call you."},
    ]
    with caplog.at_level("WARNING"):
        post(payload("20% off for 50 bags?", user="2348000000007"))
    assert any("HANDOFF" in r.message for r in caplog.records)


def test_tool_error_goes_to_model_not_customer(sent, model, monkeypatch):
    script, seen = model

    def fail(*a, **k):
        raise RuntimeError("cal down")
    monkeypatch.setattr(calcom.httpx, "get", fail)
    script += [
        {"tool_calls": [{"id": "s1", "type": "function", "function": {
            "name": "check_slots",
            "arguments": json.dumps({"start_date": "2026-10-05",
                                     "end_date": "2026-10-05"})}}]},
        {"content": "Calendar is busy, a person will confirm."},
    ]
    post(payload("Thursday?", user="2348000000008"))
    assert sent[-1][1] == "Calendar is busy, a person will confirm."
    assert "cal down" in seen[-1][-1]["content"]


def test_booking_without_email_uses_fallback(monkeypatch):
    got = {}

    def fake_post(url, json, timeout, headers):
        got.update(json)
        return FakeResp({"data": {"status": "accepted", "start": "x", "uid": "u"}})
    monkeypatch.setattr(calcom.httpx, "post", fake_post)
    monkeypatch.setattr(calcom, "points_used", lambda day: 0)
    calcom.book("2026-10-05T09:00:00.000+01:00", "Frank Obi", "none",
                "2348000000009", "50 Sample Street", "10 bags POP cement")
    assert got["attendee"]["email"] == "info@fubachventure.com"


def test_image_treated_as_receipt(sent, model, monkeypatch):
    alerts = []
    monkeypatch.setattr(app_module.notify, "handoff",
                        lambda u, n, r: alerts.append(r))
    post(payload(mtype="image", user="2348000000010"))
    assert sent == [("2348000000010", app_module.RECEIPT_TEXT)]
    assert alerts and alerts[0].startswith("PAYMENT PROOF")


def test_sales_rep_messages_ignored(sent, model):
    post(payload("hi", user="2348099999999"))
    assert sent == []


def test_rep_gets_whatsapp_alert(sent):
    import notify
    notify.handoff("2348000000011", "Ada", "PAYMENT: 5 bags, NGN 45,000")
    assert sent and sent[0][0] == "2348099999999"
    assert "PAYMENT: 5 bags" in sent[0][1]


def test_payment_details_in_prompt(tmp_path, monkeypatch):
    f = tmp_path / "pay.txt"
    f.write_text("# comment\n", "utf-8")
    monkeypatch.setattr(agent.settings, "payment_file", str(f))
    assert agent.PAY_NO_DETAILS in agent.build_prompt("A", "234801")
    f.write_text("# comment\nAccount number: 0123456789\n", "utf-8")
    p = agent.build_prompt("A", "234801")
    assert "0123456789" in p and "# comment" not in p


def test_to_utc_reads_words_as_lagos_time():
    assert calcom.to_utc("Monday 5 October 2026, 12:00") == "2026-10-05T11:00:00Z"


def test_slot_values_remembered_but_not_sent(sent, model, monkeypatch):
    script, seen = model
    monkeypatch.setattr(calcom, "open_slots",
                        lambda a, b: ["2026-10-05T12:00:00.000+01:00"])
    script += [
        {"tool_calls": [{"id": "s", "type": "function", "function": {
            "name": "check_slots",
            "arguments": json.dumps({"start_date": "2026-10-05",
                                     "end_date": "2026-10-05"})}}]},
        {"content": "Monday 12pm is free. Shall I book it?"},
    ]
    u = "2348000000012"
    post(payload("when can you deliver?", user=u))
    assert sent[-1] == (u, "Monday 12pm is free. Shall I book it?")
    last = app_module.store.history(u, 15)[-1]["content"]
    assert "2026-10-05T12:00:00.000+01:00" in last


@pytest.mark.parametrize("used,address,ok", [
    (0, "52 Sample Street, Ajah", True), (1, "Sangotedo", True),
    (2, "Badore", False), (0, "28 Adeku, VI", True),
    (1, "28 Adeku, VI", False), (1, "Lekki Phase 1", False),
])
def test_truck_capacity(monkeypatch, used, address, ok):
    posted = []
    monkeypatch.setattr(calcom, "points_used", lambda day: used)
    monkeypatch.setattr(calcom.httpx, "post", lambda url, json, timeout, headers:
        posted.append(json) or FakeResp({"data": {"status": "accepted", "start": "x", "uid": "u"}}))
    # the model wrongly says "ajah" every time; the code must ignore it
    r = calcom.book("2026-10-05T12:00:00.000+01:00", "A", "none",
                    "2348000000013", address, "order", "ajah")
    assert ("error" not in r) == ok


def test_area_of():
    assert calcom.area_of("40 Sample street Ajah") == "ajah"
    assert calcom.area_of("28 Adeku, VI") == "outside"


def test_points_used_counts_lagos_day(monkeypatch):
    data = {"data": [
        {"status": "accepted", "start": "2026-10-05T07:00:00Z", "metadata": {"area": "ajah"}},
        {"status": "accepted", "start": "2026-10-05T13:00:00Z", "metadata": {}},
        {"status": "cancelled", "start": "2026-10-05T09:00:00Z", "metadata": {"area": "ajah"}},
        {"status": "accepted", "start": "2026-10-06T07:00:00Z", "metadata": {"area": "ajah"}},
    ]}
    monkeypatch.setattr(calcom.httpx, "get", lambda *a, **k: FakeResp(data))
    assert calcom.points_used("2026-10-05") == 3


def test_internal_note_never_sent(sent, model):
    script, _ = model
    script.append({"content": "Monday 1pm or 3pm?\n[internal: exact slot "
                   "values for book_slot: 2026-10-05T13:00:00.000+01:00]"})
    post(payload("when?", user="2348000000014"))
    assert sent[-1] == ("2348000000014", "Monday 1pm or 3pm?")
