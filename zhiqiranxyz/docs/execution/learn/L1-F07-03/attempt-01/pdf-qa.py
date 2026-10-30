"""Read-only PDF structure/text/bounds checks and actual approval PNG contacts."""
from pathlib import Path
import json,hashlib,re,math
from pypdf import PdfReader
from PIL import Image,ImageDraw
import pdfplumber
app=Path(__file__).resolve().parents[5]/'apps/learn'
# attempt -> task -> learn -> execution -> docs -> zhiqiranxyz
source=app/'content/private/fde-publication';native=app/'.artifacts/f0703/native';out=app/'.artifacts/teaching-visual';out.mkdir(parents=True,exist_ok=True)
generated=json.loads((source/'generated.json').read_text());receipt=json.loads((native/'edition-receipt.json').read_text());sha=lambda b:hashlib.sha256(b).hexdigest();files=[];slide_pages=[];portrait_pages=[]
for f in generated['files']:
 pdf=source/f['file'];assert sha(pdf.read_bytes())==f['sha256'];reader=PdfReader(pdf);review=next(r for r in receipt['reviews'] if r['assetId']==f['id']);assert len(reader.pages)==review['pageCount']<=12
 if f['kind']=='slides_pdf':assert len(reader.pages)==len(f['blockIds'])
 assert '/OpenAction' not in reader.trailer['/Root'] and '/AcroForm' not in reader.trailer['/Root']
 with pdfplumber.open(pdf) as document:
  for n,p in enumerate(document.pages,1):
   assert p.chars and all(-1<=c['x0']<=c['x1']<=p.width+1 and -1<=c['top']<=c['bottom']<=p.height+1 for c in p.chars),(f['fileName'],n,'out-of-page text')
   if f['kind']=='slides_pdf':assert abs(p.width/p.height-16/9)<.001
   png=native/f"{f['id']}-{review['bindingId']}-page-{n}.png";assert png.exists()
   item={'file':str(png.relative_to(app)), 'assetId':f['id'],'page':n,'sha256':sha(png.read_bytes()),'label':f['fileName']+' #'+str(n)}
   (slide_pages if f['kind']=='slides_pdf' else portrait_pages).append(item)
 files.append({'assetId':f['id'],'fileName':f['fileName'],'sha256':f['sha256'],'kind':f['kind'],'pageCount':len(reader.pages),'bounds':'PASS','text':'PRESENT'})
contacts=[]
for kind,items,columns,rows in [('slides',slide_pages,2,2),('reading',portrait_pages,2,1)]:
 count=columns*rows
 for i in range(0,len(items),count):
  batch=items[i:i+count];images=[Image.open(app/p['file']).convert('RGB') for p in batch];w=max(im.width for im in images);h=max(im.height for im in images)+34
  canvas=Image.new('RGB',(w*columns,h*rows),'#dddddd');draw=ImageDraw.Draw(canvas)
  for j,(im,p) in enumerate(zip(images,batch)):
   x=j%columns*w;y=j//columns*h;canvas.paste(im,(x,y+34));draw.text((x+8,y+6),f"{p['assetId']} page {p['page']}",fill='black')
  name=f'{kind}-{i//count+1:02}.png';canvas.save(out/name);contacts.append({'file':name,'sha256':sha((out/name).read_bytes()),'pages':batch})
result={'result':'PASS_LOCAL_PDF_STRUCTURE_AND_BOUNDS','sourceRecipeDigest':generated['recipeDigest'],'pdfFiles':len(files),'slidePages':len(slide_pages),'readingPages':len(portrait_pages),'totalPages':len(slide_pages)+len(portrait_pages),'files':files,'contacts':contacts,'humanTeaching':'NOT_RUN'}
(out/'receipt.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:result[k] for k in ['result','pdfFiles','slidePages','readingPages','totalPages']}))
