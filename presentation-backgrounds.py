import sys,os,tempfile,subprocess,shutil
from pptx import Presentation
TEMPLATES={'purple':'תבנית_שפיר.pptx','brown':'תבנית_נתיבי_איילון.pptx','green':'תבנית_נתע.pptx'}
prs=Presentation(os.path.join(os.path.dirname(__file__),TEMPLATES[sys.argv[1]]))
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
