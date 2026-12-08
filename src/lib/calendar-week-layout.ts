type Dated={id:string;startDate?:string;endDate?:string};
const EVENT_HUES=[263,150,24,210,333,46,181,290,8,105,231,65];
function hashId(id:string){let hash=2166136261;for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619);return hash>>>0;}
/** Assign contrasting hues for the full calendar, not separately for each week. */
export function calendarEventColors(ids:readonly string[]){
 const used=new Set<number>(),colors=new Map<string,{backgroundColor:string;color:string}>();
 for(const id of [...new Set(ids)].sort()){
  const index=hashId(id)%EVENT_HUES.length;
  let hue=EVENT_HUES[index];
  for(let i=0;i<EVENT_HUES.length;i++){const candidate=EVENT_HUES[(index+i)%EVENT_HUES.length];if(!used.has(candidate)){hue=candidate;break;}}
  if(used.has(hue)){hue=hashId(id)%360;while(used.has(hue)&&used.size<360)hue=(hue+17)%360;}
  used.add(hue);
  colors.set(id,{backgroundColor:`hsla(${hue}, 72%, 52%, 0.18)`,color:`hsl(${hue}, 65%, 27%)`});
 }
 return colors;
}
/** Clip inclusive ranges to the visible week; pack nonoverlapping intervals into lanes. */
export function weekSegments<T extends Dated>(tasks:readonly T[],keys:readonly (string|null)[],maxLanes=3){
 const candidates=tasks.flatMap(task=>{const start=task.startDate??task.endDate,end=task.endDate??task.startDate;if(!start||!end||start>end)return [];const hits=keys.map((key,i)=>key&&key>=start&&key<=end?i:-1).filter(i=>i>=0);return hits.length?[{task,first:hits[0],last:hits[hits.length-1]}]:[];}).sort((a,b)=>a.first-b.first||(b.last-b.first)-(a.last-a.first)||a.task.id.localeCompare(b.task.id));
 const lanes=Array<number>(maxLanes).fill(-1),visible:({task:T;first:number;last:number;lane:number})[]=[],hiddenCounts=keys.map(()=>0);
 for(const segment of candidates){const lane=lanes.findIndex(last=>last<segment.first);if(lane<0){for(let i=segment.first;i<=segment.last;i++)if(keys[i])hiddenCounts[i]++;continue;}lanes[lane]=segment.last;visible.push({...segment,lane});}
 // Center the only event in the three available lanes; otherwise keep packed lanes.
 if(candidates.length===1&&visible.length===1)visible[0].lane=Math.floor(maxLanes/2);
 return {visible,hiddenCounts};
}
