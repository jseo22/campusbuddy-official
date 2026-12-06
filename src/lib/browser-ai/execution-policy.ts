export type ProductionMode='webgpu-q8'|'wasm-q8';
// One GPU-to-CPU retry per user activation; cancellation prevents queued retries.
export class ExecutionPolicy {
 active=false;
 private retry=false;
 begin(automatic:boolean,gpu:boolean|null,selected:ProductionMode):ProductionMode {
  this.active=true;
  const mode=automatic?(gpu===true?'webgpu-q8':'wasm-q8'):selected;
  this.retry=automatic&&mode==='webgpu-q8';
  return mode;
 }
 failed(mode:string):ProductionMode|null {
  if(!this.active||!this.retry||mode!=='webgpu-q8')return null;
  this.retry=false;
  return 'wasm-q8';
 }
 cancel(){this.active=false;this.retry=false;}
}
