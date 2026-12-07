const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const css=fs.readFileSync('src/app/design-system.css','utf8');
const tokens=Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[\da-f]{6}|#fff)(?=;)/gi)].map(m=>[m[1],m[2]]));
function luminance(hex){
 const expanded=hex.length===4?'#'+[...hex.slice(1)].map(v=>v+v).join(''):hex;
 const rgb=expanded.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
// Guard actual small-text pairs, including labels on selected/status surfaces.
for(const [fg,bg] of [['ink','surface'],['muted','surface'],['muted','paper'],['subtle','paper'],['action','lav'],['success','success-bg'],['warning','warning-bg'],['error','error-bg'],['disabled','disabled-bg'],['surface','purple']]){
 test(`${fg} on ${bg} meets 4.5:1 for normal-sized text`,()=>{
  assert.ok(tokens[fg]&&tokens[bg]);
  const levels=[luminance(tokens[fg]),luminance(tokens[bg])].sort((a,b)=>b-a);
  const ratio=(levels[0]+.05)/(levels[1]+.05);
  assert.ok(ratio>=4.5,`${ratio.toFixed(2)}:1`);
 });
}
