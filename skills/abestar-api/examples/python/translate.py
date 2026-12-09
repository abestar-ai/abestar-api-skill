"""文字翻譯：python translate.py "Hello, world." zh-TW"""
import os
import sys

import requests

api_key = os.environ.get("ABESTAR_API_KEY")
base_url = os.environ.get("ABESTAR_BASE_URL")
if not api_key or not base_url:
    sys.exit("請設定 ABESTAR_API_KEY 與 ABESTAR_BASE_URL")

text = sys.argv[1] if len(sys.argv) > 1 else "Hello, world."
target = sys.argv[2] if len(sys.argv) > 2 else "zh-TW"

res = requests.post(
    f"{base_url}/api/v1/translations/text",
    headers={"x-api-key": api_key},
    json={"text": text, "target_language": target, "punctuation": True},
    timeout=60,
)
body = res.json()
if not res.ok:
    sys.exit(f"{body['error']['code']}: {body['error']['message']}")

print(body["translated_text"])
print(body["detected_source_lang"])  # 注意是 _lang，不是 _language
