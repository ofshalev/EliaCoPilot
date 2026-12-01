import sys,json,base64,os
from pptx import Presentation
from pptx.oxml.ns import qn
TEMPLATES={'purple':'תבנית_שפיר.pptx','brown':'תבנית_נתיבי_איילון.pptx','green':'תבנית_נתע.pptx'}
prs=Presentation(os.path.join(os.path.dirname(__file__),TEMPLATES[sys.argv[1]]))
result={}
for i in (2,3):
    slide=prs.slides[i]
    for part in (slide,slide.slide_layout,slide.slide_layout.slide_master):
        blips=part._element.xpath('./p:cSld/p:bg/p:bgPr/a:blipFill/a:blip')
        if not blips:continue
        rid=blips[0].get(qn('r:embed'))
        if not rid:continue
        image=part.part.related_part(rid)
        if image.content_type not in ('image/png','image/jpeg','image/webp'):continue
        result[str(i+1)]='data:'+image.content_type+';base64,'+base64.b64encode(image.blob).decode('ascii')
        break
print(json.dumps(result))
