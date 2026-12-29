'use strict';
// Independent motion, pressure, sampling, practice and projection checks for the distributed page.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.resolve(process.argv[2]||path.join(__dirname,'../edtech/learn/particles/Particle-lab.html')),'utf8');
{
const source=html.slice(html.indexOf('const Gas='),html.indexOf('const AirTasks='));
const G=vm.runInThisContext('(()=>{'+source+';return Gas})()');
const near=(x,y,e=1e-8)=>{if(!Number.isFinite(x)||Math.abs(x-y)>e*Math.max(1,Math.abs(y)))throw Error(x+' differs from '+y)};
let combos=0,frames=0,points=0,tests=0;
const all=G.choices;
for(const n of all.n)for(const v of all.v)for(const t of all.t)for(const m of all.m)for(const seed of all.seed){
 const s=G.config(n,v,t,m,seed),code=G.encode(s),b=G.prepare(s);
 assert.deepEqual(G.decode(code),s);assert.deepEqual(G.decode(code.toLowerCase()),s);
 const r=b.expected;
 near(b.side[0]*b.side[1]*b.side[2],v);
 const sum=[0,0,0];let J=0,E=0;
 for(const p of b.particles){
  assert(p.pos.every(z=>z>0&&z<1));E+=.5*m*(p.velocity[0]**2+p.velocity[1]**2+p.velocity[2]**2);
  J+=m*Math.abs(p.velocity[0]);
  for(let a=0;a<3;a++)sum[a]+=p.velocity[a]**2
 }
 for(const e of sum)near(e*m,n*t);
 near(2*E,3*n*t);near(r.energy*n,E);near(r.total,E);near(r.rms**2*m,3*t);near(r.pressure*v,n*t);near(r.density*v,n);near(r.pv,r.pressure*v);near(r.mass,m*n);combos++;
 for(const tick of [0,1,37,435,36000]){
  const obs=G.sample(b,tick);frames++;
  assert.equal(obs.points.length,n);assert.equal(obs.left+obs.right,obs.hits);assert(obs.hits<=obs.all);
  if(!tick){assert.equal(obs.observed,null);assert.equal(obs.hits,0);continue}
  let ximp=0,left=0,right=0;
  for(const p of obs.points){
   const start=b.particles[p.i];
   for(let a=0;a<3;a++){
    const L=b.side[a],u=start.pos[a]+start.velocity[a]*tick/(100*L),q=u-2*Math.floor(u/2);
    near(p.pos[a],(1-Math.abs(q-1))*L);
    near(p.velocity[a],start.velocity[a]*(q>=1?-1:1));
    assert(p.pos[a]>=0&&p.pos[a]<=L);assert.equal(p.hits[a],Math.abs(Math.floor(u)));
    points++
   }
   const h=p.hits[0],v0=start.velocity[0];
   ximp+=2*m*Math.abs(v0)*h;left+=Math.floor((h+Number(v0<0))/2);right+=Math.floor((h+Number(v0>=0))/2)
  }
  near(obs.impulse,ximp);near(obs.observed,ximp*100/(4*tick));assert.equal(obs.left,left);assert.equal(obs.right,right);
  // Removing the incomplete first and final traversals changes each count by less than one.
  assert(Math.abs(obs.observed-r.pressure)<=J/(2*tick/100)+1e-9);
  tests++
 }
 if(combos%131===1){
  for(const a of G.axes){const sweep=G.sweep(s,a);assert.deepEqual(sweep.map(x=>x.value),all[a]);
   for(const row of sweep)near(row.pressure,(a==='n'?row.value:n)*(a==='t'?row.value:t)/(a==='v'?row.value:v))}
  const ts=G.series(b,301);assert.equal(ts.at(-1)[0],3.01);assert(ts.every((x,i)=>!i||ts[i-1][2]<=x[2]));
 }
}
const starter=G.start(),cold=G.prepare(starter);
assert.deepEqual(cold,G.prepare(starter));
const exact=G.position({i:0,pos:[.5,.5,.5],velocity:[-5,3,-1]},[1,1,1],.5);
assert.deepEqual(exact.hits,[3,2,1]);assert.deepEqual(exact.pos,[0,0,0]);assert.deepEqual(exact.velocity,[5,3,1]);
for(const bad of ['AIR1-05-1-1-1-1','AIR1-4-1-1-01-1','AIR1-4-1-1-1-0','AIR1-4-1-1-1-2-A','AIR1-4-1-1-1-2&data=x','javascript:0',null,{},0,'1'.repeat(101)])assert.equal(G.decode(bad),null);
for(const x of [NaN,Infinity,35999.5,36001,-1,'1',null])assert.equal(G.sample(cold,x),null);
assert.equal(G.update(starter,{name:'extra'}),null);
assert.equal(G.csv([{s:{...starter,n:'=2'},ticks:1}]),null);
const data=G.csv([{s:starter,ticks:100,observed:'=0'}]);
assert.equal(data.trim().split('\r\n').length,2);assert(!data.includes('='));
assert.equal(G.csv([]),null);assert.equal(G.csv(Array(25).fill({s:starter,ticks:100})),null);
console.log('PASS',combos,'all physical setups,',frames,'frames,',points,'coordinates,',tests,'cumulative pressure readings, independent reflection, interval bound, energy, malformed codes and CSV reconstruction.');
}
{
const raw=html;
const code=raw.includes('const Chamber=')?raw.slice(raw.indexOf('const Gas='),raw.indexOf('const Chamber=')):raw;
const [G,A,P]=vm.runInThisContext('(()=>{'+code+';return [Gas,AirTasks,AirProgress]})()');
const expected=['more','same','more','same','same','more','same','more','more','same','more','less','more','same','less','same','same','same','more','same','same','more','more','less','less'];
let all=P.start(),count=0;
for(let i=0;i<25;i++)for(let f=0;f<4;f++){
 const s=A.make(i,f);assert(G.valid(s.a)&&G.valid(s.b));assert.deepEqual(A.parse(s.code),{i,form:f});
 assert.equal(s.correct,f%2?({more:'less',less:'more',same:'same'})[expected[i]]:expected[i],s.code);
 assert(Number.isFinite(s.x)&&Number.isFinite(s.y));
 for(let l=0;l<=1;l++){
  const x=A.caption(s,l);assert(x.diffs.length);assert.equal(x.reasons[s.best],x.why);
  assert.equal(new Set(x.reasons).size,2);assert.equal(x.options.filter(pair=>pair[0]===s.correct).length,1);
  for(const key of ['label','why','hint','extend','name','question'])assert(x[key].length>3&&!/undefined|NaN|<|>/.test(x[key]),s.code);
  count++
 }
 if(i===22){
  const a=G.experiment(s.a,s.ta),b=G.experiment(s.b,s.tb);
  assert.equal(a.hits,b.hits);assert.equal(Math.max(a.observed,b.observed)/Math.min(a.observed,b.observed),4)
 }
 if(i===23)assert(Math.abs(Math.max(s.x,s.y)/Math.min(s.x,s.y)-10)<1e-9);
 for(const [d,ticks] of [[s.a,s.ta],[s.b,s.tb]]){
  const B=G.prepare(d),v=G.sample(B,ticks);assert(Math.abs(v.observed-v.expected)<=A.bound(B,ticks))
 }
 const start=P.start(),first=P.mark(start,s.code,2),hint=P.mark(start,s.code,0),help=P.mark(hint,s.code,2);
 assert.equal(P.lookup(help,s.code),1);assert.equal(P.lookup(first,s.code),2);
 assert.equal(P.recommend(help,s.code).why,'retry');assert.notEqual(P.recommend(help,s.code).id,s.code);
 assert.equal(P.recommend(P.mark(first,A.code(i,(f+1)%4),2),s.code).why,'next');
 const second=P.mark(first,A.code(s.band*5+(i+1)%5),2);
 assert.equal(P.recommend(second,s.code).why,i<20?'up':'lab');
 all=P.mark(all,s.code,2);
 if(i<6)all=P.collect(all,s.a,s.ta)
}
assert.equal(all.marks.length,100);assert.equal(all.trials.length,24);
assert.deepEqual(P.parse(JSON.stringify(all)),all);assert.equal(P.collect(all,G.start(),200),all);
assert.equal(G.csv(P.observations(all)).trim().split('\n').length,25);
for(const bad of [{...all,tag:'name'},{...all,trials:[['AIR1-4-1-1-1-1',-1]]},{...all,trials:[['<bad />',1]]},{...all,current:'air-01-3'},{...all,marks:[['AIR-17-1',2],['AIR-17-1',1]]},{...all,marks:[['AIR-01-0',true]]},{...all,work:'bad'},[],null])assert.equal(P.parse(JSON.stringify(bad)),null);
for(const bad of ['air-2-0','AIR-00-0','AIR-25-4','AIR-26-1','AIR-03-3#tag','AIR-18-1.new',{},null])assert.equal(A.parse(bad),null);
console.log('PASS',count,'bilingual predictions and reasons, four variations of 25 trials, timing and error estimates, guided and independent advancement, private file limits and CSVs.');
}
{

const block=html.slice(html.indexOf('const Gas='),html.indexOf('const Chamber=')+html.slice(html.indexOf('const Chamber=')).indexOf('\n})();')+6);
const [G,C]=vm.runInThisContext('(()=>{'+block+';return [Gas,Chamber]})()');
let views=0,centers=0,corners=0,selection=0;
for(const volume of G.choices.v)for(const [width,height] of [[245,208],[320,190],[375,252],[620,322],[770,350],[1440,650]])for(let k=0;k<52;k++){
 const b=G.prepare(G.config(32,volume,16,2,1+k%9)),s=G.sample(b,(8459*k)%36000);
 const yaw=k*Math.PI/13,pitch=(k%7-3)*.4;
 const projection=C.project(b.side,width,height,yaw,pitch);
 const nodes=s.points.map(r=>({...projection.point(...r.pos),radius:5,i:r.i}));
 for(const v of [...projection.corners,...nodes]){
  assert(Number.isFinite(v.x)&&Number.isFinite(v.y)&&v.x>14.9&&v.y>17.9&&v.x<width-14.9&&v.y<height-17.9&&v.scale>0)
 }
 for(const v of nodes){assert.equal(C.pick(nodes,v.x,v.y),v.i);selection++}
 assert.equal(C.pick(nodes,-1,-1),null);
 if(volume<8){
  const next=G.prepare(G.config(32,volume+1,16,2,1+k%9));
  assert.equal(projection.fit,C.project(next.side,width,height,yaw,pitch).fit)
 }
 views++;centers+=nodes.length;corners+=projection.corners.length
}
console.log('PASS',views,'camera positions,',corners,'box corners,',centers,'projected particle centers and',selection,'picks. Scale remains fixed for a change in volume.');
}
