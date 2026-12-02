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
    headers=['מק״ט','תחנה מבוטלת','מפעיל','קווים','מק״ט','תחנה חלופית']
    def split_stop(value):
        code,sep,name=str(value).partition(' · ')
        return [code,name] if sep else ['',code]
    expanded=[split_stop(row[0])+list(row[1:3])+split_stop(row[3]) for row in rows]
    t=slide.shapes.add_table(len(rows)+1,6,Inches(x),Inches(y),Inches(w),Inches(h)).table
    t._tbl.tblPr.set('rtl','1')
    for j,fraction in enumerate([.10,.24,.16,.16,.10,.24]):
        t.columns[j].width=Inches(w*fraction)
    for i,row in enumerate([headers]+expanded):
        for j,v in enumerate(row):
            c=t.cell(i,j);c.text=str(v);c.fill.solid();c.fill.fore_color.rgb=RGBColor.from_string(('A52B36' if j<2 else '247A51' if j>=4 else '334E68') if i==0 else ('FAE8E8' if j<2 else 'E5F2E9' if j>=4 else 'F5F7FA'))
            for p in c.text_frame.paragraphs:
                p.alignment=PP_ALIGN.CENTER;p._p.get_or_add_pPr().set('rtl','0' if i and j in (0,4) else '1')
                for r in p.runs:r.font.name='Arial';r.font.size=Pt(13 if i else 14);r.font.bold=i==0;r.font.color.rgb=RGBColor.from_string('FFFFFF' if i==0 else '192F4B')
    i=0
    while i<len(expanded):
        end=i+1
        while end<len(expanded) and expanded[end][:2]==expanded[i][:2]:
            end+=1
        if end-i>1:
            for j in (0,1):
                c=t.cell(i+1,j);c.merge(t.cell(end,j));c.text=expanded[i][j]
                c.vertical_anchor=__import__('pptx.enum.text',fromlist=['MSO_ANCHOR']).MSO_ANCHOR.MIDDLE
                for p in c.text_frame.paragraphs:
                    p.alignment=PP_ALIGN.CENTER;p._p.get_or_add_pPr().set('rtl','0' if j==0 else '1')
                    for r in p.runs:r.font.name='Arial';r.font.size=Pt(13);r.font.color.rgb=RGBColor.from_string('192F4B')
        k=i
        while k<end:
            z=k+1
            while z<end and expanded[z][4:]==expanded[k][4:]:
                z+=1
            if z-k>1:
                for j in (4,5):
                    c=t.cell(k+1,j);c.merge(t.cell(z,j));c.text=expanded[k][j]
                    c.vertical_anchor=__import__('pptx.enum.text',fromlist=['MSO_ANCHOR']).MSO_ANCHOR.MIDDLE
                    for p in c.text_frame.paragraphs:
                        p.alignment=PP_ALIGN.CENTER;p._p.get_or_add_pPr().set('rtl','0' if j==4 else '1')
                        for r in p.runs:r.font.name='Arial';r.font.size=Pt(13);r.font.color.rgb=RGBColor.from_string('192F4B')
            k=z
        i=end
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
def route_table(slide,rows,x,y,w,h):
    t=slide.shapes.add_table(len(rows)+1,2,Inches(x),Inches(y),Inches(w),Inches(h)).table
    t._tbl.tblPr.set('rtl','1')
    for i,row in enumerate([['תחנה מבוטלת','תחנה חלופית']]+[[r[0],r[3]] for r in rows]):
        for j,value in enumerate(row):
            c=t.cell(i,j);c.text=str(value);c.fill.solid()
            c.fill.fore_color.rgb=RGBColor.from_string(('A52B36' if j==0 else '247A51') if i==0 else ('FAE8E8' if j==0 else 'E5F2E9'))
            c.margin_top=c.margin_bottom=Pt(3);c.margin_left=c.margin_right=Pt(4)
            for p in c.text_frame.paragraphs:
                p.alignment=PP_ALIGN.CENTER;p._p.get_or_add_pPr().set('rtl','1')
                for r in p.runs:
                    r.font.name='Arial';r.font.size=Pt(12 if len(rows)>4 else 14);r.font.bold=i==0;r.font.color.rgb=RGBColor.from_string('FFFFFF' if i==0 else '192F4B')
    return t
def route_page(item,rows,part,total,show_instructions=True):
    slide=clone(original[3])
    for sh in list(slide.shapes):remove_shape(sh)
    sw=prs.slide_width/Inches(1);sh=prs.slide_height/Inches(1)
    left=.35;top=1.25;bottom=sh-.40;usable=sw-.70;mw=usable*.58;rx=left+mw+.22;rw=sw-rx-.35
    textbox(slide,left,.25,usable,.52,item['title']+(f' ({part}/{total})' if total>1 else ''),23)
    textbox(slide,left,.79,usable,.37,item.get('period') or '',13)
    raw=base64.b64decode(item['image'].split(',',1)[1],validate=True)
    from PIL import Image
    with Image.open(io.BytesIO(raw)) as im:iw,ih=im.size
    scale=min(mw/iw,(bottom-top)/ih);ww=iw*scale;hh=ih*scale
    slide.shapes.add_picture(io.BytesIO(raw),Inches(left+(mw-ww)/2),Inches(top+(bottom-top-hh)/2),Inches(ww),Inches(hh))
    textbox(slide,rx,top,rw,.35,'תחנות מושפעות',17)
    ty=top+.43
    if rows:
        th=min(2.6,.38+len(rows)*.41)
        route_table(slide,rows,rx,ty,rw,th);iy=ty+th+.16
    else:
        textbox(slide,rx,ty,rw,.40,'אין תחנות מבוטלות מתועדות',13);iy=ty+.56
    if item.get('shortening'):
        textbox(slide,rx,iy,rw,.65,item.get('description',''),14);iy+=.70
    if not item.get('omitInstructions',False):
        textbox(slide,rx,iy,rw,.37,'הנחיות נסיעה',17)
        instr=item.get('instructions','').strip() or 'טרם הוזנו הנחיות נסיעה'
        if show_instructions:
            available=max(.6,bottom-iy-.4);size=14 if len(instr)<230 else 12 if len(instr)<450 else 10
            textbox(slide,rx,iy+.40,rw,available,instr,size)
        else:textbox(slide,rx,iy+.40,rw,.5,'הנחיות נסיעה בשקופית הראשונה של הקו',12)
for item in data['routes']:
    rows=item.get('rows',[])
    chunks=[rows[i:i+5] for i in range(0,len(rows),5)] or [[]]
    for i,chunk in enumerate(chunks,1):route_page(item,chunk,i,len(chunks),i==1)
    summary.extend(rows)
# Native summary slides, with pagination; distinguish unknown from zero.
groups={}
for stop,operator,route,alternative in summary:
    groups.setdefault((stop,operator,alternative),set()).add(route)
unique=[(stop,operator,', '.join(sorted(routes,key=lambda v:(int(v) if v.isdigit() else int(''.join(c for c in v if c.isdigit()) or '0'),v))),alternative)
        for (stop,operator,alternative),routes in sorted(groups.items())]
summary_groups=data.get('summaryGroups')
if summary_groups is None:summary_groups=[{'label':'','rows':unique}]
for group in summary_groups or [{'label':'','rows':[]}]:
    group_rows=group['rows']
    for start in range(0,max(1,len(group_rows)),8):
        slide=clone(original[4])
        for s in list(slide.shapes):
            if s.has_table or (s.has_text_frame and s.text.startswith('תחנה ')):remove_shape(s)
        for shape in slide.shapes:
            if shape.has_text_frame and 'תחנות מושפעות' in shape.text:
                for paragraph in shape.text_frame.paragraphs:
                    for run in paragraph.runs:
                        run.font.name='Arial';run.font.bold=True
        if group.get('label'):
            period_box=textbox(slide,.65,1.20,9.5,.40,group['label'],19)
            for paragraph in period_box.text_frame.paragraphs:
                paragraph.alignment=PP_ALIGN.CENTER
                for run in paragraph.runs:run.font.bold=True
        chunk=group_rows[start:start+8]
        if chunk:table(slide,chunk,.65,1.72 if group.get('label') else 1.55,9.5,4.43 if group.get('label') else 4.6)
        else:textbox(slide,.85,2,9.1,1.8,'אין תחנות מבוטלות מתועדות בתוכניות השמורות',22)
if len(original)>5:clone(original[5])
for i in range(len(original)-1,1,-1):
    ids=prs.slides._sldIdLst;sid=ids[i];prs.part.drop_rel(sid.rId);ids.remove(sid)
for i,slide in enumerate(prs.slides,1):
    for s in slide.shapes:
        if s.is_placeholder and s.has_text_frame and 'Slide Number' in s.name:set_text(s,str(i))
# Set Latin, East Asian and complex-script typefaces explicitly, including Hebrew.
for slide in prs.slides:
    for node in slide._element.iter():
        if node.tag.split('}')[-1] not in ('rPr','defRPr','endParaRPr'):
            continue
        for kind in ('latin','ea','cs'):
            tag='{http://schemas.openxmlformats.org/drawingml/2006/main}'+kind
            child=node.find(tag)
            if child is None:
                child=OxmlElement('a:'+kind)
                node.insert_element_before(child,'a:sym','a:hlinkClick','a:hlinkMouseOver','a:extLst')
            child.set('typeface','Arial')
prs.save(sys.argv[2])
