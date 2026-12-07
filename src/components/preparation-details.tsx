import type {ReactNode} from 'react';
import {Icon} from './ui';
import './preparation-details.css';

/** Display only supplied facts; dates and conditions remain owned by the planner. */
export function PreparationDetails({condition,conditional,detail,deadline,recommended,link,dateLabel='내 준비일',children}:{
 condition?:string|null;conditional?:boolean;detail?:string;deadline?:{date:string;time?:string|null}|null;
 recommended?:boolean;link?:string|null;dateLabel?:string;children:ReactNode;
}){
 return <div className="preparation-detail-content">
  {(condition||detail||conditional)&&<div className="preparation-instructions">
   {conditional&&<span className="conditional-label">해당하는 경우에만 준비</span>}
   {condition&&<p>{condition}</p>}{detail&&<p>{detail}</p>}
  </div>}
  <div className="preparation-date-surface"><div className="preparation-date-heading"><Icon name="calendar" size={17}/><strong>{dateLabel}</strong></div><div className="preparation-date-control">{children}</div>
   {deadline&&<p className="preparation-official-due"><span>공식 기한</span><time>{deadline.date}{deadline.time?' '+deadline.time:''}</time></p>}
  </div>
  {(recommended||link)&&<div className="preparation-detail-footer">{recommended&&<span className="recommendation-label"><span aria-hidden="true">✦</span>버디 추천</span>}{link&&<a href={link} target="_blank" rel="noreferrer">공식 안내 <span aria-hidden="true">↗</span></a>}</div>}
 </div>;
}
