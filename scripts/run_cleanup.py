#!/usr/bin/env python3
"""Flagday monthly cleanup (GitHub Actions cron: 0 3 1 * * — 1st, 03:00 UTC).

1. Authenticated PDFs: every contract whose file_scheduled_delete_at (upload
   time + 90 days) has passed has its file deleted from the private Supabase
   Storage `contracts` bucket, and contracts.file_url is set to NULL.
2. Anonymous analyses: public_analyses rows older than 7 days are deleted
   (they contain only extracted JSON + an IP hash, kept short for GDPR).

Environment: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY.
Standard library only — no pip installs required in CI.
"""

import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

BUCKET = "contracts"


def env(*names, default=""):
    for name in names:
        value = os.environ.get(name)
        if value:
            return value
    return default


SUPABASE_URL = env("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL").rstrip("/")
SERVICE_KEY = env("SUPABASE_SERVICE_ROLE_KEY")


def http(method, url, body=None, headers=None):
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
    return http(method, url, body, headers)


def delete_storage_object(path):
    """DELETE /storage/v1/object/{bucket}/{path} (service-role key)."""
    quoted = "/".join(urllib.parse.quote(segment) for segment in path.split("/"))
    url = f"{SUPABASE_URL}/storage/v1/object/{BUCKET}/{quoted}"
    return http("DELETE", url, headers={"apikey": SERVICE_KEY, "Authorization": f"Bearer {SERVICE_KEY}"})


def main():
    if not SUPABASE_URL or not SERVICE_KEY:
        print("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY — aborting.", file=sys.stderr)
        return 1

    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()

    # 1) Expired authenticated PDFs (90-day retention).
    due = supabase(
        "GET",
        "contracts",
        params={
            "select": "id,file_url,file_scheduled_delete_at",
            "file_scheduled_delete_at": f"lt.{now_iso}",
            "file_url": "not.is.null",
            "limit": "1000",
        },
    ) or []

    deleted_files = 0
    for contract in due:
        path = contract.get("file_url") or ""
        try:
            delete_storage_object(path)
        except Exception as exc:  # noqa: BLE001
            # Already gone (404) is fine; anything else is logged but we still
            # clear the reference so we do not loop forever on a dead path.
            print(f"storage delete for contract {contract['id']} ({path}) reported: {exc}", file=sys.stderr)
        try:
            supabase(
                "PATCH",
                "contracts",
                params={"id": f"eq.{contract['id']}"},
                body={"file_url": None},
                prefer="return=minimal",
            )
            deleted_files += 1
            print(f"deleted file for contract {contract['id']} (was due {contract.get('file_scheduled_delete_at')})")
        except Exception as exc:  # noqa: BLE001
            print(f"failed to clear file_url for contract {contract['id']}: {exc}", file=sys.stderr)

    # 2) Anonymous public_analyses older than 7 days.
    cutoff = (now - timedelta(days=7)).isoformat()
    try:
        deleted_rows = supabase(
            "DELETE",
            "public_analyses",
            params={"created_at": f"lt.{cutoff}"},
            prefer="return=representation",
        ) or []
        purged = len(deleted_rows)
    except Exception as exc:  # noqa: BLE001
        print(f"public_analyses purge failed: {exc}", file=sys.stderr)
        purged = -1

    print(f"Cleanup done. files_deleted={deleted_files} public_analyses_purged={purged}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
