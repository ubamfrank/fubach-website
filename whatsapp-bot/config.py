"""Settings for the bot, read once from the .env file."""

import os

from dotenv import load_dotenv

load_dotenv()


def need(key: str) -> str:
    """Return a required setting or stop with an error."""
    value = os.getenv(key, "").strip()
    if not value:
        raise RuntimeError(f"Missing {key} in .env")
    return value


def opt(key: str, default: str) -> str:
    return os.getenv(key, "").strip() or default


class Settings:
    def __init__(self) -> None:
        # Meta WhatsApp Cloud API
        self.phone_number_id = need("META_PHONE_NUMBER_ID")
        self.access_token = need("META_ACCESS_TOKEN")
        self.app_secret = need("META_APP_SECRET")
        self.verify_token = need("META_VERIFY_TOKEN")
        self.graph_version = opt("GRAPH_API_VERSION", "v26.0")

        # OpenRouter
        self.openrouter_key = need("OPENROUTER_API_KEY")
        self.model = opt("MODEL", "anthropic/claude-haiku-4.5")

        # Cal.com API v2
        self.cal_api_key = need("CAL_API_KEY")
        self.cal_event_type_id = int(need("CAL_EVENT_TYPE_ID"))
        self.cal_slots_version = opt("CAL_SLOTS_VERSION", "2024-09-04")
        self.cal_bookings_version = opt(
            "CAL_BOOKINGS_VERSION", "2026-02-25"
        )

        self.booking_fallback_email = opt(
            "BOOKING_FALLBACK_EMAIL", "info@fubachventure.com"
        )

        # Business and behaviour
        self.timezone = opt("BUSINESS_TIMEZONE", "Africa/Lagos")
        self.memory_size = int(opt("MEMORY_SIZE", "15"))
        self.db_path = opt("DB_PATH", "bot.db")
        self.prompt_file = opt("PROMPT_FILE", "system_prompt.txt")
        self.catalogue_file = opt("CATALOGUE_FILE", "catalogue.md")
        self.handoff_url = opt("HANDOFF_WEBHOOK_URL", "")
        self.payment_file = opt("PAYMENT_FILE", "payment_details.txt")
        # Sales reps' WhatsApp numbers, comma separated, digits only
        self.sales_reps = [
            n.strip().lstrip("+")
            for n in opt("SALES_REP_WHATSAPP", "").split(",")
            if n.strip().lstrip("+").isdigit()  # skips PASTE_HERE
        ]

        # Handoff alerts (all optional; empty = channel off)
        self.telegram_token = opt("TELEGRAM_BOT_TOKEN", "")
        self.telegram_chat_id = opt("TELEGRAM_CHAT_ID", "")
        self.smtp_host = opt("SMTP_HOST", "smtp.zoho.com")
        self.smtp_port = int(opt("SMTP_PORT", "465"))
        self.smtp_user = opt("SMTP_USER", "")
        self.smtp_password = opt("SMTP_PASSWORD", "")
        self.handoff_email_to = opt("HANDOFF_EMAIL_TO", "")
        self.handoff_email_cc = opt("HANDOFF_EMAIL_CC", "")


settings = Settings()
