"""Extract selected PUBLIC PDFs/DOCX/HWPX/HWP5, never decrypt or OCR.
Optional dependencies: pdfplumber, olefile. Binary cache is gitignored.
Usage: python scripts/extract-official-attachments.py [--module-dir PATH]
"""
import argparse, datetime, hashlib, io, json, pathlib, re, struct, sys, unicodedata, zipfile, zlib
import xml.etree.ElementTree as ET

root = pathlib.Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('--module-dir')
args = parser.parse_args()
if args.module_dir:
    sys.path.insert(0, str(pathlib.Path(args.module_dir).resolve()))
cache = root / '.test-browser' / 'structure'
downloads = json.loads((cache / 'downloads.json').read_text(encoding='utf-8-sig'))

def clean(text):
    text = ''.join(c if c in '\n\t' or unicodedata.category(c) not in ('Cc', 'Cf') else ' ' for c in text)
    return '\n'.join(re.sub(r'[ \t]+', ' ', line).strip() for line in text.splitlines() if line.strip())

def extract(data, fmt):
    if data.startswith(b'%PDF-'):
        import pdfplumber
        with pdfplumber.open(io.BytesIO(data)) as pdf:
            if pdf.metadata.get('Encrypt'):
                raise ValueError('Encrypted PDF not supported')
            parts = [{'id': f'page-{i+1}', 'pageNumber': i+1, 'text': clean(page.extract_text() or '')} for i, page in enumerate(pdf.pages)]
            return 'pdf', 'pdfplumber', parts
    if data.startswith(b'PK'):
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            if sum(i.file_size for i in archive.infolist()) > 30*1024*1024:
                raise ValueError('Expanded ZIP exceeds size limit')
            if 'word/document.xml' in archive.namelist():
                tree = ET.fromstring(archive.read('word/document.xml'))
                paragraphs = [''.join(p.itertext()) for p in tree.iter() if p.tag.endswith('}p')]
                return 'docx', 'stdlib-xml', [{'id':'body','pageNumber':None,'text':clean('\n'.join(paragraphs))}]
            sections = sorted(n for n in archive.namelist() if re.fullmatch(r'Contents/section\d+\.xml', n))
            if sections:
                parts=[]
                for name in sections:
                    tree=ET.fromstring(archive.read(name))
                    paragraphs=[''.join(t.text or '' for t in p.iter() if t.tag.endswith('}t')) for p in tree.iter() if p.tag.endswith('}p')]
                    parts.append({'id':name,'pageNumber':None,'text':clean('\n'.join(paragraphs))})
                return 'hwpx','stdlib-xml',parts
        raise ValueError('ZIP is neither DOCX nor HWPX')
    if data.startswith(bytes.fromhex('d0cf11e0a1b11ae1')):
        import olefile
        with olefile.OleFileIO(io.BytesIO(data)) as ole:
            if not ole.exists('FileHeader'):
                raise ValueError('OLE is not an HWP5 document')
            header=ole.openstream('FileHeader').read()
            if not header.startswith(b'HWP Document File'):
                raise ValueError('Unsupported HWP header')
            flags=struct.unpack_from('<I', header,36)[0]
            if flags & 6:
                raise ValueError('Password/distribution-protected HWP: no bypass')
            parts=[]
            for path in sorted(ole.listdir()):
                if len(path)!=2 or path[0]!='BodyText' or not path[1].startswith('Section'):
                    continue
                body=ole.openstream(path).read()
                if flags & 1:
                    body=zlib.decompress(body,-15)
                offset=0; paragraphs=[]
                while offset+4<=len(body):
                    value=struct.unpack_from('<I',body,offset)[0];offset+=4
                    tag=value & 0x3ff;size=value >> 20
                    if size==0xfff:
                        size=struct.unpack_from('<I',body,offset)[0];offset+=4
                    if offset+size>len(body):
                        raise ValueError('Truncated HWP record')
                    record=body[offset:offset+size];offset+=size
                    if tag==67:
                        # HWP extended/inline controls occupy 8 UTF-16 code units.
                        units=list(struct.unpack('<'+'H'*(len(record)//2),record[:len(record)//2*2]));out=[];i=0
                        while i<len(units):
                            c=units[i]
                            if c in {1,2,3,4,5,6,7,8,9,11,12,14,15,16,17,18,19,20,21,22,23}:
                                out.append(' ');i+=8
                            else:
                                out.append(chr(c));i+=1
                        paragraphs.append(''.join(out))
                parts.append({'id':'/'.join(path),'pageNumber':None,'text':clean('\n'.join(paragraphs))})
            return 'hwp5','olefile+HWP5-records',parts
    raise ValueError('Unsupported or non-document binary signature')

for item in downloads:
    item.update({'extractionStatus':'not_selected','extractedAt':None,'extractor':None,'parts':[], 'verificationStatus':'unreviewed'})
    if item['downloadStatus']=='downloaded':
        try:
            data=(cache/(item['id']+'.bin')).read_bytes()
            if hashlib.sha256(data).hexdigest()!=item['sha256']:
                raise ValueError('Binary hash changed')
            fmt,engine,parts=extract(data,item['format'])
            item.update({'format':fmt,'extractor':engine,'parts':parts,'extractedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),
                         'extractionStatus':'extracted' if sum(len(p['text']) for p in parts)>=30 else 'no_readable_text'})
        except Exception as error:
            item.update({'extractionStatus':'failed','error':str(error)})
    elif item['downloadStatus']=='failed':
        item['extractionStatus']='download_failed'
    if item['downloadStatus']!='not_selected':
        print(item['id'],item['format'],item['extractionStatus'],sum(len(p['text']) for p in item['parts']))
output=root/'src'/'data'/'official-attachment-extracts.json'
output.write_text(json.dumps(downloads,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
