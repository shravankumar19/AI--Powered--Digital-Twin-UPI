import json
import getpass
import urllib.request
import urllib.error
import http.cookiejar

BASE = "http://localhost:8000"
email = input("Admin email: ").strip()
password = getpass.getpass("Admin password (hidden): ")

cookies = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(
    urllib.request.HTTPCookieProcessor(cookies)
)

def request(path, method="GET", payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    req = urllib.request.Request(
        BASE + path,
        data=data,
        method=method,
        headers={"Content-Type": "application/json",
                 "Accept": "application/json"}
    )
    try:
        with opener.open(req, timeout=15) as response:
            body = response.read().decode()
            return response.status, json.loads(body) if body else None
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode()

status, result = request(
    "/auth/login", "POST",
    {"email": email, "password": password}
)
password = None

print("\nLOGIN:", status)
if status != 200:
    print("Login did not succeed. Response:", result)
    raise SystemExit(1)

for path in ["/auth/me", "/transactions", "/admin/users"]:
    code, data = request(path)
    count = len(data) if isinstance(data, list) else "-"
    role = data.get("role", "-") if isinstance(data, dict) else "-"
    print(f"{path}: HTTP {code} | count={count} | role={role}")
