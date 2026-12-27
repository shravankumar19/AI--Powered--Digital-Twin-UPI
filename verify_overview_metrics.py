import json
import getpass
import urllib.request
import urllib.error
import http.cookiejar
from collections import Counter

base = "http://localhost:8000"
email = input("Admin email: ").strip()
password = getpass.getpass("Admin password (hidden): ")

cookies = http.cookiejar.CookieJar()
client = urllib.request.build_opener(
    urllib.request.HTTPCookieProcessor(cookies)
)

def get(path, payload=None):
    data = json.dumps(payload).encode() if payload else None
    req = urllib.request.Request(
        base + path,
        data=data,
        headers={"Content-Type": "application/json"}
    )
    with client.open(req, timeout=20) as response:
        return json.loads(response.read().decode())

try:
    get("/auth/login", {"email": email, "password": password})
finally:
    password = None

transactions = get("/transactions")
users = get("/admin/users")

decisions = Counter(
    str(tx.get("decision", "")).upper() for tx in transactions
)
statuses = Counter(
    str(user.get("status", "")).upper() for user in users
)
merchants = {
    tx.get("merchant") for tx in transactions if tx.get("merchant")
}

print("\n===== LIVE OVERVIEW METRICS =====")
print("Total transactions:", len(transactions))
print("Approved:", decisions["APPROVE"])
print("Under review:", decisions["REVIEW"])
print("Blocked:", decisions["BLOCK"])
print("Other/missing decisions:",
      len(transactions) - sum(decisions[x] for x in ("APPROVE", "REVIEW", "BLOCK")))
print("Registered users:", len(users))
print("Active accounts:", statuses["ACTIVE"])
print("Other account statuses:", len(users) - statuses["ACTIVE"])
print("Unique merchants:", len(merchants))
print("\nDecision breakdown:", dict(decisions))
print("Account status breakdown:", dict(statuses))
