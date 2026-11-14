"""Fake settings so tests never touch real services or the real .env."""

import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)  # prompt and catalogue files are read relative to here

os.environ.update(
    META_PHONE_NUMBER_ID="111",
    META_ACCESS_TOKEN="test-token",
    META_APP_SECRET="test-secret",
    META_VERIFY_TOKEN="verify-me",
    OPENROUTER_API_KEY="test-or",
    CAL_API_KEY="test-cal",
    CAL_EVENT_TYPE_ID="42",
    CAL_SLOTS_VERSION="2024-09-04",
    CAL_BOOKINGS_VERSION="2026-02-25",
    MEMORY_SIZE="15",
    DB_PATH=os.path.join(tempfile.mkdtemp(), "test.db"),
    HANDOFF_WEBHOOK_URL="",
    # Keep real alert channels from .env switched off in tests
    TELEGRAM_BOT_TOKEN="",
    TELEGRAM_CHAT_ID="",
    SMTP_PASSWORD="",
    SALES_REP_WHATSAPP="2348099999999",
    PAYMENT_FILE="no-such-file.txt",
)
