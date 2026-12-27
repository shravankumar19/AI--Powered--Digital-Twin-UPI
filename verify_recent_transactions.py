import json
import getpass
import urllib.request
import http.cookiejar
from datetime import datetime

base = "http://localhost:8000"
email = input("Admin email: ").strip()
password = getpass.getpass("Admin password (hidden): ")

client = urllib.request.build_opener(
    urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
)

def get(path, payload=None):
    data = json.dumps(payload).encode() if payload else None
    req = urllib.request.Request(
        base + path, data=data,
        headers={"Content-Type": "application/json"}
    )
    with client.open(req, timeout=20) as r:
        return json.loads(r.read().decode())

try:
    get("/auth/login", {"email": email, "password": password})
finally:
    password = None

records = get("/transactions")
records.sort(
    key=lambda tx: datetime.fromisoformat(
        str(tx.get("timestamp", "")).replace("Z", "+00:00")
    ).timestamp() if tx.get("timestamp") else float("-inf"),
    reverse=True
)

print("\n===== LATEST SIX BACKEND RECORDS =====")
for tx in records[:6]:
    print({
        "id": tx.get("id") or tx.get("transaction_id"),
        "merchant": tx.get("merchant"),
        "timestamp": tx.get("timestamp"),
        "decision": tx.get("decision")
    })
