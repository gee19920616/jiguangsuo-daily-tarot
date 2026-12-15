'use strict';
const el=id=>document.getElementById(id);
const key='jiguangsuo.daily.v2';
const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'});
const today=()=>clock.format(new Date());
const pileNames=['第一疊','第二疊','第三疊','第四疊','第五疊','第六疊'];
let day=today(),deck=[],memory=null,stage='start',canSend=false;
function cached(){
  let value=memory;
  try{value=JSON.parse(localStorage.getItem(key))||value}catch{}
  return value?.day===today()&&Number.isInteger(value.i)&&cards[value.i]&&typeof value.rev==='boolean'?value:null;
}
function save(record){
  memory=record;
  try{localStorage.setItem(key,JSON.stringify(record))}catch{}
}
function randomIndex(max){
  const bits=new Uint32Array(1),limit=2**32-(2**32%max);
  do{crypto.getRandomValues(bits)}while(bits[0]>=limit);
  return bits[0]%max;
}
function shuffleDeck(){
  const result=cards.map((_,i)=>({i,rev:randomIndex(2)===1}));
  for(let j=result.length-1;j>0;j--){
    const k=randomIndex(j+1);
    [result[j],result[k]]=[result[k],result[j]];
  }
  return result;
}
function syncDay(){
  if(day!==today()){location.reload();return false}
  return true;
}
function title(text,guide){
  el('heading').textContent=text;el('guide').textContent=guide;
  el('heading').focus({preventScroll:true});
}
function choice(kind,label,description,choose,index){
  const button=document.createElement('button'),img=new Image(),text=document.createElement('span');
  button.className=kind;button.setAttribute('aria-label',description);
  button.style.setProperty('--delay',(index*13)+'ms');
  img.alt='';img.src='card-back.jpg';text.textContent=label;
  button.append(img,text);button.onclick=choose;return button;
}
function showPiles(){
  stage='piles';el('deck').hidden=true;el('back').hidden=true;
  el('shuffle').disabled=false;el('shuffle').textContent='重新洗牌';el('shuffle').className='';
  title('選一疊牌','78 張已分成六疊。選一疊，看看哪張牌想讓你翻開。');
  const tray=el('choices');tray.className='piles';
  tray.replaceChildren(...pileNames.map((name,p)=>choice('pile',name,name+'，十三張牌',()=>showPile(p),p)));
}
async function startShuffle(){
  if(stage==='mix'||stage==='result'||!syncDay())return;
  const prior=cached();if(prior){showResult(prior);return}
  stage='mix';deck=shuffleDeck();el('choices').replaceChildren();
  el('back').hidden=true;el('deck').hidden=false;el('deck').classList.add('busy');
  el('shuffle').disabled=true;el('shuffle').textContent='洗牌中…';
  title('洗牌中','讓牌序和方向一起打散。');
  await new Promise(resolve=>setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?50:760));
  el('deck').classList.remove('busy');if(stage==='mix')showPiles();
}
function showPile(p){
  if(!syncDay())return;
  stage='spread';el('back').hidden=false;
  title(pileNames[p],'點一張翻開。也可以先換一疊，再決定。');
  const tray=el('choices');tray.className='spread';
  tray.replaceChildren(...deck.slice(p*13,p*13+13).map((_,j)=>{
    const pos=p*13+j,label=String(pos+1).padStart(2,'0');
    return choice('card',label,'翻開第'+(pos+1)+'張牌',()=>draw(pos),j);
  }));
}
const orientation=record=>record.rev?'逆位':'正位';
const keyword=record=>'日運 '+cards[record.i].n+' '+orientation(record);
function showResult(record){
  stage='result';const card=cards[record.i],side=orientation(record);
  el('table').hidden=true;el('result').hidden=false;
  el('title').textContent=card.n+'・'+side;el('englishName').textContent=card.en;
  el('portrait').src=card.img;el('portrait').alt=card.n+'，'+side;
  el('portrait').classList.toggle('reversed',record.rev);
  el('reading').textContent=record.rev?card.down:card.up;el('question').textContent=card.question;
  el('action').href='https://line.me/R/oaMessage/%40624cucmp/?'+encodeURIComponent(keyword(record));
  el('action').hidden=!!record.sent;
  el('status').textContent=record.sent?'日運關鍵字已送出，回到吉光所聊天室就能看解讀。':'到聊天室按送出，即可留下今天的解讀。';
}
async function draw(pos){
  if(stage!=='spread'||!syncDay())return;
  const prior=cached();if(prior){showResult(prior);return}
  const record={day,...deck[pos],sent:false};save(record);showResult(record);
  el('title').focus();
  if(canSend&&el('allow').checked){
    el('action').hidden=true;el('status').textContent='正在把這張牌送回吉光所…';
    try{
      await liff.sendMessages([{type:'text',text:keyword(record)}]);
      if(!syncDay())return;
      record.sent=true;save(record);showResult(record);
    }catch{showResult(record);el('status').textContent='自動傳送未完成。點上方按鈕，回聊天室送出今天的關鍵字。'}
  }
}
async function initLine(){
  if(location.protocol!=='https:')return;
  try{
    await new Promise((ok,fail)=>{const s=document.createElement('script');s.src='https://static.line-scdn.net/liff/edge/2/sdk.js';s.onload=ok;s.onerror=fail;document.head.append(s)});
    await liff.init({liffId:document.querySelector('[name=liff-id]').content});
    canSend=new URLSearchParams(location.search).get('from')==='menu'&&liff.isInClient()&&liff.getContext()?.type==='utou'&&(await liff.permission.query('chat_message.write')).state==='granted';
    el('consent').hidden=!canSend;
  }catch{canSend=false}
}
el('shuffle').onclick=startShuffle;el('back').onclick=showPiles;
el('date').textContent=day.replaceAll('-',' / ');const prior=cached();if(prior)showResult(prior);
window.addEventListener('pageshow',syncDay);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncDay()});
window.addEventListener('storage',e=>{if(e.key===key&&cached())showResult(cached())});
initLine();
