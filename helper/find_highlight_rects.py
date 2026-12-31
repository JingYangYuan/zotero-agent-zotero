#!/usr/bin/env python3
"""Locate PDF highlight rectangles for a quote/sourceText on a given page.

Reads JSON payload from stdin:
    {"pdfPath": "...", "pageNum": 1, "quote": "...", "sourceText": "..."}

Prints JSON {"rects": [[x0, y0, x1, y1], ...], "topOffset": int} or empty line.
"""
import json
import re
import sys
import unicodedata

try:
    import fitz
except Exception:
    fitz = None

NORM_RE = re.compile(r"[a-z0-9\u3400-\u9fff]")


def _fold_char(ch: str) -> str:
    decomposed = unicodedata.normalize("NFKD", (ch or "").lower())
    return "".join(c for c in decomposed if NORM_RE.match(c))


def norm_str(s: str) -> str:
    decomposed = unicodedata.normalize("NFKD", (s or "").lower())
    return "".join(NORM_RE.findall(decomposed))


def main() -> int:
    if fitz is None:
        print("")
        return 0
    try:
        raw_in = sys.stdin.buffer.read().decode("utf-8", errors="replace").strip()
        if not raw_in:
            print("")
            return 0
        payload = json.loads(raw_in)
        pdf_path = str(payload.get("pdfPath") or "")
        try:
            page_num = int(payload.get("pageNum") or 1)
        except Exception:
            page_num = 1
        idx = max(0, page_num - 1)
        quote = str(payload.get("quote") or "")[:1200]
        src = str(payload.get("sourceText") or "")[:1800]

        if not pdf_path:
            print("")
            return 0

        with fitz.open(pdf_path) as doc:
            if idx < 0 or idx >= len(doc):
                print("")
                return 0

            page = doc[idx]
            h = float(page.rect.height)
            rd = page.get_text("rawdict")
            chars = []
            boxes = []
            for blk in rd.get("blocks", []):
                if blk.get("type") != 0:
                    continue
                for line in blk.get("lines", []):
                    for span in line.get("spans", []):
                        for ch in span.get("chars", []):
                            folded = _fold_char(ch.get("c") or "")
                            bb = ch.get("bbox")
                            if not bb or not folded:
                                continue
                            for fc in folded:
                                chars.append(fc)
                                boxes.append(bb)
            full = "".join(chars)

            def match_span(target: str):
                nt = norm_str(target)
                if len(nt) < 4 or not full:
                    return None
                pos = full.find(nt)
                if pos != -1:
                    return (pos, pos + len(nt))
                for k in (20, 14, 10, 7):
                    if len(nt) < k:
                        continue
                    head = nt[:k]
                    tail = nt[-k:]
                    sp = full.find(head)
                    if sp != -1:
                        lim = min(len(full), sp + int(len(nt) * 1.45) + 45)
                        ep = full.find(tail, sp + k // 2, lim)
                        if ep != -1:
                            return (sp, ep + k)
                        return (sp, min(len(full), sp + len(nt)))
                step = 8
                for i in range(0, max(1, len(nt) - 10), step):
                    seg = nt[i : i + 12]
                    if len(seg) < 6:
                        continue
                    sp = full.find(seg)
                    if sp != -1:
                        return (sp, min(len(full), sp + max(len(seg), min(len(nt), 80))))
                return None

            def boxes_to_lines(sub_boxes):
                lines = []
                for bb in sub_boxes:
                    x0, y0, x1, y1 = map(float, bb)
                    cy = (y0 + y1) / 2.0
                    if lines and abs(cy - lines[-1][4]) <= 6.5 and x0 >= lines[-1][0] - 25:
                        cur = lines[-1]
                        cur[0] = min(cur[0], x0)
                        cur[1] = min(cur[1], y0)
                        cur[2] = max(cur[2], x1)
                        cur[3] = max(cur[3], y1)
                        cur[4] = (cur[1] + cur[3]) / 2.0
                    else:
                        lines.append([x0, y0, x1, y1, cy])
                return lines

            lines = []
            span = match_span(quote) or (match_span(src) if src else None)
            if span:
                lines = boxes_to_lines(boxes[span[0] : span[1]])
            if not lines:
                hits = []
                for cand in (quote, src):
                    if not cand:
                        continue
                    for cl in re.split(r"[，。；！？,.;\n]+", cand):
                        cl = cl.strip()
                        if len(cl) >= 6:
                            hits.extend(page.search_for(cl[:32]))
                        if len(hits) >= 14:
                            break
                    if hits:
                        break
                seen = set()
                for r in hits[:20]:
                    key = (round(r.x0, 1), round(r.y0, 1), round(r.x1, 1), round(r.y1, 1))
                    if key in seen:
                        continue
                    seen.add(key)
                    lines.append([float(r.x0), float(r.y0), float(r.x1), float(r.y1), (float(r.y0) + float(r.y1)) / 2.0])

            if not lines:
                print("")
                return 0

            pdf_rects = [[round(l[0], 2), round(h - l[3], 2), round(l[2], 2), round(h - l[1], 2)] for l in lines[:32]]
            top_y = int(min(l[1] for l in lines))
            sys.stdout.write(json.dumps({"rects": pdf_rects, "topOffset": top_y}))
            return 0
    except Exception:
        print("")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
