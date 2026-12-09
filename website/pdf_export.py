"""
Lightweight pure-Python PDF 1.4 generator for Admin Portal tabular reports.
Produces valid multi-page A4 landscape PDFs with zero external dependencies.
"""


def _pdf_escape(text: str) -> str:
    """Escape special characters for PDF literal strings (Latin-1 safe)."""
    s = str(text or "")
    s = s.replace("\r", " ").replace("\n", " ")
    # Transliterate common Unicode punctuation so WinAnsiEncoding renders cleanly
    s = (
        s.replace("\u2014", "-")
        .replace("\u2013", "-")
        .replace("\u2018", "'")
        .replace("\u2019", "'")
        .replace("\u201c", '"')
        .replace("\u201d", '"')
        .replace("\u20b9", "INR ")
        .replace("\u2713", "Yes")
    )
    s = s.encode("latin-1", "replace").decode("latin-1")
    return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _truncate(text: str, max_chars: int) -> str:
    s = str(text if text is not None else "")
    s = " ".join(s.split())
    if len(s) <= max_chars:
        return s
    return s[: max(1, max_chars - 3)] + "..."


def build_tabular_pdf(title: str, subtitle: str, headers: list[str], rows: list[list[str]]) -> bytes:
    """
    Generate an A4 landscape (842 x 595 pt) multi-page PDF with header banner,
    column headings, and alternating row shading.
    """
    page_w, page_h = 842, 595
    margin_x = 36
    usable_w = page_w - 2 * margin_x
    col_count = max(1, len(headers))
    col_w = usable_w / col_count
    max_chars = max(8, int(col_w / 4.6))

    rows_per_page = 24
    pages_rows = [rows[i : i + rows_per_page] for i in range(0, len(rows), rows_per_page)] or [[]]
    total_pages = len(pages_rows)

    content_streams: list[bytes] = []
    for page_idx, page_rows in enumerate(pages_rows, start=1):
        cmds: list[str] = []

        # Top navy header bar
        cmds.append("0.07 0.20 0.35 rg")
        cmds.append(f"{margin_x} {page_h - 68} {usable_w:.1f} 40 re f")

        # Title & subtitle inside header bar
        cmds.append("1 1 1 rg")
        cmds.append("BT /F2 13 Tf")
        cmds.append(f"{margin_x + 12} {page_h - 45} Td ({_pdf_escape(title)}) Tj ET")
        cmds.append("0.82 0.90 1.0 rg")
        cmds.append("BT /F1 8.5 Tf")
        cmds.append(f"{margin_x + 12} {page_h - 60} Td ({_pdf_escape(subtitle)}) Tj ET")

        # Table header row
        table_top = page_h - 86
        row_h = 18
        cmds.append("0.92 0.95 0.99 rg")
        cmds.append(f"{margin_x} {table_top - row_h} {usable_w:.1f} {row_h} re f")
        cmds.append("0.10 0.28 0.50 rg")
        for c_idx, h in enumerate(headers):
            x = margin_x + c_idx * col_w + 4
            y = table_top - 13
            cmds.append(f"BT /F2 8 Tf {x:.1f} {y:.1f} Td ({_pdf_escape(_truncate(h, max_chars))}) Tj ET")

        # Data rows
        y_cursor = table_top - row_h
        if not page_rows:
            y_cursor -= row_h
            cmds.append("0.35 0.40 0.48 rg")
            cmds.append(f"BT /F1 9 Tf {margin_x + 8} {y_cursor + 5:.1f} Td (No records match the selected filters.) Tj ET")
        else:
            for r_idx, row in enumerate(page_rows):
                y_cursor -= row_h
                if r_idx % 2 == 1:
                    cmds.append("0.97 0.98 1.0 rg")
                    cmds.append(f"{margin_x} {y_cursor} {usable_w:.1f} {row_h} re f")
                cmds.append("0.15 0.20 0.28 rg")
                for c_idx in range(col_count):
                    val = row[c_idx] if c_idx < len(row) else ""
                    x = margin_x + c_idx * col_w + 4
                    y = y_cursor + 5
                    cmds.append(
                        f"BT /F1 7.8 Tf {x:.1f} {y:.1f} Td ({_pdf_escape(_truncate(val, max_chars))}) Tj ET"
                    )

        # Footer
        cmds.append("0.45 0.50 0.58 rg")
        cmds.append(
            f"BT /F1 8 Tf {margin_x} 24 Td (English World Academy - Confidential Admin Report) Tj ET"
        )
        cmds.append(
            f"BT /F1 8 Tf {page_w - margin_x - 65} 24 Td (Page {page_idx} of {total_pages}) Tj ET"
        )

        content_streams.append("\n".join(cmds).encode("latin-1"))

    # Assemble PDF objects
    # 1: Catalog, 2: Pages, 3: Font F1 (Helvetica), 4: Font F2 (Helvetica-Bold)
    # 5..: alternating Page and Content objects
    objects: list[bytes] = []
    page_obj_nums = [5 + i * 2 for i in range(len(content_streams))]

    objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    kids_str = " ".join(f"{n} 0 R" for n in page_obj_nums)
    objects.append(f"<< /Type /Pages /Kids [{kids_str}] /Count {len(page_obj_nums)} >>".encode("latin-1"))
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")

    for i, stream in enumerate(content_streams):
        page_num = 5 + i * 2
        content_num = page_num + 1
        page_dict = (
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {page_w} {page_h}] "
            f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {content_num} 0 R >>"
        ).encode("latin-1")
        content_obj = (
            f"<< /Length {len(stream)} >>\nstream\n".encode("latin-1")
            + stream
            + b"\nendstream"
        )
        objects.append(page_dict)
        objects.append(content_obj)

    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{idx} 0 obj\n".encode("latin-1"))
        out.extend(obj)
        out.extend(b"\nendobj\n")

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))

    out.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("latin-1")
    )
    return bytes(out)
