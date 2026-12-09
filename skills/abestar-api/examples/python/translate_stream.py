"""串流翻譯：沒有收到 meta 就結束一律視為失敗"""
import json
import os
import sys

import requests

api_key = os.environ.get("ABESTAR_API_KEY")
base_url = os.environ.get("ABESTAR_BASE_URL")
if not api_key or not base_url:
    sys.exit("請設定 ABESTAR_API_KEY 與 ABESTAR_BASE_URL")


def read_sse(res):
    """逐則回傳 (event, data)"""
    event, data = None, []
    for line in res.iter_lines(decode_unicode=False):
        line = line.decode("utf-8")
        if line.startswith("event: "):
            event = line[7:]
        elif line.startswith("data: "):
            data.append(line[6:])
        elif not line and data:
            yield event, json.loads("\n".join(data))
            event, data = None, []


text = sys.argv[1] if len(sys.argv) > 1 else "Hello, world."
res = requests.post(
    f"{base_url}/api/v1/translations/text",
    headers={"x-api-key": api_key},
    json={"text": text, "target_language": "zh-TW", "stream": True},
    stream=True,
    timeout=60,
)
if not res.ok:
    error = res.json()["error"]
    sys.exit(f"{error['code']}: {error['message']}")

finished = False
for event, data in read_sse(res):
    if event == "error":  # 未預期例外
        sys.exit(f"{data['error']['code']}: {data['error']['message']}")
    if data["type"] == "error":  # 業務錯誤
        sys.exit(f"{data['data']['code']}: {data['data']['message']}")
    if data["type"] == "chunk":
        print(data["data"], end="", flush=True)
    if data["type"] == "meta":
        finished = True
print()
if not finished:
    sys.exit("串流沒有完整結束")
