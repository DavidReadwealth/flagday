#!/usr/bin/env python3
"""Flagday weekly digest (GitHub Actions cron: 0 8 * * 1 — Mondays 08:00 UTC).

Groups every contract whose notice deadline falls in the next 30 days by
owner and sends one digest email per owner. De-duplication: an owner who
received a weekly_digest in the last 6 days is skipped.

Environment: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY,
RESEND_API_KEY, RESEND_FROM_EMAIL, NEXT_PUBLIC_APP_URL. Standard library only.
"""

import json
import os
import sys
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

DISCLAIMER = (
    "⚠️ Informational use only. Flagday uses AI to extract dates and clauses from uploaded "
    "documents. Results may contain errors or omissions. This is not legal advice. Always "
    "verify critical dates with the original document and a qualified legal professional "
    "before making any business decision. Flagday accepts no liability for missed deadlines "
    "or financial losses."
)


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


def esc(value):
    return (
        str(value or "")
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


def main():
    if not SUPABASE_URL or not SERVICE_KEY:
        print("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY — aborting.", file=sys.stderr)
        return 1
    if not RESEND_KEY:
        print("RESEND_API_KEY not set — digest skipped.", file=sys.stderr)
        return 1

    today = date.today()
    horizon = today + timedelta(days=30)
    contracts = supabase(
        "GET",
        "contracts",
        params={
            "select": "id,name,vendor,notice_deadline,renewal_date,owner_id",
            "notice_deadline": f"gte.{today.isoformat()}",
            "status": "neq.cancelled",
            "limit": "1000",
        },
    ) or []
    upcoming = [
        c for c in contracts
        if c.get("notice_deadline") and str(c["notice_deadline"])[:10] <= horizon.isoformat()
    ]
    if not upcoming:
        print("No contracts with notice deadlines in the next 30 days.")
        return 0

    profiles = supabase("GET", "profiles", params={"select": "id,email", "limit": "1000"}) or []
    email_by_id = {p["id"]: p["email"] for p in profiles if p.get("email")}

    # Skip owners who already received a digest in the last 6 days.
    since = (datetime.now(timezone.utc) - timedelta(days=6)).isoformat()
    recent = supabase(
        "GET",
        "contract_alerts",
        params={
            "select": "recipient",
            "alert_type": "eq.weekly_digest",
            "sent_at": f"gte.{since}",
            "limit": "1000",
        },
    ) or []
    recent_recipients = {r["recipient"] for r in recent}

    by_owner = defaultdict(list)
    for contract in upcoming:
        by_owner[contract.get("owner_id")].append(contract)

    digests_sent = 0
    for owner_id, items in by_owner.items():
        recipient = email_by_id.get(owner_id)
        if not recipient or recipient in recent_recipients:
            continue
        items.sort(key=lambda c: str(c.get("notice_deadline") or ""))
        rows = "".join(
            f"""<tr>
              <td style="padding:8px;border-bottom:1px solid #e5e7eb">{esc(c.get('name'))}{f' <span style="color:#6b7280">({esc(c.get("vendor"))})</span>' if c.get("vendor") else ""}</td>
              <td style="padding:8px;border-bottom:1px solid #e5e7eb">{esc(c.get("notice_deadline"))}</td>
              <td style="padding:8px;border-bottom:1px solid #e5e7eb">{esc(c.get("renewal_date"))}</td>
            </tr>"""
            for c in items
        )
        html = f"""<div style="font-family:Inter,system-ui,sans-serif;color:#1a1a2e;max-width:560px;margin:0 auto">
          <h2 style="margin:0 0 8px">Your Flagday weekly digest</h2>
          <p>{len(items)} contract{'s' if len(items) != 1 else ''} with a notice deadline in the next 30 days:</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <thead><tr><th align="left" style="padding:8px">Contract</th><th align="left" style="padding:8px">Notice by</th><th align="left" style="padding:8px">Renews</th></tr></thead>
            <tbody>{rows}</tbody>
          </table>
          <p style="margin-top:16px"><a href="{APP_URL}/dashboard" style="background:#1a1a2e;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none">Open Flagday dashboard</a></p>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0 12px" />
          <p style="font-size:12px;color:#92400e;background:#fef3c7;padding:10px 12px;border-radius:6px">{esc(DISCLAIMER)}</p>
        </div>"""

        status = "sent"
        try:
            http_json(
                "POST",
                "https://api.resend.com/emails",
                {
                    "from": FROM_EMAIL,
                    "to": recipient,
                    "subject": f"Your Flagday weekly digest — {len(items)} contract(s) expiring soon",
                    "html": html,
                },
                {"Authorization": f"Bearer {RESEND_KEY}"},
            )
        except Exception as exc:  # noqa: BLE001
            status = "failed"
            print(f"digest send failed for {recipient}: {exc}", file=sys.stderr)

        for contract in items:
            try:
                supabase(
                    "POST",
                    "contract_alerts",
                    body={
                        "contract_id": contract["id"],
                        "alert_type": "weekly_digest",
                        "recipient": recipient,
                        "status": status,
                    },
                    prefer="return=minimal",
                )
            except Exception as exc:  # noqa: BLE001
                print(f"alert log failed ({contract['id']}): {exc}", file=sys.stderr)

        if status == "sent":
            digests_sent += 1
            print(f"digest sent to {recipient}: {len(items)} contract(s)")

    print(f"Weekly digest done. digests_sent={digests_sent}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
