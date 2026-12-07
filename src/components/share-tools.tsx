'use client';
import {recordUsage} from '@/lib/usage-client';
import {useEffect,useRef,useState} from 'react';
import {Icon} from './ui';
import {sharePayload,deliverPublicShare,type ShareKind} from '@/lib/public-share';
async function copy(text:string){if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text);const field=document.createElement('textarea');field.value=text;field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const ok=document.execCommand('copy');field.remove();if(!ok)throw Error('복사하지 못했어요. 브라우저의 복사 권한을 확인해 주세요.');}
export function ShareTools({kind,id}:{kind:ShareKind;id:string}){
 const [notice,setNotice]=useState(''),[open,setOpen]=useState(false);
 const root=useRef<HTMLSpanElement>(null);
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false);};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);root.current?.querySelector('button')?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[open]);
 const get=()=>sharePayload(kind,id,window.location.origin,process.env.NEXT_PUBLIC_SITE_URL??'');
 async function act(mode:'link'|'text'|'share'){const p=get();if(!p)return;try{const result=await deliverPublicShare(p,mode,{copy,share:typeof navigator.share==='function'?value=>navigator.share(value):undefined});recordUsage('share_success');setNotice(result==='shared'?'공유 창을 열었어요.':result==='link'?'링크를 복사했어요.':'공식 준비 내용을 복사했어요.');}catch(e){if(e instanceof Error&&e.name==='AbortError'){setNotice('공유를 취소했어요.');return;}setNotice(e instanceof Error?e.message:'공유하지 못했어요. 링크 복사를 이용해 주세요.');}}
 return <span className="g-share" ref={root}><button className="icon-button" type="button" aria-label="공유하기" title="공유하기" aria-expanded={open} onClick={()=>setOpen(!open)}><Icon name="share"/></button>{open&&<span className="g-share-options"><button onClick={()=>void act('link')}>링크 복사</button><button onClick={()=>void act('text')}>{kind==='plan'?'준비 목록 텍스트 복사':'공식 정보 텍스트 복사'}</button><button onClick={()=>void act('share')}>기기로 공유</button><a href={get()?.preview}>공유 화면 미리보기 →</a><small role="status">{notice}</small></span>}</span>;
}
