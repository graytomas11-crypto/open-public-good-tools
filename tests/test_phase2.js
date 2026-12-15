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

const Notices = scripts('bilingual-notice-builder',['bilingual-model'],'Notices');
const compare=(x,y,left='en-US',right='es')=>plain(Notices.compare({a:x,b:y},left,right)).map(i=>i.label);
test('all language choices resolve, including RTL and custom tags',()=>{
  for(const [code] of Notices.languages) assert.ok(Notices.language(Notices.side(code)),code);
  for (const code of ['he','ar','fa','ur','ps']) assert.equal(Notices.language(Notices.side(code)).dir,'rtl');
  assert.equal(Notices.language({...Notices.side('ar'),direction:'ltr'}).dir,'ltr');
  assert.equal(Notices.language({...Notices.side('custom'),custom:'fr-ca'}).tag,'fr-CA');
  assert.equal(Notices.language({...Notices.side('custom'),custom:'not a tag'}),null);
});
test('the bilingual example has no mismatched recognized details',()=>{
  const sample = Notices.sample();
  assert.deepEqual(plain(Notices.problems(sample)),[]);
  for(const row of sample.blocks) assert.deepEqual(compare(row.a,row.b),[]);
  assert.ok(Notices.problems(Notices.fresh()).length>=4);
  sample.b=sample.a;
  assert.ok(Notices.problems(sample).some(x=>x.id==='lang-b'));
});
test('align blank-line-separated paragraphs without dropping an extra paragraph',()=>{
  assert.deepEqual(plain(Notices.split('One.\r\nStill here.\r\n  \r\nTwo.','Uno.')),
    [{a:'One.\r\nStill here.',b:'Uno.'},{a:'Two.',b:''}]);
});
test('calendar dates, invalid dates, numeric dates and duplicate dates',()=>{
  assert.deepEqual(compare('March 18, 2027','18 de marzo de 2027'),[]);
  assert.deepEqual(compare('03/04/2027','04/03/2027'),[]);
  assert.deepEqual(compare('03/04/2027','03/04/2027'),['Dates']);
  assert.deepEqual(compare('2028-02-29','29 février 2028','en-US','fr'),[]);
  assert.deepEqual(compare('April 7','7 de abril'),[]);
  assert.deepEqual(compare('Oct 8 and Oct 8','8 de octubre'),['Dates']);
  assert.deepEqual(compare('March 18, 2027','18 de abril de 2027'),['Dates']);
  assert.deepEqual(compare('Feb 29, 2027','29 de febrero de 2027'),['Dates']);
  assert.deepEqual(compare('2027-12-27','27 de dezembro de 2027','en-US','pt'),[]);
  assert.deepEqual(compare('Dec 25, 2027','25/12/2027'),[]);
});
test('12-hour, 24-hour and localized digits',()=>{
  assert.deepEqual(compare('12:00 AM, 12 p.m. and 6:30 pm','00:00, 12:00, 18:30'),[]);
  assert.deepEqual(compare('9 a.m.','9 p.m.'),['Times']);
  assert.deepEqual(compare('14:30','$7 at ١٤:٣٠','en-US','ar'),['Fees']);
  assert.deepEqual(compare('At 6:35 pm','a las 18:35'),[]);
});
test('currency, phone, email and web differences stay separate',()=>{
  assert.deepEqual(compare('$1,250.50 and $5.00','$1.250,50 y $5,00'),[]);
  assert.deepEqual(compare('Fee $5','Tarifa $15'),['Fees']);
  assert.deepEqual(compare('EUR 20','20 €'),[]);
  assert.deepEqual(compare('Cost £12','Cost $12'),['Fees']);
  assert.deepEqual(compare('Call (202) 555-0142','Llame al 202.555.0142'),[]);
  assert.deepEqual(compare('Call 202-555-0142','Llame al 202 555 0131'),['Phone numbers']);
  assert.deepEqual(compare('a@example.org','b@example.org'),['Email addresses']);
  assert.deepEqual(compare('https://example.org/a','https://example.org/b'),['Web addresses']);
  assert.deepEqual(compare('Room 42','Sala 24'),['Other numbers']);
  assert.deepEqual(compare('Pay $35 on May 2. Call (202) 555-0142.','Pague $38 el 2 de junio. Llame al 202-555-0143.'),
    ['Dates','Fees','Phone numbers']);
});
test('reordered amounts and times require review even when both versions contain the same numbers',()=>{
  const changed=Notices.compare({a:'Adults $10, children $5','b':'Adultos $5, niños $10'},'en-US','es');
  assert.equal(changed[0].label,'Fees');
  assert.equal(changed[0].reordered,true);
  assert.deepEqual(compare('12:00 AM, 12 p.m. and 6:30 pm','18:30, 00:00, 12:00'),['Times']);
  assert.equal(Notices.compare({a:'$5 and $8',b:'$8 y $6'},'en-US','es')[0].reordered,false);
});
test('notice drafts preserve language and paragraph settings and reject unrelated files',()=>{
  const sample=Notices.sample();
  sample.b={code:'custom',custom:'ar-EG',direction:'rtl'};
  sample.blocks[1].b='حقيبة';sample.layout='versions';
  assert.deepEqual(plain(Notices.readProject(Notices.project(sample))),plain(sample));
  for(const patch of [{blocks:[]},{blocks:[{a:44,b:false}]},{layout:'other'},{large:1},{b:{code:'custom',custom:'',direction:'sideways'}}]){
    assert.throws(()=>Notices.readProject(Notices.project({...sample,...patch})));
  }
  assert.throws(()=>Notices.readProject(Sheets.project(Sheets.fresh())));
});

const Survey=scripts('community-survey-analyzer',['survey-model'],'Survey');
const defaults={question:1,group:0,minimum:5,answers:'Evenings\nWeekends\nMornings',groups:'Central\nWest\nPark',title:'Library hours'};
const summarize=(text,overrides={})=>Survey.analyze(Survey.parse(text),{...defaults,...overrides});
test('the library example only releases two distributions with correct denominators',()=>{
  const report=summarize(Survey.sample());
  assert.ok(report.ok && report.withheld && !report.skipped);
  assert.deepEqual(plain(report.sections.map(s=>[s.name,s.total,...s.rows.map(r=>r.pct)])),[
    ['Central',25,'48.0','32.0','20.0'],['West',25,'24.0','44.0','32.0']
  ]);
  const csv=Survey.csv(report);
  assert.equal(csv.charCodeAt(0),0xfeff);
  assert.equal(csv.trim().split('\r\n').length,7);
  assert.doesNotMatch(csv+JSON.stringify(report),/Park|Branch|Preferred time|Would visit|"58"/);
  assert.match(csv,/"Central","Evenings","12","25","48.0","5"/);
});
test('UTF-8 text, quoted separators, escaped quotes, newlines, CRLF and tabs work',()=>{
  const t=Survey.parse('\uFEFF\r\n"Choice, ""please""";Area\r\n"Friday;\nAfternoon";México\r\n"SATURDAY";"日本"');
  assert.equal(t.separator,';');
  assert.equal(t.columns[0].label,'Choice, "please"');
  assert.deepEqual(plain(t.columns[0].codes),['friday; afternoon','saturday']);
  assert.deepEqual(plain(t.columns[1].codes),['méxico','日本']);
  assert.equal(Survey.parse('A\tB\rSí\tX\rNo\tY').separator,'\t');
  assert.equal(Survey.suggest(Survey.parse('A\nSí\nNo').columns[0]),'si');
  assert.equal(Survey.suggest(Survey.parse('A\nx\n"y"').columns[0]),'');
  assert.equal(Survey.parse('A;B\nx;', ';').columns[1].codes[0],'');
});
test('malformed, ambiguous and oversized tables fail before analysis',()=>{
  for (const bad of ['',null,'Question\n','Q,q\nX,Y','Q,\nX,Y','Q,G\nX','Q,G\nX,Y,Z','Q\n"X','Q\nX"Y','Q\n"X"Y',
    'Q\nA\0B','Q\n'+'x'.repeat(20001),'Q\n'+'Y\n'.repeat(50001),'Q,'.repeat(100)+'A\nX','Q\n'+'X'.repeat(5000000)]) {
    assert.throws(()=>Survey.parse(bad));
  }
  assert.throws(()=>Survey.parse('A,B\nX,Y','|'));
});
test('excluded fields are unavailable and their original names and values are discarded',()=>{
  const input='Email,Student_ID,First Name,Notes,Question\nprivate@example.org,123456,SECRET,"field\nnote",Yes';
  const table=Survey.parse(input);
  assert.deepEqual(plain(table.columns.map(col=>col.blocked)),[true,true,true,true,false]);
  assert.doesNotMatch(JSON.stringify(table),/private@|Email|Student|First Name|SECRET|123456|note/);
  assert.throws(()=>Survey.parse('Email,Phone,Address\nA,B,C'),/No suitable/);
  assert.equal(Survey.analyze(table,defaults).id,'question');
  assert.equal(Survey.analyze(table,{...defaults,question:4}).id,'group');
  assert.equal(summarize(Survey.sample(),{group:1}).id,'group');
});
test('every data code needs a public label and no unmapped value is reflected',()=>{
  const unexpected=summarize(Survey.sample()+'Central,SECRET,Yes');
  assert.equal(unexpected.id,'answers');
  assert.doesNotMatch(JSON.stringify(unexpected),/SECRET/);
  assert.throws(()=>Survey.csv(unexpected));
  const wrong=summarize(Survey.sample()+'PRIVATE,Evenings,Yes');
  assert.equal(wrong.id,'groups');
  assert.doesNotMatch(JSON.stringify(wrong),/PRIVATE/);
  for(const text of ['X','X\nx','A | x\nB | X','A|B|C\nD','X|\nY','a\n=1+3','|b\nc','a\nb\na|other']) {
    assert.throws(()=>Survey.definitions(text,false));
  }
  for (const label of ['@name',' user@example.org','+1 202 555 0100','1234567','＋SUM(A1)','a＠b','١٢٣٤٥٦٧','<a>','\u202EText','\t=secret']) {
    assert.equal(Survey.labelOK(label),false);
    assert.equal(summarize(Survey.sample(),{title:label}).id,'report-title');
  }
});
test('public codes can be combined without copying source strings into CSV',()=>{
  const input='PrivateHeader,Code\n'+'A1,Y1\n'.repeat(2)+'a2,y2\n'.repeat(3)+'A2,N\n'.repeat(5)+',N\n';
  const r=summarize(input,{groups:'A1 | North\nA2 | North',answers:'Y1 | Yes\nY2 | Yes\nN | No',title:'A "title", here'});
  assert.ok(r.ok&&r.skipped);
  assert.equal(r.sections[0].total,10);
  assert.deepEqual(plain(r.sections[0].rows.map(i=>i.count)),[5,5]);
  const csv=Survey.csv(r);
  assert.match(csv,/"A ""title"", here","North","Yes","5","10","50.0","5"/);
  assert.doesNotMatch(csv,/PrivateHeader|A1|A2|Y1|Y2/);
});
test('a small answer, a small set of blanks or a unanimous group withholds the whole distribution',()=>{
  const query=(a,b,missing,min=5)=>summarize('G,Q\n'+'X,A\n'.repeat(a)+'X,B\n'.repeat(b)+'X,\n'.repeat(missing),
    {answers:'A\nB\nC',groups:'X',minimum:min});
  for(const counts of [[0,30,0],[100,4,0],[5,5,1],[5,5,4],[10,9,0,10],[0,0,15],[20,20,0,1]]){
    const fail=query(...counts);
    assert.equal(fail.ok,false);
    assert.equal(fail.sections.length,0);
    assert.throws(()=>Survey.csv(fail));
  }
  const ok=query(5,5,5);
  assert.equal(ok.sections[0].total,10);
  assert.equal(ok.sections[0].rows.length,2);
  assert.equal(ok.sections[0].rows[0].pct,'50.0');
  assert.equal(query(10,10,0,10).ok,true);
});
test('thresholds protect every shown group and all response totals are separate',()=>{
  const overall=summarize(Survey.sample(),{group:-1});
  assert.equal(overall.sections.length,1);
  assert.equal(overall.sections[0].total,58);
  assert.equal(overall.sections[0].name,'All responses');
  for(const k of Survey.thresholds) {
    for(const a of [0,k-1,k,k+1,2*k]) for(const b of [0,1,k-1,k,k+2]) {
      const text='Group,Answer\n'+'public,A\n'.repeat(k)+'public,B\n'.repeat(k)+'test,A\n'.repeat(a)+'test,B\n'.repeat(b);
      const r=summarize(text,{minimum:k,groups:'public\ntest',answers:'A\nB'});
      assert.equal(r.sections.length,(a>=k&&b>=k)?2:1);
      for(const section of r.sections){
        assert.ok(section.rows.length>=2);
        assert.ok(section.rows.every(row=>row.count>=k));
        assert.equal(section.total,section.rows.reduce((sum,row)=>sum+row.count,0));
      }
    }
  }
});

console.log('PASS '+count+' worksheet, notice and survey checks.');
