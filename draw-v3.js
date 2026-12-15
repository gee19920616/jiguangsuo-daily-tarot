'use strict';
const el=id=>document.getElementById(id);
const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'});
const today=()=>clock.format(new Date()), day=today(), key='jiguangsuo.daily.v2';
const chat='https://line.me/R/oaMessage/%40624cucmp/';
const stack=el('stack'),strip=el('strip'),layers=Array.from(stack.children);
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let stage='shuffle',deck=[],drag=null,selected=-1,memory=null,sending=false;
function syncDay(){if(day!==today()){location.reload();return false}return true}
function read(){
  let v=memory;try{v=JSON.parse(localStorage.getItem(key))||v}catch{}
  return v?.day===today()&&Number.isInteger(v.i)&&cardNames[v.i]&&typeof v.rev==='boolean'?v:null;
}
function save(v){memory=v;try{localStorage.setItem(key,JSON.stringify(v))}catch{}}
function randomIndex(max){
  const n=new Uint32Array(1),limit=2**32-(2**32%max);
  do{crypto.getRandomValues(n)}while(n[0]>=limit);return n[0]%max;
}
function mix(){
  deck=cardNames.map((_,i)=>({i,rev:!!randomIndex(2)}));
  for(let j=deck.length-1;j>0;j--){const k=randomIndex(j+1);[deck[j],deck[k]]=[deck[k],deck[j]]}
}
function button(id,label,action){const b=el(id);b.hidden=!label;b.textContent=label;b.onclick=action;b.disabled=false}
function heading(name,brief){el('heading').textContent=name;el('guide').textContent=brief;el('notice').textContent=''}
function pose(delta){
  layers.forEach((layer,i)=>{
    const spread=(i-3)/3;
    layer.style.setProperty('--base',spread*7+'deg');
    layer.style.setProperty('--hand',delta*(i%2===0?.72:-.42)+'px');
    layer.style.setProperty('--bend',delta*spread*.13+'deg');
  });
}
function washed(){
  if(stage!=='shuffle'||!syncDay())return;
  mix();el('notice').textContent='牌洗好了。可以再滑一次，或繼續。';
  button('primary','洗好了，下一步',askCut);
  button('secondary','再洗一次',tapShuffle);
}
function tapShuffle(){
  if(stage!=='shuffle')return;
  pose(55);washed();setTimeout(()=>{if(!drag)pose(0)},210);
}
stack.onpointerdown=e=>{
  if(stage!=='shuffle'||!e.isPrimary||e.button!==0)return;
  stack.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,travel:0,prev:e.clientX};
  stack.classList.add('drag');
};
stack.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  drag.travel+=Math.abs(e.clientX-drag.prev);drag.prev=e.clientX;
  pose(Math.max(-105,Math.min(105,e.clientX-drag.x)));
};
function release(e){
  if(drag?.id!==e.pointerId)return;
  const completed=e.type==='pointerup'&&drag.travel>=24;
  drag=null;stack.classList.remove('drag');pose(0);if(completed)washed();
}
stack.onpointerup=release;stack.onpointercancel=release;stack.onlostpointercapture=release;
function askCut(){
  stage='ask';heading('要切牌嗎？','切牌會把你選的位置移到整副牌的最前面。');
  button('primary','我要切牌',()=>spread(true));button('secondary','直接選牌',()=>spread(false));
}
function slide(direction){strip.scrollBy({left:direction*strip.clientWidth*.78,behavior:reduced.matches?'auto':'smooth'})}
el('prev').onclick=()=>slide(-1);el('next').onclick=()=>slide(1);
function rail(){
  const max=strip.scrollWidth-strip.clientWidth;
  el('prev').disabled=strip.scrollLeft<=1;el('next').disabled=strip.scrollLeft>=max-1;
}
strip.addEventListener('scroll',rail,{passive:true});
function choose(i){
  if(selected>=0)strip.children[selected].setAttribute('aria-pressed','false');
  selected=i;strip.children[i].setAttribute('aria-pressed','true');
  el('position').textContent='第 '+(i+1)+' / 78 張';el('primary').disabled=false;
}
function spread(cut){
  if(!syncDay())return;
  stage=cut?'cut':'draw';selected=-1;stack.hidden=true;strip.hidden=false;el('rail').hidden=false;
  heading(cut?'從哪裡切牌？':'選今天的牌',cut?'左右滑動整排牌，點一下你想切的位置。':'左右滑動整排牌，點選一張。牌名與解讀會在吉光所 LINE 揭曉。');
  const buttons=deck.map((_,i)=>{
    const b=document.createElement('button');b.className='slot';b.disabled=cut&&i===0;
    b.setAttribute('aria-label','第'+(i+1)+'張');b.setAttribute('aria-pressed','false');
    const face=document.createElement('i'),num=document.createElement('b');num.textContent=String(i+1).padStart(2,'0');b.append(face,num);b.onclick=()=>choose(i);return b;
  });
  strip.replaceChildren(...buttons);strip.scrollLeft=0;rail();el('position').textContent=cut?'選切牌位置':'選一張牌';
  button('primary',cut?'從這裡切':'選這張，傳回吉光所 LINE',cut?()=>{
    deck=deck.slice(selected).concat(deck.slice(0,selected));spread(false);
    el('notice').textContent='已切牌，現在可以選今天的牌。';
  }:draw);el('primary').disabled=true;
  button('secondary',cut?'略過切牌':'',()=>spread(false));
}
async function initLine(){
  if(location.protocol!=='https:')return false;
  try{
    await new Promise((ok,fail)=>{const s=document.createElement('script');s.src='https://static.line-scdn.net/liff/edge/2/sdk.js';s.onload=ok;s.onerror=fail;document.head.append(s)});
    await liff.init({liffId:document.querySelector('[name=liff-id]').content});
    return new URLSearchParams(location.search).get('from')==='menu'&&liff.isInClient()&&liff.getContext()?.type==='utou'&&(await liff.permission.query('chat_message.write')).state==='granted';
  }catch{return false}
}
const lineReady=initLine();
function keyFor(v){return '日運 '+cardNames[v.i]+' '+(v.rev?'逆位':'正位')}
function goChat(){location.href='https://line.me/R/ti/p/%40624cucmp'}
function handoff(v){location.href=chat+'?'+encodeURIComponent(keyFor(v))}
function receipt(v){
  stage='receipt';stack.hidden=false;strip.hidden=true;el('rail').hidden=true;el('foot').hidden=true;pose(0);
  heading('今天的牌已選好',v.sent?'你的解讀在吉光所 LINE 聊天室。':'到吉光所 LINE，讓今天的牌在聊天室裡揭曉。');
  button('secondary','',null);
  button('primary',v.sent?'回吉光所聊天室':'傳回吉光所 LINE',v.sent?goChat:()=>deliver(v));
}
async function deliver(v){
  if(sending||!syncDay())return;
  const saved=read();if(saved?.sent){receipt(saved);return}
  sending=true;el('primary').disabled=true;el('notice').textContent='正在連接吉光所 LINE…';
  try{
    const ready=await Promise.race([lineReady,new Promise(ok=>setTimeout(()=>ok(false),4500))]);
    if(!ready)throw Error('manual');
    await liff.sendMessages([{type:'text',text:keyFor(v)}]);v.sent=true;save(v);receipt(v);liff.closeWindow();
  }catch{
    if(v.sent)return;
    receipt(v);el('notice').textContent='開啟吉光所聊天室後，按「送出」即可收到解讀。';
    button('primary','開啟吉光所聊天室',()=>handoff(v));handoff(v);
  }finally{sending=false}
}
function draw(){
  if(stage!=='draw'||selected<0||!syncDay())return;
  const existing=read();if(existing){receipt(existing);return}
  const v={day,...deck[selected],sent:false};save(v);receipt(v);deliver(v);
}
el('date').textContent=day.replaceAll('-',' / ');pose(0);
button('primary','點按洗牌',tapShuffle);const existing=read();if(existing)receipt(existing);
window.addEventListener('pageshow',syncDay);document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncDay()});
window.addEventListener('storage',e=>{if(e.key===key&&read())receipt(read())});
