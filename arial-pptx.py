import sys,zipfile
from lxml import etree
A='http://schemas.openxmlformats.org/drawingml/2006/main'
def q(n):return '{'+A+'}'+n
with zipfile.ZipFile(sys.argv[1]) as src, zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED) as dst:
    if sum(i.file_size for i in src.infolist())>300*1024*1024:raise ValueError('oversized archive')
    for info in src.infolist():
        data=src.read(info)
        if info.filename.startswith('ppt/') and info.filename.endswith('.xml'):
            root=etree.fromstring(data,parser=etree.XMLParser(resolve_entities=False,no_network=True))
            for node in root.iter():
                if node.tag in (q('rPr'),q('defRPr'),q('endParaRPr')):
                    for kind in ('latin','ea','cs'):
                        child=node.find(q(kind))
                        if child is None:
                            child=etree.Element(q(kind))
                            following=next((c for c in node if c.tag in (q('sym'),q('hlinkClick'),q('hlinkMouseOver'),q('extLst'))),None)
                            if following is None:node.append(child)
                            else:following.addprevious(child)
                        child.set('typeface','Arial')
            data=etree.tostring(root,encoding='UTF-8',xml_declaration=True,standalone=True)
        dst.writestr(info,data)
