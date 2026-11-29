import sys,json,base64,io,copy,os
from pptx import Presentation
from pptx.util import Inches,Pt
from pptx.enum.text import PP_ALIGN
from pptx.dml.color import RGBColor
from pptx.oxml.xmlchemy import OxmlElement

TEMPLATES={'purple':'תבנית_שפיר.pptx','brown':'תבנית_נתיבי_איילון.pptx','green':'תבנית_נתע.pptx'}
data=json.load(open(sys.argv[1],encoding='utf-8'))
key=data['project']
prs=Presentation(os.path.join(os.path.dirname(__file__),TEMPLATES[key]))
original=list(prs.slides)
def remove_shape(s):
    e=s._element;e.getparent().remove(e)
def set_text(sh,value):
    tf=sh.text_frame;p=tf.paragraphs[0]
    for other in list(tf.paragraphs)[1:]:other._p.getparent().remove(other._p)
    runs=list(p.runs)
    if runs:
        runs[0].text=str(value)
        for r in runs[1:]:r.text=''
    else:p.add_run().text=str(value)
    for el in list(p._p):
        if el.tag.endswith('}br'):p._p.remove(el)
def textbox(slide,x,y,w,h,text,size=20):
    sh=slide.shapes.add_textbox(Inches(x),Inches(y),Inches(w),Inches(h))
    tf=sh.text_frame;tf.word_wrap=True
    for i,line in enumerate(str(text).split('\n')):
        p=tf.paragraphs[0] if i==0 else tf.add_paragraph()
        p.alignment=PP_ALIGN.RIGHT;p._p.get_or_add_pPr().set('rtl','1')
        r=p.add_run();r.text=line;r.font.name='Arial';r.font.size=Pt(size);r.font.color.rgb=RGBColor.from_string('192F4B')
    return sh
def clone(src):
    dest=prs.slides.add_slide(src.slide_layout)
    for sh in list(dest.shapes):remove_shape(sh)
    # Recreate relationships for copied XML, excluding notes and layout.
    mapping={}
    for rel in src.part.rels.values():
        if rel.reltype.endswith(('/slideLayout','/notesSlide')):continue
        mapping[rel.rId]=dest.part.relate_to(rel.target_ref if rel.is_external else rel.target_part,rel.reltype,rel.is_external)
    for sh in src.shapes:
        el=copy.deepcopy(sh._element)
        for node in el.iter():
            for attr,val in list(node.attrib.items()):
                if attr.startswith('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}') and val in mapping:node.set(attr,mapping[val])
        dest.shapes._spTree.insert_element_before(el,'p:extLst')
    return dest
def map_image(slide,placeholder,image):
    x,y,w,h=placeholder.left,placeholder.top,placeholder.width,placeholder.height
    remove_shape(placeholder)
    from PIL import Image
    raw=base64.b64decode(image.split(',',1)[1],validate=True)
    with Image.open(io.BytesIO(raw)) as im:
        iw,ih=im.size
    factor=min(w/iw,h/ih);ww=int(iw*factor);hh=int(ih*factor)
    slide.shapes.add_picture(io.BytesIO(raw),int(x+(w-ww)/2),int(y+(h-hh)/2),ww,hh)
def table(slide,rows,x,y,w,h):
    headers=['תחנה מבוטלת','מפעיל','קווים','תחנה חלופית']
    t=slide.shapes.add_table(len(rows)+1,4,Inches(x),Inches(y),Inches(w),Inches(h)).table
    t._tbl.tblPr.set('rtl','1')
    for i,row in enumerate([headers]+rows):
        for j,v in enumerate(row):
            c=t.cell(i,j);c.text=str(v);c.fill.solid();c.fill.fore_color.rgb=RGBColor.from_string(('A52B36' if j==0 else '247A51' if j==3 else '334E68') if i==0 else 'F5F7FA')
            for p in c.text_frame.paragraphs:
                p.alignment=PP_ALIGN.CENTER;p._p.get_or_add_pPr().set('rtl','1')
                for r in p.runs:r.font.name='Arial';r.font.size=Pt(13 if i else 14);r.font.bold=i==0;r.font.color.rgb=RGBColor.from_string('FFFFFF' if i==0 else '192F4B')
    return t
cover=original[0];set_text(cover.shapes[1],data['month']);set_text(cover.shapes[2],data['title'])
details=original[1];sh=details.shapes[3];tf=sh.text_frame
# Reuse template paragraph styles and separate logical lines.
lines=[data['details'],data['days']+' – '+data['dates'],data['hours']]
for i,p in enumerate(tf.paragraphs):
    value=lines[i] if i<len(lines) else ''
    rs=list(p.runs)
    if rs:rs[0].text=value
    else:p.add_run().text=value
    for r in rs[1:]:r.text=''
    for el in list(p._p):
        if el.tag.endswith('}br'):p._p.remove(el)
summary=[]
for item in data['closures']:
    slide=clone(original[2]);sh=list(slide.shapes)
    map_image(slide,sh[{'purple':10,'brown':0,'green':0}[key]],item['image'])
    desc=sh[{'purple':5,'brown':10,'green':10}[key]]
    set_text(desc,item['description']);desc.text_frame.word_wrap=True
    desc.height=Inches(1.25)
    for s in sh:
        if s.has_table:remove_shape(s)
    if key in ('purple','green'):
        textbox(slide,8.8,4.05 if key=='purple' else 5.0,4.1,1.6,item.get('routes') or 'טרם נקבעו קווים מושפעים',15)
for item in data['routes']:
    slide=clone(original[3]);sh=list(slide.shapes)
    # Remove sample route labels, sample geometry, and sample tables; retain master.
    placeholder=sh[{'purple':11,'brown':8,'green':5}[key]]
    for s in sh:
        if s is not placeholder:remove_shape(s)
    map_image(slide,placeholder,item['image'])
    textbox(slide,6.95 if key=='purple' else 6.25,.55,6.0,1.05,item['title'],21)
    textbox(slide,7.0 if key=='purple' else 6.25,1.7,5.95,1.3,item.get('description',''),17)
    rows=item.get('rows',[])
    for start in range(0,len(rows),6):
        chunk=rows[start:start+6]
        if start==0:table(slide,chunk,7.0 if key=='purple' else 6.25,3.1,5.9 if key=='purple' else 6.7,3.0)
        else:
            extra=clone(original[4])
            for s in list(extra.shapes):
                if s.has_table or (s.has_text_frame and s.text.startswith('תחנה ')):remove_shape(s)
            table(extra,chunk,0.8,1.5,9.2,4.0)
    summary.extend(rows)
# Native summary slides, with pagination; distinguish unknown from zero.
unique=list(dict.fromkeys(tuple(r) for r in summary))
for start in range(0,max(1,len(unique)),8):
    slide=clone(original[4])
    for s in list(slide.shapes):
        if s.has_table or (s.has_text_frame and s.text.startswith('תחנה ')):remove_shape(s)
    chunk=unique[start:start+8]
    if chunk:table(slide,chunk,.65,1.55,9.5,4.6)
    else:textbox(slide,.85,2,9.1,1.8,'אין תחנות מבוטלות מתועדות בתוכניות השמורות',22)
if len(original)>5:clone(original[5])
for i in range(len(original)-1,1,-1):
    ids=prs.slides._sldIdLst;sid=ids[i];prs.part.drop_rel(sid.rId);ids.remove(sid)
for i,slide in enumerate(prs.slides,1):
    for s in slide.shapes:
        if s.is_placeholder and s.has_text_frame and 'Slide Number' in s.name:set_text(s,str(i))
prs.save(sys.argv[2])
