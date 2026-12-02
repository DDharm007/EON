"""Generate a clean, publication-ready PDF from the Kerovin Markdown report."""

from __future__ import annotations

import argparse
import re
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def clean_inline_md(text: str) -> str:
    escaped = (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )
    escaped = re.sub(r"`([^`]+)`", r"<font name='Courier'>\1</font>", escaped)
    escaped = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", escaped)
    escaped = re.sub(r"\*([^*]+)\*", r"<i>\1</i>", escaped)
    return escaped


def parse_table_block(lines: list[str], styles: dict[str, ParagraphStyle]) -> Table:
    rows: list[list[Paragraph]] = []
    for idx, raw in enumerate(lines):
        cells = [c.strip() for c in raw.strip().strip("|").split("|")]
        if idx == 1 and all(re.match(r"^:?-+:?$", c) for c in cells):
            continue
        style = styles["table_header"] if idx == 0 else styles["table_cell"]
        rows.append([Paragraph(clean_inline_md(c), style) for c in cells])

    col_count = max(len(r) for r in rows) if rows else 1
    usable_w = letter[0] - 1.3 * inch
    col_w = usable_w / col_count
    tbl = Table(rows, colWidths=[col_w] * col_count, repeatRows=1)
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return tbl


def build_pdf(markdown_path: Path, pdf_path: Path) -> None:
    raw_lines = markdown_path.read_text(encoding="utf-8").splitlines()
    base = getSampleStyleSheet()
    styles: dict[str, ParagraphStyle] = {
        "h1": ParagraphStyle(
            "EonH1",
            parent=base["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=18,
            leading=22,
            textColor=colors.HexColor("#0F172A"),
            spaceAfter=10,
        ),
        "h2": ParagraphStyle(
            "EonH2",
            parent=base["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=13.5,
            leading=17,
            textColor=colors.HexColor("#1E3A5F"),
            spaceBefore=12,
            spaceAfter=6,
        ),
        "h3": ParagraphStyle(
            "EonH3",
            parent=base["Heading3"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=14,
            textColor=colors.HexColor("#334155"),
            spaceBefore=8,
            spaceAfter=4,
        ),
        "h4": ParagraphStyle(
            "EonH4",
            parent=base["Heading4"],
            fontName="Helvetica-Bold",
            fontSize=10,
            leading=13,
            textColor=colors.HexColor("#0F172A"),
            spaceBefore=7,
            spaceAfter=3,
        ),
        "body": ParagraphStyle(
            "EonBody",
            parent=base["BodyText"],
            fontName="Helvetica",
            fontSize=9.5,
            leading=13.5,
            textColor=colors.HexColor("#1E293B"),
            spaceAfter=5,
        ),
        "bullet": ParagraphStyle(
            "EonBullet",
            parent=base["BodyText"],
            fontName="Helvetica",
            fontSize=9.2,
            leading=13,
            leftIndent=14,
            firstLineIndent=-8,
            textColor=colors.HexColor("#1E293B"),
            spaceAfter=3,
        ),
        "quote": ParagraphStyle(
            "EonQuote",
            parent=base["BodyText"],
            fontName="Helvetica-Oblique",
            fontSize=9,
            leading=12.5,
            leftIndent=12,
            textColor=colors.HexColor("#475569"),
            spaceAfter=5,
        ),
        "table_header": ParagraphStyle(
            "EonTableHeader",
            fontName="Helvetica-Bold",
            fontSize=7.6,
            leading=9.5,
            textColor=colors.white,
        ),
        "table_cell": ParagraphStyle(
            "EonTableCell",
            fontName="Helvetica",
            fontSize=7.4,
            leading=9.5,
            textColor=colors.HexColor("#1E293B"),
        ),
    }

    story: list = []
    i = 0
    while i < len(raw_lines):
        line = raw_lines[i]
        stripped = line.strip()

        if not stripped:
            i += 1
            continue

        if stripped == "---":
            story.append(Spacer(1, 4))
            story.append(HRFlowable(width="100%", thickness=0.6, color=colors.HexColor("#CBD5E1")))
            story.append(Spacer(1, 6))
            i += 1
            continue

        if stripped.startswith("|") and i + 1 < len(raw_lines) and raw_lines[i + 1].strip().startswith("|"):
            tbl_lines: list[str] = []
            while i < len(raw_lines) and raw_lines[i].strip().startswith("|"):
                tbl_lines.append(raw_lines[i])
                i += 1
            story.append(Spacer(1, 3))
            story.append(parse_table_block(tbl_lines, styles))
            story.append(Spacer(1, 6))
            continue

        if stripped.startswith("# "):
            story.append(Paragraph(clean_inline_md(stripped[2:]), styles["h1"]))
        elif stripped.startswith("## "):
            story.append(Paragraph(clean_inline_md(stripped[3:]), styles["h2"]))
        elif stripped.startswith("### "):
            story.append(Paragraph(clean_inline_md(stripped[4:]), styles["h3"]))
        elif stripped.startswith("#### "):
            story.append(Paragraph(clean_inline_md(stripped[5:]), styles["h4"]))
        elif stripped.startswith("> "):
            story.append(Paragraph(clean_inline_md(stripped[2:]), styles["quote"]))
        elif stripped.startswith("- ") or re.match(r"^\d+\.\s+", stripped):
            bullet_txt = stripped[2:] if stripped.startswith("- ") else stripped
            prefix = "&bull; " if stripped.startswith("- ") else ""
            story.append(Paragraph(prefix + clean_inline_md(bullet_txt), styles["bullet"]))
        else:
            para_lines = [stripped]
            while (
                i + 1 < len(raw_lines)
                and raw_lines[i + 1].strip()
                and not raw_lines[i + 1].strip().startswith(("#", "-", "|", ">", "---"))
                and not re.match(r"^\d+\.\s+", raw_lines[i + 1].strip())
            ):
                i += 1
                para_lines.append(raw_lines[i].strip())
            story.append(Paragraph(clean_inline_md(" ".join(para_lines)), styles["body"]))

        i += 1

    pdf_path.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(pdf_path),
        pagesize=letter,
        leftMargin=0.65 * inch,
        rightMargin=0.65 * inch,
        topMargin=0.65 * inch,
        bottomMargin=0.65 * inch,
        title="EON — 30-Minute Autonomous Civilization Experiment Report",
    )
    doc.build(story)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--md",
        default="reports/EON_30Min_Experiment_Report_Kerovin.md",
        help="Input Kerovin Markdown report path",
    )
    parser.add_argument(
        "--pdf",
        default="reports/EON_30Min_Experiment_Report_Kerovin.pdf",
        help="Output PDF report path",
    )
    args = parser.parse_args()
    build_pdf(Path(args.md), Path(args.pdf))
    print(f"Generated PDF report: {Path(args.pdf).resolve()}")


if __name__ == "__main__":
    main()
