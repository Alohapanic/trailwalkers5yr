const fs=require('fs');
const P='demo-tw',BASE='http://127.0.0.1:8080';
const toV=v=>v===null?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?(Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}):Array.isArray(v)?{arrayValue:{values:v.map(toV)}}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,toV(x)]))}};
const fromV=v=>'stringValue'in v?v.stringValue:'booleanValue'in v?v.booleanValue:'integerValue'in v?Number(v.integerValue):'doubleValue'in v?v.doubleValue:'nullValue'in v?null:'arrayValue'in v?(v.arrayValue.values||[]).map(fromV):'mapValue'in v?Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,fromV(x)])):undefined;
const H={'Authorization':'Bearer owner','Content-Type':'application/json'};
exports.clear=()=>fetch(`${BASE}/emulator/v1/projects/${P}/databases/(default)/documents`,{method:'DELETE'});
exports.seed=async(col,id,data)=>{const r=await fetch(`${BASE}/v1/projects/${P}/databases/(default)/documents/${col}/${id}`,{method:'PATCH',headers:H,body:JSON.stringify({fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,toV(v)]))})});if(!r.ok)throw new Error('seed '+await r.text())};
exports.list=async col=>{const r=await fetch(`${BASE}/v1/projects/${P}/databases/(default)/documents/${col}?pageSize=300`,{headers:H});const j=await r.json();return(j.documents||[]).map(d=>({id:d.name.split('/').pop(),...Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,fromV(v)]))}))};
exports.html=()=>fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8').replaceAll('trailwalkers-heyfield-25-d5379','demo-tw').replace('const LOCKED=true;',exports.locked?'const LOCKED=true;':'const LOCKED=false;');
exports.fb=()=>fs.readFileSync(__dirname+'/fb.js','utf8');
const http=require('http');
exports.serve=()=>new Promise(res=>{const srv=http.createServer((q,r)=>{
  if(q.url.startsWith('/fb.js')){r.writeHead(200,{'content-type':'text/javascript','access-control-allow-origin':'*'});return r.end(exports.fb())}
  r.writeHead(200,{'content-type':'text/html'});r.end(exports.html())}).listen(5000,'127.0.0.1',()=>res(srv))});
exports.setup=async(page)=>{
  await page.route('**/*',r=>{const u=r.request().url();
    if(u.includes('open-meteo')&&u.includes('current='))return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({current:{temperature_2m:17.6,weather_code:2},daily:{temperature_2m_max:[23.4],temperature_2m_min:[9.2],precipitation_probability_max:[20]}})});
    if(u.includes('open-meteo')&&u.includes('hourly='))return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({hourly:(()=>{const time=[];for(const d of ['2026-12-01','2026-12-02'])for(let i=0;i<24;i++)time.push(d+'T'+String(i).padStart(2,'0')+':00');return{time,temperature_2m:time.map((_,i)=>12+i%12),weather_code:time.map((_,i)=>[0,2,3,61][i%4]),precipitation_probability:time.map((_,i)=>(i*7)%100)}})()})});
    if(u.includes('open-meteo'))return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({daily:{time:['2026-12-04','2026-12-05','2026-12-06'],weather_code:[1,63,0],temperature_2m_max:[24.6,19.2,31.4],temperature_2m_min:[9.8,11.5,13.1],precipitation_probability_max:[10,70,5],precipitation_sum:[0,6.4,0],wind_speed_10m_max:[22,42,18],uv_index_max:[9,3,11]}})});
    if(u.includes('/firebasejs/10.14.1/firebase-app.js'))return r.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:"export {initializeApp} from 'http://localhost:5000/fb.js';"});
    if(u.includes('/firebasejs/10.14.1/firebase-firestore.js'))return r.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:"export {getFirestore,collection,doc,onSnapshot,addDoc,setDoc,updateDoc,deleteDoc} from 'http://localhost:5000/fb.js';"});
    if(u.startsWith('http://localhost:5000')||u.startsWith('http://127.0.0.1:8080'))return r.continue();
    return r.abort()});
};
