"""Trusted JSON -> offline PDF / editable DOCX. No URLs, embedded files or scripts."""
import json, sys, re, html
from pathlib import Path

model=json.loads(Path(sys.argv[1]).read_text())
output=Path(sys.argv[2])
font_path=sys.argv[3]
kind=model['kind']
font_face='WenQuanYi Zen Hei' if 'wqy-zenhei' in font_path else 'Heiti TC'
if kind not in ('slides_pdf','guide_pdf','handout_pdf','template_docx'):
    raise ValueError('Unsupported document kind')
sections=model['sections']
if not 1 <= len(sections) <= 30:
    raise ValueError('Document source limit')

def blocks(text):
    # Deliberately support a bounded static subset; never silently omit figures.
    if len(text)>20000 or re.search(r'!\[|<[^>]+>|```(?:mermaid|html|svg)',text,re.I):
        raise ValueError('DOCUMENT_UNSUPPORTED_CONTENT')
    lines=text.splitlines();i=0;code=False
    while i<len(lines):
        line=lines[i];i+=1
        if line.startswith('```'):
            code=not code;continue
        if not line.strip():continue
        if not code and '|' in line and i<len(lines) and re.match(r'^\s*\|?\s*:?-{3,}',lines[i]):
            rows=[[v.strip() for v in line.strip().strip('|').split('|')]];i+=1
            while i<len(lines) and '|' in lines[i] and lines[i].strip():
                rows.append([v.strip() for v in lines[i].strip().strip('|').split('|')]);i+=1
            if not 1<=len(rows[0])<=6 or len(rows)>50 or any(len(r)!=len(rows[0]) for r in rows):raise ValueError('DOCUMENT_TABLE_LIMIT')
            yield ('table',rows);continue
        if not code and line.startswith('#'):
            yield ('heading',line.lstrip('#').strip())
        else:
            # Display link label and URL as plain text; no active relationship.
            line=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',r'\1 (\2)',line)
            yield ('code' if code else 'text',line if code else line.replace('**','').replace('`',''))

prepared=[(s,list(blocks(s['markdown']))) for s in sections]
labels={'slides_pdf':'学员课件','guide_pdf':'实训指导','template_docx':'学习记录模板','handout_pdf':'教师讲义'}
role='教师专用 不得向学员发放' if model['audience']=='teacher' else '学员资料 下载与发放须分别获准'
if kind=='template_docx':
    from docx import Document
    from docx.shared import Inches,Pt,RGBColor
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.enum.table import WD_TABLE_ALIGNMENT,WD_CELL_VERTICAL_ALIGNMENT
    d=Document();s=d.sections[0];s.page_width=Inches(8.5);s.page_height=Inches(11)
    s.top_margin=s.bottom_margin=Inches(.7);s.left_margin=s.right_margin=Inches(.75)
    for name in ['Normal','Title','Heading 1','Heading 2']:
        style=d.styles[name];style.font.name=font_face;style.font.size=Pt(11 if name=='Normal' else 22 if name=='Title' else 15)
        style.font.color.rgb=RGBColor(0,0,0)
        style.element.get_or_add_rPr().get_or_add_rFonts().set(qn('w:eastAsia'),font_face)
    d.styles['Normal'].paragraph_format.space_after=Pt(8)
    d.add_paragraph(model['title']+' '+labels[kind],style='Title')
    d.add_paragraph('依照本课当前原模板填写并沿用既有成果文件。保留字段、来源及修改依据；本文件不新增提交或成绩台账。')
    d.add_paragraph(role)
    for source,parts in prepared:
        d.add_paragraph(source['title'],style='Heading 1')
        for typ,value in parts:
            if typ=='table':
                table=d.add_table(rows=0,cols=len(value[0]));table.alignment=WD_TABLE_ALIGNMENT.CENTER;table.autofit=False
                usable=7.0
                widths=([1.3,2.8,2.9] if len(value[0])==3 else [usable/len(value[0])]*len(value[0]))
                for col,w in zip(table.columns,widths):col.width=Inches(w)
                for n,row in enumerate(value):
                    cells=table.add_row().cells
                    no_split=OxmlElement('w:cantSplit');table.rows[n]._tr.get_or_add_trPr().append(no_split)
                    for cell,text,w in zip(cells,row,widths):
                        cell.width=Inches(w);cell.text=text;cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
                        for paragraph in cell.paragraphs:paragraph.paragraph_format.space_after=Pt(3)
                        tcPr=cell._tc.get_or_add_tcPr();borders=OxmlElement('w:tcBorders')
                        for side in ['top','left','bottom','right']:
                            e=OxmlElement('w:'+side);e.set(qn('w:val'),'single');e.set(qn('w:sz'),'4');e.set(qn('w:color'),'D9D9D9');borders.append(e)
                        tcPr.append(borders)
                        margins=OxmlElement('w:tcMar')
                        for side in ['top','left','bottom','right']:
                            e=OxmlElement('w:'+side);e.set(qn('w:w'),'120');e.set(qn('w:type'),'dxa');margins.append(e)
                        tcPr.append(margins)
                        if n==0 or n%2==0:
                            shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'E8EDF0' if n==0 else 'F5F7F8');tcPr.append(shade)
                        if n==0:
                            for r in cell.paragraphs[0].runs:r.bold=True
                    if n==0:
                        repeat=OxmlElement('w:tblHeader');table.rows[n]._tr.get_or_add_trPr().append(repeat)
                gap=d.add_paragraph('');gap.paragraph_format.space_after=Pt(0);gap.paragraph_format.line_spacing=Pt(2);gap.add_run().font.size=Pt(1)
            else:d.add_paragraph(value,style='Heading 2' if typ=='heading' else 'Normal')
        source_line=d.add_paragraph('来源资料 '+source['id']);source_line.paragraph_format.space_after=Pt(0)
        for run in source_line.runs:run.font.size=Pt(8)
    footer=s.footer.paragraphs[0];footer.text=role+'  页 '
    field=OxmlElement('w:fldChar');field.set(qn('w:fldCharType'),'begin');footer.add_run()._r.append(field)
    instruction=OxmlElement('w:instrText');instruction.text='PAGE';footer.add_run()._r.append(instruction)
    end=OxmlElement('w:fldChar');end.set(qn('w:fldCharType'),'end');footer.add_run()._r.append(end)
    # Remove title-style border residue and metadata unrelated to the course.
    for tree in [d.styles.element,d.element]:
        for border in list(tree.xpath('.//w:pBdr')):border.getparent().remove(border)
    d.core_properties.author='ZhiqiranXYZ';d.core_properties.title=model['title'];d.save(output)
else:
    from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Table,TableStyle,PageBreak
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.lib import colors
    pdfmetrics.registerFont(TTFont('CourseCJK',font_path,subfontIndex=0))
    slides=kind=='slides_pdf';pagesize=(960,540) if slides else (612,792)
    normal=ParagraphStyle('Body',fontName='CourseCJK',fontSize=16 if slides else 11,leading=25 if slides else 18,wordWrap='CJK',spaceAfter=10)
    heading=ParagraphStyle('Heading',parent=normal,fontSize=25 if slides else 16,leading=33 if slides else 24,spaceBefore=12,keepWithNext=True)
    small=ParagraphStyle('Source',parent=normal,fontSize=9,leading=13,textColor=colors.HexColor('#54625F'))
    def para(s,style=normal):return Paragraph(html.escape(s),style)
    story=[para(model['title']+' '+labels[kind],heading),para(role,small)]
    for n,(source,parts) in enumerate(prepared):
        if n and slides:story.append(PageBreak())
        story.append(para(source['title'],heading))
        for typ,value in parts:
            if typ=='table':
                width=pagesize[0]-96;weights=[1.3,2.8,2.9] if len(value[0])==3 else [1]*len(value[0]);widths=[width*w/sum(weights) for w in weights]
                table=Table([[para(c) for c in row] for row in value],colWidths=widths,repeatRows=1,hAlign='LEFT')
                table.setStyle(TableStyle([('GRID',(0,0),(-1,-1),.5,colors.HexColor('#D9D9D9')),('BACKGROUND',(0,0),(-1,0),colors.HexColor('#E8EDF0')),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('TOPPADDING',(0,0),(-1,-1),9),('BOTTOMPADDING',(0,0),(-1,-1),9)]))
                story.extend([table,Spacer(1,12)])
            else:story.append(Paragraph(html.escape(value).replace(' ', '&#160;'),normal) if typ=='code' else para(value,heading if typ=='heading' else normal))
        story.append(para('来源资料 '+source['id'],small))
    def footer(c,doc):
        c.saveState();c.setFont('CourseCJK',9);c.drawString(48,24,role);c.drawRightString(pagesize[0]-48,24,'第 '+str(doc.page)+' 页');c.restoreState()
    doc=SimpleDocTemplate(str(output),pagesize=pagesize,leftMargin=48,rightMargin=48,topMargin=36,bottomMargin=48,title=model['title'],author='ZhiqiranXYZ',invariant=1)
    doc.build(story,onFirstPage=footer,onLaterPages=footer)
