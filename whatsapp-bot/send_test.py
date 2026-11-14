"""Send the hello_world template to one number."""
import os
import sys

import httpx
from dotenv import load_dotenv

load_dotenv()
url = (f"https://graph.facebook.com/"
       f"{os.environ['GRAPH_API_VERSION']}/"
       f"{os.environ['META_PHONE_NUMBER_ID']}/messages")
token = os.environ["META_ACCESS_TOKEN"]
body = {
    "messaging_product": "whatsapp",
    "to": sys.argv[1],
    "type": "template",
    "template": {"name": "hello_world",
                 "language": {"code": "en_US"}},
}
r = httpx.post(url, json=body, timeout=20,
               headers={"Authorization": f"Bearer {token}"})
print(r.status_code, r.text)
