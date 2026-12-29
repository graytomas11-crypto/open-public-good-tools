'use strict';
// Repeat the model, practice and experimental checks with Node and the public HTML.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const text=fs.readFileSync(path.resolve(process.argv[2]||path.join(__dirname,'../edtech/learn/word-lab/Word-lab.html')),'utf8'),html=text;
{
const source=text.slice(text.indexOf('const WordModel='),text.indexOf('const WordLessons='));
const M=vm.runInThisContext('(()=>{'+source+';return WordModel})()');
function eq(a,b,msg='mismatch'){if(a!==b)throw Error(msg+' '+a+' vs '+b)}
function near(a,b){if(Math.abs(a-b)>1e-11||!Number.isFinite(a)||!Number.isFinite(b))throw Error('different weights '+a+' '+b)}
const sum=ar=>ar.reduce((x,y)=>x+y,0);
function pair(c,w,who){
 return w===1?[c[0]+c[2],c[1]+c[3]]:who===0?c.slice(0,2):who===1?c.slice(2):[0,0]
}
const decision=(p)=>sum(p)===0?'new':p[0]===p[1]?'tie':p[0]>p[1]?'left':'right';
let checks=0,boards=0,tests=0,paths=0;
const wins=[new Set(),new Set(),new Set(),new Set()];
for(let x=0;x<2401;x++){
 let n=x,c=[];
 for(let i=0;i<4;i++){c.push(n%7);n=Math.floor(n/7)}
 const d={...M.initial(),cells:c};
 eq(M.valid(d),sum(c)>0&&sum(c)<=16,'valid board');
 if(!M.valid(d))continue;
 for(let addition=0;addition<=24;addition++){
  const root=addition?Math.floor((addition-1)/6):0,e=addition?1+(addition-1)%6:0;
  if(e&&c[root]===0)continue;
  const all=c.slice();all[root]+=e;boards++;
  for(const once of [false,true])for(let w=1;w<=2;w++)for(let who=0;who<3;who++){
   const dt={...d,root,extra:e,actor:who,window:w,once,theme:M.themes[(x+root)%5].id};
   const k=M.encode(dt),back=M.decode(k);if(!back)throw Error(k);
   eq(k,M.encode(back));eq(back.cells.join('.'),c.join('.'));
   const expected=pair(once?c:all,w,who);
   for(const lang of [0,1]){
    const r=M.read(dt,lang);
    eq(r.counts.join('.'),expected.join('.'),k);
    eq(r.best,decision(expected));eq(r.total,sum(expected));
    eq(r.lines.filter(x=>x.include).length,r.total);
    eq(r.lines.length,sum(c)+e);
    for(const line of r.lines){
     eq(line.text.every(token=>/^\p{L}+$/u.test(token)),true);
     eq(line.text.slice(2-w,2).join(' ')===r.tail.join(' '),line.matches);
     if(line.copy){const s=r.lines[line.original-1];eq(s.copy,false);eq(s.text.join(' '),line.text.join(' '))}
    }
    if(r.total){
     near(r.p[0]+r.p[1],1);
     for(let i=0;i<r.total;i++)eq(M.sample(r,(i+.5)/r.total),+(i>=expected[0]));
     eq(M.sample(r,-1),null);eq(M.sample(r,1),null);eq(M.sample(r,NaN),null)
    }else{eq(M.sample(r,.1),null);eq(r.p,null)}
    checks++
   }
   if(once===false&&e===0)M.goals(dt).forEach((won,i)=>{if(won)wins[i].add(k)});
   if(!once&&e&&who===0)if(M.goals(dt)[2])wins[2].add(k)
  }
 }
 for(const sample of [[1,0,0,3],[3,4,3,1],[0,3,0,0],[1,0,0,0],[0,2,1,0]]){
  for(const w of [1,2]){
   const s=M.testScore({...d,window:w},sample),obs=[];
   for(let i=0;i<4;i++)for(let j=0;j<sample[i];j++){
    const a=pair(c,w,Math.floor(i/2));
    if(sum(a)>0)obs.push({hit:decision(a)===['left','right'][i%2],err:Math.pow((a[1-i%2]/sum(a)),2)})
   }
   eq(s.scored,obs.length);eq(s.correct,obs.filter(r=>r.hit).length);
   if(obs.length===sum(sample))near(s.mean,sum(obs.map(e=>e.err))/obs.length);else eq(s.mean,null);
   tests++
  }
 }
}
assert(wins.every(s=>s.size>0));
const answerPositions=new Set();
for(const theme of M.themes)for(let step=0;step<15;step++)for(let form=0;form<4;form++){
 const s=M.lesson(theme.id,step,form);
 assert.deepEqual(M.parse(s.code),{theme:theme.id,step,form});
 eq(M.valid(s.d),true);eq(s.options.length,3);eq(new Set(s.options).size,3);
 assert(s.options.includes(s.correct));answerPositions.add(s.options.indexOf(s.correct));
 const d=s.d.cells.slice();d[s.d.root]+=s.d.extra;
 const p1=pair(d,1,0),p2=pair(d,2,s.d.actor),pick=decision(p1);
 let expected=pick;
 if(s.task==='count'||s.task==='fraction')expected=String(p1[s.focus]);
 else if(s.task==='possible')expected=p1[0]*p1[1]?'either':'onlyMax';
 else if(s.task==='context'||s.task==='unknown')expected=decision(p2);
 else if(s.task==='switch')expected=decision(p2)===pick?'same':'change';
 else if(s.task==='copies'){eq(new Set(s.result.lines.filter(r=>r.copy).map(r=>r.original)).size,1);expected='one'}
 else if(s.task==='unique'){expected=decision(pair(s.d.cells,1,0));assert.notEqual(expected,pick)}
 else if(s.task==='fact'){expected='unknown';eq(p2[s.target],0)}
 else if(s.task==='compare'){assert(!s.short.ties&&!s.long.ties);expected=s.short.correct>s.long.correct?'short':s.short.correct<s.long.correct?'long':'same'}
 else if(s.task==='loss'){const ix=s.held.findIndex(Number);eq(sum(s.held),1);eq(ix<2,true);expected=String(p2[1-ix]**2)}
 else if(s.task==='transfer')expected=s.short.mean>s.long.mean?'long':s.short.mean<s.long.mean?'short':'same';
 eq(s.correct,expected,s.task);paths++;
}
eq(answerPositions.size,3);
for(const bad of [null,[],{},42,NaN,'','\u0000','A'.repeat(1000),'WORDS-R-00-0','WORDS-Z-13-0','WORDS-R-16-1','WORDS-R-11-4','WC1-R-0000-00010','WC1-R-6666-00010','WC1-R-2004-13020','WC1-R-2004-10010','WC1-R-2004-00012','WC1-R-2004-00030','WC1-R-2004-00010?<x>','https://example.org/']){
 eq(M.parse(bad),null);eq(M.decode(bad),null)
}
assert.equal(M.valid({...M.initial(),cells:Array(4)}),false);
eq(M.change(M.initial(),{cells:[0,0,0,0]}),null);
assert.equal(M.testScore(M.initial(),[0,0,0,0]),null);
console.log('PASS',boards,'training boards,',checks,'context/language/count checks,',tests,'held-out tests,',paths,'guided versions, four reachable free-build goals and malformed inputs.');
}
{
const src=html.slice(html.indexOf('const WordModel='),html.indexOf('const WordArt='));
const {M,L,T}=vm.runInThisContext('(()=>{'+src+';return {M:WordModel,L:WordLessons,T:WordTrail}})()');
let n=0,m=0,every=T.start();
for(const t of M.themes)for(let i=0;i<15;i++)for(let f=0;f<4;f++){
 const s=M.lesson(t.id,i,f);
 const k=s.code;
 every=T.mark(every,k,true);
 const open=T.start();
 assert.equal(T.lookup(open,k),-1);
 let guided=T.mark(open,k,false),assist=T.mark(guided,k,true),fresh=T.mark(open,k,true);
 assert.equal(T.lookup(guided,k),0);
 assert.equal(T.lookup(assist,k),1);
 assert.equal(T.lookup(T.mark(assist,k,true),k),1);
 assert.equal(T.lookup(fresh,k),2);
 const a=T.suggest(assist,k);assert.equal(a.why,'practice');assert.notEqual(a.key,k);assert.equal(M.parse(a.key).step,i);
 const b=T.suggest(fresh,k);assert.equal(b.own,1);
 const same=T.mark(fresh,M.key(t.id,i,(f+1)%4),true);
 assert.equal(T.suggest(same,k).own,1);
 const extra=M.key(t.id,3*s.level+(i+1)%3,0);
 const next=T.suggest(T.mark(same,extra,true),k);
 assert.equal(next.own,2);
 if(i>=12){assert.equal(next.why,'build');assert.equal(next.key,null)}
 else{assert.equal(next.why,'stretch');assert.equal(M.parse(next.key).step,3*(s.level+1))}
 for(const l of [0,1]){
  const x=L.describe(s,l);
  for(const key of ['title','question','hint','example','explain','follow'])assert(x[key]?.trim().length>5,k+' '+key);
  assert(!/undefined|NaN|\[object/.test(JSON.stringify(x)));assert.equal(x.choices.length,3);
  assert.equal(new Set(x.choices.map(z=>z.text)).size,3);
  assert(x.choices.some(z=>z.id===s.correct));m++
 }
 assert.deepEqual(T.parse(JSON.stringify(assist)),assist);n++
}
assert.equal(every.marks.length,300);
const enc=JSON.stringify(every);assert.deepEqual(T.parse(enc),every);
for(const bad of [false,null,[],{},'','[1]','{}',enc+'!',enc.replace('WORDS','GRADE'),JSON.stringify({...every,learner:'name'}),JSON.stringify({...every,marks:[['WORDS-R-01-0',1],['WORDS-R-01-0',1]]}),enc.replace(',2]',',42]'),enc.replace(',2]',',"2"]'),enc.replace('WORDS-R-01-0','other'),' '.repeat(17000)+enc])assert.equal(T.parse(bad),null);
console.log('PASS',n,'practice trajectories, first response, help, retry, separate skill evidence and beyond-level prompts,',m,'complete question versions and strict progress-file round trips.');
}
{
const sample=html.substring(html.indexOf('const WordModel='),html.indexOf('const WordBench=')+html.substring(html.indexOf('const WordBench=')).indexOf('\n})();')+6);
const [M,B]=vm.runInThisContext(sample+'\n;[WordModel,WordBench]');
const d=M.initial(),start=B.start(),f=structuredClone(start);
assert.equal(B.compare(d,start).b,null);assert.equal(B.compare(d,start).switchWin,false);
assert.equal(B.compare(d,[[2,0,0,2],[0,2,2,0]]).switchWin,true);assert.equal(B.compare(d,[[2,0,0,2],[2,0,0,2]]).switchWin,false);
for(const q of [[0,0,1],[1,3,1],[0,0,-1]])assert(B.change(start,...q));
for(const q of [[0,2,-1],[1,0,0],[0,4,1],[1,'2',-1],[2,2,1]])assert.equal(B.change(start,...q),null);
assert.deepEqual(start,f);
let seen=0,mixed=0,missing=0,tie=0,checked=0;
const cols=[[2,0,0,4],[1,1,0,0],[4,0,4,0],[0,3,2,1],[2,2,2,2],[1,1,2,3],[3,2,4,1],[0,0,0,1]];
for(let j=0;j<cols.length;j++){
 const model={...d,cells:cols[j],root:cols[j].findIndex(Boolean),extra:2,once:j%2===0};
 function verify(held,result,names){
  const cells=model.cells.slice();if(!model.once)cells[model.root]+=model.extra;
  let count=0,matches=0,total=0,ties=0,penalty=0;
  held.forEach((n,k)=>{
   let a=names?cells[k-k%2]:cells[0]+cells[2],b=names?cells[k-k%2+1]:cells[1]+cells[3];
   total+=n;if(a+b===0)return;
   count+=n;
   if(a===b)ties+=n;else if((a<b)===(k%2===1))matches+=n;
   penalty+=n*(k%2?a*a:b*b)/((a+b)**2)
  });
  assert.equal(result.total,total);assert.equal(result.scored,count);assert.equal(result.ties,ties);assert.equal(result.correct,matches);
  if(count!==total){assert.equal(result.mean,null);missing++;return null}
  assert(Math.abs(result.mean-penalty/count)<1e-12);return penalty/count
 }
 for(let i=0;i<9**4;i++){
  const set=Array.from({length:4},(_,k)=>Math.floor(i/9**k)%9);
  const pair=[set,set.slice().reverse()],raw=B.encode(model,pair);
  assert.deepEqual(B.decode(raw),{d:model,sets:pair});
  assert.deepEqual(B.decode(raw.toLowerCase()),B.decode(raw));
  const out=B.score(model,set);seen++;
  if(!i){assert.equal(out,null);continue}
  const x=verify(set,out.short,false),y=verify(set,out.long,true);
  const who=y===null?'unknown':Math.abs(x-y)<1e-12?'tie':x<y?'short':'long';
  assert.equal(out.win,who);if(who==='tie')tie++;
  if(who!=='unknown'&&((out.long.correct>out.short.correct&&who==='short')||(out.short.correct>out.long.correct&&who==='long')))mixed++;
  checked+=2
 }
}
assert(tie&&mixed&&missing);
for(const bad of ['WC1-R-2004-00010-T2002-0009','WC1-R-2004-00010-T200x-0000','WC1-R-0000-00010-T0000-0000','WC1-R-2004-00010-T002-0000','WC1-R-2004-00010-T0112-0000#mine',false,{},'javascript:invalid','',null])assert.equal(B.decode(bad),null);
console.log('PASS',seen,'held-out sets across eight models,',checked,'direct re-calculations,',mixed,'accuracy/error disagreements,',missing,'missing estimates and',tie,'ties. Original counts and strict clean codes intact.');
}
