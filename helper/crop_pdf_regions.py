#!/usr/bin/env python3
"""Crop figure/chart regions from a PDF using normalized bounding boxes.

Reads JSON payload from stdin:
    {
      "pdfPath": "/path/to/paper.pdf",
      "dpi": 200,
      "items": [
        {
          "relPath": "images/page_0_image_0.jpg",
          "page": 1,
          "bbox": [50, 150, 500, 400],
          "bboxScale": 1000,
          "outPath": "/path/to/mineru/images/page_0_image_0.jpg"
        }
      ]
    }

Prints JSON: {"ok": [...], "failed": [...]}.
"""
import json
import os
import sys

try:
    import fitz
except Exception:
    fitz = None


def _save_pixmap(pix, out_path: str) -> None:
    parent = os.path.dirname(os.path.abspath(out_path))
    if parent:
        os.makedirs(parent, exist_ok=True)
    ext = os.path.splitext(out_path)[1].lower()
    tmp_path = out_path + ".tmp"
    try:
        if ext in (".jpg", ".jpeg"):
            pix.save(tmp_path, output="jpeg", jpg_quality=85)
        elif ext == ".png":
            pix.save(tmp_path, output="png")
        else:
            try:
                from PIL import Image

                mode = "RGBA" if pix.alpha else "RGB"
                img = Image.frombytes(mode, [pix.width, pix.height], pix.samples)
                if ext == ".webp":
                    img.save(tmp_path, format="WEBP", quality=85)
                elif ext == ".gif":
                    img.save(tmp_path, format="GIF")
                elif ext == ".bmp":
                    img.save(tmp_path, format="BMP")
                else:
                    pix.save(tmp_path, output="png")
            except Exception:
                # Fall back to PNG bytes if Pillow is unavailable for non-native format.
                pix.save(tmp_path, output="png")
        os.replace(tmp_path, out_path)
    finally:
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass


def main() -> int:
    if fitz is None:
        sys.stdout.write(json.dumps({"ok": [], "failed": [], "error": "pymupdf_unavailable"}))
        return 0
    try:
        raw_in = sys.stdin.buffer.read().decode("utf-8", errors="replace").strip()
        if not raw_in:
            sys.stdout.write(json.dumps({"ok": [], "failed": []}))
            return 0
        payload = json.loads(raw_in)
        pdf_path = str(payload.get("pdfPath") or "")
        items = payload.get("items") or []
        try:
            dpi = max(72, min(300, int(payload.get("dpi") or 200)))
        except Exception:
            dpi = 200

        if not pdf_path or not os.path.exists(pdf_path) or not isinstance(items, list) or not items:
            sys.stdout.write(json.dumps({"ok": [], "failed": []}))
            return 0

        ok = []
        failed = []
        with fitz.open(pdf_path) as doc:
            total_pages = len(doc)
            for item in items:
                if not isinstance(item, dict):
                    continue
                rel_path = str(item.get("relPath") or "")
                out_path = str(item.get("outPath") or "")
                bbox = item.get("bbox")
                try:
                    page_num = int(item.get("page") or 0)
                    scale = float(item.get("bboxScale") or 1000.0)
                except Exception:
                    failed.append({"relPath": rel_path, "reason": "bad_meta"})
                    continue
                if (
                    not out_path
                    or page_num < 1
                    or page_num > total_pages
                    or not isinstance(bbox, (list, tuple))
                    or len(bbox) != 4
                    or scale <= 0
                ):
                    failed.append({"relPath": rel_path, "reason": "invalid_input"})
                    continue
                try:
                    x0, y0, x1, y1 = (float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3]))
                except Exception:
                    failed.append({"relPath": rel_path, "reason": "bad_bbox"})
                    continue
                if x1 <= x0 or y1 <= y0:
                    failed.append({"relPath": rel_path, "reason": "empty_bbox"})
                    continue
                try:
                    page = doc[page_num - 1]
                    rect = page.rect
                    pad = 2.0
                    rx0 = max(rect.x0, rect.x0 + (x0 * rect.width / scale) - pad)
                    ry0 = max(rect.y0, rect.y0 + (y0 * rect.height / scale) - pad)
                    rx1 = min(rect.x1, rect.x0 + (x1 * rect.width / scale) + pad)
                    ry1 = min(rect.y1, rect.y0 + (y1 * rect.height / scale) + pad)
                    clip = fitz.Rect(rx0, ry0, rx1, ry1)
                    if clip.is_empty or clip.width < 2 or clip.height < 2:
                        failed.append({"relPath": rel_path, "reason": "empty_clip"})
                        continue
                    pix = page.get_pixmap(clip=clip, dpi=dpi, alpha=False)
                    _save_pixmap(pix, out_path)
                    ok.append({"relPath": rel_path, "outPath": out_path})
                except Exception as exc:
                    failed.append({"relPath": rel_path, "reason": str(exc)[:120]})

        sys.stdout.write(json.dumps({"ok": ok, "failed": failed}, ensure_ascii=False))
        return 0
    except Exception as exc:
        sys.stdout.write(json.dumps({"ok": [], "failed": [], "error": str(exc)[:160]}))
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
