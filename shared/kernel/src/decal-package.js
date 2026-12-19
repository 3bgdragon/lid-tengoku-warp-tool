'use strict';
const {createHash}=require('node:crypto');
const {reader,pack,words}=require('./package-codec');
const plan=require('../patches/decal-build25386710.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
function uiConflict(original,p,reason,declaredSize=original.length){
 const actual={size:declaredSize,readSize:original.length,sha256:original.length===declaredSize?sha(original):null,
  scriptSize:original.length>=0x30?original.readUInt32LE(0x2c):null,
  scriptMemory:original.length>=0x30?original.readUInt32LE(0x28):null};
 const expected={size:p.size,sha256:p.before,scriptSize:p.scriptSize,scriptMemory:p.scriptMemory};
 const error=new Error('지원하지 않거나 이미 변경된 데칼 메뉴 함수: '+p.name+'\n'+
  'Reason / 원인: '+reason+'\nExport (one-based / 1부터): '+p.export+'\n'+
  'Actual / 실제: '+actual.size+' bytes; SHA-256: '+(actual.sha256||'not read')+'\n'+
  'Expected / 예상: '+expected.size+' bytes; SHA-256: '+expected.sha256+'\n'+
  'UI preflight failed before file installation / UI 검증 단계에서 중단했습니다. 게임 파일에 덮어쓰지 않았습니다.');
 error.code='LID_VENDING_UI_CONFLICT';
 error.diagnostics={format:'LID-VENDING-UI-CONFLICT-1',name:p.name,export:p.export,reason,actual,expected,
  serializedDataBase64:original.length===declaredSize&&original.length<=1024*1024?original.toString('base64'):null};
 return error;
}
function patchFunction(original,p){
 p=require('./tick-compat').resolve(original,p);
 if(original.length!==p.size)throw uiConflict(original,p,'function-size-mismatch');
 if(sha(original)!==p.before)throw uiConflict(original,p,'function-hash-mismatch');
 const size=original.readUInt32LE(0x2c),memory=original.readUInt32LE(0x28);
 if(size!==p.scriptSize||memory!==p.scriptMemory)throw new Error('스크립트 크기 불일치');
 const code=Buffer.from(original.subarray(0x30,0x30+size));
 for(const j of p.jumps){if(code.readUInt16LE(j.at)!==j.before)throw new Error('분기 원본 불일치');code.writeUInt16LE(j.after,j.at);}
 const prefix=Buffer.from(p.insert,'hex'),result=Buffer.concat([code.subarray(0,p.at),prefix,code.subarray(p.at)]);
 const header=Buffer.from(original.subarray(0,0x30));header.writeUInt32LE(memory+p.extraMemory,0x28);header.writeUInt32LE(result.length,0x2c);
 return Buffer.concat([header,result,original.subarray(0x30+size)]);
}
function patchPackage(source,selectedPlan=plan){
 if([173715,173769,173716,173723].includes(source.readUInt32LE(0x21))){
  const features=selectedPlan.features||['decals'],kind=features.includes('ammo')?(features.includes('decals')?'all':'ammo'):'decals';
  const language=require('./language').text('ko','en');
  return require('../../owned-functions').set(source,'vending','BrgGame.upk',kind+'-'+language);
 }
 const plan=require('./game-language').localizePlan(selectedPlan);
 const r=reader(source),wanted=new Map(plan.patches.map(p=>[p.export,p])),patches=[];
 let at=source.readUInt32LE(0x25);
 for(let i=1;i<=plan.exportCount;i++){
  const entry=r.read(at,68),generations=entry.readUInt32LE(44);
  if(generations>10000)throw new Error('잘못된 내보내기 테이블');
  if(wanted.has(i)){
   const p=wanted.get(i),size=entry.readUInt32LE(32),offset=entry.readUInt32LE(36);
   if(size>1024*1024)throw uiConflict(r.read(offset,Math.min(size,0x30)),p,'function-exceeds-diagnostic-limit',size);
   patches.push({p,slot:at,replacement:patchFunction(r.read(offset,size),p)});
  }at+=68+generations*4;
 }
 if(patches.length!==wanted.size)throw new Error('데칼 함수 누락');
 const last=r.table.length-1,tail=[r.chunk(last)];let logical=r.table[last][0]+r.table[last][1];
 for(const p of patches){r.write(p.slot+32,words(p.replacement.length,logical));p.newOffset=logical;tail.push(p.replacement);logical+=p.replacement.length;}
 const out=Buffer.from(source),append=[];let physical=out.length;
 r.dirty.add(last);
 for(const index of [...r.dirty].sort((a,b)=>a-b)){
  const raw=index===last?Buffer.concat(tail):r.chunk(index),packed=pack(raw);
  words(r.table[index][0],raw.length,physical,packed.length).copy(out,0x75+index*16);append.push(packed);physical+=packed.length;
 }
 const output=Buffer.concat([out,...append]),check=reader(output);
 for(const p of patches)if(!check.read(p.newOffset,p.replacement.length).equals(p.replacement))throw new Error('데칼 패키지 재검증 실패');
 return output;
}
function linkExecutable(exe,before,after){
 if(exe.subarray(0,2).toString('ascii')!=='MZ')throw new Error('Windows 실행 파일이 아닙니다');
 const entries=require('./executable-links').digestEntries(exe,'brggame.upk',2);
 const hash=b=>createHash('sha1').update(b).digest(),old=hash(before),next=hash(after),output=Buffer.from(exe);
 for(const {offset:at,checked} of entries){if(checked&&!exe.subarray(at,at+20).equals(old))throw new Error('실행 파일과 BrgGame 패키지의 해시 연결이 다릅니다');next.copy(output,at);}
 return output;
}
module.exports={patchPackage,patchFunction,linkExecutable,plan};
