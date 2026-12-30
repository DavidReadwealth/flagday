#!/usr/bin/env python3
"""Flagday daily renewal alerts (GitHub Actions cron: 0 7 * * *).

For every active contract, emails the owner at 90/60/30/14/7 days before the
notice deadline. De-duplication uses contract_alerts (one row per contract +
alert_type, ever), with a 3-day catch-up window so a missed cron run still
sends the alert. Also syncs contract status (expired / expiring_soon / active)
to mirror the database trigger for rows that have not been edited recently.

Environment: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY,
RESEND_API_KEY, RESEND_FROM_EMAIL, NEXT_PUBLIC_APP_URL.
Standard library only — no pip installs required in CI.
"""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta

DISCLAIMER = (
    "⚠️ Informational use only. Flagday uses AI to extract dates and clauses from uploaded "
    "documents. Results may contain errors or omissions. This is not legal advice. Always "
    "verify critical dates with the original document and a qualified legal professional "
    "before making any business decision. Flagday accepts no liability for missed deadlines "
    "or financial losses."
)

THRESHOLDS = [90, 60, 30, 14, 7]
CATCHUP_DAYS = 3


def env(*names, default=""):
    for name in names:
        value = os.environ.get(name)
        if value:
            return value
    return default


SUPABASE_URL = env("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL").rstrip("/")
SERVICE_KEY = env("SUPABASE_SERVICE_ROLE_KEY")
RESEND_KEY = env("RESEND_API_KEY")
FROM_EMAIL = env("RESEND_FROM_EMAIL", default="alerts@flagday.vercel.app")
APP_URL = env("NEXT_PUBLIC_APP_URL", default="http://localhost:3000").rstrip("/")


def http_json(method, url, body=None, headers=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = resp.read().decode()
        return json.loads(raw) if raw.strip() else None


def supabase(method, path, params=None, body=None, prefer=None):
    url = f"{SUPABASE_URL}/rest/v1/{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    headers = {"apikey": SERVICE_KEY, "Authorization": f"Bearer {SERVICE_KEY}"}
    if prefer:
        headers["Prefer"] = prefer
    return http_json(method, url, body, headers)


def send_email(to, subject, html):
    return http_json(
        "POST",
        "https://api.resend.com/emails",
        {"from": FROM_EMAIL, "to": to, "subject": subject, "html": html},
        {"Authorization": f"Bearer {RESEND_KEY}"},
    )


def esc(value):
    return (
        str(value or "")
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


def parse_date(value):
    if not value:
        return None
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def alert_html(contract, days, alert_type):
    return f"""<div style="font-family:Inter,system-ui,sans-serif;color:#1a1a2e;max-width:560px;margin:0 auto">
      <h2 style="color:#e94560;margin:0 0 8px">A contract deadline is approaching</h2>
      <p><strong>{esc(contract.get('name'))}</strong>{f" ({esc(contract.get('vendor'))})" if contract.get('vendor') else ""}</p>
      <p>Notice deadline: <strong>{esc(contract.get('notice_deadline'))}</strong> — {days} day{'s' if days != 1 else ''} remaining<br />
      Renewal date: {esc(contract.get('renewal_date'))}<br />Alert: {esc(alert_type)}</p>
      <p><a href="{APP_URL}/dashboard" style="background:#1a1a2e;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none">Open Flagday dashboard</a></p>
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0 12px" />
      <p style="font-size:12px;color:#92400e;background:#fef3c7;padding:10px 12px;border-radius:6px">{esc(DISCLAIMER)}</p>
    </div>"""


def main():
    if not SUPABASE_URL or not SERVICE_KEY:
        print("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY — aborting.", file=sys.stderr)
        return 1
    if not RESEND_KEY:
        print("RESEND_API_KEY not set — no alerts will be sent (rows are NOT marked sent).", file=sys.stderr)
        return 1

    today = date.today()
    contracts = supabase(
        "GET",
        "contracts",
        params={
            "select": "id,name,vendor,notice_deadline,renewal_date,owner_id,status",
            "notice_deadline": "not.is.null",
            "status": "neq.cancelled",
            "limit": "1000",
        },
    ) or []

    profiles = supabase("GET", "profiles", params={"select": "id,email", "limit": "1000"}) or []
    email_by_id = {p["id"]: p["email"] for p in profiles if p.get("email")}

    sent = failed = skipped = 0
    for contract in contracts:
        deadline = parse_date(contract.get("notice_deadline"))
        if not deadline:
            continue
        days = (deadline - today).days

        # Mirror sync_contract_status() for rows untouched since their deadline passed.
        desired_status = "expired" if days < 0 else "expiring_soon" if days <= 30 else "active"
        if contract.get("status") != desired_status:
            try:
                supabase(
                    "PATCH",
                    "contracts",
                    params={"id": f"eq.{contract['id']}"},
                    body={"status": desired_status},
                )
            except Exception as exc:  # noqa: BLE001
                print(f"status sync failed for {contract['id']}: {exc}", file=sys.stderr)

        if days < 0:
            continue

        due = [
            t
            for t in THRESHOLDS
            if days == t or (t - CATCHUP_DAYS <= days < t)
        ]
        if not due:
            skipped += 1
            continue

        recipient = email_by_id.get(contract.get("owner_id"))
        if not recipient:
            print(f"no recipient for contract {contract['id']}")
            skipped += 1
            continue

        for threshold in due:
            alert_type = f"{threshold}_days"
            existing = supabase(
                "GET",
                "contract_alerts",
                params={
                    "select": "id",
                    "contract_id": f"eq.{contract['id']}",
                    "alert_type": f"eq.{alert_type}",
                    "limit": "1",
                },
            )
            if existing:
                continue

            status = "sent"
            try:
                send_email(
                    recipient,
                    f"Flagday alert: {contract.get('name')} — notice deadline {contract.get('notice_deadline')}",
                    alert_html(contract, days, alert_type),
                )
            except Exception as exc:  # noqa: BLE001
                status = "failed"
                print(f"send failed ({contract['id']}, {alert_type}): {exc}", file=sys.stderr)

            try:
                supabase(
                    "POST",
                    "contract_alerts",
                    body={
                        "contract_id": contract["id"],
                        "alert_type": alert_type,
                        "recipient": recipient,
                        "status": status,
                    },
                    prefer="return=minimal",
                )
            except Exception as exc:  # noqa: BLE001
                print(f"alert log failed ({contract['id']}): {exc}", file=sys.stderr)

            if status == "sent":
                sent += 1
                print(f"sent {alert_type} for '{contract.get('name')}' to {recipient} ({days}d left)")
            else:
                failed += 1

    print(f"Daily alerts done. sent={sent} failed={failed} skipped_contracts={skipped}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
