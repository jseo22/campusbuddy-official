'use client';
import Link from "next/link";
import {useEffect,useState} from 'react';
import {publicItem,type ShareKind} from '@/lib/public-share';
import {PreparationButton} from './preparation-button';
import {AddOfficialButton} from './official-events';
import {academicEventData,scholarshipData} from '@/lib/administrative-data';
import {academicSource,scholarshipSource} from '@/lib/official-calendar';
import {planForDocument} from '@/lib/smart-planner';
export function SharedInformation(){const [ref,setRef]=useState<{kind:ShareKind;id:string}|null>(null),[ready,setReady]=useState(false);
 useEffect(()=>{const load=()=>{const pairs=[...new URLSearchParams(location.hash.slice(1))];const [kind,id]=pairs[0]??[];setRef(pairs.length===1&&['plan','event','scholarship'].includes(kind)&&id.length<=150?{kind:kind as ShareKind,id}:null);setReady(true);};load();window.addEventListener('hashchange',load);return()=>window.removeEventListener('hashchange',load);},[]);
 const item=ref?publicItem(ref.kind,ref.id):null;
 if(!ready)return <p>공식 정보를 불러오고 있어요.</p>;
 if(!item||!ref)return <><h1>공식 정보를 찾지 못했어요.</h1><Link href="/">홈에서 찾아보기 →</Link></>;
 const event=ref.kind==='event'?academicEventData.records.find(e=>e.id===ref.id):null,scholarship=ref.kind==='scholarship'?scholarshipData.records.find(r=>r.id===ref.id):null;
 const planId=ref.kind==='plan'?ref.id:planForDocument(event?.documentId??scholarship?.documentId??'')?.id;
 return <><h1>{item.title}</h1><p className="g-share-text">{item.text}</p><a href={item.sourceUrl} target="_blank" rel="noreferrer">공식 공고 ↗</a>{planId&&<PreparationButton planId={planId}/>}<AddOfficialButton source={event?academicSource(event):scholarship?scholarshipSource(scholarship):null}/><p><a href="/planner">내 플래너 확인 →</a></p></>;
}
