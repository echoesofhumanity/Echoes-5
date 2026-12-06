"""Prepare static descriptions from existing copy; --check never writes files."""
from pathlib import Path
from html.parser import HTMLParser
import json,re,html,sys
root=Path(__file__).resolve().parents[1]
class Elements(HTMLParser):
 def __init__(self):super().__init__();self.href=None;self.links={};self.in_h1=False;self.h1key=None;self.body=None;self.description=None;self.robots=[]
 def handle_starttag(self,t,attrs):
  a=dict(attrs)
  if t=='a':self.href=a.get('href')
  if t=='h1':self.in_h1=True
  if t=='body':self.body=a.get('data-page')
  if t=='meta' and a.get('name','').lower()=='robots':self.robots.append(a.get('content',''))
  if t=='meta' and a.get('name')=='description':self.description=a.get('content')
  if a.get('data-i18n'):
   if self.in_h1:self.h1key=a['data-i18n']
   if self.href:self.links[self.href]=a['data-i18n']
 def handle_endtag(self,t):
  if t=='a':self.href=None
  if t=='h1':self.in_h1=False
header=Elements();header.feed((root/'components/header/header.html').read_text())
header_en=json.loads((root/'locales/en/components/header.json').read_text())
config=json.loads((root/'docs/portal-completion-inventory.json').read_text())
pilots={x['path'] for x in config['html_sources'] if x['kind']=='pilot/test candidate'}
pilots.update(['commerce-v4124/index.html','academy-learning-lab.html'])
changes=[];descriptions=0;noindexes=0
for p in sorted(set([*root.glob('*.html'), *root.glob('commerce-v4124/*.html'), *(root/x for x in pilots)])):
 rel=p.relative_to(root).as_posix()
 if any(token in rel.lower() for token in ['admin-v3','oracle','backup']):continue
 s=p.read_text();original=s;page=Elements();page.feed(s)
 if page.body and (root/f'locales/en/pages/{page.body}.json').exists():
  values=json.loads((root/f'locales/en/pages/{page.body}.json').read_text())
  hero=root/f'sections/{page.body}/hero.html';hero_parser=Elements();hero_parser.feed(hero.read_text() if hero.exists() else s)
  key=next((k for k,v in values.items() if k.startswith('hero.') and isinstance(v,str) and len(v)>85),None)
  if page.body=='radio':key='radio.description'
  description=values.get(key) if key else page.description
  if description:
   # Keep the source's full description. Search engines choose their own snippet length.
   desc=html.escape(description,quote=True);attr=f' data-i18n-content="{key}"' if key else ''
   for prop in ['description','og:description']:
    meta=f'<meta {"name" if prop=="description" else "property"}="{prop}" content="{desc}"{attr}>'
    pattern=r'<meta\b[^>]*(?:name|property)=["\']'+re.escape(prop)+r'["\'][^>]*>'
    s=re.sub(pattern,lambda _:meta,s,count=1,flags=re.I) if re.search(pattern,s,re.I) else s.replace('</head>',meta+'\n</head>',1)
   descriptions+=1
  title_key=header.links.get(p.name) or hero_parser.h1key
  if page.body=='home':title_key=hero_parser.h1key
  title_text=values.get(title_key) or header_en.get(title_key)
  if title_text:
   text=html.escape(title_text+' — Echoes of Humanity');s=re.sub(r'<title\b[^>]*>.*?</title>',f'<title data-i18n-title="{title_key}">{text}</title>',s,count=1,flags=re.I|re.S)
 if rel in pilots:
  if not page.robots:s=s.replace('</head>','<meta name="robots" content="noindex">\n</head>',1) if '</head>' in s else s.replace('<title','<meta name="robots" content="noindex">\n<title',1)
  else:
   def robots(match):
    tag=match[0]
    m=re.search(r'content=(["\'])(.*?)\1',tag,re.I)
    if m and 'noindex' not in m[2].lower():return tag[:m.start(2)]+m[2]+', noindex'+tag[m.end(2):]
    return tag
   s=re.sub(r'<meta\b[^>]*name=["\']robots["\'][^>]*>',robots,s,flags=re.I)
  noindexes+=1
 if s!=original:
  changes.append(rel)
  if '--check' not in sys.argv:p.write_text(s)
print(json.dumps({'description_pages':descriptions,'noindex_pages':noindexes,'changed':changes},ensure_ascii=False))
if '--check' in sys.argv and changes:sys.exit(1)
