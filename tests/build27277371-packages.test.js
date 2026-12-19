'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const owned=require('../shared/owned-functions');
const catalog=require('../shared/owned-functions-27277371.json');
const previous=require('../shared/owned-functions-27024553.json');
const file='BrgGame.upk';
const groups=Map.groupBy(catalog.objects.map(p=>({
 ...p,off:Buffer.from(p.off,'base64'),on:Buffer.from(p.on,'base64')
})),p=>p.index);
const runtimes=[owned];
if(fs.existsSync(path.join(__dirname,'../tfc/runtime/owned-functions.js'))){
 runtimes.push(require('../tfc/runtime/owned-functions'));
}

test('27277371 uses new package references for all 23 functions in both editions',()=>{
 assert.equal(catalog.exportCount,173723);
 assert.equal(catalog.objects.length,97);
 assert.equal(groups.size,23);
 if(runtimes.length===2)assert.deepEqual(require('../tfc/runtime/owned-functions-27277371.json'),catalog);
 for(const variants of groups.values()){
  for(const p of variants){
   const old=previous.objects.find(q=>q.name===p.name&&q.preset===p.preset);
   assert.ok(old,p.name);
   assert.equal(p.index,old.index+(old.index>=82794?7:0),p.name);
   assert.equal(p.file,file);
   assert.equal(p.build,27277371);
   assert.equal(owned.sha(p.off),p.offHash);
   assert.equal(owned.sha(p.on),p.onHash);
   assert.deepEqual(p.off,variants[0].off);
   assert.deepEqual(p.off.subarray(0,40),p.on.subarray(0,40),p.name);
   assert.deepEqual(p.off.subarray(48+p.off.readUInt32LE(44)),p.on.subarray(48+p.on.readUInt32LE(44)),p.name);
   for(const api of runtimes){
    assert.deepEqual(api.merge(p.off,variants,p.preset),p.on,p.name+' '+p.preset);
    assert.deepEqual(api.merge(p.on,variants,'off'),p.off,p.name+' restore');
   }
  }
 }
});

test('27277371 reuses the old Tick index for StartSkillExchange without the legacy merge rules',()=>{
 const start=groups.get(91836),tick=groups.get(91886);
 assert.equal(start[0].name,'BrgUIMenu_SkillExchange.StartSkillExchange');
 assert.equal(tick[0].name,'BrgUIMenu_SkillExchange.Tick');
 const changed=Buffer.from(start[0].off);
 changed[128]^=1;
 for(const api of runtimes){
  assert.equal(api.isLegacyTick(api.group('vending',file,91836)),true);
  assert.equal(api.isLegacyTick(start),false);
  assert.equal(api.isLegacyTick(tick),false);
  assert.equal(api.recognize(changed,start),null);
  assert.throws(()=>api.merge(changed,start,'all-ko'),/conflict/);
 }
 assert.deepEqual(owned.merge(changed,start,'ammo-ko'),changed);
});

test('27277371 retains independent Faster Drops edits and rejects a conflicting warp instruction',()=>{
 const v=groups.get(71393),foreign=Buffer.from(v[0].off),conflict=Buffer.from(v[0].off);
 assert.equal(foreign[23626],20);
 foreign[23626]=0;
 conflict[28873]^=1;
 for(const api of runtimes){
  const patched=api.merge(foreign,v,'on');
  assert.equal(patched[23626],0);
  assert.deepEqual(api.merge(patched,v,'off'),foreign);
  assert.throws(()=>api.merge(conflict,v,'on'),/conflict/);
 }
});

const root=process.env.LID_27277371_FIXTURE;
test('27277371 real packages select all stock exports and guard presets',{skip:!root},()=>{
 const read=name=>fs.readFileSync(path.join(root,'BrgGame/CookedPCConsole',name));
 const source=read(file),character='AS_CH_Main_Male_Common_SF.upk',stock=read(character);
 assert.equal(source.readUInt32LE(0x21),catalog.exportCount);
 for(const api of runtimes){
  for(const mod of ['guard','warp','m2g','vending']){
   const rows=api.objects(source,mod,file).rows;
   assert.equal(rows.length,[...groups.values()].filter(v=>v[0].mod===mod).length);
   for(const row of rows)assert.deepEqual(row.bytes,groups.get(row.index)[0].off);
  }
  assert.equal(api.inspect(stock,'guard',character),'off');
  for(const strength of ['soft','wide','iron']){
   const result=api.set(stock,'guard',character,strength);
   assert.equal(api.inspect(result,'guard',character),strength);
   assert.equal(api.inspect(api.set(result,'guard',character,'off'),'guard',character),'off');
  }
 }
});
