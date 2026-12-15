'use strict';
// Exercise the same inline code that runs in each downloaded tool. No build or npm install.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
function scripts(file, ids, select) {
  const html = fs.readFileSync(path.join(__dirname,'..','tools',file+'.html'),'utf8');
  const code = ids.map(id=>{
    const found = html.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'));
    assert.ok(found,'Missing '+id);
    return found[1];
  }).join('\n');
  return vm.runInNewContext(code+'\n'+select, {}, {timeout:2000,filename:file});
}
const plain = data => JSON.parse(JSON.stringify(data));
let count=0;
function test(name, fn) {
  try {fn();count++;} catch(e) {console.error('FAIL '+name);throw e;}
}

const {Lessons,Sheets} = scripts('worksheet-builder',['lesson-model','sheet-model'],'({Lessons,Sheets})');
test('the quiz builder and worksheet reader share a file format',()=>{
  const Original = scripts('interactive-lesson-builder',['lesson-model'],'Lessons');
  const lesson = Original.sample();
  lesson.title = 'Clouds & rain';
  lesson.questions[1].answers = 'Water\nH₂O';
  const sheet = Sheets.readProject(Original.project(lesson));
  assert.equal(sheet.title,lesson.title);
  assert.equal(sheet.questions.length,3);
  assert.equal(Sheets.copy(sheet,true).questions[1].solution,'Water / H₂O');
  assert.equal(Sheets.copy(sheet,true).questions[0].solution,'B. Evaporation');
  assert.deepEqual(plain(Lessons.sample()),plain(Original.sample()));
});
test('student copy drops notes, unused answers and hidden questions',()=>{
  const sheet = Sheets.sample();
  sheet.questions[0].explanation = 'PRIVATE NOTE';
  sheet.questions[0].answers = 'UNUSED';
  sheet.questions[1].answers = 'SECRET ANSWER';
  sheet.questions[1].hint = 'OPTIONAL CLUE';
  sheet.questions[2].prompt = 'EXCLUDED';
  sheet.questions[2].include = false;
  const student = JSON.stringify(Sheets.copy(sheet,false));
  assert.doesNotMatch(student,/PRIVATE|UNUSED|SECRET|OPTIONAL|EXCLUDED|correct|explanation|solution/);
  sheet.hints = true;
  assert.match(JSON.stringify(Sheets.copy(sheet,false)),/OPTIONAL CLUE/);
  const key = JSON.stringify(Sheets.copy(sheet,true));
  assert.match(key,/PRIVATE NOTE/);
  assert.match(key,/SECRET ANSWER/);
  assert.doesNotMatch(key,/UNUSED|EXCLUDED/);
});
test('draft round trips preserve ticket settings and allow unfinished questions',()=>{
  for (const doc of [Sheets.fresh(),Sheets.ticket(),Sheets.sample()]) {
    assert.deepEqual(plain(Sheets.readProject(Sheets.project(doc))),plain(doc));
  }
  const doc = Sheets.ticket();
  assert.equal(Sheets.copy(doc,true).double,false);
  assert.equal(Sheets.copy(doc,false).double,true);
  assert.match(Sheets.copy(doc,true).questions[0].solution,/Open response/);
  doc.questions.forEach(q=>{q.include=false;});
  assert.throws(()=>Sheets.copy(doc,false));
});
test('incomplete and duplicate choices are caught only on included questions',()=>{
  const sheet = Sheets.sample();
  sheet.questions[0].choices[1]='  FreeZing ';
  assert.throws(()=>Sheets.copy(sheet,true));
  sheet.questions[0].include=false;
  assert.equal(Sheets.copy(sheet,false).questions.length,2);
  assert.throws(()=>Sheets.copy(Sheets.fresh(),false));
});
test('untrusted or out-of-range worksheet files are rejected',()=>{
  for (const change of [{mode:'unknown'},{title:'x\n'},{questions:[]},{double:1},{large:null}]){
    assert.throws(()=>Sheets.readProject(Sheets.project({...Sheets.sample(),...change})));
  }
  for (const change of [{correct:7},{type:'missing'},{lines:11},{lines:-1},{include:'true'},{lines:1.5}]) {
    const doc = Sheets.sample();
    Object.assign(doc.questions[0],change);
    assert.throws(()=>Sheets.readProject(Sheets.project(doc)));
  }
  const doc = Sheets.fresh();
  doc.questions = Array.from({length:250},Sheets.blank);
  assert.equal(Sheets.readProject(Sheets.project(doc)).questions.length,250);
  doc.questions.push(Sheets.blank());
  assert.throws(()=>Sheets.readProject(Sheets.project(doc)));
});

console.log('PASS '+count+' worksheet, notice and survey checks.');
