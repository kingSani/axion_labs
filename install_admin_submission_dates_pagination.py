#!/usr/bin/env python3
"""Add submission dates/times and pagination to the admin gallery and challenge reviews.

Run from the repo root:
  python3 install_admin_submission_dates_pagination.py --dry-run
  python3 install_admin_submission_dates_pagination.py
Undo (if those files had no other uncommitted edits): git restore app/admin app/api/admin
"""
import sys
from pathlib import Path

API = "app/api/admin/[resource]/route.ts"
UI = "app/admin/AdminDashboard.tsx"
MARKER = "X-Total-Count"

EDITS = {
    API: [
        ('export async function GET(_request: Request, context: Params) {',
         'const PAGE_SIZE = 20;\n\nexport async function GET(request: Request, context: Params) {'),
        ('  if (resource === "products") {\n    return',
         '  const page = Math.max(1, Math.floor(Number(new URL(request.url).searchParams.get("page"))) || 1);\n'
         '  const offset = (page - 1) * PAGE_SIZE;\n'
         '  const paged = (items: unknown[], total: number) =>\n'
         '    NextResponse.json(items, { headers: { "X-Total-Count": String(total), "X-Page-Size": String(PAGE_SIZE) } });\n\n'
         '  if (resource === "products") {\n    return'),
        # gallery
        ('.orderBy(desc(gallerySubmissionsTable.createdAt))\n      .limit(250);\n    return NextResponse.json(rows.map(({ submission, ...details }) => ({',
         '.orderBy(desc(gallerySubmissionsTable.createdAt), desc(gallerySubmissionsTable.id))\n      .limit(PAGE_SIZE)\n      .offset(offset);\n'
         '    const [{ total }] = await db.select({ total: count() }).from(gallerySubmissionsTable);\n'
         '    return paged(rows.map(({ submission, ...details }) => ({'),
        ('      modelUrl: submission.modelKey ? publicUrl(submission.modelKey) : null,\n    })));',
         '      modelUrl: submission.modelKey ? publicUrl(submission.modelKey) : null,\n    })), total);'),
        # challenge attempts
        ('.orderBy(desc(attemptsTable.createdAt))\n      .limit(250);',
         '.orderBy(desc(attemptsTable.submittedAt), desc(attemptsTable.id))\n      .limit(PAGE_SIZE)\n      .offset(offset);\n'
         '    const [{ total }] = await db.select({ total: count() }).from(attemptsTable)\n'
         '      .where(eq(attemptsTable.status, "verified"));'),
        ('    return NextResponse.json(rows.map(({ attempt, ...details }) => ({\n      ...attempt,\n      ...details,\n      chunkCount: countById.get(attempt.id) ?? 0,\n    })));',
         '    return paged(rows.map(({ attempt, ...details }) => ({\n      ...attempt,\n      ...details,\n      chunkCount: countById.get(attempt.id) ?? 0,\n    })), total);'),
    ],
    UI: [
        ('const rowId = (row: Row) =>',
         'const formatDate = (value: unknown) =>\n'
         '  typeof value === "string" && value\n'
         '    ? new Date(value).toLocaleString("en-GB", {\n'
         '        day: "2-digit", month: "short", year: "numeric",\n'
         '        hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short",\n'
         '      })\n'
         '    : "—";\n'
         'const rowId = (row: Row) =>'),
        ('  const [calibratingId, setCalibratingId]',
         '  const [page, setPage] = useState(1);\n'
         '  const [total, setTotal] = useState(0);\n'
         '  const [pageSize, setPageSize] = useState(20);\n'
         '  const [calibratingId, setCalibratingId]'),
        ('const requestKey = `${resource}:${reloadCount}`;',
         'const requestKey = `${resource}:${page}:${reloadCount}`;\n'
         '  const paginated = resource === "gallery" || resource === "attempts";\n'
         '  const totalPages = Math.max(1, Math.ceil(total / pageSize));'),
        ('fetch(`/api/admin/${resource}`, { cache: "no-store" });',
         'fetch(`/api/admin/${resource}?page=${page}`, { cache: "no-store" });'),
        ('          setRows(payload as Row[]);\n',
         '          setRows(payload as Row[]);\n'
         '          const count = Number(response.headers.get("X-Total-Count") ?? 0);\n'
         '          const size = Number(response.headers.get("X-Page-Size") ?? 20);\n'
         '          setTotal(count);\n'
         '          setPageSize(size);\n'
         '          // Deleting the last row of the last page moves back one page.\n'
         '          const last = Math.max(1, Math.ceil(count / size));\n'
         '          if (page > last) setPage(last);\n'),
        ('          setRows([]);\n', '          setRows([]);\n          setTotal(0);\n'),
        ('  }, [resource, requestKey]);', '  }, [resource, page, requestKey]);'),
        ('    setResource(id);\n', '    setResource(id);\n    setPage(1);\n'),
        # dates
        ('<Detail label="Submitted" value={row.submittedAt} />',
         '<Detail label="Started" value={formatDate(row.startedAt)} />\n'
         '                    <Detail label="Submitted" value={formatDate(row.submittedAt)} />'),
        ('<Detail label="Reviewed" value={row.reviewedAt} />',
         '<Detail label="Reviewed" value={formatDate(row.reviewedAt)} />'),
        ('                      <div className="mt-3 flex flex-wrap gap-2">\n                        <button onClick={() => setInspecting(row)}',
         '                      <p className="mt-1 text-xs text-slate-500">\n'
         '                        Submitted {formatDate(row.createdAt)}\n'
         '                        {row.publishedAt ? ` · Published ${formatDate(row.publishedAt)}` : ""}\n'
         '                      </p>\n'
         '                      <div className="mt-3 flex flex-wrap gap-2">\n                        <button onClick={() => setInspecting(row)}'),
        ('<Detail label="Tools" value={inspecting.tools} />',
         '<Detail label="Submitted" value={formatDate(inspecting.createdAt)} />\n'
         '                  <Detail label="Tools" value={inspecting.tools} />'),
        # pager
        ('          {resource === "transactions" && (\n',
         '          {paginated && !loading && total > 0 && (\n'
         '            <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">\n'
         '              <p className="text-slate-500">Page {page} of {totalPages} · {total} total</p>\n'
         '              <div className="flex gap-2">\n'
         '                <button type="button" disabled={page <= 1} onClick={() => { setPage(page - 1); setInspecting(null); }} className="rounded-full border border-slate-200 px-4 py-2 font-semibold disabled:opacity-40 dark:border-slate-700">Previous</button>\n'
         '                <button type="button" disabled={page >= totalPages} onClick={() => { setPage(page + 1); setInspecting(null); }} className="rounded-full border border-slate-200 px-4 py-2 font-semibold disabled:opacity-40 dark:border-slate-700">Next</button>\n'
         '              </div>\n'
         '            </nav>\n'
         '          )}\n'
         '          {resource === "transactions" && (\n'),
    ],
}


def main() -> None:
    dry = "--dry-run" in sys.argv
    pending = {}
    # Check every edit before writing anything.
    for name, edits in EDITS.items():
        path = Path(name)
        if not path.is_file():
            sys.exit(f"Missing {name}. Run this from the repo root.")
        raw = path.read_bytes().decode("utf-8")
        crlf = "\r\n" in raw
        text = raw.replace("\r\n", "\n")
        if (MARKER in text):
            print(f"Already installed: {name}")
            continue
        for old, new in edits:
            found = text.count(old)
            if found != 1:
                sys.exit(f"{name}: expected 1 match, found {found}. Nothing was changed.\n---\n{old}")
            text = text.replace(old, new)
        pending[path] = text.replace("\n", "\r\n") if crlf else text
    for path, text in pending.items():
        if not dry:
            path.write_bytes(text.encode("utf-8"))
        print(f"{'Would update' if dry else 'Updated'}: {path}")


if __name__ == "__main__":
    main()
