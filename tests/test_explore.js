'use strict';
// Run from the checkout with Node.js. An optional folder can point at an extracted quick kit.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=process.argv[2]||path.resolve(__dirname,'../edtech/learn/studio');
const read=file=>fs.readFileSync(path.join(base,file),'utf8');
const extract=(file,end)=>{
 const source=read(file),start=source.indexOf('<script>');
 const finish=source.indexOf(end,start);
 assert(start>=0&&finish>start,'Missing script boundary in '+file);
 return source.slice(start+8,finish)
};
const finder=extract('Explore.html','\n(()=>{\n \'use strict\';\n const el=');
const studio=extract('Home-learning.html','const units=[shadowUnit');
const {m,city}=vm.runInNewContext(finder+';({m:Planner,city:CityPuzzle})',{});
const {learner,teacher}=vm.runInNewContext(studio+';({learner:ActivityCodes,teacher:TeachIndex})',{esc:String,crypto:require('node:crypto').webcrypto});
assert.equal(m.rows.length,1933);
assert.equal(m.byCode.size,3033);
assert.equal(m.rows.filter(d=>d.es).length,120);
assert.equal(m.rows.filter(d=>d.teach).length,1365);
const codes=new Set(),transitions=new Map();
for(const d of m.byCode.values()){
 const key=d.code;
 assert(!codes.has(key)&&/^[0-9A-Z-]{3,48}$/.test(key));codes.add(key);
 const record=learner.lookup(key);assert.equal(record?.unit,key);
 const prep=teacher.fromLink('#prepare-'+key);
 assert.equal(!!prep,!!d.teach,key);
 if(prep)assert.equal(prep.unit,key);
 if(m.timed(d)){
  assert.equal(record.minutes,d.minutes,key);
  assert.equal(record.ask,d.ask,key);
  assert.equal(record.name,d.title,key)
 }
 const exact=m.find(key.toLowerCase().replaceAll('-',' – '));
 assert.equal(exact.items.length,1,key);assert.equal(exact.items[0],d);
 for(const way of ['support','practice','stretch']){
  const step=m.next(key,way),target=m.byCode.get(step.code);
  assert(target,key+' ➜ '+step.code);assert.equal(target.es,d.es);
  if(way==='support'&&d.level>=0)assert(target.level<=d.level,key);
  if(way==='stretch'&&d.level>=0)assert(target.level>=d.level,key);
  if(way==='stretch'&&d.level===4)assert(step.why!=='higher',key);
  transitions.set(way,(transitions.get(way)||0)+1)
 }
}
let tested=0;
for(const theme of m.shelf)for(const lang of [0,1])for(let level=0;level<=4;level++){
 const keys=m.sample(theme[0],level,lang);
 if(!keys.length){assert(lang&&['art','faith','community'].includes(theme[0]));continue}
 assert.equal(keys.length,5);assert.equal(new Set(keys).size,5);
 for(const k of keys)assert.equal(m.byCode.get(k).es,lang);
 const token=m.encode(keys);
 assert.match(token,/^W1\.[0-9A-Z.-]+$/);
 assert.equal(m.decode(token.toLowerCase()).join('|'),keys.join('|'));
 tested++
}
for(const s of ['',null,[],123,'W1.','W1.CUBES-0','W1.CUBES-1.CUBES-1','W1.X','W1.CUBES-1.','W1.CUBES-1#x','W1.CUBES-1?x','W1.PIC-ENGINE.PIC-PUMP.CUBES-4.CUBES-5.ES-QUBIT.ES-GEARS','W1.https://example.org','W1.'+'a'.repeat(500)])assert.equal(m.decode(s),null);
assert.equal(m.find('mechanical engineering').items[0].code,'PIC-ENGINE');
assert.equal(m.find('¿Cómo funciona un motor?',{lang:1}).items[0].code,'ES-ENGINE');
assert.equal(m.find('CUBES-99').items.length,0);
assert.equal(m.find('engine',{kind:'lab',time:'10'}).items.length>0,true);
assert.equal(m.find('',{kind:'lab',time:'10'}).items.length,110);
assert.equal(m.find('',{kind:'target',time:'10'}).items.length,440);
for(const row of m.find('',{time:'10'}).items)assert(row.minutes>0&&row.minutes<=10);
const [a,b]=city.plans;
assert.equal(city.total(a),6);assert.equal(city.total(b),11);
assert.equal(city.front(a).join(','),city.front(b).join(','));
assert.equal(city.right(a).join(','),city.right(b).join(','));
assert.equal(city.front(a).join(','),'2,3,1');
assert.equal(tested,135);
console.log('PASS',m.rows.length,'entries,',codes.size,'Studio codes,',[...transitions.values()].reduce((n,x)=>n+x,0),'next steps,',tested,'week settings, bilingual search, private-code format and city puzzle.');
