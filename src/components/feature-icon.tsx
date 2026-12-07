import {Icon} from './ui';
export type FeatureKind='scholarship'|'planner'|'profile';
export function FeatureIcon({kind}:{kind:FeatureKind}){return <span className={'feature-icon feature-'+kind} aria-hidden="true">{kind==='scholarship'?<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m2 8 10-5 10 5-10 5-10-5Zm4 2v7c4 3 8 3 12 0v-7m4-2v7"/></svg>:<Icon name={kind==='planner'?'calendar':'user'} size={20}/>}</span>;}
