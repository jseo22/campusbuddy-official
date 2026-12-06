"""Read only selected public PDFs; preserve existing extraction records and source documents."""
import datetime, hashlib, json, pathlib
import pdfplumber
root=pathlib.Path(__file__).resolve().parent.parent
cache=root/'.cache'/'answer-quality'
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
docs=read(root/'src/data/official-documents.json')
existing=read(root/'src/data/official-attachment-extracts.json')
records={(a['documentId'],a['sourceUrl']):a for a in existing}
new=[]
for item in read(cache/'downloads.json'):
    if item.get('downloadStatus')!='downloaded' or item.get('format')!='pdf': continue
    ident='attachment-'+item['id'].split('-')[-1]
    raw=(root/item['file']).read_bytes()
    try:
        with pdfplumber.open(root/item['file']) as pdf:
            if pdf.metadata.get('Encrypt'): raise ValueError('Protected PDF: not extracted')
            parts=[{'id':f'page-{i+1}','pageNumber':i+1,'text':page.extract_text() or ''} for i,page in enumerate(pdf.pages)]
            if not any(p['text'].strip() for p in parts): raise ValueError('No readable PDF text')
            pdf.pages[0].to_image(resolution=110).save(cache/(ident+'.png'))
        records[(item['documentId'],item['sourceUrl'])]={**item,'id':ident,'extractionStatus':'extracted','extractedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'extractor':'pdfplumber','parts':parts,'verificationStatus':'unreviewed','error':None}
        parent=next(d for d in docs if d['id']==item['documentId'])
        new.append({**{k:v for k,v in parent.items() if k not in ['sections','attachments','images','collectionRequest']},'id':'extracted-'+ident,'parentDocumentId':parent['id'],'title':item['name'],'url':item['sourceUrl'],'kind':'attachment-guidance','fetchedAt':item['downloadedAt'],'sections':[{'heading':item['name']+f" · {p['pageNumber']}쪽",'text':p['text']} for p in parts if p['text'].strip()],'attachments':[],'images':[],'contentStatus':'pdf_text_extracted','collectionMethod':'public-pdf-text-extraction','collectionRequest':{'method':'GET','parameters':None},'warnings':['첨부 본문 추출. 표의 행·열 관계와 개인 적용 조건은 공식 원본 확인 필요']})
        print(ident,len(parts),'pages extracted')
    except Exception as error:
        print(ident,'FAILED',str(error))
        # Keep any previously successful extraction intact.
for doc in new:
    if not any(d['id']==doc['id'] for d in docs): docs.append(doc)
(root/'src/data/official-documents.json').write_text(json.dumps(docs,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(root/'src/data/official-attachment-extracts.json').write_text(json.dumps(list(records.values()),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
