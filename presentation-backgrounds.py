import sys,os,tempfile,subprocess,shutil,io
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.oxml.ns import qn
from pptx import Presentation
TEMPLATES={'purple':'תבנית_שפיר.pptx','brown':'תבנית_נתיבי_איילון.pptx','green':'תבנית_נתע.pptx'}
prs=Presentation(os.path.join(os.path.dirname(__file__),TEMPLATES[sys.argv[1]]))
# Restore standard PNG fallbacks for Office SVG-only pictures before LibreOffice conversion.
for master in prs.slide_masters:
    for owner in [master,*master.slide_layouts]:
        for blip in owner._element.xpath('.//a:blip'):
            if blip.get(qn('r:embed')):
                continue
            svgs=blip.xpath('.//*[local-name()="svgBlip"]')
            if not svgs:
                continue
            rid=svgs[0].get(qn('r:embed'))
            if not rid:
                continue
            svg=owner.part.related_part(rid).blob
            png=subprocess.run(['rsvg-convert','--width','1200'],input=svg,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True,timeout=20).stdout
            image_part=prs.part.package.get_or_add_image_part(io.BytesIO(png))
            blip.set(qn('r:embed'),owner.part.relate_to(image_part,RT.IMAGE))
# Keep the original slide master/layout and its branding; remove only slide content.
for slide in prs.slides:
    for shape in list(slide.shapes):
        el=shape._element
        el.getparent().remove(el)
with tempfile.TemporaryDirectory() as tmp:
    src=os.path.join(tmp,'artwork.pptx')
    prs.save(src)
    subprocess.run(['libreoffice','-env:UserInstallation=file://'+os.path.join(tmp,'profile'),'--headless','--convert-to','pdf','--outdir',tmp,src],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,timeout=60)
    subprocess.run(['pdftoppm','-f','1','-l',str(min(5,len(prs.slides))),'-scale-to','3840','-png',os.path.join(tmp,'artwork.pdf'),os.path.join(tmp,'slide')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,timeout=45)
    output=sys.argv[2]
    os.makedirs(output,exist_ok=True)
    for name in sorted(os.listdir(tmp)):
        if name.startswith('slide-') and name.endswith('.png'):
            i=int(name[6:-4])
            shutil.copyfile(os.path.join(tmp,name),os.path.join(output,str(i)+'.png'))
