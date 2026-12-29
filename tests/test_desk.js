/* Only synthetic records enter these tests. */
'use strict';
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(file,'utf8');
const file=process.argv[2]||path.resolve(__dirname,'../edtech/learn/Start-here.html');
const html=read(file),begin=html.indexOf('function familyReader(){'),end=html.indexOf('})();',html.indexOf('const Projects=(()=>'));
assert(begin>0&&end>begin);
const js=html.slice(begin,end+5);
const {D,W,A,F,P}=vm.runInNewContext(js+';({D:Desk,W:wordReader(),A:particleReader(),F:familyReader(),P:Projects})',{crypto:require('node:crypto').webcrypto});
const H=F.Home,L=F.Learning,plain=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>assert.deepEqual(plain(a),plain(b));
const at=21234,decode=x=>D.read(JSON.stringify(x),at),G=D.start,secret='SYNTHETIC-417 <img src=x>';
const keys=[...D.catalog.keys()];assert.equal(keys.length,3033);assert.equal(D.summaryCodes.size,230);
const words=W.P.start(),air=A.P.start();
for(const x of W.M.themes)for(let i=0;i<15;i++)for(let j=0;j<4;j++)words.marks.push([W.M.key(x.id,i,j),(j+i)%3]);
for(let i=0;i<25;i++)for(let j=0;j<4;j++)air.marks.push([A.L.code(i,j),(j+i)%3]);
assert.equal(words.marks.length,300);assert.equal(air.marks.length,100);
keys.push(...words.marks.map(r=>r[0]),...air.marks.map(r=>r[0]));
let routes=0;
for(const k of keys){
 const id=D.type(k);assert.notEqual(id,-1,k);
 same(D.unpack(D.pack([k])),[k]);if(id===0)same(D.unpack('W1.'+k),[k]);else assert.equal(D.unpack('W1.'+k),null);
 for(const lang of [0,1]){
  const row=D.describe(k,lang);
  assert(row.title&&row.prompt&&row.code===k&&row.source===id,k);
  if(id!==0)assert.equal(row.es,lang);
  assert.equal(D.path(k,lang),['studio/Home-learning.html#task-','word-lab/Word-lab.html#'+(lang?'es/':''),'particles/Particle-lab.html#'+(lang?'es/':'')][id]+k);
  same(D.unpack(D.url([k],lang)),[k]);routes++
 }
 for(const x of ['#'+k,k+'.',k+'\n',k.toLowerCase(),'x'+k,k+'\0'])assert.equal(D.type(x),-1)
}
let sets=0;
for(let area=0;area<9;area++)for(let level=0;level<5;level++)for(let v=0;v<4;v++)for(const lang of [0,1]){
 const plan=D.group(area,level,lang,v);assert.equal(plan.length,3);same(plan.map(D.type),[0,1,2]);
 for(const k of plan){
  const d=D.describe(k,lang);assert.equal(d.es,lang);assert(d.level===level||d.level===-1)
 }
 const s={...G(),area,level,variant:v,plan};
 same(D.load(G(),decode(s),0),s);same(D.unpack(D.url(plan,lang)),plan);
 sets++
}
for(const raw of [null,0,{},['ABC'],'','D1','D1.','D1.__proto__','D1...','D1.AIR-01-0.AIR-01-0','D1.AIR-25-0.fake','D1.AIR-01-0?user=x','D1.WORDS-R-01-1/'+secret,'D1.WORDS-R-01-1.%0A','D1.'+keys.slice(0,6).join('.'),'http://example.com/#D1.AIR-01-0','D1.'+'A'.repeat(360),secret])assert.equal(D.unpack(raw),null);
const family=H.blank();
for(let i=1;i<12;i++)family.people.push(H.person(i));
const hero=family.people[0],sib=family.people[1];
const answer=(p,key,l,day)=>L.answer(p,key,l,L.question(L.lookup(p,key,l)||L.empty(key,l)).answer,day);
hero.extra.work.push({subject:0,date:at,text:secret});
answer(hero,'ENGINE',0,at-8);answer(hero,'ENGINE',0,at-7);
answer(hero,'CART',4,at);
L.help(hero,'EQUAL',1,1);
L.help(hero,'ROVER',0,1);answer(hero,'ROVER',0,at);
answer(sib,'GEARS',2,at);
hero.extra.paths[0].checked=1;hero.extra.paths[0].done=1;
hero.extra.paths[4].help=4;hero.extra.paths[4].checked=4;
hero.extra.paths[5].help=8;hero.extra.paths[5].revisit=8;
const inc=decode(family);assert(inc);assert.equal(inc.choices.length,12);assert.equal(inc.source,0);
assert.equal(inc.choices[1].alias,'Fox');
assert(!JSON.stringify(inc).includes(secret));
let state=D.load(G(),inc,0);assert(D.valid(state));assert.equal(state.studio.length,7);
const second=D.load(G(),inc,1);assert.equal(second.studio.length,1);
assert.equal(second.studio[0][0],'GEARS-3-25');assert(!JSON.stringify(state).includes('GEARS'));
assert.equal(D.load(G(),inc,12),null);
const stats=D.count(state);same(stats[0],{source:0,independent:4,guided:2,open:2,trials:0,marked:1,entries:7});
const due=D.reviews(state,at),goals=D.next(state);
same(due.filter(v=>v.now).map(v=>v.key).sort(),['CHECK-ENGINE-1','CHECK-EQUAL-2','READ-6-4']);
same(due.filter(v=>!v.now).map(v=>v.key).sort(),['CHECK-CART-5','CHECK-ROVER-1']);
assert(goals.find(x=>x.key==='ENGINE-2-25'));assert(goals.find(x=>x.key==='READ-1-2'));
assert(goals.find(x=>x.key==='CART-5-25-T4'));assert(goals.find(x=>x.key==='READ-5-3'));
for(const [source,pack] of [[1,words],[2,air]]){
 const test=decode(pack);assert.equal(test.source,source);const old=state;state=D.load(state,test,0);
 same(state[D.fields[source]],pack.marks);same(old.studio,state.studio);assert.equal(state[D.fields[source]].length,source===1?300:100);
 for(const count of [1,2]){
  const partial=source===1?W.P.start():A.P.start();
  const code=partial.current;partial.marks.push([code,count]);
  let testState=D.load(G(),decode(partial),0);
  if(count===1){
   assert(D.reviews(testState,at).some(x=>x.why==='fresh'&&x.key!==code));partial.marks.push([code.slice(0,-1)+'1',2]);
   assert.equal(D.reviews(D.load(G(),decode(partial),0),at).length,0)
  }else{
   partial.marks.push([source===1?'WORDS-R-02-0':'AIR-02-0',2]);testState=D.load(G(),decode(partial),0);
   assert(D.next(testState).some(r=>r.why==='up'));
   partial.marks=source===1?[['WORDS-S-13-0',2],['WORDS-S-14-0',2]]:[['AIR-21-0',2],['AIR-22-0',2]];
   assert(D.next(D.load(G(),decode(partial),0)).some(r=>r.why==='build'))
  }
 }
}
let note=D.reflect(G(),'WORDS-R-01-0',2,at);note=D.reflect(note,'AIR-01-0',1,at);note=D.reflect(note,'GEARS-3-25',0,at);
for(const [d,n] of [[0,1],[1,2],[6,2],[7,3]])assert.equal(D.reviews(note,at+d).filter(r=>r.now).length,n);
assert.equal(D.reflect(note,'AIR-01-0',-1,at).notes.length,2);
assert.equal(D.reflect(note,'AIR-01-0',2,at).notes.length,3);
same(D.reflect(note,'BAD',2,at),note);
const maximal=H.blank(),m=maximal.people[0];
for(const t of F.SkillMap.list)for(let l=0;l<5;l++){
 if(t.lab)answer(m,t.topic,l,at);
 else{m.extra.paths[t.i].checked|=1<<l;m.extra.paths[t.i].done|=1<<l}
}
const imported=D.load(state,decode(maximal),0);assert.equal(imported.studio.length,230);
imported.plan=keys.slice(0,5);imported.notes=keys.map((k,i)=>[k,i%3,at+1]);
same(D.load(G(),decode(imported),0),imported);
assert.equal(D.reviews(imported,at).length,3433);
for(const bad of [{extra:secret},{kind:'wrong'},{area:9},{level:5},{variant:4},{air:[['AIR-01-0',4]]},{air:[['WORDS-R-01-0',1]]},{words:[['WORDS-A-04-0',0],['WORDS-A-04-0',1]]},{plan:[secret]},{notes:[['AIR-01-0',0,at,secret]]},{notes:[['AIR-01-0',0,-1]]},{studio:[['READ-6-2',1,1,false,0,false,0,false]]},{studio:[['PUMP-2-25',1,0,false,0,true,0,false]]},{studio:[['PUMP-2-25',1,0,false,0,false,0,false]]},{studio:[['PUMP-2-25',0,0,false,0,false,secret,false]]}])assert.equal(decode({...G(),...bad}),null);
for(const bad of [null,{'__proto__':{x:secret}},{...family,version:16},{...family,people:[hero,hero]},{...family,people:[{...hero,id:22}]},{...air,trials:[secret]},{...words,marks:[[secret,1]]},{...words,name:secret},{...air,name:secret}])assert.equal(decode(bad),null);
for(const bad of ['',secret,'{}','{','[]','null','{"__proto__":{"personal":1}}','0'.repeat(8000001)])assert.equal(D.read(bad),null);
assert.equal(Object.prototype.personal,undefined);
console.log('PASS',sets,'starter plans',routes,'language routes',keys.length,'activity codes, 12 learner separation, 230 Studio steps, 400 lab versions, review spacing, suggestions, paper codes and corrupted backups');
let months=0;
const monthCodes=new Set();
for(let area=0;area<9;area++)for(let level=0;level<5;level++)for(const lang of [0,1]){
 const r=P.build(area,level,lang);monthCodes.add(r.code);
 same(P.read(r.code,lang),r);same(P.read(D.base+'Start-here.html#'+(lang?'es/':'')+r.code,lang),r);
 assert.equal(D.unpack(r.code),null);
 assert(r.title.length>5&&r.question.length>20&&r.support.length>28&&r.extension.length>55);
 assert.equal(r.weeks.length,4);assert.equal(new Set(r.weeks.flatMap(w=>w.codes)).size,8);
 for(const w of r.weeks){
  assert(w.title&&w.prompt.length>24&&w.codes.length===2);
  same(D.unpack(D.pack(w.codes)),w.codes);
  for(const k of w.codes)assert.equal(D.describe(k,lang).es,lang)
 }
 months++
}
assert.equal(monthCodes.size,45);
for(const code of [null,'F1.X.1','F1.MAKE.02','F1.DATA.6','F1.ART.4.X','F1.PHYS.0','file:/F1.MATH.2','F1.CODE.4?x=1','javascript:F1.LIFE.3','a'.repeat(500),'F1.CODE.4#canary'])assert.equal(P.read(code),null);
console.log('PASS',months,'four-week project settings and',months*4,'language-specific weeks, separate exercise codes and strict project links');
