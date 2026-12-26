'use strict';
// Optional integration check. A disposable Chrome profile and a private pipe keep this test
// separate from the user's normal browser. Only local files are opened.
const {spawn,spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {once} = require('node:events');
const {setTimeout:delay} = require('node:timers/promises');
const root = path.resolve(__dirname,'..');
const chrome = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
].find(file => file && fs.existsSync(file));
if (!chrome) throw new Error('Set CHROME_BIN to a local Chrome or Chromium executable.');

const temp = fs.mkdtempSync(path.join(os.tmpdir(),'public-tools-'));
const downloads = path.join(temp,'downloads');
fs.mkdirSync(downloads);
const child = spawn(chrome,[
  '--headless','--disable-background-networking','--disable-extensions','--no-default-browser-check',
  '--no-first-run','--no-sync','--remote-debugging-pipe','--user-data-dir='+path.join(temp,'profile'),'about:blank'
],{stdio:['ignore','ignore','ignore','pipe','pipe']});
const pending = new Map(), failures = [];
let id = 0, buffer = '', session;
child.stdio[4].setEncoding('utf8');
child.stdio[4].on('data',chunk => {
  buffer += chunk;
  const messages = buffer.split('\0');
  buffer = messages.pop();
  for (const text of messages) {
    const m = JSON.parse(text);
    if (m.id && pending.has(m.id)) pending.get(m.id)(m);
    if (m.method === 'Runtime.exceptionThrown') failures.push(m.params.exceptionDetails.text);
    if (m.method === 'Network.requestWillBeSent' && /^https?:/.test(m.params.request.url)) {
      failures.push('Unexpected request to '+m.params.request.url);
    }
  }
});
function call(method,params={},sessionId=session) {
  const key = ++id;
  return new Promise((resolve,reject) => {
    const timer = setTimeout(()=>{ pending.delete(key); reject(new Error('Timeout: '+method)); },15000);
    pending.set(key,m => {
      clearTimeout(timer); pending.delete(key);
      if (m.error) reject(new Error(m.error.message));
      else resolve(m.result);
    });
    child.stdio[3].write(JSON.stringify({method,id:key,params,sessionId:sessionId||undefined})+'\0');
  });
}
async function evaluate(expression) {
  const result = await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function waitFor(predicate,label) {
  const timeout = Date.now()+8000;
  do {
    if (await predicate()) return;
    await delay(40);
  } while (Date.now()<timeout);
  throw new Error('Timed out waiting for '+label);
}
async function visit(file,width=1280) {
  const url = pathToFileURL(path.resolve(root,file)).href;
  await call('Emulation.setDeviceMetricsOverride',{width,height:850,deviceScaleFactor:1,mobile:false});
  const result = await call('Page.navigate',{url});
  assert.ok(!result.errorText,result.errorText);
  await waitFor(async()=>{
    try { return await evaluate('location.href === '+JSON.stringify(url)+' && document.readyState === "complete"'); }
    catch { return false; }
  },file);
  await evaluate(`window.el = id => document.getElementById(id);
    window.tap = id => el(id).click();
    window.fill = (id,value) => {
      const e=el(id); e.value=value;
      e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));
    }; true`);
  const opener = {
    'edtech/Workshop.html':['wsFile','wsImport','Open design'],
    'edtech/Maker-space.html':['mkFile','mkOpen','Open design'],
    'edtech/Free-build.html':['fbFile','fbOpen','Open build']
  }[file];
  if (opener) await checkPicker(...opener);
  await layout(opener?.[0],file.startsWith('edtech/'));
}
// The lab's named button is the user control. Check its accessible name and
// verify the button opens the corresponding hidden input without a native dialog.
async function checkPicker(input,button,name) {
  const {root} = await call('DOM.getDocument');
  const {nodeId} = await call('DOM.querySelector',{nodeId:root.nodeId, selector:'#'+button});
  const {nodes} = await call('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false});
  assert.equal(nodes[0].role.value,'button');
  assert.equal(nodes[0].name.value,name);
  assert.ok(await evaluate(`(()=>{
    const field=el('${input}'), open=el('${button}');
    if(!field.hidden || field.type!=='file' || field.getClientRects().length) return false;
    open.focus();
    if(document.activeElement!==open) return false;
    let clicked=false;
    field.addEventListener('click',e=>{clicked=true;e.preventDefault()},{once:true});
    open.click();
    return clicked;
  })()`),'Inaccessible or disconnected picker '+input);
}
async function layout(picker=null,nativeLabels=false) {
  const data=await evaluate(`({
    overflow:document.documentElement.scrollWidth > innerWidth+1,
    noLabel:[...document.querySelectorAll('input,textarea,select')].filter(e=>
      !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby') &&
      !(${nativeLabels} && [...(e.labels||[])].some(label=>label.textContent.trim())) &&
      e.id!==${JSON.stringify(picker)}).map(e=>e.id||e.tagName),
    title:document.title
  })`);
  assert.ok(data.title);
  assert.equal(data.overflow,false,'Horizontal scroll on '+data.title);
  assert.deepEqual(data.noLabel,[],'Unlabeled controls on '+data.title);
}
async function exported(name) {
  const file=path.join(downloads,name);
  await waitFor(()=>fs.existsSync(file) && fs.statSync(file).size>0,name);
  return file;
}
async function run() {
  const {targetId} = await call('Target.createTarget',{url:'about:blank'});
  session = (await call('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads},null);
  await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const files = ['index.html',...['docs','tools'].flatMap(dir => fs.readdirSync(path.join(root,dir))
    .filter(name=>name.endsWith('.html')).map(name=>dir+'/'+name))];
  for(const file of files) {
    await visit(file,320);
    await evaluate("tap('display');tap('large');tap('spaced');tap('plain');el('display-dialog').close();true");
    await layout();
    await evaluate("tap('restore-display')");
  }
  await visit('index.html');
  const count = await evaluate(`document.querySelector('[data-filter="students"]').click();
    document.querySelectorAll('.tile:not([hidden])').length`);
  assert.equal(count,3);
  console.log('PASS offline rendering, enlarged narrow layout, dynamic labels and audience filtering');
  await visit('tools/plain-language-translator.html');
  await evaluate("tap('example');tap('txt');tap('md')");
  assert.equal(await evaluate("el('passive-count').textContent"),'2');
  assert.equal(await evaluate("el('complex-count').textContent"),'4');
  for (const ext of ['txt','md']) {
    const file = await exported('plain-language-draft.'+ext);
    assert.equal(fs.readFileSync(file,'utf8'),await evaluate("el('draft').value"));
  }
  console.log('PASS highlights and both draft downloads');
  await visit('tools/interactive-lesson-builder.html');
  await evaluate("tap('student');document.querySelector('.response').click();tap('teacher');tap('export')");
  const student = await exported('the-water-cycle-student.html');
  await visit(student);
  assert.equal(await evaluate("el('score').textContent"),'0 answered');
  assert.equal(await evaluate("!!el('author')"),false);
  await evaluate("document.querySelectorAll('.response')[1].click()");
  assert.match(await evaluate("el('score').textContent"),/1 \/ 1/);
  await evaluate("document.querySelector('#study-room .actions button').click();fill('your-answer',' Condensation ');document.querySelector('#study-room form button').click()");
  assert.match(await evaluate("el('score').textContent"),/2 \/ 2/);
  await evaluate("tap('cards-mode');document.querySelector('#study-room button').click()");
  assert.equal(await evaluate("document.querySelector('.answer').textContent"),'Evaporation');
  console.log('PASS fresh student download, answer feedback, scoring and flashcards');
  const check=spawnSync(process.env.PYTHON || 'python3',[path.join(__dirname,'validate_suite.py'),'--student',student],{encoding:'utf8'});
  assert.equal(check.status,0,(check.stderr||'')+(check.stdout||''));
  await visit('tools/stem-concept-visualizer.html');
  assert.equal(await evaluate("el('math-area').textContent"),'18');
  assert.equal(await evaluate("fill('math-preset','line');el('math-title').textContent"),'y = 2x + 1');
  assert.equal(await evaluate("tap('tab-growth');el('growth-compound').textContent"),'$1,628.89');
  assert.equal(await evaluate("tap('tab-gravity');fill('gravity-preset','moon');el('gravity-time').textContent"),'8.73 s');
  await evaluate("fill('progress','50')");
  assert.match(await evaluate("el('gravity-description').textContent"),/15\.432 m high/);
  console.log('PASS function, growth and gravity labs');
  await visit('tools/grant-budget-planner.html');
  assert.equal(await evaluate("el('total').textContent"),'$550.00');
  await evaluate("tap('base-1');fill('limit','525.25');tap('csv');window.dispatchEvent(new Event('beforeprint'))");
  const file = await exported('neighborhood-reading-club-budget.csv');
  const csv = fs.readFileSync(file,'utf8');
  assert.match(csv,/538\.00/); assert.match(csv,/12\.75/);
  assert.match(await evaluate("el('printout').textContent"),/Over limit\$12\.75/);
  await evaluate("fill('cost-0','-10');tap('csv')");
  assert.ok(await evaluate("!el('issues').hidden && el('total').textContent==='—'"));
  await evaluate("fill('cost-0','$.');tap('csv');window.dispatchEvent(new Event('beforeprint'))");
  assert.ok(await evaluate("el('cost-0').getAttribute('aria-invalid')==='true' && el('total').textContent==='—'"));
  assert.match(await evaluate("el('printout').textContent"),/Budget incomplete/);
  await evaluate("fill('cost-0','25');fill('rate','.%');tap('csv')");
  assert.ok(await evaluate("el('rate').getAttribute('aria-invalid')==='true' && el('total').textContent==='—'"));
  await evaluate("fill('rate','.5%')");
  assert.equal(await evaluate("el('total').textContent"),'$501.90');
  assert.ok(await evaluate("el('issues').hidden && !el('rate').hasAttribute('aria-invalid')"));
  console.log('PASS grant totals, CSV, printable summary and invalid input');
  const readDownload = async name => fs.readFileSync(await exported(name),'utf8');
  const printCopy = () => evaluate("window.dispatchEvent(new Event('beforeprint'));el('printout').textContent");
  await visit('tools/worksheet-builder.html');
  await evaluate("tap('pick-1');fill('answers','PRIVATE_SOLUTION');fill('explanation','TEACHER_NOTE');tap('large-print');tap('html')");
  const worksheet = await readDownload('the-water-cycle-student-worksheet.html');
  assert.doesNotMatch(worksheet,/PRIVATE_SOLUTION|TEACHER_NOTE|<script\b/);
  assert.match(worksheet,/class="copy-page big-type"/);
  await evaluate("tap('key');tap('html')");
  const solutions = await readDownload('the-water-cycle-answer-key.html');
  assert.match(solutions,/PRIVATE_SOLUTION/);
  assert.match(solutions,/TEACHER_NOTE/);
  assert.doesNotMatch(await printCopy(),/PRIVATE_SOLUTION|TEACHER_NOTE/);
  await visit('tools/worksheet-builder.html');
  await evaluate("tap('reflection')");
  assert.match(await evaluate("el('fit-note').textContent"),/two copies/);
  await evaluate("tap('large-print')");
  assert.match(await evaluate("el('fit-note').textContent"),/one copy/);
  console.log('PASS separate teacher and student files, default print protection and ticket fit');
  await visit('tools/bilingual-notice-builder.html');
  const original = await evaluate("el('field-2-b').value");
  await evaluate("fill('field-2-b','La bolsa cuesta $15,00.');tap('html')");
  assert.equal(await evaluate('document.activeElement.id'),'check-2');
  assert.match(await evaluate("el('check-2').textContent"),/Fees/);
  assert.match(await printCopy(),/incomplete/);
  await evaluate("tap('review-2');fill('field-2-b','La bolsa cuesta $20,00.')");
  assert.equal(await evaluate("el('review-2').checked"),false);
  await evaluate("fill('field-2-b',"+JSON.stringify(original)+");tap('html')");
  const notice = await readDownload('family-reading-night-notice.html');
  assert.match(notice,/Noche de lectura en familia/);
  assert.match(notice,/lang="es"/);
  assert.doesNotMatch(notice,/<script\b|check-2|review-2/);
  console.log('PASS bilingual comparison, review reset and language-marked notice');
  await visit('tools/community-survey-analyzer.html');
  assert.equal(await evaluate("el('report-state').textContent"),'2 groups shown');
  await evaluate("tap('csv');tap('html')");
  const results = await readDownload('community-survey-summary.csv');
  const summary = await readDownload('community-survey-summary.html');
  assert.match(results,/"Central","Evenings","12","25","48.0","5"/);
  assert.match(summary,/width="48.0%"/);
  assert.doesNotMatch(results+summary+await printCopy(),/Park|Would visit|Preferred time|<script\b/);
  await evaluate("fill('minimum','10')");
  assert.equal(await evaluate("el('csv').disabled && el('html').disabled && el('print').disabled"),true);
  assert.match(await printCopy(),/No report/);
  const data = 'Name\tVisit\n'+'PRIVATE\tYes\n'.repeat(10)+'PRIVATE\tNo\n'.repeat(10);
  await evaluate("tap('paste');fill('source-text',"+JSON.stringify(data)+");tap('analyze')");
  assert.equal(await evaluate("el('question').options.length"),2);
  assert.equal(await evaluate("el('source-text').value"),'');
  const cleaned = await printCopy();
  assert.match(cleaned,/20 answers/);
  assert.doesNotMatch(cleaned,/PRIVATE|Name|Visit/);
  await evaluate("tap('clear')");
  assert.equal(await evaluate("el('analysis').hidden && !el('preview').textContent && !el('answers').value"),true);
  assert.match(await printCopy(),/No report/);
  console.log('PASS aggregate survey downloads, withheld groups, paste, print and clearing');
  await visit('edtech/Workshop.html',375);
  assert.equal(await evaluate("tap('wsPower');el('wsCurrent').textContent"),'0.42 A');
  await evaluate(`document.querySelector('[data-pane="Gears"]').click();tap('wsAdd')`);
  assert.match(await evaluate("el('wsDirection').textContent"),/^Counterclockwise/);
  await visit('edtech/Maker-space.html',375);
  assert.equal(await evaluate("for(let n=0;n<3;n++)tap('mkStep');el('mkSensor').textContent"),'Detected');
  assert.match(await evaluate("for(let n=0;n<3;n++)tap('mkStep');el('mkStatus').textContent"),/Delivered in 20.63 s with 100 J/);
  await visit('edtech/Free-build.html',375);
  const day = () => evaluate("tap('fbDay');el('fbTotals').textContent");
  await evaluate("fill('fbTemplate','green');tap('fbLoad')");
  assert.match(await day(),/16 of 16/);
  await evaluate(`document.querySelector('[data-square="D1"]').click();tap('fbRemove')`);
  assert.match(await day(),/12 of 16/);
  await evaluate("tap('fbUndo')");
  assert.match(await day(),/16 of 16/);
  await visit('edtech/Engine-lab.html',375);
  assert.match(await evaluate("el('mRate').textContent"),/^60 /);
  await evaluate(`tap('mTractor');document.querySelector('[data-stroke="2"]').click()`);
  assert.match(await evaluate("el('mExplain').textContent"),/compressed air/);
  assert.equal(await evaluate("tap('mFail');el('mIndicator').textContent"),'No injection');
  assert.match(await evaluate("el('mRate').textContent"),/^45 /);
  assert.match(await evaluate("tap('mFail');el('mRate').textContent"),/^60 /);
  await visit('edtech/Pump-lab.html',375);
  assert.equal(await evaluate("el('mRate').textContent"),'4.52 L/min');
  assert.equal(await evaluate("tap('mOut');tap('mFail');el('mNow').textContent"),'Back to supply');
  assert.equal(await evaluate("el('mKeep').disabled"),true);
  assert.equal(await evaluate("tap('mFail');el('mNow').textContent"),'Water leaves');
  await evaluate("fill('mRPM','120');tap('mKeep');fill('mBore','8');fill('mRPM','30')");
  assert.equal(await evaluate("el('mRate').textContent"),'9.05 L/min');
  assert.match(await evaluate("el('mCompare').textContent"),/^Same delivery/);
  assert.deepEqual(failures,[]);
  console.log('PASS seven tools and five engineering labs offline with no page exceptions or web requests.');
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{
  if (child.exitCode===null && !child.signalCode) {
    const end = once(child,'exit');
    try { await call('Browser.close',{},null); } catch { child.kill(); }
    await end;
  }
  fs.rmSync(temp,{recursive:true,force:true,maxRetries:6,retryDelay:200});
});
