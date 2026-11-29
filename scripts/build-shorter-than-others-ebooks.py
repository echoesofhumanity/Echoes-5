#!/usr/bin/env python3
"""Build local prelaunch PDF/EPUB proofs from the canonical 14-section HTML.
Never upload generated paid editions to public GitHub Pages.
Usage: python scripts/build-shorter-than-others-ebooks.py --out /tmp/echoes-proof
Requires reportlab for PDF; EPUB uses Python standard library.
"""
import argparse
import hashlib
import html
import json
import re
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "literature" / "shorter-than-the-others.html"
TITLE = "Shorter Than the Others"
SUBTITLE = "A Story of a Lifetime"
AUTHOR = "A.E. Evciman"
IDENTIFIER = "urn:echoes:literary:shorter-than-the-others:en:prelaunch"
SECTION_RE = re.compile(r"<section>(.*?)</section>", re.DOTALL)

def load_sections(source):
    raw = source.read_text(encoding="utf-8")
    sections = [html.unescape(s).strip() for s in SECTION_RE.findall(raw)]
    if len(sections) != 14 or not all(sections):
        raise ValueError("Expected exactly 14 nonempty sections; aborting")
    return sections

def epub(out, sections):
    def paras(s):
        return "".join("<p>" + "<br/>".join(escape(line) for line in part.split("\n")) + "</p>"
                       for part in s.split("\n\n"))
    nav = "".join(f'<li><a href="text.xhtml#part{i}">Part {i}</a></li>' for i in range(1,15))
    body = "".join(f'<section id="part{i}" epub:type="chapter"><h2>Part {i}</h2>{paras(s)}</section>'
                   for i,s in enumerate(sections,1))
    xhtml = ('<?xml version="1.0" encoding="utf-8"?>'
             '<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" '
             'xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en">'
             '<head><title>'+TITLE+'</title><link rel="stylesheet" type="text/css" href="style.css"/></head>'
             '<body><header><h1>'+TITLE+'</h1><p>'+SUBTITLE+'</p><p>'+AUTHOR+'</p></header>'+body+'</body></html>')
    navdoc = ('<?xml version="1.0" encoding="utf-8"?>'
              '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">'
              '<head><title>Contents</title></head><body><nav epub:type="toc" id="toc">'
              '<h1>Contents</h1><ol>'+nav+'</ol></nav></body></html>')
    opf = ('<?xml version="1.0" encoding="utf-8"?>'
           '<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0">'
           '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">'
           '<dc:identifier id="bookid">'+IDENTIFIER+'</dc:identifier><dc:title>'+TITLE+'</dc:title>'
           '<dc:creator>'+AUTHOR+'</dc:creator><dc:language>en</dc:language>'
           '<meta property="dcterms:modified">2026-11-29T00:00:00Z</meta>'
           '</metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>'
           '<item id="text" href="text.xhtml" media-type="application/xhtml+xml"/>'
           '<item id="css" href="style.css" media-type="text/css"/></manifest>'
           '<spine><itemref idref="text"/></spine></package>')
    css = 'body{font-family:serif;line-height:1.65;margin:6%}header{text-align:center;margin:4em 0}section{margin:3em 0}h2{font-size:1em;color:#477b80}p{margin:1em 0}'
    with zipfile.ZipFile(out,"w") as z:
        z.writestr(zipfile.ZipInfo("mimetype"),"application/epub+zip",compress_type=zipfile.ZIP_STORED)
        for name,data in [
            ("META-INF/container.xml",'<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
            ("OEBPS/content.opf",opf),("OEBPS/nav.xhtml",navdoc),("OEBPS/text.xhtml",xhtml),
            ("OEBPS/style.css",css)]:
            z.writestr(name,data,compress_type=zipfile.ZIP_DEFLATED)

def pdf(out, sections):
    try:
        from reportlab.lib.pagesizes import A5
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.lib.enums import TA_CENTER
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, KeepTogether
        from reportlab.lib import colors
    except ImportError as e:
        raise RuntimeError("Install reportlab for PDF: pip install reportlab") from e
    font = "Helvetica"
    normal=ParagraphStyle("poem",fontName=font,fontSize=10.4,leading=15.5,spaceAfter=10,textColor=colors.HexColor("#24373e"))
    heading=ParagraphStyle("title",parent=normal,fontSize=21,leading=25,alignment=TA_CENTER,spaceAfter=14)
    sub=ParagraphStyle("subtitle",parent=normal,fontSize=12,alignment=TA_CENTER,spaceAfter=16)
    part=ParagraphStyle("part",parent=normal,fontSize=9,alignment=TA_CENTER,textColor=colors.HexColor("#387d80"),spaceBefore=14,spaceAfter=12)
    doc=SimpleDocTemplate(str(out),pagesize=A5,rightMargin=45,leftMargin=45,topMargin=48,bottomMargin=48,
                          title=TITLE+" — "+SUBTITLE,author=AUTHOR)
    story=[Spacer(1,65),Paragraph(escape(TITLE.upper()),heading),Paragraph(escape(SUBTITLE),sub),
           Paragraph(escape(AUTHOR),sub),Spacer(1,55)]
    for i,s in enumerate(sections,1):
        story.append(Paragraph("PART "+str(i),part))
        for stanza in s.split("\n\n"):
            story.append(Paragraph("<br/>".join(escape(line) for line in stanza.split("\n")),normal))
        story.append(Spacer(1,14))
    doc.build(story)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--out",type=Path,required=True)
    args=ap.parse_args()
    sections=load_sections(SOURCE)
    args.out.mkdir(parents=True,exist_ok=True)
    outputs=[args.out/"shorter-than-the-others-en-prelaunch.epub",
             args.out/"shorter-than-the-others-en-prelaunch.pdf"]
    epub(outputs[0],sections)
    pdf(outputs[1],sections)
    import xml.etree.ElementTree as ET
    with zipfile.ZipFile(outputs[0]) as z:
        assert z.namelist()[0]=="mimetype"
        assert z.read("mimetype")==b"application/epub+zip"
        for name in ("OEBPS/content.opf","OEBPS/nav.xhtml","OEBPS/text.xhtml"):
            ET.fromstring(z.read(name))
        text=z.read("OEBPS/text.xhtml").decode("utf-8")
        assert all(f'id="part{i}"' in text for i in range(1,15))
    assert outputs[1].read_bytes().startswith(b"%PDF-")
    manifest={"status":"PRELAUNCH_PROOF_NOT_FOR_PUBLIC_DELIVERY","sections":14,"files":[
        {"name":p.name,"bytes":p.stat().st_size,"sha256":hashlib.sha256(p.read_bytes()).hexdigest()} for p in outputs]}
    (args.out/"proof-manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(manifest,indent=2))

if __name__=="__main__":
    main()
