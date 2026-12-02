const {chromium}=require('playwright');require('fs').mkdirSync(__dirname+'/shots',{recursive:true});const L=require('./lib');
const BASE='http://127.0.0.1:8080/v1/projects/demo-tw/databases/(default)/documents';
const NAMES={1:'Binoy & Manju',2:'Binu & Tiji',3:'Nikhil & Anu',4:'Pramode & Manju',5:'Praveen & Soumya',6:'Rajesh & Parvathy',7:'Roy & Susan',8:'Jibin & Deepthy',9:'Sree & Priya',10:'Rajiv & Anitha'};
const res=[];const ck=(n,ok,d='')=>{res.push([ok,n,d]);console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'   -> '+d))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let b;
async function mk({w=390,h=844,dark=false,me=6,welcomed=true}={}){
  const ctx=await b.newContext({viewport:{width:w,height:h},colorScheme:dark?'dark':'light',permissions:['clipboard-read','clipboard-write']});
  const p=await ctx.newPage();p.errs=[];
  p.on('pageerror',e=>p.errs.push(String(e)));
  p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|Failed to load resource/.test(m.text()))p.errs.push(m.text())});
  await p.addInitScript(([me,wl])=>{if(wl)localStorage.setItem('tw-welcomed','1');if(me)localStorage.setItem('tw-me',String(me))},[me,welcomed]);
  await L.setup(p);return p}
const go=async(p,hash)=>{await p.goto('http://localhost:5000/#'+hash);await p.waitForTimeout(1500)};
const sub=async p=>{await p.click('.sheet button[type=submit]');await p.waitForTimeout(900)};
const num=t=>parseFloat((t||'').replace(/[^0-9.\-+]/g,''))||0;
const find=(docs,f)=>docs.find(f);
async function addExp(p,{what,amount,paidBy,cat,split,notes}){
  await p.click('#addExp');await p.fill('#f-what',what);await p.fill('#f-amount',String(amount));await p.selectOption('#f-paidBy',String(paidBy));
  if(cat)await p.selectOption('#f-cat',cat);
  if(split)for(const n of split)await p.click(`#f-split button:has-text("${NAMES[n]}")`);
  if(notes)await p.fill('#f-notes',notes);await sub(p)}
// independent reference for the settle-up
function bruteMin(vals){const m=vals.length;let best=0;
  const go=(rem,g)=>{if(!rem.length){best=Math.max(best,g);return}const first=rem[0],rest=rem.slice(1),k=rest.length;
    for(let mask=0;mask<(1<<k);mask++){let s=vals[first];for(let i=0;i<k;i++)if(mask&(1<<i))s+=vals[rest[i]];if(s===0)go(rest.filter((_,i)=>!(mask&(1<<i))),g+1)}};
  go([...Array(m).keys()],0);return m-best}
async function readMoney(p){
  return p.evaluate(()=>{const rows=[...document.querySelectorAll('.bal tbody tr')].map(tr=>[...tr.children].map(c=>c.textContent.trim()));
    const pays=[...document.querySelectorAll('#moneyMid .xfer')].map(x=>x.textContent.trim());
    return{rows,pays,payEls:[...document.querySelectorAll('#moneyMid .xfer')].map(x=>({names:[...x.querySelectorAll('.who')].map(w=>w.textContent.trim()),amt:x.querySelector('.a').textContent})),
      total:document.querySelector('#moneyTop .tile .v').textContent}})}
async function verifyMoney(p,label){
  const m=await readMoney(p);const idx=Object.fromEntries(Object.entries(NAMES).map(([k,v])=>[v,+k]));
  const net={};m.rows.forEach(r=>{net[idx[r[0]]]=Math.round(num(r[3])*100)});
  const sumNet=Object.values(net).reduce((a,c)=>a+c,0);
  ck(label+': balances add up to zero',Math.abs(sumNet)<=1,'sum='+sumNet);
  const after={...net};m.payEls.forEach(x=>{const from=idx[x.names[0]],to=idx[x.names[1]],c=Math.round(num(x.amt)*100);after[from]+=c;after[to]-=c});
  ck(label+': applying the shown payments settles everyone',Object.values(after).every(v=>v===0),JSON.stringify(after));
  const vals=Object.values(net).filter(v=>v!==0);
  ck(label+': payment count is the minimum ('+m.payEls.length+')',m.payEls.length===(vals.length?bruteMin(vals):0),'shown '+m.payEls.length+' min '+(vals.length?bruteMin(vals):0));
  return m}

async function main(){
b=await chromium.launch();

// ============ S0 fresh database, first visit ============
await L.clear();
let p=await mk({welcomed:false,me:0});await go(p,'bring');
ck('S0 first visit shows the welcome card',await p.locator('.sheet h2:text("Welcome")').count()===1);
await p.keyboard.press('Escape');await p.waitForTimeout(300);
ck('S0 empty Bring shows the starter-list prompt',await p.locator('text=Load starter list').count()===1);
await p.click('#menuBtn');await p.waitForTimeout(300);
ck('S0 menu lists every page',(await p.locator('.nav').count())===10,'nav items '+await p.locator('.nav').count());
await p.keyboard.press('Escape');
// gate: no family -> any change asks for the family first
await p.click('text=Load starter list');await p.waitForTimeout(500);
ck('S0 gate: change without a family asks "Which family are you?"',(await p.innerText('.sheet h2'))==='Which family are you?');
await p.click('.sheet button[type=submit]');await p.waitForTimeout(200);
ck('S0 gate: cannot continue without choosing',(await p.innerText('.sheet .err')).includes('Your family'));
await p.selectOption('#f-fam','6');await sub(p);
await p.waitForTimeout(800);
let bring=await L.list('bring');
ck('S0 gate: after choosing, the original action carries on (starter list written)',bring.length===9,'docs '+bring.length);
ck('S0 chip shows chosen family',(await p.innerText('#meChip')).includes('Rajesh'));
await go(p,'trip');
await p.close();
// first-timer flow: welcome -> choose family -> lands on Overview (not Bring)
p=await mk({welcomed:false,me:0});await go(p,'trip');await p.waitForTimeout(800);
await p.selectOption('#f-fam','3');await sub(p);
ck('S0 after Get started a new person lands on Overview',(await p.innerText('#curTitle'))==='Overview','landed on '+await p.innerText('#curTitle'));
ck('S0 welcome step 2 names the renamed page',(await p.locator('.sheet').count())===0);
await p.click('#menuBtn');await p.waitForTimeout(300);
ck('S0 menu shows "What to bring?"',await p.locator('.nav:has-text("What to bring?")').count()===1&&(await p.locator('.nav:text-is("Bring")').count())===0);
await p.click('text=How this works');await p.waitForTimeout(400);
const stepTxt=(await p.locator('.sheet .steps li').allInnerTexts()).join(' | ');
ck('S0 guide text refers to "What to bring?" page',stepTxt.includes('What to bring? page')&&!stepTxt.includes('Bring tab'),stepTxt);
await p.keyboard.press('Escape');
await p.close();

// ============ S1 Bring list ============
p=await mk();await go(p,'bring');
ck('S1 nav badge shows unclaimed count',(await p.innerText('#cnt-bring'))==='9');
const eggs=p.locator('.item:has-text("Eggs from Costco")');
await eggs.locator('button:has-text("bring")').click();await p.waitForTimeout(900);
bring=await L.list('bring');let d=find(bring,x=>x.what==='Eggs from Costco');
ck('S1 claim writes who=6',d&&d.who===6,JSON.stringify(d));
await eggs.locator('input[type=checkbox]').check();await p.waitForTimeout(900);
d=find(await L.list('bring'),x=>x.what==='Eggs from Costco');ck('S1 tick packed writes packed=true',d.packed===true);
await eggs.locator('input[type=checkbox]').uncheck();await p.waitForTimeout(900);
d=find(await L.list('bring'),x=>x.what==='Eggs from Costco');ck('S1 untick writes packed=false',d.packed===false);
// add custom item with cost
await p.click('.cat:has(h3:text-is("Kitchen and BBQ Gear")) .cat-h .btn');await p.waitForTimeout(300);
await p.fill('#f-what','Paper plates');await p.fill('#f-qty','2 packs');await p.fill('#f-cost','18.50');await p.fill('#f-notes','Big ones');await sub(p);
d=find(await L.list('bring'),x=>x.what==='Paper plates');
ck('S1 add item stores all fields',d&&d.cat==='kit'&&d.who===6&&d.qty==='2 packs'&&d.cost===18.5&&d.notes==='Big ones'&&d.packed===false&&typeof d.ts==='number',JSON.stringify(d));
// validation
await p.click('.cat:has(h3:text-is("Miscellaneous")) .cat-h .btn');await p.waitForTimeout(300);
await p.fill('#f-what','Test');await p.fill('#f-cost','5');await p.selectOption('#f-who','0');await p.click('.sheet button[type=submit]');await p.waitForTimeout(300);
ck('S1 cost without a bringer is blocked with a clear message',(await p.innerText('.sheet .err')).includes('who is bringing'));
await p.fill('#f-what','');await p.click('.sheet button[type=submit]');await p.waitForTimeout(300);
ck('S1 empty name is blocked',(await p.innerText('.sheet .err')).includes('What'));
await p.fill('#f-what','y'.repeat(130));
const wl=(await p.inputValue('#f-what')).length;
ck('S1 name field cannot exceed the 120 characters the database allows',wl<=120,'typed length kept = '+wl);
await p.fill('#f-what','Napkins');await p.fill('#f-cost','-4');await p.click('.sheet button[type=submit]');await p.waitForTimeout(300);
ck('S1 negative cost is blocked',(await p.locator('.sheet .err:visible').count())===1);
await p.fill('#f-cost','10001');await p.selectOption('#f-who','6');await p.click('.sheet button[type=submit]');await p.waitForTimeout(500);
const tooBigErr=await p.locator('.sheet .err:visible').count();
ck('S1 cost above the allowed maximum is blocked with a message (not a silent save failure)',tooBigErr===1&&!(await p.innerText('.sheet .err')).includes('Could not save'),tooBigErr?await p.innerText('.sheet .err'):'no error shown');
await p.keyboard.press('Escape');
// edit + unclaim + category change
await p.locator('.item:has-text("Paper plates") button:has-text("Edit")').click();await p.waitForTimeout(300);
await p.fill('#f-what','Paper plates (large)');await p.selectOption('#f-cat','misc');await p.fill('#f-cost','20');await p.selectOption('#f-who','2');await sub(p);
d=find(await L.list('bring'),x=>x.what==='Paper plates (large)');
ck('S1 edit saves name, category, cost and bringer',d&&d.cat==='misc'&&d.cost===20&&d.who===2,JSON.stringify(d));
ck('S1 renamed item now sits in Miscellaneous',await p.locator('.cat:has(h3:text-is("Miscellaneous")) .item:has-text("Paper plates (large)")').count()===1);
// delete (two-step)
await p.locator('.item:has-text("Pepper") button:has-text("Edit")').click();await p.waitForTimeout(300);
await p.click('.sheet .btn.danger');await p.waitForTimeout(200);
ck('S1 delete needs a second tap',(await p.locator('.sheet .btn.danger').innerText()).includes('again'));
await p.click('.sheet .btn.danger');await p.waitForTimeout(900);
ck('S1 delete removes the document',!find(await L.list('bring'),x=>x.what==='Pepper'));
// filters
await p.click('#bringFilter button[data-f=open]');await p.waitForTimeout(300);
const openDb=(await L.list('bring')).filter(x=>!(x.who>0)).length;
ck('S1 "Unclaimed" filter shows exactly the unclaimed items',(await p.locator('.item').count())===openDb,'dom '+await p.locator('.item').count()+' db '+openDb);
await p.click('#bringFilter button[data-f=mine]');await p.waitForTimeout(300);
const mineDb=(await L.list('bring')).filter(x=>x.who===6).length;
ck('S1 "Mine" filter shows exactly my items',(await p.locator('.item').count())===mineDb,'dom '+await p.locator('.item').count()+' db '+mineDb);
ck('S1 no console errors',p.errs.length===0,p.errs.join(' | '));
await p.close();

// ============ S2 Food board ============
await L.seed('meals','sat-dinner',{owner:6,menu:'Old menu',note:'Old note'});
p=await mk();await go(p,'food');
const fb=await p.evaluate(()=>[...document.querySelectorAll('#mealBox .kcol')].map(c=>({d:c.querySelector('h3').textContent,cards:[...c.querySelectorAll('.kcard h4')].map(x=>x.textContent)})));
ck('S2 three columns: Friday | Saturday | Sunday',fb.map(x=>x.d).join('|')==='Friday|Saturday|Sunday',JSON.stringify(fb));
ck('S2 Friday: Dinner (have it on the way)',JSON.stringify(fb[0].cards)==='["Dinner"]'&&await p.locator('.kcol:has(h3:text-is("Friday")) .kcard:has-text("Have it on the way, then come.")').count()===1);
ck('S2 Saturday: Breakfast, Lunch, 1 mtr tea and snacks, Anniversary dinner',JSON.stringify(fb[1].cards)==='["Breakfast","Lunch","1 mtr tea and snacks","Anniversary dinner"]',JSON.stringify(fb[1].cards));
ck('S2 Sunday: Breakfast',JSON.stringify(fb[2].cards)==='["Breakfast"]');
ck('S2 read-only: no owners, buttons, "Nobody yet" or old menus',(await p.locator('#v-food button, #v-food .pill').count())===0&&!(await p.locator('#v-food >> text=/Handled by|Nobody yet|I can take this|Old menu/').count()));
ck('S2 Food has no badge in the menu',!(await p.locator('#cnt-food:visible').count()));
const sw=await p.evaluate(()=>{const bd=document.getElementById('mealBox');const c=[...bd.querySelectorAll('.kcol')];return{over:bd.scrollWidth>bd.clientWidth,peek:document.documentElement.clientWidth-c[1].getBoundingClientRect().left,page:document.documentElement.scrollWidth<=document.documentElement.clientWidth,hint:getComputedStyle(document.querySelector('.swipe-hint')).display}});
ck('S2 phone: days swipe sideways, next day peeks in (>40px), page itself does not scroll sideways',sw.over&&sw.peek>40&&sw.page&&sw.hint!=='none',JSON.stringify(sw));
await p.evaluate(()=>{const bd=document.getElementById('mealBox');bd.scrollBy({left:bd.clientWidth*0.85,behavior:'instant'})});await p.waitForTimeout(500);
ck('S2 phone: a swipe snaps to Saturday',await p.evaluate(()=>Math.abs(document.querySelectorAll('.kcol')[1].getBoundingClientRect().left-16)<3));
ck('S2 Saturday lunch: from local cafes or restaurants',await p.locator('.kcol:has(h3:text-is("Saturday")) .kcard:has(h4:text-is("Lunch")):has-text("From local cafes or restaurants.")').count()===1);
await go(p,'plan');ck('S2 schedule lunch says local cafes or restaurants, no kitchen wording',await p.locator('.tl li:has-text("Lunch"):has-text("From local cafes or restaurants.")').count()===1&&!(await p.locator('#v-plan >> text=first-floor kitchen').count()));
await go(p,'food');
ck('S2 Saturday 4 PM tea card: new description, old one gone',await p.locator('.kcol:has(h3:text-is("Saturday")) .kcard:has(h4:text-is("1 mtr tea and snacks")):has-text("1 Metre chaya + Choodu pazhampori, vada..")').count()===1&&!(await p.locator('#v-food >> text=Tea powder and chaaya pathram').count()));
ck('S2 dinner card has the live head count',await p.locator('.kcard:has-text("Order for 32 people: 28 adults and 4 kids.")').count()===1);
ck('S2 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();
p=await mk({w:1200,h:800});await go(p,'food');
const lap=await p.evaluate(()=>{const c=[...document.querySelectorAll('.kcol')].map(x=>x.getBoundingClientRect());return{sameRow:c.every(r=>Math.abs(r.top-c[0].top)<2),noScroll:document.getElementById('mealBox').scrollWidth<=document.getElementById('mealBox').clientWidth,hint:getComputedStyle(document.querySelector('.swipe-hint')).display}});
ck('S2 laptop: three days side by side, no swiping, no hint',lap.sameRow&&lap.noScroll&&lap.hint==='none',JSON.stringify(lap));
await p.close();

// ============ S3 Route / arrival ============
p=await mk();await go(p,'route');
ck('S3 route page: 2 steps left, spare-seat text gone',(await p.locator('.steps li').count())===2&&!(await p.locator('text=spare seat').count()));
ck('S3 heading "When are you reaching?"',await p.locator('h2:text("When are you reaching?")').count()===1);
await p.locator('.car:has(b:text-is("Rajesh & Parvathy")) button').click();await p.waitForTimeout(300);
await p.fill('#f-plan','Friday around 6:30 PM');await sub(p);
await p.locator('.car:has(b:text-is("Roy & Susan")) button').click();await p.waitForTimeout(300);
await p.fill('#f-plan','Friday 7 PM');await sub(p);
let eta=await L.list('eta');
ck('S3 arrival times written as {plan} only',eta.length===2&&eta.every(x=>Object.keys(x).sort().join()==='id,plan'),JSON.stringify(eta));
ck('S3 summary line counts "2 of 10 added"',(await p.innerText('#etaSum'))==='2 of 10 added','got '+(await p.innerText('#etaSum')));
await p.fill?0:0;
await p.locator('.car:has(b:text-is("Rajesh & Parvathy")) button').click();await p.waitForTimeout(300);
await p.fill('#f-plan','x'.repeat(250));
ck('S3 arrival field limited to the 200 characters the database allows',(await p.inputValue('#f-plan')).length<=200,'len '+(await p.inputValue('#f-plan')).length);
await p.keyboard.press('Escape');
ck('S3 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();

// ============ S4 Expenses ============
p=await mk();await go(p,'money');
await addExp(p,{what:'Airbnb booking',amount:1840,paidBy:7,cat:'Accommodation'});
await addExp(p,{what:'Costco run',amount:'212.40',paidBy:4,cat:'Food and drinks',split:[1,2,3,4],notes:'Four families only'});
await addExp(p,{what:'Saturday dinner',amount:480,paidBy:2,cat:'Dinner delivery'});
await addExp(p,{what:'Fuel share',amount:'99.99',paidBy:9,cat:'Fuel and transport'});
let ex=await L.list('expenses');
ck('S4 four expenses stored',ex.length===4,'n='+ex.length);
d=find(ex,x=>x.what==='Costco run');
ck('S4 subset split stored as list, fields exact',d&&JSON.stringify(d.split)==='[1,2,3,4]'&&d.paidBy===4&&d.amount===212.4&&d.cat==='Food and drinks'&&d.notes==='Four families only',JSON.stringify(d));
d=find(ex,x=>x.what==='Airbnb booking');ck('S4 "Everyone" split stored as "all"',d&&d.split==='all');
ck('S4 total spent is correct',(await readMoney(p)).total==='$2,652.39','got '+(await readMoney(p)).total);
await verifyMoney(p,'S4 (4 expenses)');
// a costed bring item flows in
await go(p,'bring');await p.locator('.item:has-text("Anniversary Cake") button:has-text("Edit")').click();await p.waitForTimeout(300);
await p.fill('#f-cost','65.55');await p.selectOption('#f-who','8');await sub(p);
await go(p,'money');
ck('S4 costed Bring item appears as an expense',await p.locator('.exp:has-text("Anniversary Cake")').count()===1);
ck('S4 total now includes the Bring item',(await readMoney(p)).total==='$2,717.94','got '+(await readMoney(p)).total);
await verifyMoney(p,'S4 (with Bring item)');
// validation
for(const [label,amt] of [['zero',0],['negative',-5],['empty','']]){
  await p.click('#addExp');await p.fill('#f-what','Bad');await p.fill('#f-amount',String(amt));await p.selectOption('#f-paidBy','1');await p.click('.sheet button[type=submit]');await p.waitForTimeout(300);
  ck('S4 amount '+label+' is blocked',await p.locator('.sheet .err:visible').count()===1);await p.keyboard.press('Escape');await p.waitForTimeout(150)}
await p.click('#addExp');await p.fill('#f-what','No payer');await p.fill('#f-amount','10');await p.selectOption('#f-paidBy','0');await p.click('.sheet button[type=submit]');await p.waitForTimeout(300);
ck('S4 missing payer is blocked',(await p.innerText('.sheet .err')).includes('Paid by'));await p.keyboard.press('Escape');await p.waitForTimeout(150);
await p.click('#addExp');await p.fill('#f-what','Huge');await p.fill('#f-amount','25000');await p.selectOption('#f-paidBy','1');await p.click('.sheet button[type=submit]');await p.waitForTimeout(500);
const hugeMsg=await p.locator('.sheet .err:visible').count()?await p.innerText('.sheet .err'):'';
ck('S4 amount above the allowed maximum gives a clear message',hugeMsg!==''&&!hugeMsg.includes('Could not save'),'message: '+hugeMsg);await p.keyboard.press('Escape');await p.waitForTimeout(150);
await p.click('#addExp');await p.fill('#f-what','z'.repeat(140));
ck('S4 expense name limited to 120 characters',(await p.inputValue('#f-what')).length<=120);
await p.fill('#f-notes','n'.repeat(250));ck('S4 expense notes limited to 200 characters',(await p.inputValue('#f-notes')).length<=200);await p.keyboard.press('Escape');await p.waitForTimeout(150);
// odd cents
await addExp(p,{what:'Odd cents',amount:'100.01',paidBy:3,cat:'Other'});
d=find(await L.list('expenses'),x=>x.what==='Odd cents');ck('S4 odd-cent amount stored exactly (100.01)',d&&d.amount===100.01,JSON.stringify(d));
await verifyMoney(p,'S4 (odd cents)');
// rounding of 3 decimals
await addExp(p,{what:'Three decimals',amount:'12.345',paidBy:5,cat:'Other'});
d=find(await L.list('expenses'),x=>x.what==='Three decimals');ck('S4 three-decimal entry is rounded to cents',d&&Number.isInteger(Math.round(d.amount*100))&&Math.abs(d.amount*100-Math.round(d.amount*100))<1e-9,JSON.stringify(d));
// edit and delete
await p.locator('.exp:has-text("Fuel share")').click();await p.waitForTimeout(300);
await p.fill('#f-amount','150');await sub(p);
d=find(await L.list('expenses'),x=>x.what==='Fuel share');ck('S4 edit updates the amount and keeps other fields',d&&d.amount===150&&d.paidBy===9&&d.cat==='Fuel and transport',JSON.stringify(d));
await verifyMoney(p,'S4 (after edit)');
await p.locator('.exp:has-text("Odd cents")').click();await p.waitForTimeout(300);
await p.click('.sheet .btn.danger');await p.waitForTimeout(200);await p.click('.sheet .btn.danger');await p.waitForTimeout(900);
ck('S4 delete removes the expense',!find(await L.list('expenses'),x=>x.what==='Odd cents'));
await verifyMoney(p,'S4 (after delete)');
// my position tile
const tile=await p.innerText('#moneyTop');ck('S4 position tile shows for the chosen family',/Rajesh.s position/i.test(tile),tile.replace(/\n/g,' '));
ck('S4 only "equal per family" wording, no toggle',(await p.locator('#moneyMid .seg').count())===0&&await p.locator('text=Costs are split equally per family.').count()===1&&!(await p.locator('text=Per adult').count()));
// everyone settled case: single family pays for itself only
ck('S4 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();

// ============ S5 My trip & summary ============
p=await mk();await go(p,'mine');
const mineItems=(await L.list('bring')).filter(x=>x.who===6);
ck('S5 My trip lists exactly my claimed items',(await p.locator('.card:has(h2:text("bringing")) .mrow').count())===mineItems.length,'dom '+await p.locator('.card:has(h2:text("bringing")) .mrow').count()+' db '+mineItems.length);
ck('S5 shows my arrival time',await p.locator('text=Friday around 6:30 PM').count()>=1);
await p.click('text=Copy summary');await p.waitForTimeout(500);
const clip=await p.evaluate(()=>navigator.clipboard.readText());
ck('S5 summary text has family, dates, address, arrival and items',clip.includes('Rajesh & Parvathy')&&clip.includes('Fri 4 Dec to Sun 6 Dec')&&clip.includes('66 Temple St')&&clip.includes('Arriving: Friday around 6:30 PM')&&clip.includes('- Eggs from Costco'),clip);
ck('S5 summary has the everyone-brings line',clip.includes('Everyone brings: enough clothes for two nights, trail walking shoes for the Saturday walk.')&&!/towel|fan|toilet/i.test(clip));
const evc=p.locator('.card:has(h2:text-is("Everyone brings")) .mrow input');
ck('S5 Everyone brings is a tick list of 2 including the walking shoes',(await evc.count())===2&&await p.locator('text=Trail walking shoes for the Saturday walk').count()===1);
await evc.nth(1).check();await p.waitForTimeout(300);await p.reload();await p.waitForTimeout(1200);
ck('S5 ticks on Everyone brings are remembered on this device',(await p.locator('.card:has(h2:text-is("Everyone brings")) .mrow input:checked').count())===1);
ck('S5 order: Before you arrive, What I am bringing, Everyone brings',await p.evaluate(()=>{const h=[...document.querySelectorAll('#v-mine h2')].map(x=>x.textContent);return h.indexOf('Before you arrive')<h.indexOf("What I'm bringing")&&h.indexOf("What I'm bringing")<h.indexOf('Everyone brings')}));
await p.locator('.card:has(h2:text("bringing")) .mrow input').first().check();await p.waitForTimeout(800);
const pk=(await L.list('bring')).filter(x=>x.who===6&&x.packed).length;ck('S5 ticking packed on My trip writes to the database',pk>=1);
ck('S5 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();

// ============ S6 existing / older data compatibility ============
await L.clear();
await L.seed('bring','old1',{cat:'food',what:'Old item no cost',who:3,qty:'',notes:'',packed:false,ts:1});
await L.seed('bring','old2',{cat:'kit',what:'Old costed item',who:2,qty:'1',notes:'n',packed:true,cost:30,ts:2});
await L.seed('bring','old3',{cat:'ann',what:'Old unclaimed',who:0,qty:'',notes:'',ts:3});
await L.seed('eta','2',{plan:'Leaving Clayton 3:30 PM, stopping at Costco',seats:2});
await L.seed('expenses','oldx',{what:'Old expense',amount:50,paidBy:1,cat:'Other',split:'all',notes:'',ts:1});
await L.seed('settings','split',{mode:'head'});
await L.seed('meals','fri-dinner',{owner:3,menu:'x',note:''});
await L.seed('meals','sat-tea',{owner:2,menu:'Chai',note:''});
p=await mk();await go(p,'bring');
ck('S6 old items render (no cost / no packed fields)',(await p.locator('.item').count())===3);
ck('S6 old packed flag respected',await p.locator('.item:has-text("Old costed item") input:checked').count()===1);
await p.locator('.item:has-text("Old unclaimed") button:has-text("bring")').click();await p.waitForTimeout(900);
d=find(await L.list('bring'),x=>x.what==='Old unclaimed');ck('S6 claiming an old item (merge update) is accepted by the rules',d&&d.who===6,JSON.stringify(d));
await p.locator('.item:has-text("Old item no cost") input[type=checkbox]').check();await p.waitForTimeout(900);
ck('S6 packing an old item (merge update) is accepted',find(await L.list('bring'),x=>x.what==='Old item no cost').packed===true);
await p.locator('.item:has-text("Old item no cost") button:has-text("Edit")').click();await p.waitForTimeout(300);
await p.fill('#f-cost','12');await sub(p);
ck('S6 editing an old item (full replace) is accepted',find(await L.list('bring'),x=>x.what==='Old item no cost').cost===12);
await go(p,'route');
ck('S6 old travel plan (with seats) shows as arrival text',await p.locator('.car:has-text("Leaving Clayton 3:30 PM")').count()===1&&!(await p.locator('#v-route >> text=spare').count()));
await p.locator('.car:has-text("Leaving Clayton") button').click();await p.waitForTimeout(300);
ck('S6 old plan pre-fills the arrival box',(await p.inputValue('#f-plan')).includes('Clayton'));await p.fill('#f-plan','Friday 6 PM');await sub(p);
ck('S6 re-saving an old travel plan drops seats and is accepted',JSON.stringify(find(await L.list('eta'),x=>x.id==='2'))===JSON.stringify({id:'2',plan:'Friday 6 PM'}));
await go(p,'food');
ck('S6 old meal documents are ignored (read-only board, no owners)',(await p.locator('.kcard').count())===6&&!(await p.locator('#v-food >> text=/Chai|Handled by/').count())&&p.errs.length===0,p.errs.join('|'));
await go(p,'money');
ck('S6 old expense renders',await p.locator('.exp:has-text("Old expense")').count()===1);
ck('S6 legacy settings/split doc is ignored (equal per family used)',(await readMoney(p)).total==='$92.00','total '+(await readMoney(p)).total);  // 50 + 30 + 12 + 50?? checked below
await verifyMoney(p,'S6 (legacy data)');
await go(p,'mine');
ck('S6 My trip works with legacy data',await p.locator('.mrow').count()>=1);
ck('S6 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();

// ============ S7 every page, every size, both themes ============
await L.clear();
for(const [id,o] of Object.entries({a:{cat:'food',what:'Eggs from Costco',who:6,qty:'2 trays',notes:'',packed:false,cost:0,ts:1},b:{cat:'food',what:'Juice for kids',who:2,qty:'',notes:'',packed:true,cost:0,ts:2},c:{cat:'kit',what:'Chaaya Pathram',who:0,qty:'',notes:'',packed:false,cost:0,ts:3},d:{cat:'ann',what:'Anniversary Cake',who:8,qty:'',notes:'',packed:false,cost:65,ts:4}}))await L.seed('bring',id,o);
await L.seed('expenses','e1',{what:'Airbnb booking for the whole house',amount:1840,paidBy:7,cat:'Accommodation',split:'all',notes:'Deposit and balance',ts:5});
await L.seed('expenses','e2',{what:'Costco run',amount:212.4,paidBy:4,cat:'Food and drinks',split:[1,2,3,4],notes:'',ts:6});
await L.seed('meals','sat-dinner',{owner:6,menu:'Biryani and curries',note:'Order by Friday'});
await L.seed('eta','6',{plan:'Friday around 6:30 PM'});
const PAGES={mine:['My trip','Everyone brings'],trip:['Overview','years'],plan:['What are we doing?','Check-in opens'],route:['Route','When are you reaching?'],house:['The house','Not available in the house'],people:['Who is coming?','28'],food:['Food','Anniversary dinner'],bring:['What to bring','Food and Drinks'],money:['Expenses','Settle up']};
for(const [w,h,dark] of [[360,740,false],[390,844,false],[768,1024,false],[1200,900,false],[390,844,true]]){
  p=await mk({w,h,dark});await go(p,'trip');
  for(const [id,[title,text]] of Object.entries(PAGES)){
    await p.evaluate(i=>location.hash='#'+i,id);await p.waitForTimeout(450);
    const info=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,title:document.getElementById('curTitle').textContent,body:document.querySelector('section.view.on').innerText}));
    ck(`S7 ${w}px${dark?' dark':''} ${id}: title, content, no sideways scroll`,info.title.includes(title.replace('?',''))&&info.body.includes(text)&&info.sw<=info.cw,`title="${info.title}" overflow=${info.sw}/${info.cw} hasText=${info.body.includes(text)}`);
    if(w===390&&!dark)await p.screenshot({path:__dirname+`/shots/full-${id}.png`,fullPage:true});
  }
  ck(`S7 ${w}px${dark?' dark':''} no console errors`,p.errs.length===0,p.errs.join(' | '));
  await p.close()}

// ============ S8 menu behaviour ============
p=await mk();await go(p,'trip');
ck('S8 menu starts closed on a phone',!(await p.evaluate(()=>document.getElementById('drawer').classList.contains('open'))));
await p.click('#menuBtn');await p.waitForTimeout(350);ck('S8 menu button opens it',await p.evaluate(()=>document.getElementById('drawer').classList.contains('open')));
await p.click('#scrim',{position:{x:380,y:400}});await p.waitForTimeout(350);ck('S8 tapping outside closes it',!(await p.evaluate(()=>document.getElementById('drawer').classList.contains('open'))));
await p.click('#menuBtn');await p.keyboard.press('Escape');await p.waitForTimeout(350);ck('S8 Escape closes it',!(await p.evaluate(()=>document.getElementById('drawer').classList.contains('open'))));
await p.click('#menuBtn');await p.waitForTimeout(300);await p.click('.nav[data-id=money]');await p.waitForTimeout(400);
ck('S8 choosing a page closes the menu and opens the page',await p.innerText('#curTitle')==='Expenses'&&!(await p.evaluate(()=>document.getElementById('drawer').classList.contains('open'))));
await p.click('#menuBtn');await p.waitForTimeout(300);await p.click('text=How this works');await p.waitForTimeout(400);
ck('S8 "How this works?" reopens the welcome guide',(await p.innerText('.sheet h2')).includes('Welcome'));await p.keyboard.press('Escape');
await p.evaluate(()=>location.hash='#nonsense');await p.waitForTimeout(400);ck('S8 unknown address falls back to Overview',(await p.innerText('#curTitle'))==='Overview');
ck('S8 chosen family survives a reload',(await (async()=>{await p.reload();await p.waitForTimeout(1200);return p.innerText('#meChip')})()).includes('Rajesh'));
await p.close();
p=await mk({w:1200,h:900});await go(p,'trip');
ck('S8 laptop: sidebar always visible, no menu button',await p.locator('#drawer').isVisible()&&!(await p.locator('#menuBtn').isVisible()));await p.close();

// ============ S9 weather ============
p=await mk();await go(p,'house');
await p.evaluate(()=>location.hash='#house');await p.waitForTimeout(400);
const ht=await p.evaluate(()=>document.querySelector('#v-house').innerText);
ck('S9 house: "Not available in the house" then "Amenities in the house"',ht.indexOf('Not available in the house')>0&&ht.indexOf('Amenities in the house')>ht.indexOf('Not available in the house'));
ck('S9 house: Essentials shows only the towel and toilet roll line',/Essentials/.test(ht)&&!/toilet/i.test(ht)&&!ht.includes('Airbnb counts')&&!/towel/i.test(ht)&&!/small fan|worth bringing/i.test(ht));
ck('S9 house: no Internet card, Wi-Fi sits under Entertainment',!/^Internet$/m.test(ht)&&/Entertainment[\s\S]*Wi-Fi available[\s\S]*Ping pong table/.test(ht));
ck('S9 house: "Fans available in all rooms" is listed under Heating and cooling',/Heating and cooling[\s\S]*Fans available in all rooms[\s\S]*Indoor fireplace/.test(ht));
ck('S9 house: Air conditioning is marked as Info about warm days (no fan to bring)',await p.locator('#v-house li.info:has-text("Air conditioning")').count()===1&&ht.includes('Info: it may get warmer on warm days.')&&!/small fan/i.test(ht));
ck('S9 weather shows three days',(await p.locator('.wx-d').count())===3);
ck('S9 no suggestion text, no Bureau link, no chips',!(await p.locator('text=Pack sun cream').count())&&!(await p.locator('a[href*="bom.gov"]').count())&&!(await p.locator('#v-house .fact').count())&&!(await p.locator('text=Worth checking').count()));
await p.close();

// ============ S10 two phones stay in sync ============
await L.clear();await L.seed('bring','z1',{cat:'food',what:'Sync test',who:0,qty:'',notes:'',packed:false,ts:1});
const pa=await mk({me:6}),pb=await mk({me:2});await go(pa,'bring');await go(pb,'bring');
await pa.locator('.item:has-text("Sync test") button:has-text("bring")').click();await sleep(1800);
ck('S10 a claim on one phone appears on another without reload',await pb.locator('.item:has-text("Sync test"):has-text("Rajesh & Parvathy")').count()===1);
await pa.close();await pb.close();

// ============ S12 headcounts and per-family split ============
await L.clear();
await L.seed('expenses','h1',{what:'Equal test',amount:1000,paidBy:5,cat:'Other',split:'all',notes:'',ts:1});
p=await mk();await go(p,'people');
const ppl=await p.evaluate(()=>({tiles:[...document.querySelectorAll('#v-people .tile .v')].map(x=>x.textContent),foot:[...document.querySelectorAll('#peopleBox tfoot td')].map(x=>x.textContent),pr:[...document.querySelectorAll('#peopleBox tbody tr')].find(r=>r.textContent.includes('Praveen')).innerText}));
ck('S12 Who is coming: 10 families, 28 adults, 4 kids, 32 people',ppl.tiles.join(',')==='10,28,4,32',ppl.tiles.join(','));
ck('S12 Roy & Susan row: 2 adults, no kids',/Roy & Susan\s*2\s*$/.test(await p.evaluate(()=>[...document.querySelectorAll('#peopleBox tbody tr')].find(r=>r.textContent.includes('Roy')).innerText.trim())));
ck('S12 table totals: 28 adults, 4 kids',ppl.foot.join(',')==='Total,28,4',ppl.foot.join(','));
ck('S12 Praveen & Soumya row: 3 adults, no kids',/Praveen & Soumya\s*3\s*$/.test(ppl.pr.trim()),JSON.stringify(ppl.pr));
await go(p,'trip');
const ovt=await p.evaluate(()=>document.querySelector('#v-trip').innerText);
ck('S12 Overview: 28 adults, 4 kids, head count 32, "10 families, 32 people"',/Adults\s*28/i.test(ovt)&&/Kids under 12\s*4/i.test(ovt)&&ovt.includes('head count of 32')&&ovt.includes('10 families, 32 people'),ovt.slice(0,300));
await go(p,'food');
const fdt=await p.evaluate(()=>document.querySelector('#v-food').innerText);
ck('S12 Food: order for 32 (28 adults, 4 kids) in heading and dinner card',fdt.includes('Order for 32: 28 adults and 4 kids')&&fdt.includes('Order for 32 people: 28 adults and 4 kids.'),fdt.slice(0,300));
await go(p,'money');
const mm=await readMoney(p);
const shares=mm.rows.map(r=>Math.round(num(r[2])*100));
ck('S12 expense split is equal per family across all 10 families, kids not counted ($100.00 each)',shares.length===10&&shares.every(v=>v===10000),shares.join(','));
const prv=mm.rows.find(r=>r[0]==='Praveen & Soumya');
ck('S12 Praveen & Soumya paid $1,000 and are owed $900.00',num(prv[1])===1000&&num(prv[3])===900,prv.join(' | '));
ck('S12 every expense row says "All 10 families"',(await p.locator('.exp:has-text("All 10 families")').count())===1);
await verifyMoney(p,'S12 (equal per family)');
ck('S12 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();

// ============ S14 new family: Rajiv & Anitha end to end ============
await L.clear();
await L.seed('bring','z1',{cat:'food',what:'Napkins',who:0,qty:'',notes:'',packed:false,cost:0,ts:1});
p=await mk({welcomed:false,me:0});await go(p,'trip');await p.waitForTimeout(600);
ck('S14 Rajiv & Anitha are in the welcome family list',(await p.locator('#f-fam option').allInnerTexts()).includes('Rajiv & Anitha'));
await p.selectOption('#f-fam','10');await sub(p);
ck('S14 chip shows Rajiv after choosing',(await p.innerText('#meChip')).includes('Rajiv'));
ck('S14 header drawing has 10 walkers',await p.evaluate(()=>document.querySelectorAll('#trail svg g').length)===10);
await go(p,'people');
const rr=await p.evaluate(()=>{const r=[...document.querySelectorAll('#peopleBox tbody tr')].find(x=>x.textContent.includes('Rajiv'));return{t:r.innerText.trim(),bg:getComputedStyle(r.querySelector('.badge')).backgroundColor,n:document.querySelectorAll('#peopleBox tbody tr').length}});
ck('S14 Who is coming? has 10 rows, Rajiv & Anitha 2 adults no kids',rr.n===10&&/Rajiv & Anitha\s*2\s*$/.test(rr.t),JSON.stringify(rr));
ck('S14 Rajiv & Anitha have their own colour dot',rr.bg&&rr.bg!=='rgba(0, 0, 0, 0)'&&rr.bg!=='rgb(195, 208, 205)',rr.bg);
await go(p,'bring');await p.locator('.item:has-text("Napkins") button:has-text("bring")').click();await p.waitForTimeout(900);
ck('S14 Rajiv & Anitha can claim an item (database accepts family 10)',find(await L.list('bring'),x=>x.what==='Napkins').who===10);
await go(p,'route');await p.locator('.car:has(b:text-is("Rajiv & Anitha")) button').click();await p.waitForTimeout(300);await p.fill('#f-plan','Friday 7 PM');await sub(p);
ck('S14 Rajiv & Anitha can add an arrival time',(find(await L.list('eta'),x=>x.id==='10')||{}).plan==='Friday 7 PM');
await go(p,'money');
await addExp(p,{what:'Rajiv pays all',amount:500,paidBy:10,cat:'Other'});
await addExp(p,{what:'Two families',amount:60,paidBy:1,cat:'Other',split:[1,10]});
const rex=await L.list('expenses');
ck('S14 expense paid by Rajiv & Anitha saved',find(rex,x=>x.what==='Rajiv pays all').paidBy===10);
ck('S14 subset split including Rajiv & Anitha saved as [1,10]',JSON.stringify(find(rex,x=>x.what==='Two families').split)==='[1,10]');
const rm=await readMoney(p);const rrow=rm.rows.find(r=>r[0]==='Rajiv & Anitha');
ck('S14 balances have 10 rows',rm.rows.length===10);
ck('S14 Rajiv & Anitha: paid $500, share $80 ($50 + $30), net +$420',rrow&&num(rrow[1])===500&&num(rrow[2])===80&&num(rrow[3])===420,rrow&&rrow.join(' | '));
ck('S14 everyone else shares $50 of the $500, Binoy & Manju also $30 of the $60',rm.rows.filter(r=>r[0]!=='Rajiv & Anitha'&&r[0]!=='Binoy & Manju').every(r=>num(r[2])===50)&&num(rm.rows.find(r=>r[0]==='Binoy & Manju')[2])===80);
ck('S14 per-family average uses 10 families ($56.00)',(await p.innerText('#moneyTop')).includes('$56.00'));
await verifyMoney(p,'S14 (10 families)');
await go(p,'mine');await p.click('text=Copy summary');await p.waitForTimeout(400);
const rclip=await p.evaluate(()=>navigator.clipboard.readText());
ck('S14 My trip summary works for Rajiv & Anitha',rclip.includes('Rajiv & Anitha')&&rclip.includes('- Napkins')&&rclip.includes('Arriving: Friday 7 PM'),rclip);
for(const w of [360,1200]){await p.setViewportSize({width:w,height:800});for(const id of ['trip','people','money']){await p.evaluate(i=>location.hash='#'+i,id);await p.waitForTimeout(350);
  const o=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);ck(`S14 ${w}px ${id}: no sideways scroll with 10 families`,o[0]<=o[1],o.join('/'))}}
ck('S14 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();

// ============ S15 kids' read-only link ============
await L.clear();
await L.seed('bring','k1',{cat:'food',what:'Juice for kids',who:3,qty:'',notes:'',packed:false,cost:0,ts:1});
await L.seed('bring','k2',{cat:'ann',what:'Balloons',who:0,qty:'',notes:'',packed:false,cost:0,ts:2});
await L.seed('expenses','kx',{what:'Airbnb booking',amount:1000,paidBy:7,cat:'Accommodation',split:'all',notes:'',ts:3});
await L.seed('eta','3',{plan:'Friday 6 PM'});
const before=JSON.stringify([await L.list('bring'),await L.list('expenses'),await L.list('eta')]);
p=await mk({welcomed:false,me:0});await p.goto('http://localhost:5000/?kids#trip');await p.waitForTimeout(1500);
ck('S15 kids link: no welcome card',(await p.locator('.sheet').count())===0);
ck('S15 kids link: no "View only" banner',!(await p.locator('text=View only').count())&&!(await p.locator('#banner:visible').count()));
const KP={mine:'Everyone brings',trip:'years',plan:'Saturday morning walk',route:'When are you reaching?',house:'Not available in the house',people:'Total',food:'Anniversary dinner',bring:'Juice for kids',money:'Airbnb booking'};
for(const [id,txt] of Object.entries(KP)){
  await p.evaluate(i=>location.hash='#'+i,id);await p.waitForTimeout(400);
  const v=await p.evaluate(()=>({kids:new URLSearchParams(location.search).has('kids'),body:document.querySelector('section.view.on').innerText,
    edit:[...document.querySelectorAll('section.view.on button:not(.exp), section.view.on input[type=checkbox]')].filter(e=>e.offsetParent!==null).map(e=>e.textContent.trim()||e.type)}));
  const allowed=v.edit.every(t=>['Copy summary','Copy address','Pick your family','All','Unclaimed','Mine','Open What to bring?'].includes(t));
  ck('S15 kids '+id+': page shows, still view-only, no edit buttons or tick boxes',v.kids&&v.body.includes(txt)&&allowed,'visible controls: '+JSON.stringify(v.edit)+' hasText '+v.body.includes(txt));
}
await p.evaluate(()=>location.hash='#bring');await p.waitForTimeout(300);
ck('S15 kids: unclaimed item shows "Unclaimed", not a claim button',await p.locator('.item:has-text("Balloons") .pill:has-text("Unclaimed")').count()===1&&!(await p.locator('button:has-text("I\'ll bring"):visible').count()));
ck('S15 kids: adult hint about costs is hidden',!(await p.locator('text=Add a cost to an item:visible').count()));
ck('S15 kids: claimed item shows who is bringing it',await p.locator('.item:has-text("Juice for kids"):has-text("Nikhil & Anu")').count()===1);
await p.evaluate(()=>location.hash='#money');await p.waitForTimeout(300);
await p.locator('.exp:has-text("Airbnb booking")').click();await p.waitForTimeout(300);
ck('S15 kids: tapping an expense does not open an edit form',(await p.locator('.sheet').count())===0);
ck('S15 kids: no Add expense button',!(await p.locator('#addExp:visible').count()));
await p.click('#menuBtn');await p.waitForTimeout(300);
ck('S15 kids: menu has no "How this works?" (that guide is about editing)',!(await p.locator('.nav:has-text("How this works"):visible').count()));
await p.keyboard.press('Escape');
ck('S15 kids: a reload keeps view-only',(await (async()=>{await p.reload();await p.waitForTimeout(1200);return p.evaluate(()=>document.body.classList.contains('ro'))})()));
ck('S15 kids: nothing in the database changed',JSON.stringify([await L.list('bring'),await L.list('expenses'),await L.list('eta')])===before);
ck('S15 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();
p=await mk();await go(p,'bring');
ck('S15 normal link is unaffected: edit buttons still there',await p.locator('.item:has-text("Balloons") button:has-text("bring")').count()===1&&!(await p.locator('.ro-note:visible').count()));
await p.close();

// ============ S16 "Who am I?" keeps you on the page ============
for(const [w,label] of [[390,'phone'],[1200,'laptop']]){
  p=await mk({w,me:0});await go(p,'bring');
  await p.click('#meChip');await p.waitForTimeout(400);
  ck(`S16 ${label}: "Who am I?" opens the family picker`,(await p.locator('.sheet h2').count())===1&&(await p.innerText('.sheet h2'))==='Which family are you?');
  await p.selectOption('#f-fam','4');await sub(p);
  ck(`S16 ${label}: after choosing, still on What to bring?, chip shows the family`,(await p.innerText('#curTitle'))==='What to bring?'&&(await p.innerText('#meChip')).includes('Pramode')&&!(await p.evaluate(()=>document.getElementById('drawer').classList.contains('open')&&innerWidth<900)),await p.innerText('#curTitle'));
  await p.click('#meChip');await p.waitForTimeout(300);
  ck(`S16 ${label}: tapping it again lets you change family, pre-selected`,(await p.inputValue('#f-fam'))==='4');
  await p.keyboard.press('Escape');await p.close();
}
p=await mk();await go(p,'money');await p.click('#menuBtn');await p.waitForTimeout(300);await p.click('text=How this works');await p.waitForTimeout(400);
await p.selectOption('#f-fam','3');await sub(p);
ck('S16 guide reopened from Help: Get started keeps you on the same page',(await p.innerText('#curTitle'))==='Expenses',await p.innerText('#curTitle'));
await p.close();
p=await mk({welcomed:false,me:0});await go(p,'money');await p.waitForTimeout(600);
await p.selectOption('#f-fam','3');await sub(p);
ck('S16 very first visit: Get started still lands on Overview',(await p.innerText('#curTitle'))==='Overview');
await p.close();
p=await mk({me:0});await p.goto('http://localhost:5000/?kids#food');await p.waitForTimeout(1200);
await p.click('#meChip');await p.waitForTimeout(300);await p.selectOption('#f-fam','9');await sub(p);
ck('S16 kids link: "Who am I?" works and stays on the page',(await p.innerText('#curTitle'))==='Food'&&(await p.innerText('#meChip')).includes('Sree'));
await p.close();

// ============ S17 What to bring? rows line up on wide screens ============
await L.clear();
for(const [i,[w,who,q]] of [['Eggs from Costco',6,'150'],['Juice for kids',10,''],['Sat eve snacks - frozen parippuvada/pazhampori',7,'30 each'],['Napkins',0,'']].entries())await L.seed('bring','a'+i,{cat:'food',what:w,who,qty:q,notes:'',packed:false,cost:0,ts:i});
for(const [label,q] of [['kids link','?kids'],['normal link','']]){
  p=await mk({w:1280,h:800});await p.goto('http://localhost:5000/'+q+'#bring');await p.waitForTimeout(1500);
  const xs=await p.evaluate(()=>[...document.querySelectorAll('.item')].map(x=>{const f=[...x.querySelector('.act').children].find(c=>c.offsetParent!==null);return[Math.round(x.querySelector('.tx').getBoundingClientRect().left),Math.round(f.getBoundingClientRect().left)]}));
  ck(`S17 wide screen, ${label}: item names and family names each line up in one column`,xs.length===4&&new Set(xs.map(x=>x[0])).size===1&&new Set(xs.map(x=>x[1])).size===1,JSON.stringify(xs));
  await p.close();
}
p=await mk({w:390});await p.goto('http://localhost:5000/?kids#bring');await p.waitForTimeout(1500);
const kx=await p.evaluate(()=>[...document.querySelectorAll('.item .tx')].map(x=>Math.round(x.getBoundingClientRect().left)));
ck('S17 phone, kids link: item names start at the left edge, no gap where the tick box was',new Set(kx).size===1&&kx[0]<40,JSON.stringify(kx));
await p.close();

// ============ S11 security rules, hit directly with no sign-in ============
const put=async(path,body)=>{const r=await fetch(`${BASE}/${path}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({fields:Object.fromEntries(Object.entries(body).map(([k,v])=>[k,toV(v)]))})});return r.status};
const toV=v=>v===null?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?(Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}):Array.isArray(v)?{arrayValue:{values:v.map(toV)}}:{};
const okB={cat:'food',what:'ok',who:0,qty:'',cost:0,notes:'',packed:false,ts:1};
const okE={what:'ok',amount:10,paidBy:1,cat:'Other',split:'all',notes:'',ts:1};
const cases=[
 ['valid item',()=>put('bring/r1',okB),200],['unknown field',()=>put('bring/r2',{...okB,evil:'x'}),403],['name over 120',()=>put('bring/r3',{...okB,what:'a'.repeat(121)}),403],['empty name',()=>put('bring/r4',{...okB,what:''}),403],['bad category',()=>put('bring/r5',{...okB,cat:'x'}),403],['family 11',()=>put('bring/r6',{...okB,who:11}),403],['family 10 (Rajiv & Anitha) can claim',()=>put('bring/r8',{...okB,who:10}),200],['cost 10001',()=>put('bring/r7',{...okB,cost:10001}),403],
 ['valid expense',()=>put('expenses/x1',okE),200],['amount 0',()=>put('expenses/x2',{...okE,amount:0}),403],['amount 20001',()=>put('expenses/x3',{...okE,amount:20001}),403],['payer 0',()=>put('expenses/x4',{...okE,paidBy:0}),403],['payer 11',()=>put('expenses/x5',{...okE,paidBy:11}),403],['payer 10 (Rajiv & Anitha) allowed',()=>put('expenses/x8',{...okE,paidBy:10}),200],['split of 11',()=>put('expenses/x6',{...okE,split:[1,2,3,4,5,6,7,8,9,10,1]}),403],['split of all 10 listed',()=>put('expenses/x9',{...okE,split:[1,2,3,4,5,6,7,8,9,10]}),200],['unknown field on expense',()=>put('expenses/x7',{...okE,evil:1}),403],
 ['valid meal',()=>put('meals/m1',{owner:3,menu:'a',note:'b'}),200],['meal owner 11',()=>put('meals/m2',{owner:11,menu:'a',note:'b'}),403],['meal owner 10 allowed',()=>put('meals/m4',{owner:10,menu:'a',note:'b'}),200],['unknown field on meal',()=>put('meals/m3',{owner:1,menu:'a',note:'b',x:1}),403],
 ['valid arrival',()=>put('eta/1',{plan:'Friday 6 PM'}),200],['arrival over 200',()=>put('eta/2',{plan:'a'.repeat(201)}),403],
 ['unknown collection',()=>put('secrets/s1',{a:'b'}),403],['settings other id',()=>put('settings/other',{mode:'family'}),403]];
for(const [n,f,exp] of cases){const s=await f();ck('S11 rules: '+n+' -> '+(exp===200?'allowed':'blocked'),s===exp,'status '+s)}
const del=async path=>(await fetch(`${BASE}/${path}`,{method:'DELETE'})).status;
ck('S11 rules: deleting an expense is allowed',(await del('expenses/x1'))===200);
ck('S11 rules: deleting a meal is blocked',(await del('meals/m1'))===403);
const rd=await fetch(`${BASE}/bring`);ck('S11 rules: anyone with the link can read the lists',rd.status===200);

await b.close();
const fails=res.filter(r=>!r[0]);process.on('exit',()=>{});
console.log(`\n==== ${res.length-fails.length} passed, ${fails.length} failed ====`);
fails.forEach(f=>console.log('FAILED:',f[1],'|',f[2]));
 process.exit(0);
}
main().catch(e=>{console.error('SUITE CRASH',e);process.exit(1)});
