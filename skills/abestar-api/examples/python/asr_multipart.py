"""大音檔（15 MB 以內）用 multipart：python asr_multipart.py sample.wav zh-TW"""
import json
import os
import sys

import requests

api_key = os.environ.get("ABESTAR_API_KEY")
base_url = os.environ.get("ABESTAR_BASE_URL")
if not api_key or not base_url:
    sys.exit("請設定 ABESTAR_API_KEY 與 ABESTAR_BASE_URL")

path = sys.argv[1] if len(sys.argv) > 1 else "sample.wav"
language = sys.argv[2] if len(sys.argv) > 2 else "zh-TW"

with open(path, "rb") as audio:
    # files 用 list 才能保證順序：params 要排在 audio 之前。不要用 data=，那會排到檔案之後
    res = requests.post(
        f"{base_url}/api/v1/audio/transcriptions",
        headers={"x-api-key": api_key},
        files=[
            ("params", (None, json.dumps({"language": language, "timestamp_format": "srt"}))),
            ("audio", ("audio.wav", audio)),
        ],
        timeout=300,
    )
body = res.json()
if not res.ok:
    sys.exit(f"{body['error']['code']}: {body['error']['message']}")

print(body["text"])
print(body["timestamps"])
