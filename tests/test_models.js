'use strict';
// Test the code that ships inside each HTML file. No second implementation is imported.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

function model(file, id, name) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'tools', file+'.html'), 'utf8');
  const match = html.match(new RegExp('<script id="'+id+'-model">([\\s\\S]*?)</script>'));
  assert.ok(match, file+' needs an inline model script');
  return vm.runInNewContext(match[1]+'\n'+name, {}, {timeout:2000, filename:file});
}
const Reading = model('plain-language-translator','plain','Reading');
const Lessons = model('interactive-lesson-builder','lesson','Lessons');
const Lab = model('stem-concept-visualizer','stem','Lab');
const Budget = model('grant-budget-planner','budget','Budget');
const array = value => JSON.parse(JSON.stringify(value));
const near = (actual,expected,epsilon=1e-8) => assert.ok(Math.abs(actual-expected) <= epsilon,
  'expected '+expected+', got '+actual);
let passed = 0;
function check(label,run) {
  try {
    run();
    passed++;
  } catch (err) {
    console.error('FAIL '+label);
    throw err;
  }
}

check('empty text, punctuation and unsupported script',() => {
  for (const text of ['', ' … ? ! ', ' \n\t']) {
    const data = Reading.analyze(text);
    assert.equal(data.grade,null);
    assert.equal(data.seconds,0);
    assert.equal(data.count,0);
    assert.equal(data.sentences,0);
  }
  assert.equal(Reading.analyze('你好，朋友。').grade,null);
});
check('Flesch–Kincaid formula and speech units',() => {
  const r = Reading.analyze('The city sent a letter. It was sent by mail.');
  assert.equal(r.count,10);
  assert.equal(r.sentences,2);
  assert.equal(r.syllables,12);
  assert.equal(r.seconds,3);
  near(r.grade,.39*5 + 11.8*1.2 - 15.59);
  assert.equal(Reading.gradeText(r.grade),'Below 1');
  assert.equal(Reading.timeText(60),'1 min');
  assert.equal(Reading.timeText(61),'1 min 1 sec');
  assert.equal(Reading.analyze('word '.repeat(201)).seconds,61);
});
check('sentence boundaries include new lines, decimals and titles',() => {
  const r = Reading.analyze('Dr. Lee paid $1.25 today!\nDo we owe more? No.');
  assert.equal(r.sentences,3);
  assert.equal(r.count,10);
  assert.equal(Reading.analyze("Don't wait\nApply today").sentences,2);
});
check('syllable threshold is strictly above three',() => {
  const r = Reading.analyze('submitted application responsibility city education community.');
  assert.deepEqual(array(r.complex.map(p=>r.text.slice(p.start,p.end))),
    ['application','responsibility','education','community']);
  assert.equal(Reading.syllables('submitted'),3);
});
check('passive patterns, overlapping marks and negatives',() => {
  const r = Reading.analyze('Forms must be submitted. They were carefully reviewed. A notice was sent.');
  assert.deepEqual(array(r.passive.map(p=>r.text.slice(p.start,p.end))),
    ['must be submitted','were carefully reviewed','was sent']);
  const nested = Reading.analyze('The fund was administered by staff.');
  assert.equal(nested.passive.length,1);
  assert.equal(nested.complex.length,1);
  assert.equal(Reading.analyze('Staff reviewed the form. We need help.').passive.length,0);
});
check('lesson starter works and editable drafts round-trip',() => {
  const sample = Lessons.sample();
  assert.equal(Lessons.problems(sample).length,0);
  assert.deepEqual(array(Lessons.readProject(Lessons.project(sample))),array(sample));
  const blank = {title:'',questions:[Lessons.blank()]};
  assert.ok(Lessons.problems(blank).length>=4);
  assert.throws(()=>Lessons.studentCopy(blank));
  assert.deepEqual(array(Lessons.readProject(Lessons.project(blank))),array(blank));
});
check('duplicate options and blank accepted answers block student files',() => {
  const data = Lessons.sample();
  data.questions[0].choices[1] = ' FREEZING ';
  data.questions[1].answers = ' \n  \n';
  assert.deepEqual(array(Lessons.problems(data).map(x=>x.id)), ['choice-1','answers']);
  assert.throws(()=>Lessons.studentCopy(data));
});
check('student payload omits unused teacher data and safely encodes markup',() => {
  const data = Lessons.sample();
  data.title = 'Clouds </title> & <notes>';
  data.questions[0].prompt = '</script><p>Read this as text.</p>\u2028';
  data.questions[0].answers = 'draft answer';
  data.questions[1].choices = ['draft choice','other'];
  const payload = Lessons.studentCopy(data);
  const encoded = Lessons.safeJSON(payload);
  assert.doesNotMatch(encoded,/[<>&\u2028\u2029]|draft answer|draft choice/);
  assert.deepEqual(JSON.parse(encoded),array(payload));
  assert.equal(payload.questions[1].answers.length,2);
});
check('malformed or mismatched lesson files are rejected',() => {
  const changed = Lessons.sample();
  changed.questions[0].correct = 20;
  for (const input of ['{}','not json',Lessons.project(changed),Budget.project(Budget.sample())]) {
    assert.throws(()=>Lessons.readProject(input));
  }
});
check('bridge arch roots, vertex and area',() => {
  const f = Lab.polynomial({model:'roots',direction:-1,steepness:.5,root1:-2,root2:4,left:-2,right:4});
  assert.deepEqual(array(f.roots),[-2,4]);
  assert.deepEqual(array(f.vertex),{x:1,y:4.5});
  near(f.total,18); near(f.signed,18); near(f.y(1),4.5);
});
check('line crossing zero and reversed endpoints',() => {
  for (const [left,right] of [[-2,2],[2,-2]]) {
    const f = Lab.polynomial({model:'linear',slope:1,intercept:0,left,right});
    near(f.signed,0);
    near(f.total,4);
    assert.equal(f.vertex,null);
  }
  const f = Lab.polynomial({model:'linear',slope:2,intercept:1,left:1,right:3});
  near(f.y(3)-f.y(1),4);
});
check('constant and zero lines, double and missing roots, zero-width area',() => {
  const line = Lab.polynomial({model:'linear',slope:0,intercept:-2,left:0,right:3});
  assert.equal(line.roots.length,0);
  assert.equal(line.allRoots,false);
  near(line.signed,-6); near(line.total,6);
  assert.ok(Lab.polynomial({model:'linear',slope:0,intercept:0,left:-8,right:8}).allRoots);
  const p = {model:'vertex',direction:1,steepness:.5,vx:2,vy:0,left:3,right:3};
  const touch = Lab.polynomial(p);
  assert.deepEqual(array(touch.roots),[2]);
  near(touch.total,0);
  assert.equal(Lab.polynomial({...p,vy:1}).roots.length,0);
});
check('quadratic areas match an independent midpoint sum across 150 settings',() => {
  for (let i=0;i<150;i++) {
    const p = {model:'vertex',direction:i%2?-1:1,steepness:(i%8+1)/4,vx:i%13-6,vy:i%25-12,
      left:-8+i%5,right:8-i%6};
    const f=Lab.polynomial(p);
    for (const r of f.roots) near(f.y(r),0);
    const step=(p.right-p.left)/4096;
    let estimate=0;
    for(let j=0;j<4096;j++) {
      const x=p.left+(j+.5)*step;
      estimate+=Math.abs(p.direction*p.steepness*(x-p.vx)**2+p.vy)*step;
    }
    near(f.total,estimate,.0003);
    assert.ok(f.total+1e-9>=Math.abs(f.signed));
  }
});
check('compound, simple and zero growth including year 0',() => {
  const p={initial:1000,rate:5,periods:1,years:10};
  const g = Lab.growth(p);
  near(g.final.linear,1500); near(g.final.compound,1628.894626777442);
  assert.equal(g.rows.length,11); near(g.rows[0].compound,1000);
  near(g.rows[1].gap,0);
  near(Lab.growth({...p,years:1,periods:12,rate:12}).final.compound,1126.82503013197);
  near(Lab.growth({...p,rate:0,years:30}).final.gap,0);
});
check('ball path, units and gravity ordering',() => {
  const values=[9.81,3.71,1.62].map(gravity=>Lab.ball({speed:10,angle:45,gravity}));
  near(values[0].range,100/9.81);
  near(values[0].duration,1.4416040391163047);
  near(values[2].duration,8.729713347982);
  for (const f of values) {
    near(f.at(0).y,0); near(f.at(1).y,0);
    near(f.at(.5).y,f.height); near(f.at(1).x,f.range);
    near(f.at(.25).y,f.at(.75).y);
  }
  assert.ok(values[2].height>values[1].height && values[1].height>values[0].height);
  near(Lab.ball({speed:25,angle:90,gravity:9.81}).range,0);
});
check('reading club budget and indirect eligibility',() => {
  const data=Budget.sample();
  let result=Budget.compute(data);
  assert.ok(result.valid);
  assert.equal(result.direct,50000n); assert.equal(result.indirect,5000n);
  assert.equal(result.total,55000n); assert.equal(result.remaining,5000n);
  data.items[1].base=false; data.limit='525.25';
  result=Budget.compute(data);
  assert.equal(result.direct,50000n); assert.equal(result.base,38000n);
  assert.equal(result.total,53800n); assert.equal(result.remaining,-1275n);
  assert.match(result.warnings[0],/12\.75/);
  assert.equal(result.buckets.reduce((v,b)=>v+b.cents,0n),result.total);
});
check('decimal money, fractional units and half-cent rounding',() => {
  const data = {project:'Sample',limit:'',rate:'50%',items:[Budget.line('Other','Half item','.5','0.01')]};
  let result=Budget.compute(data);
  assert.equal(result.direct,1n); assert.equal(result.indirect,1n);
  assert.equal(result.total,2n); assert.equal(result.remaining,null);
  data.items[0].quantity = '1.025'; data.items[0].cost = '$1,234.56';
  result=Budget.compute(data);
  assert.equal(result.direct,126542n);
  assert.equal(Budget.fixed('0.10',2),10n);
  assert.equal(Budget.decimal(1n),'0.01');
});
check('invalid amounts and empty budgets block final output',() => {
  for (const value of ['','-2','5.555','1,2','+20','1e5','7x','Infinity','NaN','0x01','1 000','99999999999999.99']) {
    const data=Budget.sample();
    data.items[0].cost=value;
    const result=Budget.compute(data);
    assert.equal(result.valid,false,value);
    assert.throws(()=>Budget.csv(result));
  }
  for(const edit of [{rate:'100.1'},{rate:''},{limit:'-9'},{limit:'0'},{items:[]},{project:'  '}]){
    assert.equal(Budget.compute({...Budget.sample(),...edit}).valid,false);
  }
});
check('decimal separators need a digit, including when currency or percent symbols are present',() => {
  for (const price of ['.', '$.', ' $ . ']) {
    const data = Budget.sample();
    data.items[0].cost = price;
    const result = Budget.compute(data);
    assert.equal(result.valid,false,'price '+price);
    assert.ok(result.errors.some(x => x.id === 'cost-0'));
    assert.throws(() => Budget.csv(result));
  }
  for (const rate of ['.', '.%', ' . % ']) {
    const result = Budget.compute({...Budget.sample(),rate});
    assert.equal(result.valid,false,'rate '+rate);
    assert.ok(result.errors.some(x => x.id === 'rate'));
    assert.throws(() => Budget.csv(result));
  }
  assert.equal(Budget.fixed('$.50',2,'money'),50n);
  assert.equal(Budget.fixed('.5%',2,'rate'),50n);
  assert.equal(Budget.fixed('0.',2,'rate'),0n);
  assert.equal(Budget.fixed('0',2,'money'),0n);
});
check('warnings for duplicates, admin and an empty base',() => {
  const data=Budget.sample();
  data.items.push({...data.items[0],category:'Admin Overhead'});
  for(const item of data.items) item.base=false;
  const result=Budget.compute(data);
  assert.equal(result.indirect,0n);
  assert.match(result.warnings.join(' '),/duplicate/);
  assert.match(result.warnings.join(' '),/double counting/);
  assert.match(result.warnings.join(' '),/No costs/);
});
check('CSV text, escaping and line breaks',() => {
  const data=Budget.sample();
  data.project='  =Test';
  data.items[1].description='Books, paper and "ink"';
  const csv=Budget.csv(Budget.compute(data));
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv,/"'=Test"/);
  assert.ok(csv.includes('"Books, paper and ""ink"""'));
  assert.ok(csv.includes('"550.00"'));
  assert.ok(csv.endsWith('\r\n'));
});
check('budget drafts round-trip and reject lesson files',() => {
  const data=Budget.sample();
  data.items[0].cost='';
  assert.deepEqual(array(Budget.readProject(Budget.project(data))),array(data));
  data.items[0].category='Unknown';
  assert.throws(()=>Budget.readProject(Budget.project(data)));
  assert.throws(()=>Budget.readProject(Lessons.project(Lessons.sample())));
});
console.log('PASS '+passed+' model checks against the four inline implementations.');
