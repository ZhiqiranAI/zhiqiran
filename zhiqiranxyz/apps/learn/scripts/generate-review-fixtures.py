# Run with the bundled workspace Python. Fixtures contain no real course material.
from pathlib import Path
import sys, json, hashlib
root=Path(__file__).resolve().parent.parent/'content/fixtures/file-review'
root.mkdir(parents=True,exist_ok=True)
if sys.argv[1]=='pdf':
 from reportlab.pdfgen import canvas
 from reportlab.pdfbase import pdfmetrics
 from reportlab.pdfbase.ttfonts import TTFont
 pdfmetrics.registerFont(TTFont('FixtureCJK','/System/Library/Fonts/STHeiti Medium.ttc',subfontIndex=0))
 c=canvas.Canvas(str(root/'source.pdf'),pagesize=(612,792),invariant=1)
 for number in range(1,3):
  c.setFont('Helvetica-Bold',20);c.drawString(60,720,'Current file review')
  c.setFont('FixtureCJK',14);c.drawString(60,682,'当前资料审阅样本')
  c.setFont('Helvetica',12);c.drawString(60,646,f'PDF page {number} of 2')
  c.drawString(60,610,'ORIGINAL_PDF_SENTINEL')
  c.drawString(60,574,'Review source bytes before approving this exact use.')
  c.rect(60,460,492,70);c.drawString(76,500,'Purpose: learner worksheet');c.drawString(76,476,'Delivery: original file after explicit approval')
  c.showPage()
 c.save()
 from pypdf import PdfReader,PdfWriter
 writer=PdfWriter();writer.append(PdfReader(root/'source.pdf'));writer.encrypt('fixture-only-password');writer.write(root/'encrypted.pdf')
 over=canvas.Canvas(str(root/'over-page-limit.pdf'),pagesize=(612,792),invariant=1)
 for _ in range(13):over.drawString(60,720,'Page count limit negative fixture');over.showPage()
 over.save()
elif sys.argv[1]=='docx':
 from docx import Document
 from docx.shared import Inches,Pt,RGBColor
 from docx.oxml import OxmlElement
 from docx.oxml.ns import qn
 d=Document();section=d.sections[0];section.page_width=Inches(8.5);section.page_height=Inches(11);section.top_margin=section.bottom_margin=Inches(.8)
 normal=d.styles['Normal'];normal.font.name='Arial';normal.font.size=Pt(12)
 for name in ['Title','Heading 1','Heading 2']:d.styles[name].font.color.rgb=RGBColor(0,0,0)
 for number in range(1,3):
  if number>1:d.add_page_break()
  d.add_paragraph('Current document review',style='Title')
  p=d.add_paragraph('当前资料审阅样本');p.runs[0].font.name='Heiti TC';p.runs[0]._element.rPr.rFonts.set(qn('w:eastAsia'),'Heiti TC')
  d.add_paragraph(f'DOCX page {number} of 2')
  d.add_paragraph('ORIGINAL_DOCX_SENTINEL')
  d.add_paragraph('Review source content and table layout before approving the exact material use.')
  table=d.add_table(rows=1,cols=2);table.style='Table Grid';table.rows[0].cells[0].text='Material';table.rows[0].cells[1].text='Purpose'
  row=table.add_row().cells;row[0].text='Worksheet';row[1].text='Learner practice'
 for element in [d.styles.element,d.element]:
  for border in list(element.xpath('.//w:pBdr')):border.getparent().remove(border)
 d.core_properties.author='Local fixture';d.save(root/'source.docx')
else:raise ValueError('Expected pdf or docx')
manifest={}
for name,mime in [('source.pdf','application/pdf'),('source.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document')]:
 p=root/name
 if p.exists():manifest['learn/local/review/'+name]={'file':name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'size':p.stat().st_size,'mime':mime}
(root/'objects.json').write_text(json.dumps(manifest,indent=2)+'\n')
