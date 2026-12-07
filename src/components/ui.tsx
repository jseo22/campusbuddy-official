import type {ReactNode} from 'react';

export function Icon({name,size=18}:{name:'share'|'calendar'|'book'|'user'|'close'|'edit'|'arrow';size?:number}) {
 const paths={share:<><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></>,calendar:<><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 11h18m-13 5h3"/></>,book:<><path d="M12 6C9 3 4 4 3 5v15c3-2 6-2 9 0 3-2 6-2 9 0V5c-1-1-6-2-9 1Zm0 0v14"/></>,user:<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,close:<path d="m6 6 12 12M6 18 18 6"/>,edit:<><path d="m15 5 4 4M4 20l5-1L21 7a3 3 0 0 0-4-4L5 15l-1 5Z"/></>,arrow:<path d="M5 12h14m-6-6 6 6-6 6"/>};
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}
export function StatusBadge({children,tone='neutral'}:{children:ReactNode;tone?:'neutral'|'success'|'warning'|'brand'}){return <span className={'status-badge status-'+tone}>{children}</span>;}
export function SectionHeader({title,action}:{title:string;action?:ReactNode}){return <div className="section-heading"><h2>{title}</h2>{action}</div>;}
export function EmptyState({title,children,icon='calendar'}:{title:string;children?:ReactNode;icon?:'calendar'|'user'|'book'}){return <div className="empty-state"><span className="empty-icon"><Icon name={icon} size={24}/></span><strong>{title}</strong>{children&&<div>{children}</div>}</div>;}
