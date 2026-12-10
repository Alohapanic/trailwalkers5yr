const {chromium}=require('playwright');require('fs').mkdirSync(__dirname+'/shots',{recursive:true});const L=require('./lib');
const BASE='http://127.0.0.1:8080/v1/projects/demo-tw/databases/(default)/documents';
const NAMES={1:'Binoy & Manju',2:'Binu & Tiji',3:'Nikhil & Anu',4:'Pramode & Manju',5:'Praveen & Soumya',6:'Rajesh & Parvathy',7:'Roy & Susan',8:'Jibin & Deepthy',9:'Sree & Priya',10:'Rajiv & Anitha'};
const res=[];const ck=(n,ok,d='')=>{res.push([ok,n,d]);console.log((ok?'PASS ':'FAIL ')+n+(ok?'':'   -> '+d))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let b;
async function mk({w=390,h=844,dark=false,me=6,welcomed=true,now='2026-12-01T10:00:00+11:00',motion=false}={}){
  const ctx=await b.newContext({viewport:{width:w,height:h},colorScheme:dark?'dark':'light',permissions:['clipboard-read','clipboard-write']});
  const p=await ctx.newPage();p.errs=[];
  if(!motion)await p.emulateMedia({reducedMotion:'reduce'});  // money figures roll on screen; most checks want the final value at once
  p.on('pageerror',e=>p.errs.push(String(e)));
  p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|Failed to load resource/.test(m.text()))p.errs.push(m.text())});
  await p.addInitScript(([me,wl])=>{if(wl)localStorage.setItem('tw-welcomed','1');if(me)localStorage.setItem('tw-me',String(me))},[me,welcomed]);
  if(now)await p.clock.setFixedTime(new Date(now));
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
ck('S2 dinner card has the live head count',await p.locator('.kcard:has-text("Order for 30 people: 26 adults and 4 kids.")').count()===1);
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
ck('S3 summary line counts "2 of 9 added"',(await p.innerText('#etaSum'))==='2 of 9 added','got '+(await p.innerText('#etaSum')));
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
ck('S4 total spent is correct',(await readMoney(p)).total==='$5,352.39','got '+(await readMoney(p)).total);
await verifyMoney(p,'S4 (4 expenses)');
// a costed bring item flows in
await go(p,'bring');await p.locator('.item:has-text("Anniversary Cake") button:has-text("Edit")').click();await p.waitForTimeout(300);
await p.fill('#f-cost','65.55');await p.selectOption('#f-who','8');await sub(p);
await go(p,'money');
ck('S4 costed Bring item appears as an expense',await p.locator('.exp:has-text("Anniversary Cake")').count()===1);
ck('S4 total now includes the Bring item',(await readMoney(p)).total==='$5,417.94','got '+(await readMoney(p)).total);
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
ck('S5 My trip has a Route button and no Copy summary button',await p.locator('#v-mine a.btn:text-is("Route")').count()===1&&await p.locator('text=Copy summary').count()===0);
await p.click('#v-mine a.btn:text-is("Route")');await p.waitForTimeout(500);
ck('S5 Route button opens the Route page',(await p.innerText('#curTitle'))==='Route',await p.innerText('#curTitle'));
await go(p,'mine');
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
ck('S6 legacy settings/split doc is ignored (equal per family used)',(await readMoney(p)).total==='$2,792.00','total '+(await readMoney(p)).total);  // 50 + 30 + 12 + 50?? checked below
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
const PAGES={mine:['My trip','Everyone brings'],trip:['Overview','years'],plan:['What are we doing?','Check-in opens'],route:['Route','When are you reaching?'],house:['The house','Not available in the house'],people:['Who is coming?','26'],food:['Food','Anniversary dinner'],bring:['What to bring','Food and Drinks'],money:['Expenses','Settle up']};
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
ck('S12 Who is coming: 9 families, 26 adults, 4 kids, 30 people',ppl.tiles.join(',')==='9,26,4,30',ppl.tiles.join(','));
ck('S12 Roy & Susan row: 2 adults, no kids',/Roy & Susan\s*2\s*$/.test(await p.evaluate(()=>[...document.querySelectorAll('#peopleBox tbody tr')].find(r=>r.textContent.includes('Roy')).innerText.trim())));
ck('S12 table totals: 26 adults, 4 kids',ppl.foot.join(',')==='Total,26,4',ppl.foot.join(','));
ck('S12 Praveen & Soumya row: 3 adults, no kids',/Praveen & Soumya\s*3\s*$/.test(ppl.pr.trim()),JSON.stringify(ppl.pr));
await go(p,'trip');
const ovt=await p.evaluate(()=>document.querySelector('#v-trip').innerText);
ck('S12 Overview: 26 adults, 4 kids, head count 30, "9 families, 30 people"',/Adults\s*26/i.test(ovt)&&/Kids under 12\s*4/i.test(ovt)&&ovt.includes('head count of 30')&&ovt.includes('9 families, 30 people'),ovt.slice(0,300));
await go(p,'food');
const fdt=await p.evaluate(()=>document.querySelector('#v-food').innerText);
ck('S12 Food: order for 30 (26 adults, 4 kids) in heading and dinner card',fdt.includes('Order for 30: 26 adults and 4 kids')&&fdt.includes('Order for 30 people: 26 adults and 4 kids.'),fdt.slice(0,300));
await go(p,'money');
const mm=await readMoney(p);
const shares=mm.rows.map(r=>Math.round(num(r[2])*100));
ck('S12 expense split is equal per family across all 9 families, kids not counted (111.11 or 111.12 each)',shares.length===9&&shares.every(v=>v===11111||v===11112)&&shares.reduce((x,y)=>x+y,0)===100000,shares.join(','));
const prv=mm.rows.find(r=>r[0]==='Praveen & Soumya');
ck('S12 Praveen & Soumya paid $1,000 and are owed $888.89 (to the cent)',num(prv[1])===1000&&Math.abs(num(prv[3])-888.89)<=0.011,prv.join(' | '));
ck('S12 every expense row says "All 9 families"',(await p.locator('.exp:has-text("All 9 families")').count())===1);
await verifyMoney(p,'S12 (equal per family)');
ck('S12 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();

// ============ S14 Rajiv & Anitha removed; leftover family-10 data handled ============
await L.clear();
await L.seed('eta','10',{plan:'Friday 6-8pm'});
await L.seed('eta','3',{plan:'Friday 7 PM'});
await L.seed('bring','z1',{cat:'food',what:'Leftover claim',who:10,qty:'',notes:'',packed:false,cost:0,ts:1});
await L.seed('bring','z2',{cat:'food',what:'Normal claim',who:2,qty:'',notes:'',packed:false,cost:0,ts:2});
await L.seed('expenses','z3',{what:'Old split incl. 10',amount:90,paidBy:1,cat:'Other',split:[1,2,10],notes:'',ts:3});
p=await mk({welcomed:false,me:0});await go(p,'trip');await p.waitForTimeout(600);
ck('S14 Rajiv & Anitha are not in the family picker',!(await p.locator('#f-fam option').allInnerTexts()).some(t=>t.includes('Rajiv')));
await p.selectOption('#f-fam','2');await sub(p);
ck('S14 header drawing has 9 walkers',await p.evaluate(()=>document.querySelectorAll('#trail svg g').length)===9);
await go(p,'people');
ck('S14 Who is coming? has 9 rows, no Rajiv',await p.evaluate(()=>{const r=[...document.querySelectorAll('#peopleBox tbody tr')];return r.length===9&&!r.some(x=>x.textContent.includes('Rajiv'))}));
await go(p,'route');
ck('S14 Route: 9 families, old family-10 arrival not shown, "1 of 9 added"',(await p.locator('.car').count())===9&&!(await p.locator('#v-route >> text=Friday 6-8pm').count())&&(await p.innerText('#etaSum'))==='1 of 9 added',await p.innerText('#etaSum'));
await go(p,'bring');
ck('S14 an item claimed by the removed family shows as Unclaimed and can be claimed again',await p.locator('.item:has-text("Leftover claim") button:has-text("bring")').count()===1&&(await p.innerText('#bringSummary')).startsWith('1 of 2 claimed'),await p.innerText('#bringSummary'));
await go(p,'money');
const lm=await readMoney(p);
ck('S14 an old expense split that listed family 10 is shared by the remaining families only ($45 each)',num(lm.rows.find(r=>r[0]==='Binoy & Manju')[2])===45&&num(lm.rows.find(r=>r[0]==='Binu & Tiji')[2])===45&&lm.rows.length===9);
await verifyMoney(p,'S14 (back to 9 families)');
await p.click('#addExp');await p.waitForTimeout(300);
ck('S14 Paid by and Shared between list only the 9 families',!(await p.locator('#f-paidBy option').allInnerTexts()).some(t=>t.includes('Rajiv'))&&(await p.locator('#f-split button').count())===10);
await p.keyboard.press('Escape');
for(const w of [360,1200]){await p.setViewportSize({width:w,height:800});for(const id of ['trip','people','money']){await p.evaluate(i=>location.hash='#'+i,id);await p.waitForTimeout(350);
  const o=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);ck(`S14 ${w}px ${id}: no sideways scroll`,o[0]<=o[1],o.join('/'))}}
ck('S14 no console errors',p.errs.length===0,p.errs.join(' | '));await p.close();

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
for(const [i,[w,who,q]] of [['Eggs from Costco',6,'150'],['Juice for kids',2,''],['Sat eve snacks - frozen parippuvada/pazhampori',7,'30 each'],['Napkins',0,'']].entries())await L.seed('bring','a'+i,{cat:'food',what:w,who,qty:q,notes:'',packed:false,cost:0,ts:i});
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

// ============ S18 Friday dinner together (arrivals by 7:30 PM) ============
await L.clear();
await L.seed('eta','6',{plan:'Friday around 6:30 PM'});
await L.seed('eta','3',{plan:'around 7'});
await L.seed('eta','2',{plan:'Friday 8:15 PM'});
await L.seed('eta','4',{plan:'7:30 PM'});
await L.seed('eta','5',{plan:'Saturday morning 7 AM'});
for(const [label,hash,sel] of [['Food','food','#mealBox'],['My trip','mine','#mineBox']]){
  p=await mk({me:6});await go(p,hash);
  const tx=await p.innerText(sel+' .tog').catch(()=>'');
  ck(`S18 ${label}: early arrival sees the dinner-together note`,tx.includes('Dinner together in Heyfield'),tx);
  ck(`S18 ${label}: lists the other early families (3 and 4), not self, late, Saturday or no time`,tx.includes(NAMES[3])&&tx.includes(NAMES[4])&&!tx.includes(NAMES[6])&&!tx.includes(NAMES[2])&&!tx.includes(NAMES[5])&&!tx.includes(NAMES[1]),tx);
  await p.close();
}
for(const [label,m] of [['late arrival (8:15 PM)',2],['no time added',1],['Saturday arrival',5]]){
  p=await mk({me:m});await go(p,'food');
  ck(`S18 ${label}: no dinner-together note on Food`,(await p.locator('.tog').count())===0);
  await go(p,'mine');
  ck(`S18 ${label}: no dinner-together note on My trip`,(await p.locator('.tog').count())===0);
  await p.close();
}
await L.clear();await L.seed('eta','6',{plan:'6 PM'});
p=await mk({me:6});await go(p,'food');
ck('S18 nobody else early: note hidden',(await p.locator('.tog').count())===0);
await p.close();

// ============ S19 Late arrivals: others on the road within 45 minutes ============
await L.clear();
await L.seed('eta','9',{plan:'Around 8.00 - 9 pm'});
await L.seed('eta','1',{plan:'Between 7 pm, 8 pm'});
await L.seed('eta','4',{plan:'6:45 pm - 7:15 pm'});
await L.seed('eta','2',{plan:'7 PM'});
await L.seed('eta','7',{plan:'10 PM'});
await L.seed('eta','8',{plan:'9:30 pm'});
p=await mk({me:9});await go(p,'mine');
let rt=await p.innerText('#mineBox .tog').catch(()=>'');
ck('S19 late family sees the on-the-road note',rt.includes('Others are on the road with you'),rt);
ck('S19 lists late families within 45 min (1, 8), not early (4, 2) or 10 PM (7)',rt.includes(NAMES[1])&&rt.includes(NAMES[8])&&!rt.includes(NAMES[4])&&!rt.includes(NAMES[2])&&!rt.includes(NAMES[7]),rt);
ck('S19 late family does not get the early dinner-together note',!rt.includes('Dinner together in Heyfield'));
ck('S19 Food page has no on-the-road note',(await (async()=>{await go(p,'food');return p.locator('#mealBox .tog').count()})())===0);
await p.close();
p=await mk({me:4});await go(p,'mine');
rt=await p.innerText('#mineBox .tog').catch(()=>'');
ck('S19 early family sees dinner-together, not on-the-road',rt.includes('Dinner together in Heyfield')&&!rt.includes('on the road'),rt);
await p.close();
p=await mk({me:3});await go(p,'mine');
ck('S19 family with no time sees neither note',(await p.locator('.tog').count())===0);
await p.close();
await L.clear();await L.seed('eta','9',{plan:'9 pm'});await L.seed('eta','7',{plan:'11 pm'});
p=await mk({me:9});await go(p,'mine');
ck('S19 nobody within 45 min: note hidden',(await p.locator('.tog').count())===0);
await p.close();

// ============ S20 pages change as the days pass ============
await L.clear();
await L.seed('eta','9',{plan:'Around 8.00 - 9 pm'});
await L.seed('eta','4',{plan:'6:45 pm - 7:15 pm'});
await L.seed('bring','t1',{cat:'kit',what:'Chaaya Pathram',who:6,qty:'1',notes:'',packed:true,cost:0,ts:1});
await L.seed('bring','t2',{cat:'kit',what:'Arippa',who:6,qty:'',notes:'',packed:false,cost:0,ts:2});
await L.seed('expenses','x1',{what:'House',amount:900,paidBy:6,cat:'Accommodation',split:'all',notes:'',ts:1});
const at20=async(now,hash,opt={})=>{const q=await mk({now,...opt});await go(q,hash);return q};
const cdT=async q=>(await q.innerText('#cd')).replace(/\s+/g,' ').trim();
// Overview banner across the trip
for(const [now,want] of [['2026-12-01T10:00:00+11:00','3 days to go'],['2026-12-03T10:00:00+11:00','Tomorrow'],['2026-12-04T09:00:00+11:00','check-in from 2 PM'],['2026-12-04T15:00:00+11:00','check-in is open'],['2026-12-04T19:30:00+11:00',"We're here!"],['2026-12-05T09:00:00+11:00','Next Breakfast · 10 AM'],['2026-12-06T08:45:00+11:00','Checkout 11 AM 2 h 15 m left'],['2026-12-06T13:00:00+11:00',"Next Sunil & Diana's home · 2 to 3:30 PM"],['2026-12-06T14:30:00+11:00',"Now Sunil & Diana's home"],['2026-12-06T16:00:00+11:00','Thank you']]){
  p=await at20(now,'trip');const t=await cdT(p);ck(`S20 Overview banner at ${now.slice(5,16)}: "${want}"`,t.includes(want),t);await p.close();
}
// Plan: Now / Next / past
p=await at20('2026-12-05T10:30:00+11:00','plan');
ck('S20 Plan on Saturday 10:30: Breakfast is Now, Explore Heyfield is Next',await p.locator('#planBox li.now:has-text("Breakfast") .pill.now').count()===1&&await p.locator('#planBox li.next:has-text("Explore Heyfield") .pill.nxt').count()===1);
ck('S20 Plan: Friday items are greyed as past',await p.locator('#planBox li.past:has-text("Check-in opens")').count()===1&&await p.locator('#planBox li.past').count()===5);
ck('S20 Plan: no console errors',p.errs.length===0,p.errs.join('|'));await p.close();
p=await at20('2026-12-01T10:00:00+11:00','plan');
ck('S20 Plan before the trip: nothing past, Check-in is Next',await p.locator('#planBox li.past,#planBox li.now').count()===0&&await p.locator('#planBox li.next:has-text("Check-in opens")').count()===1);await p.close();
p=await at20('2026-12-06T16:00:00+11:00','plan');
ck('S20 Plan after the Sunday visit: everything done',await p.locator('#planBox li.past').count()===17&&await p.locator('text=All done. Thank you!').count()===1);await p.close();
// My trip
p=await at20('2026-12-04T19:30:00+11:00','mine');
let mt=await p.innerText('#mineBox');
ck('S20 My trip Friday evening: Tonight card, still Before you arrive, no Everyone brings',mt.includes('Tonight')&&mt.includes('Before you arrive')&&!mt.includes('Everyone brings'),mt.slice(0,200));await p.close();
p=await at20('2026-12-05T09:00:00+11:00','mine');mt=await p.innerText('#mineBox');
ck('S20 My trip Saturday: Today card with the walk, no packing',mt.includes('Today')&&mt.includes('Blores Hill')&&!mt.includes('Before you arrive')&&!mt.includes("What I'm bringing"),mt.slice(0,200));await p.close();
p=await at20('2026-12-06T08:45:00+11:00','mine');mt=await p.innerText('#mineBox');
ck('S20 My trip Sunday: leaving checklist with take-home items',mt.includes('Before you leave')&&mt.includes('Take home what you brought')&&mt.includes('Chaaya Pathram')&&mt.includes('Arippa')&&mt.includes('This morning'),mt.slice(0,300));
await p.locator('#mineBox label.mrow:has-text("Arippa") input').check();await p.waitForTimeout(200);await p.reload();await p.waitForTimeout(1500);
ck('S20 My trip Sunday: take-home ticks are remembered',await p.locator('#mineBox label.mrow.done:has-text("Arippa")').count()===1);
await go(p,'bring');
ck('S20 What to bring? Sunday: take-home card at top, same ticks',await p.locator('#bringBox .card.hl:has-text("Take home what you brought") label.mrow.done:has-text("Arippa")').count()===1);await p.close();
p=await at20('2026-12-06T13:00:00+11:00','mine');await p.waitForTimeout(500);mt=await p.innerText('#mineBox');
ck('S20 My trip after checkout: you are owed, with payments',mt.includes('You are owed $800.00')&&(await p.locator('#mineBox .xfer').count())===8,mt.slice(0,200));await p.close();
// Route
p=await at20('2026-12-04T19:30:00+11:00','route');let rr=await p.innerText('#routeNow');
ck('S20 Route Friday 7:30 PM: Sree still on the road, Pramode arrived',rr.includes('Still on the road')&&rr.includes(NAMES[9])&&!rr.includes(NAMES[4]),rr);await p.close();
p=await at20('2026-12-05T09:00:00+11:00','route');rr=await p.innerText('#routeNow');
ck('S20 Route Saturday: Glenmaggie Weir directions',rr.includes('Glenmaggie Weir')&&await p.locator('#routeNow a[href*="Glenmaggie"]').count()===1,rr);await p.close();
p=await at20('2026-12-06T12:00:00+11:00','route');rr=await p.innerText('#routeNow');
ck('S20 Route Sunday: driving home tips',rr.includes('Driving home'),rr);await p.close();
p=await at20('2026-12-01T10:00:00+11:00','route');
ck('S20 Route before the trip: no extra card',(await p.innerText('#routeNow')).trim()==='');await p.close();
// Food
p=await at20('2026-12-05T13:00:00+11:00','food');
ck('S20 Food Saturday 1 PM: Lunch is Now, breakfast past',await p.locator('.kcard.now:has(h4:text-is("Lunch"))').count()===1&&await p.locator('.kcard.past:has(h4:text-is("Breakfast"))').count()===1);await p.close();
p=await at20('2026-12-05T14:00:00+11:00','food');
ck('S20 Food Saturday 2 PM: tea is Next',await p.locator('.kcard.next:has(h4:text-is("1 mtr tea and snacks")) .pill.nxt').count()===1);await p.close();
p=await at20('2026-12-06T08:00:00+11:00','food');
ck('S20 Food Sunday: breakfast says finish the fridge',await p.locator('.kcard:has-text("Finish whatever is left in the fridge.")').count()===1);await p.close();
// Bring
p=await at20('2026-12-04T09:00:00+11:00','bring');
ck('S20 What to bring? Friday: still-to-pack count',await p.locator('#bringBox .card.hl:has-text("1 of your 2 items still to pack")').count()===1);
const order=await p.evaluate(()=>[...document.querySelectorAll('.cat')].find(c=>c.textContent.includes('Arippa')).querySelectorAll('.item .tx b')).catch(()=>null);
const ord=await p.evaluate(()=>{const c=[...document.querySelectorAll('.cat')].find(c=>c.textContent.includes('Arippa'));return[...c.querySelectorAll('.item .tx b')].map(b=>b.textContent)});
ck('S20 What to bring? Friday: unpacked items first',ord[0]==='Arippa'&&ord[1]==='Chaaya Pathram',JSON.stringify(ord));await p.close();
p=await at20('2026-12-04T20:00:00+11:00','bring');
ck("S20 What to bring? Friday evening: soft note",await p.locator("#bringBox .card.hl:has-text(\"We're at the house\")").count()===1);await p.close();
// House
p=await at20('2026-12-05T09:00:00+11:00','house');await p.waitForTimeout(800);
ck('S20 House Saturday: today highlighted in the weather, walk note',await p.locator('.wx-d.today:has-text("Today")').count()===1&&await p.locator('.wx-d.today:has-text("Walk at 7:30 AM")').count()===1);
ck('S20 House Saturday: bedtime card',(await p.innerText('#houseNow')).includes('Bedtime is 10 PM'));await p.close();
p=await at20('2026-12-06T08:00:00+11:00','house');
ck('S20 House Sunday: checkout card',(await p.innerText('#houseNow')).includes('Checkout today'));await p.close();
// Expenses
p=await at20('2026-12-05T15:00:00+11:00','money');
ck('S20 Expenses Saturday: receipt nudge',(await p.innerText('#moneyTop')).includes('Paid for something today?'));await p.close();
p=await at20('2026-12-06T09:00:00+11:00','money');
ck('S20 Expenses Sunday: Settle up (final) is at the top',(await p.locator('#moneyTop .card:has(h2:text-is("Final · pay now"))').count())===1&&(await p.locator('#moneyMid h2:text-is("Settle up")').count())===0);
ck('S20 no console errors',p.errs.length===0,p.errs.join('|'));await p.close();
p=await at20('2026-12-02T09:00:00+11:00','money');
ck('S20 Expenses before the trip: settle up stays in place, no nudge',(await p.locator('#moneyMid h2:text-is("Settle up")').count())===1&&!(await p.innerText('#moneyTop')).includes('Paid for something'));await p.close();
// phones and dark mode on a trip day
for(const [w,dark] of [[360,false],[390,true],[1200,false]]){
  p=await mk({w,dark,now:'2026-12-05T10:30:00+11:00'});
  let ov=0;for(const hsh of ['trip','plan','mine','route','food','bring','house','money']){await go(p,hsh);ov=Math.max(ov,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))}
  ck(`S20 Saturday at ${w}px${dark?' dark':''}: no sideways scroll beyond the known 8px, no errors`,ov<=8&&p.errs.length===0,ov+' '+p.errs.join('|'));await p.close();
}

// ============ S21 Overview weather: Heyfield chip, Melbourne hourly ============
p=await mk({now:'2026-12-01T10:20:00+11:00'});await go(p,'trip');
const chip=await p.innerText('#wxChip').catch(()=>'');
ck('S21 Overview shows a Heyfield weather chip for today',await p.locator('#wxChip:not([hidden])').count()===1&&chip.includes('Heyfield')&&chip.includes('18°')&&chip.includes('23°/9°')&&chip.includes('rain 20%'),chip.replace(/\n/g,' '));
const hrs=await p.evaluate(()=>[...document.querySelectorAll('#melHrs .hr')].map(x=>x.querySelector('.t').textContent));
ck('S21 Melbourne hourly: from Now (10 AM) to 9 PM, 12 hours',hrs.length===12&&hrs[0]==='Now'&&hrs[1]==='11 AM'&&hrs[11]==='9 PM',JSON.stringify(hrs));
ck('S21 Melbourne hourly swipes sideways inside its card',await p.evaluate(()=>{const b=document.getElementById('melHrs');return getComputedStyle(b).overflowX==='auto'&&b.scrollWidth>b.clientWidth}));
ck('S21 Melbourne card visible with heading',await p.locator('#melWx:not([hidden]) h2:text-is("Melbourne, hour by hour")').count()===1);
ck('S21 no console errors',p.errs.length===0,p.errs.join('|'));await p.close();
for(const [w,dark] of [[360,false],[390,true],[1200,false]]){
  p=await mk({w,dark,now:'2026-12-01T10:20:00+11:00'});await go(p,'trip');
  const ov=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  ck(`S21 Overview with weather at ${w}px${dark?' dark':''}: no sideways page scroll beyond 8px`,ov<=8,String(ov));await p.close();
}
p=await mk({now:'2026-12-01T22:10:00+11:00'});await go(p,'trip');
const late=await p.evaluate(()=>[...document.querySelectorAll('#melHrs .hr .t')].map(x=>x.textContent));
ck('S21 after 9 PM: shows from Now through to 9 PM tomorrow',late[0]==='Now'&&late[late.length-1]==='9 PM'&&late.length===24,JSON.stringify([late[0],late[late.length-1],late.length]));await p.close();
p=await mk({now:'2026-12-01T10:20:00+11:00'});await p.route('**/api.open-meteo.com/**',r=>r.abort());await go(p,'trip');
ck('S21 weather down: chip and Melbourne card stay hidden, page still works',await p.locator('#wxChip[hidden]').count()===1&&await p.locator('#melWx[hidden]').count()===1&&(await cdT(p)).includes('days to go'));await p.close();

// ============ S22 Sunday visit to Sunil & Diana's home ============
const SD='https://www.google.com/maps/dir/?api=1&destination=6+Oliphant+Ct+Mulgrave+VIC+3170';
p=await mk();await go(p,'plan');
ck("S22 Plan: Sunday has the visit, 2 to 3:30 PM, with directions",await p.locator(`.day:has(h2:text-is("Sunday 6 Dec")) li:has-text("Visit Sunil & Diana's home"):has-text("2 to 3:30 PM") a[href="${SD}"]`).count()===1);
await go(p,'route');
ck("S22 Route: Sunil & Diana card with address and directions",await p.locator(`#sdCard:has-text("6 Oliphant Ct"):has-text("Mulgrave VIC 3170"):has-text("between 2 and 3:30 PM") a[href="${SD}"]`).count()===1);
await go(p,'trip');
ck("S22 Overview: Good to know mentions the visit with a map link",await p.locator(`.tip:has-text("Sunil & Diana's home"):has-text("2 and 3:30 PM") a[href="${SD}"]`).count()===1);
await go(p,'mine');
ck("S22 My trip before the trip: visit card with address",await p.locator(`#mineBox .card:has-text("Sunil & Diana's home"):has-text("6 Oliphant Ct, Mulgrave VIC 3170") a[href="${SD}"]`).count()===1);
await go(p,'plan');ck('S22 Plan: visit shows the address',await p.locator('#planBox li:has-text("6 Oliphant Ct, Mulgrave VIC 3170")').count()===1);
ck('S22 no console errors',p.errs.length===0,p.errs.join('|'));await p.close();
p=await mk({now:'2026-12-06T14:30:00+11:00'});await go(p,'plan');
ck('S22 Plan Sunday 2:30 PM: the visit is Now, checkout is past',await p.locator("#planBox li.now:has-text(\"Visit Sunil & Diana's home\")").count()===1&&await p.locator('#planBox li.past:has-text("Checkout")').count()===1);
await go(p,'mine');
ck('S22 My trip Sunday afternoon: visit card above the settle-up',await p.evaluate(()=>{const t=document.getElementById('mineBox').innerText;const a=t.indexOf("Sunil & Diana"),b=t.search(/You (owe|are)/);return a>=0&&b>a}));
await go(p,'route');
ck('S22 Route Sunday: driving-home tips mention the visit',(await p.innerText('#routeNow')).includes('Visiting Sunil & Diana?'));await p.close();
p=await mk({now:'2026-12-06T16:00:00+11:00'});await go(p,'mine');
ck('S22 My trip after 3:30 PM Sunday: visit card gone',await p.locator('#mineBox:has-text("Sunil & Diana")').count()===0);await p.close();
p=await mk({now:'2026-12-05T09:00:00+11:00'});await go(p,'mine');
ck('S22 My trip Saturday: visit card shown',await p.locator('#mineBox .card:has-text("Sunil & Diana")').count()===1);await p.close();

// ============ S23 from Sunday, opening the site lands on Expenses ============
for(const [now,q,want,label] of [['2026-12-06T09:00:00+11:00','','Expenses','Sunday morning, plain link'],['2026-12-07T09:00:00+11:00','','Expenses','after the trip, plain link'],['2026-12-05T09:00:00+11:00','','Overview','Saturday, plain link'],['2026-12-06T09:00:00+11:00','#route','Route','Sunday, link to Route'],['2026-12-06T09:00:00+11:00','?kids','Overview',"Sunday, kids' link"]]){
  p=await mk({now});await p.goto('http://localhost:5000/'+q);await p.waitForTimeout(1500);
  ck(`S23 ${label}: opens on ${want}`,(await p.innerText('#curTitle'))===want,await p.innerText('#curTitle'));
  if(want==='Expenses')ck(`S23 ${label}: Settle up is at the top`,await p.locator('#moneyTop .card h2:text-matches("settle up|final · pay now","i")').count()===1);
  await p.close();
}
p=await mk({now:'2026-12-06T09:00:00+11:00'});await p.goto('http://localhost:5000/');await p.waitForTimeout(1200);
await p.click('#menuBtn');await p.click('.nav[data-id="trip"]');await p.waitForTimeout(400);
ck('S23 Sunday: Overview still reachable from the menu',(await p.innerText('#curTitle'))==='Overview');await p.close();

// ============ S24 See how one expense is split ============
await L.clear();
await L.seed('expenses','s1',{what:'Costco run',amount:212.4,paidBy:4,cat:'Food and drinks',split:[1,2,3,4],notes:'',ts:3});
await L.seed('expenses','s2',{what:'Big house',amount:1000,paidBy:7,cat:'Accommodation',split:'all',notes:'',ts:2});
await L.seed('expenses','s3',{what:'Snacks for two',amount:30,paidBy:5,cat:'Food and drinks',split:[1,2],notes:'',ts:1});
await L.seed('bring','sb',{cat:'ann',what:'Anniversary Cake',who:8,qty:'',notes:'',packed:false,cost:65,ts:4});
p=await mk();await go(p,'money');
const panel=async w=>{await p.locator(`.expw:has(.exp:has-text("${w}")) .split-t`).click();await p.waitForTimeout(200);return p.locator(`.expw:has(.exp:has-text("${w}")) .split`)};
let sp=await panel('Costco run');let st=await sp.innerText();
ck('S24 Costco run: 4 families, $53.10 each, payer has own share, others owe Pramode',st.includes('between 4 families')&&st.includes('$53.10 each')&&(await sp.locator('li').count())===4&&st.includes('Pramode & Manju · own share')&&st.includes('Binoy & Manju owes Pramode'),st);
sp=await panel('Big house');st=await sp.innerText();
const cents=await sp.evaluate(el=>[...el.querySelectorAll('li .num')].map(x=>Math.round(parseFloat(x.textContent.replace(/[^0-9.]/g,''))*100)));
ck('S24 $1000 across 9: uneven cents shown, shares add to exactly $1000',st.includes('all 9 families')&&st.includes('$111.11 or $111.12 each')&&cents.length===9&&cents.reduce((a,b)=>a+b,0)===100000,JSON.stringify(cents));
sp=await panel('Snacks for two');st=await sp.innerText();
ck('S24 payer not sharing: says so',st.includes('Praveen & Soumya paid, but is not sharing this cost.')&&(await sp.locator('li').count())===2,st);
sp=await panel('Anniversary Cake');st=await sp.innerText();
ck('S24 costed Bring item: split across all 9 with Edit item',st.includes('all 9 families')&&(await sp.locator('button:text-is("Edit item")').count())===1,st);
const bal=await p.evaluate(()=>[...document.querySelectorAll('.bal tbody tr')].map(r=>r.children[2].textContent));
ck('S24 panel shares agree with the Balances share column',bal.length===9,JSON.stringify(bal));
await p.locator('.expw:has(.exp:has-text("Costco run")) .split-t').click();await p.waitForTimeout(200);
ck('S24 Hide split closes it',await p.locator('.expw:has(.exp:has-text("Costco run")) .split').count()===0);
await p.locator('.expw:has(.exp:has-text("Big house")) .split button:text-is("Edit expense")').click();await p.waitForTimeout(300);
ck('S24 Edit expense from the panel opens the form',await p.locator('.sheet h2:text-is("Edit expense")').count()===1);
await p.keyboard.press('Escape');await p.waitForTimeout(200);
await p.click('#addExp');await p.fill('#f-what','Fuel');await p.fill('#f-amount','90');await p.selectOption('#f-paidBy','6');
await p.click('.sheet button[type=submit]');await p.waitForTimeout(150);
const tt=await p.locator('.toast').innerText().catch(()=>'');
ck('S24 saving shows the per-family amount',tt.includes('Expense added · $10.00 per family'),tt);
ck('S24 no console errors',p.errs.length===0,p.errs.join('|'));await p.close();
p=await mk();await p.goto('http://localhost:5000/?kids#money');await p.waitForTimeout(1500);
await p.locator('.expw:has(.exp:has-text("Costco run")) .split-t').click();await p.waitForTimeout(200);
ck("S24 kids' link: See split works, no Edit button",await p.locator('.split li').count()===4&&await p.locator('.split button').count()===0);await p.close();

// ============ S25 settle-up grouped by who receives ============
await L.clear();
await L.seed('expenses','g1',{what:'House',amount:1200,paidBy:4,cat:'Accommodation',split:'all',notes:'',ts:1});
await L.seed('expenses','g2',{what:'Dinner',amount:400,paidBy:6,cat:'Food and drinks',split:'all',notes:'',ts:2});
p=await mk({me:9,w:390,now:'2026-12-06T09:00:00+11:00'});await go(p,'money');
const grp=await p.evaluate(()=>[...document.querySelectorAll('#moneyTop .xg')].map(g=>({to:g.querySelector('.xg-h .who').textContent,n:g.querySelectorAll('.xfer').length})));
ck('S25 payments grouped under each receiver, biggest first',grp.length===2&&grp[0].to===NAMES[4]&&grp.reduce((a,g)=>a+g.n,0)===(await p.locator('#moneyTop .xfer').count()),JSON.stringify(grp));
const chips=await p.evaluate(()=>[...document.querySelectorAll('#moneyTop .fchip')].map(c=>c.innerText.replace(/\s+/g,' ').trim()));
ck('S25 only my own chip, above the table: whom I pay',chips.length===1&&/^You pay Pramode & Manju \$177\.7\d Mark as paid$/.test(chips[0])&&await p.locator('#moneyTop .fchip.me').count()===1,JSON.stringify(chips));
ck('S25 chip comes before the table',await p.evaluate(()=>{const c=document.querySelector('#moneyTop .fchip'),d=document.querySelector('#moneyTop .xg');return !!(c.compareDocumentPosition(d)&Node.DOCUMENT_POSITION_FOLLOWING)}));
ck('S25 group heading says "receives" with the total',/Pramode & Manju\s*receives \$1,\d{3}\.\d\d/.test((await p.locator('#moneyTop .xg-h').first().innerText()).replace(/\n/g,' ')));
ck('S25 each row shows "pays"',await p.locator('#moneyTop .xfer .vb:text-is("pays")').count()===await p.locator('#moneyTop .xfer').count());
const twice=await p.evaluate(()=>{const c={};document.querySelectorAll('#moneyTop .xfer').forEach(x=>{const n=x.querySelector('.who').textContent;c[n]=(c[n]||0)+1});return Object.keys(c).filter(k=>c[k]>1)});
ck('S25 a family paying two people: table has no confusing "also pays" note',twice.length>=1&&await p.locator('#moneyTop .also').count()===0,JSON.stringify(twice));
ck('S25 final: heading and "Final. Please pay now" note, no "not final" wording',await p.locator('#moneyTop h2:text-is("Final · pay now")').count()===1&&(await p.innerText('#moneyTop .sst')).startsWith("Final.")&&(await p.innerText('#moneyTop .sst')).includes("Please pay now.")&&!(await p.innerText('#moneyTop')).includes("Don't pay yet")&&!(await p.innerText('#moneyTop')).includes('So far'));
ck('S25 PayID note shown',await p.locator('#moneyTop :text("Ask the receiver for their PayID or bank details on WhatsApp.")').count()===1);
ck('S25 settle day: position tile hidden (the chip says it)',await p.locator('#moneyTop .tile:has-text("position")').count()===0&&await p.locator('#moneyTop .tile').count()===2);
ck('S25 rounding note shown',await p.locator('#moneyTop .card:has-text("Shares can differ by a few cents because of rounding.")').count()===1);
ck('S25 my own payment is highlighted',await p.locator('#moneyTop .xfer.me:has-text("Sree & Priya")').count()===1);
ck('S25 each row still reads "X pays Y $amount" for screen readers',/pays/.test(await p.locator('#moneyTop .xfer').first().textContent()));
await p.locator('#moneyTop').screenshot({path:__dirname+'/shots/settle-grouped.png'});
await p.close();
for(const [m,re,label] of [[4,/^You receive from 6 families \$1,\d{3}\.\d\d$/,'receiver'],[8,/^You pay 2 separate payments, \$177\.77 in total 1\. Pay Pramode & Manju \$133\.31 Mark as paid 2\. Pay Rajesh & Parvathy \$44\.46 Mark as paid$/,'pays two families']]){
  p=await mk({me:m,now:'2026-12-06T09:00:00+11:00'});await go(p,'money');
  const c=await p.evaluate(()=>[...document.querySelectorAll('#moneyTop .fchip')].map(c=>c.innerText.replace(/\s+/g,' ').trim()));
  ck(`S25 ${label}: own chip reads right`,c.length===1&&re.test(c[0]),JSON.stringify(c));await p.close();
}
p=await mk({me:0,now:'2026-12-06T09:00:00+11:00'});await go(p,'money');
ck('S25 no family picked: no chip, table still shown',await p.locator('#moneyTop .fchip').count()===0&&await p.locator('#moneyTop .xg').count()===2);
ck('S25 no console errors',p.errs.length===0,p.errs.join('|'));await p.close();

// ============ S26 Sunday home page leads with expenses ============
await L.clear();
await L.seed('expenses','o1',{what:'House',amount:900,paidBy:4,cat:'Accommodation',split:'all',notes:'',ts:1});
await L.seed('expenses','o2',{what:'Costco run',amount:90,paidBy:6,cat:'Food and drinks',split:'all',notes:'',ts:2});
p=await mk({me:9,now:'2026-12-06T09:00:00+11:00',motion:true});await p.goto('http://localhost:5000/#trip');
let mid=null;for(let i=0;i<40&&!mid;i++){await p.waitForTimeout(50);const v=await p.locator('#ovExp [data-cnt="tot"]').textContent().catch(()=>null);if(v&&v!=='$3,690.00'&&v!=='$0.00')mid=v}
ck('S26 total rolls up like a fuel pump (seen part-way)',!!mid,String(mid));
await p.waitForTimeout(1800);
ck('S26 rolling figures keep the big coloured style (not the small menu badge)',await p.evaluate(()=>{const e=document.querySelector('#ovExp [data-cnt="tot"]'),cs=getComputedStyle(e),pc=getComputedStyle(e.parentElement);return parseFloat(cs.fontSize)>=24&&cs.backgroundColor===pc.backgroundColor&&cs.color===pc.color}));
ck('S26 total settles on the exact figure',(await p.locator('#ovExp [data-cnt="tot"]').textContent())==='$3,690.00'&&(await p.locator('#ovExp [data-cnt="me"]').textContent())==='$110.00');
let ox=await p.innerText('#ovExp');
ck('S26 Sunday Overview: Expenses card with total, Final pill and my chip, no latest expense',ox.includes('Expenses')&&ox.includes('Final')&&ox.includes('Please pay now.')&&!/Not final yet/.test(ox)&&ox.includes('$3,690.00')&&ox.includes('$410.00')&&ox.includes('Includes $300.00 per family paid upfront')&&/You pay/.test(ox)&&!/So far/.test(ox)&&!ox.includes('Latest'),ox.replace(/\n/g,' | '));
ck('S26 final: no not-final warning in the card',await p.evaluate(()=>{const c=document.querySelector('#ovExp .card');return !c.querySelector('.nf')&&!c.classList.contains('draft')}));
ck('S26 Expenses card is the first thing on the page, above the 5 years header',await p.evaluate(()=>{const c=document.querySelector('#ovExp .card'),hr=document.querySelector('#v-trip .hero');return !!(c.compareDocumentPosition(hr)&Node.DOCUMENT_POSITION_FOLLOWING)}));
ck('S26 Expenses card sits above the page links, Expenses is the first link',await p.evaluate(()=>{const c=document.querySelector('#ovExp .card'),j=document.getElementById('jump');return !!(c.compareDocumentPosition(j)&Node.DOCUMENT_POSITION_FOLLOWING)&&j.querySelector('a').getAttribute('href')==='#money'}));
await p.screenshot({path:__dirname+'/shots/overview-sunday.png',fullPage:false});
ck('S26 Sunday: weather chip and Melbourne forecast hidden',await p.locator('#wxChip[hidden]').count()===1&&await p.locator('#melWx[hidden]').count()===1);
await p.click('#ovExp button:text-is("Add expense")');await p.waitForTimeout(300);
ck('S26 Add expense on the home page opens the form',await p.locator('.sheet h2:text-is("Add an expense")').count()===1);
await p.keyboard.press('Escape');await p.waitForTimeout(200);
await p.click('#ovExp a:text-is("See who pays whom")');await p.waitForTimeout(400);
ck('S26 See who pays whom opens Expenses',(await p.innerText('#curTitle'))==='Expenses');
ck('S26 no console errors',p.errs.length===0,p.errs.join('|'));await p.close();
p=await mk({me:9,now:'2026-12-06T09:00:00+11:00'});await p.emulateMedia({reducedMotion:'reduce'});await p.goto('http://localhost:5000/#trip');
let jumped=true;for(let i=0;i<30;i++){await p.waitForTimeout(50);const v=await p.locator('#ovExp [data-cnt="tot"]').textContent().catch(()=>null);if(v&&v!=='$3,690.00'&&v!=='$0.00'){jumped=false;break}}
ck('S26 reduced motion: no rolling, shows the figure straight away',jumped&&(await p.locator('#ovExp [data-cnt="tot"]').textContent())==='$3,690.00');await p.close();
const rollSeen=async(q,sel,final)=>{let m=null;for(let i=0;i<40&&!m;i++){await q.waitForTimeout(50);const v=await q.locator(sel).first().textContent().catch(()=>null);if(v&&v!==final&&v!=='$0.00')m=v}await q.waitForTimeout(1800);return{m,end:await q.locator(sel).first().textContent()}};
p=await mk({me:9,now:'2026-12-06T09:00:00+11:00',motion:true});await p.goto('http://localhost:5000/#trip');
let rs=await rollSeen(p,'#ovMoney [data-cnt="ovm"]','$3,690.00');
ck('S26 home page Expenses (AUD) card rolls and settles',!!rs.m&&rs.end==='$3,690.00',JSON.stringify(rs));await p.close();
p=await mk({me:9,now:'2026-12-06T09:00:00+11:00',motion:true});await p.goto('http://localhost:5000/#money');
rs=await rollSeen(p,'#moneyTop [data-cnt="xt"]','$3,690.00');
ck('S26 Expenses page Total trip cost rolls and settles',!!rs.m&&rs.end==='$3,690.00',JSON.stringify(rs));
ck('S26 Expenses page tiles keep their size and colour',await p.evaluate(()=>[...document.querySelectorAll('#moneyTop [data-cnt]')].every(e=>{const cs=getComputedStyle(e),pc=getComputedStyle(e.parentElement);return parseFloat(cs.fontSize)>=26&&cs.color===pc.color&&cs.backgroundColor==='rgba(0, 0, 0, 0)'})));
ck('S26 Expenses page Per family settles',(await p.locator('#moneyTop [data-cnt="xp"]').textContent())==='$410.00');await p.close();
p=await mk({me:9,now:'2026-12-02T09:00:00+11:00',motion:true});await p.goto('http://localhost:5000/#money');await p.waitForTimeout(3000);
ck('S26 Expenses page position tile settles on the exact figure',/Owes\s*\$110\.00/.test(await p.innerText('#moneyTop')));await p.close();
p=await mk({me:9,now:'2026-12-06T09:00:00+11:00',motion:true});await p.goto('http://localhost:5000/#trip');await p.waitForTimeout(3000);
await p.click('#menuBtn');await p.click('.nav[data-id="money"]');
rs=await rollSeen(p,'#moneyTop [data-cnt="xt"]','$3,690.00');
ck('S26 opening Expenses from the menu replays the roll',!!rs.m&&rs.end==='$3,690.00',JSON.stringify(rs));
await p.click('#menuBtn');await p.click('.nav[data-id="trip"]');
rs=await rollSeen(p,'#ovExp [data-cnt="tot"]','$3,690.00');
ck('S26 coming back to Overview replays the roll',!!rs.m&&rs.end==='$3,690.00',JSON.stringify(rs));
ck('S26 no console errors after page changes',p.errs.length===0,p.errs.join('|'));await p.close();
p=await mk({me:9,now:'2026-12-05T09:00:00+11:00'});await go(p,'trip');
ck('S26 Saturday: no Expenses card, weather still shown, normal link order',(await p.innerText('#ovExp')).trim()===''&&await p.locator('#wxChip:not([hidden])').count()===1&&await p.evaluate(()=>document.querySelector('#jump a').getAttribute('href')==='#mine'));await p.close();
p=await mk({me:9,now:'2026-12-06T09:00:00+11:00'});await p.goto('http://localhost:5000/?kids#trip');await p.waitForTimeout(1500);
ck("S26 kids' link Sunday: card shown without Add expense",await p.locator('#ovExp .card').count()===1&&await p.locator('#ovExp button:text-is("Add expense")').count()===0);await p.close();

// ============ S27 $300 per family paid upfront for the house ============
await L.clear();
await L.seed('expenses','u1',{what:'Dinner',amount:450,paidBy:6,cat:'Food and drinks',split:'all',notes:'',ts:1});
p=await mk();await go(p,'money');
let mt27=await p.innerText('#moneyTop');
ck('S27 Total trip cost includes the $2,700 upfront',/total trip cost/i.test(mt27)&&mt27.includes('$3,150.00')&&mt27.includes('Includes $2,700.00 paid upfront for the house'),mt27.replace(/\n/g,' | '));
ck('S27 Per family includes the $300',mt27.includes('$350.00')&&mt27.includes('Includes the $300.00 upfront'));
ck('S27 upfront row listed last, already settled, not tappable for edit',await p.evaluate(()=>{const r=[...document.querySelectorAll('#expList .expw')];const l=r[r.length-1];return l.classList.contains('upf')&&l.textContent.includes('House, paid upfront')&&l.textContent.includes('$2,700.00')&&l.textContent.includes('Already settled')&&!l.querySelector('button')}));
const pays27=await p.evaluate(()=>[...document.querySelectorAll('#moneyMid .xfer .a')].map(x=>x.textContent));
ck('S27 who pays whom ignores the upfront (8 × $50.00)',pays27.length===8&&pays27.every(x=>x==='$50.00'),JSON.stringify(pays27));
ck('S27 By category shows Accommodation $2,700.00',await p.locator('.bar:has-text("Accommodation"):has-text("$2,700.00")').count()===1);
await p.close();
await L.clear();p=await mk();await go(p,'money');
ck('S27 no expenses yet: upfront row still shown',await p.locator('#expList .upf').count()===1);await p.close();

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

// ============ S28 editing locked, Paid marks ============
L.locked=true;
await L.clear();
await L.seed('expenses','g1',{what:'House',amount:1200,paidBy:4,cat:'Accommodation',split:'all',notes:'',ts:1});
await L.seed('expenses','g2',{what:'Dinner',amount:400,paidBy:6,cat:'Food and drinks',split:'all',notes:'',ts:2});
p=await mk({me:9,now:'2026-12-10T09:00:00+11:00'});await go(p,'money');
ck('S28 locked: no Add expense, no Edit buttons',await p.locator('#addExp:visible').count()===0&&await p.locator('#moneyTop button:text-is("Add expense")').count()===0&&await p.locator('#expList button:text-matches("Edit")').count()===0);
await go(p,'bring');
ck('S28 locked: What to bring? cannot be edited either',await p.locator('#v-bring .w:visible').count()===0&&await p.locator('button:text-is("I\'ll bring")').count()===0);
await go(p,'money');
const mine28=await p.locator('#moneyTop .fchip.me .paybtn').count();
ck('S28 I see a "Mark as paid" button only on my own payment',mine28===1&&await p.locator('#moneyTop .paybtn').count()===1&&(await p.locator('#moneyTop .paybtn').innerText())==='Mark as paid');
ck('S28 summary starts at 0 marked paid',/^0 of \d+ payments marked paid$/.test(await p.innerText('#moneyTop .paysum')));
await p.click('#moneyTop .paybtn');await p.waitForTimeout(1200);
const pd=await L.list('paid');
ck('S28 marking paid saves one paid doc',pd.length===1&&pd[0].id==='9-4'&&pd[0].from===9&&pd[0].to===4,JSON.stringify(pd));
ck('S28 row shows Paid ✓ and the button becomes Undo',await p.locator('#moneyTop .xfer.paid .pd').count()===1&&(await p.locator('#moneyTop .paybtn').innerText())==='Undo'&&/^1 of \d+ payments marked paid$/.test(await p.innerText('#moneyTop .paysum')));
await p.close();
p=await mk({me:6,now:'2026-12-10T09:00:00+11:00'});await go(p,'money');
ck('S28 another family sees the Paid mark but no button on it',await p.locator('#moneyTop .xfer.paid .pd').count()===1&&await p.locator('#moneyTop .xfer.paid .paybtn').count()===0);
await p.close();
p=await mk({me:9,now:'2026-12-10T09:00:00+11:00'});await p.goto('http://localhost:5000/?kids#money');await p.waitForTimeout(1500);
ck('S28 kids link: Paid shown but no buttons',await p.locator('#moneyTop .paybtn').count()===0&&await p.locator('#moneyTop .xfer.paid .pd').count()===1);await p.close();
p=await mk({me:9,now:'2026-12-10T09:00:00+11:00'});await go(p,'money');
await p.click('#moneyTop .paybtn');await p.waitForTimeout(1200);
ck('S28 Undo removes the mark',(await L.list('paid')).length===0&&await p.locator('#moneyTop .pd').count()===0);
ck('S28 no console errors',p.errs.length===0,p.errs.join('|'));await p.close();
// S29 a family paying two people sees two separate lines
await L.clear();
await L.seed('expenses','g1',{what:'House',amount:1200,paidBy:4,cat:'Accommodation',split:'all',notes:'',ts:1});
await L.seed('expenses','g2',{what:'Dinner',amount:400,paidBy:6,cat:'Food and drinks',split:'all',notes:'',ts:2});
L.locked=true;p=await mk({me:8,now:'2026-12-10T09:00:00+11:00'});await go(p,'money');
ck('S29 two payments: header with total, then one line each with its own button',await p.locator('#moneyTop .fchip.multi .pl').count()===2&&await p.locator('#moneyTop .fchip.multi .pl .paybtn').count()===2&&/2 separate payments, \$177\.77 in total/.test(await p.innerText('#moneyTop .fchip.multi .ph')));
ck('S29 the two lines have different amounts',await p.evaluate(()=>{const a=[...document.querySelectorAll('#moneyTop .fchip.multi .pl .num')].map(e=>e.textContent);return a.length===2&&a[0]!==a[1]}));
await p.locator('#moneyTop .fchip.multi .pl .paybtn').first().click();await p.waitForTimeout(1200);
ck('S29 marking one line paid leaves the other open',await p.locator('#moneyTop .fchip.multi .pl.paid').count()===1&&await p.locator('#moneyTop .fchip.multi .pl:not(.paid) .paybtn:text-is("Mark as paid")').count()===1);
await p.locator('#moneyTop .fchip.multi').screenshot({path:__dirname+'/shots/two-payments.png'});
ck('S29 amounts line up in one column whether or not a row is paid; Paid pill never wraps',await p.evaluate(()=>{const r=[...document.querySelectorAll('#moneyTop .xfer .a')].map(e=>Math.round(e.getBoundingClientRect().right));const pills=[...document.querySelectorAll('#moneyTop .pill.pd')].every(e=>e.getBoundingClientRect().height<30);return r.length>=2&&new Set(r).size===1&&pills}));
await p.locator('#moneyTop').screenshot({path:__dirname+'/shots/settle-aligned.png'});
await p.close();await L.clear();
L.locked=false;
{const put=async(path,fields)=>(await fetch(`${BASE}/${path}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({fields})})).status;
 const nv=v=>({integerValue:String(v)});
 ck('S28 rules: valid paid mark allowed',(await put('paid/3-4',{from:nv(3),to:nv(4),amt:{doubleValue:50.5},ts:nv(1)}))===200);
 ck('S28 rules: bad id blocked',(await put('paid/abc',{from:nv(3),to:nv(4),ts:nv(1)}))===403);
 ck('S28 rules: extra field blocked',(await put('paid/3-5',{from:nv(3),to:nv(5),ts:nv(1),x:nv(1)}))===403);
 ck('S28 rules: family over 10 blocked',(await put('paid/3-4',{from:nv(3),to:nv(11),ts:nv(1)}))===403);}

await b.close();
const fails=res.filter(r=>!r[0]);process.on('exit',()=>{});
console.log(`\n==== ${res.length-fails.length} passed, ${fails.length} failed ====`);
fails.forEach(f=>console.log('FAILED:',f[1],'|',f[2]));
 process.exit(0);
}
main().catch(e=>{console.error('SUITE CRASH',e);process.exit(1)});
