// Select the applicable agent group, then longest matching rule (Allow on tie).
export function robotsAllows(text,path,agent='CampusBuddy-PublicEvidence'){
 const groups=[];let group={agents:[],rules:[]};
 for(const raw of text.split(/\r?\n/)){const line=raw.replace(/#.*$/,'').trim(),m=/^([^:]+):\s*(.*)$/.exec(line);if(!m)continue;const key=m[1].trim().toLowerCase(),value=m[2].trim();
  if(key==='user-agent'){if(group.rules.length){groups.push(group);group={agents:[],rules:[]};}group.agents.push(value.toLowerCase());}
  else if(['allow','disallow'].includes(key)&&value)group.rules.push({allow:key==='allow',path:value});
 }groups.push(group);
 const specificity=g=>Math.max(-1,...g.agents.map(a=>a==='*'?0:agent.toLowerCase().includes(a)?a.length:-1));
 const best=Math.max(-1,...groups.map(specificity));
 const matches=groups.filter(g=>specificity(g)===best&&best>=0).flatMap(g=>g.rules).filter(r=>{
  const end=r.path.endsWith('$');const value=end?r.path.slice(0,-1):r.path;
  return new RegExp('^'+value.split('*').map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*')+(end?'$':'')).test(path);
 });
 matches.sort((a,b)=>b.path.replace(/\*/g,'').length-a.path.replace(/\*/g,'').length||Number(b.allow)-Number(a.allow));return matches[0]?.allow??true;
}
