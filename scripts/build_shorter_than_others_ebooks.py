#!/usr/bin/env python3
"""Build prelaunch PDF/EPUB proofs from the exact 14-section English source.
No payments, entitlement, private storage or public download links.
Usage: python scripts/build_shorter_than_others_ebooks.py
Requires: pip install reportlab
"""
from __future__ import annotations
import hashlib
import html
import json
from html.parser import HTMLParser
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "literature/shorter-than-the-others.html"
OUT = ROOT / "build/private-prelaunch-literary"
TITLE = "Shorter Than the Others"
SUBTITLE = "A Story of a Lifetime"
AUTHOR = "A. E. Evciman"

class Sections(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.parts = []
        self.sections = []
    def handle_starttag(self, tag, attrs):
        if tag == "section":
            self.depth += 1
            if self.depth == 1:
                self.parts = []
    def handle_endtag(self, tag):
        if tag == "section" and self.depth:
            self.depth -= 1
            if not self.depth:
                self.sections.append("".join(self.parts).strip())
    def handle_data(self, data):
        if self.depth:
            self.parts.append(data)
    def handle_entityref(self, name):
        if self.depth:
            self.parts.append(html.unescape("&" + name + ";"))

def extract():
    parser = Sections()
    parser.feed(SOURCE.read_text(encoding="utf-8"))
    sections = parser.sections
    if len(sections) != 14 or any(not s for s in sections):
        raise ValueError("Source must contain exactly 14 nonempty sections")
    return sections

def make_pdf(sections, path):
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER
    from reportlab.lib.pagesizes import A5
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, KeepTogether, PageBreak
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    fonts = [
        ("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
         "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"),
        ("/usr/share/fonts/truetype/liberation2/LiberationSerif-Regular.ttf",
         "/usr/share/fonts/truetype/liberation2/LiberationSerif-Bold.ttf")
    ]
    selected = next(((a,b) for a,b in fonts if Path(a).is_file() and Path(b).is_file()), None)
    if selected is None:
        raise RuntimeError("A Unicode serif font is required; do not silently corrupt punctuation")
    pdfmetrics.registerFont(TTFont("EditionSerif", selected[0]))
    pdfmetrics.registerFont(TTFont("EditionSerifBold", selected[1]))
    doc = SimpleDocTemplate(str(path), pagesize=A5, rightMargin=44,leftMargin=44,topMargin=48,bottomMargin=48,
                            title=TITLE,author=AUTHOR,subject=SUBTITLE)
    heading = ParagraphStyle("Heading",fontName="EditionSerif",fontSize=19,leading=25,alignment=TA_CENTER,textColor=colors.HexColor("#163d46"),spaceAfter=16)
    sub = ParagraphStyle("Sub",fontName="EditionSerif",fontSize=12,leading=17,alignment=TA_CENTER,spaceAfter=26)
    verse = ParagraphStyle("Verse",fontName="EditionSerif",fontSize=10,leading=16,spaceAfter=12)
    marker = ParagraphStyle("Marker",fontName="EditionSerif",fontSize=10,leading=14,alignment=TA_CENTER,textColor=colors.HexColor("#4c8385"),spaceBefore=18,spaceAfter=14)
    cover_author = ParagraphStyle("CoverAuthor", parent=sub, spaceBefore=40)
    closing_author = ParagraphStyle("ClosingAuthor", parent=sub, fontSize=10, spaceBefore=18, spaceAfter=0)
    story=[Spacer(1,95),Paragraph(escape(TITLE.upper()),heading),Paragraph(escape(SUBTITLE),sub),
           Paragraph("Echoes of Humanity · Literary Editions",sub),Paragraph(escape(AUTHOR),cover_author),PageBreak()]
    for i,section in enumerate(sections):
        if i: story.append(Paragraph("✦",marker))
        stanzas=[stanza for stanza in section.split("\n\n") if stanza.splitlines()]
        for j,stanza in enumerate(stanzas):
            # Begin the final recollection on a fresh page so the closing passage
            # and author credit read as one intentional ending, without altering text.
            if i == len(sections)-1 and stanza.strip().startswith("Once,"):
                story.append(PageBreak())
            lines=stanza.splitlines()
            poem_paragraph=Paragraph("<br/>".join(escape(line) if line else " " for line in lines),verse)
            if i == len(sections)-1 and j == len(stanzas)-1:
                # Keep the final stanza and author credit together, avoiding an orphaned signature page.
                story.append(KeepTogether([poem_paragraph,Paragraph(escape(AUTHOR),closing_author)]))
            else:
                story.append(poem_paragraph)
    def footer(canvas,doc):
        canvas.setFont("EditionSerif",8)
        canvas.setFillColor(colors.HexColor("#648084"))
        canvas.drawCentredString(A5[0]/2,24,str(doc.page))
    doc.build(story,onFirstPage=footer,onLaterPages=footer)

def make_epub(sections,path):
    css="body{font-family:serif;line-height:1.6;color:#1c3137;margin:5%}h1{text-align:center;font-size:1.7em}h2{text-align:center;font-weight:normal;font-style:italic}.verse{white-space:pre-wrap;line-height:1.7;margin:2em 0}.separator{text-align:center;color:#568b8b;margin:2em 0}"
    paragraphs=''.join(('<div class="separator">✦</div>' if i else '')+
        '<div class="verse">'+escape(section)+'</div>' for i,section in enumerate(sections))
    xhtml='<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" lang="en"><head><title>'+TITLE+'</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body><h1>'+TITLE+'</h1><h2>'+SUBTITLE+'</h2>'+paragraphs+'<p>'+AUTHOR+'</p></body></html>'
    container='<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
    opf='<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="pub-id">urn:echoes:shorter-than-the-others:en:prelaunch</dc:identifier><dc:title>'+TITLE+' — '+SUBTITLE+'</dc:title><dc:language>en</dc:language><dc:creator>'+AUTHOR+'</dc:creator><meta property="dcterms:modified">2026-11-29T00:00:00Z</meta></metadata><manifest><item id="content" href="book.xhtml" media-type="application/xhtml+xml"/><item id="css" href="style.css" media-type="text/css"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest><spine><itemref idref="content"/></spine></package>'
    nav='<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Contents</title></head><body><nav epub:type="toc" xmlns:epub="http://www.idpf.org/2007/ops"><h1>Contents</h1><ol><li><a href="book.xhtml">Complete work</a></li></ol></nav></body></html>'
    with ZipFile(path,"w") as z:
        z.writestr("mimetype","application/epub+zip",compress_type=ZIP_STORED)
        z.writestr("META-INF/container.xml",container,compress_type=ZIP_DEFLATED)
        z.writestr("OEBPS/content.opf",opf,compress_type=ZIP_DEFLATED)
        z.writestr("OEBPS/book.xhtml",xhtml,compress_type=ZIP_DEFLATED)
        z.writestr("OEBPS/nav.xhtml",nav,compress_type=ZIP_DEFLATED)
        z.writestr("OEBPS/style.css",css,compress_type=ZIP_DEFLATED)

def main():
    sections=extract()
    OUT.mkdir(parents=True,exist_ok=True)
    pdf=OUT/"shorter-than-the-others-en-proof.pdf"
    epub=OUT/"shorter-than-the-others-en-proof.epub"
    make_pdf(sections,pdf)
    make_epub(sections,epub)
    assets=[]
    for path,mime in ((pdf,"application/pdf"),(epub,"application/epub+zip")):
        data=path.read_bytes()
        assets.append({"filename":path.name,"mime_type":mime,"size_bytes":len(data),"sha256_hex":hashlib.sha256(data).hexdigest()})
    (OUT/"build-manifest.json").write_text(json.dumps({"mode":"prelaunch_proof_not_approved","source":str(SOURCE.relative_to(ROOT)),"sections":len(sections),"assets":assets,"checkout_enabled":False},indent=2)+"\n",encoding="utf-8")
    print("Built 14-section private prelaunch proofs:",*[a["filename"] for a in assets])

if __name__=="__main__":
    main()
