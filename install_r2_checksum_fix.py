#!/usr/bin/env python3
"""
Standalone installer for fixing Cloudflare R2 presigned PUT uploads with
@aws-sdk/client-s3 >= 3.729 by setting:
  - requestChecksumCalculation: "WHEN_REQUIRED"
  - responseChecksumValidation: "WHEN_REQUIRED"

Usage:
  python3 install_r2_checksum_fix.py
  python3 install_r2_checksum_fix.py /path/to/axion_labs
"""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

TARGET_REL = Path("lib/storage-r2.ts")

OLD_BLOCK = """  client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });"""

NEW_BLOCK = """  client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });"""


def main() -> int:
    repo_root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path.cwd()
    target = repo_root / TARGET_REL

    if not target.is_file():
        print(f"Error: could not find {target}", file=sys.stderr)
        print("Run this script from the root of the axion_labs repository, or pass the repo path as an argument.", file=sys.stderr)
        return 1

    original = target.read_text(encoding="utf-8")
    newline = "\r\n" if "\r\n" in original else "\n"
    normalized = original.replace("\r\n", "\n")

    if (
        'requestChecksumCalculation: "WHEN_REQUIRED"' in normalized
        and 'responseChecksumValidation: "WHEN_REQUIRED"' in normalized
    ):
        print(f"Already applied: {TARGET_REL} already configures WHEN_REQUIRED checksums.")
        return 0

    if OLD_BLOCK not in normalized:
        print(
            f"Error: expected S3Client constructor block was not found in {TARGET_REL}.",
            file=sys.stderr,
        )
        print("No changes were made.", file=sys.stderr)
        return 1

    backup = target.with_suffix(target.suffix + ".bak")
    shutil.copy2(target, backup)

    updated = normalized.replace(OLD_BLOCK, NEW_BLOCK, 1)
    if newline == "\r\n":
        updated = updated.replace("\n", "\r\n")

    target.write_text(updated, encoding="utf-8")

    print(f"Updated {TARGET_REL} (backup saved to {backup.name}).")
    print("\nNext steps:")
    print("  1. Review:  git diff lib/storage-r2.ts")
    print("  2. Verify:  npm run lint && npm run build")
    print("  3. Deploy:  git add lib/storage-r2.ts && git commit -m 'fix: disable default R2 presigned PUT CRC32 checksums' && git push")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
