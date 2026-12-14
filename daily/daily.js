'use strict';
const $ = id => document.getElementById(id);
const canvas = $('race'), ctx = canvas.getContext('2d');
const colors = ['#b2352f','#334db9','#177947','#e1b815','#78459a','#b25315'];
const art = {}, sounds = {};
const dayMs = 86400000;
const raceDay = () => Math.floor((Date.now() - 7 * 3600000) / dayMs);
const day = raceDay(), gameNo = ((day - Date.UTC(2026,11,14)/dayMs) % 366 + 366) % 366;
const playKey = 'paddock.daily.' + day;
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key,value) => { try { localStorage.setItem(key,value); } catch {} };
let tr = (read('paddock.lang') || navigator.language).startsWith('tr');
const t = (en,turkish) => tr ? turkish : en;
let race, order, selected = -1, state = 'loading', start = 0, audio = false;
let rendered = 0;
// Only send fixed campaign identifiers to the store. Never forward arbitrary query values.
const via = new URLSearchParams(location.search).get('via');
if(['reddit','press','creator','share','instagram','pin','facebook'].includes(via)){
  const store = new URL($('store').href);
  store.searchParams.set('ct','daily_'+via);
  $('store').href=store.href;
}
const shortDate = () => new Date(day*dayMs).toLocaleDateString(tr?'tr-TR':'en-US',{day:'numeric',month:'short',timeZone:'UTC'});
const num = i => '<span class="num" style="background:'+colors[i]+';color:'+(i===3?'#302816':'white')+'">'+(i+1)+'</span>';
const say = (id,value) => { $(id).textContent = value; };
function copy(){
  document.documentElement.lang=tr?'tr':'en';
  say('lang',tr?'EN':'TR');
  say('sound',audio?t('Sound on','Ses açık'):t('Sound off','Ses kapalı'));
  $('sound').setAttribute('aria-pressed',audio);
  say('title',t("Pick today’s winner",'Bugünün kazananını seç'));
  say('hint',t('Six horses. One pick. Same race for everyone.','Altı at, tek seçim. Herkes aynı yarışı izler.'));
  say('store',t('Get Paddock on the App Store ↗','Paddock’u App Store’dan indir ↗'));
  say('local',t('Your pick stays in this browser. A new race starts at 07:00 UTC.','Seçimin bu tarayıcıda saklanır. Yeni yarış her gün TSİ 10.00’da.'));
  say('day',t('Daily race','Günün yarışı')+' · '+shortDate());
  say('skip',t('Skip to results','Sonuca geç'));
  say('share',t('Challenge a friend','Arkadaşına gönder'));
  say('again',t('Replay','Tekrar izle'));
  say('tip',t('Last 5 finishes · 1 is best. Training notes can be misleading.','Son 5 derece · 1 en iyi sonuç. İdman notları yanıltabilir.'));
  canvas.setAttribute('aria-label',t('Pixel horse race','Piksel at yarışı'));
  if(!race) return;
  say('weather',race.distance+' m · '+(race.mud?t('Mud','Çamur'):t('Dry','Kuru')));
  const notes={sharp:t('Sharp','Formda'),quiet:t('Steady','Dengeli'),flat:t('Sluggish','Durgun')};
  const styles={closer:t('Late run','Son atak'),front:t('Fast start','Hızlı çıkış'),stalker:t('Stalker','Takipçi')};
  $('entries').replaceChildren();
  race.lanes.forEach((horse,i)=>{
    const button=document.createElement('button');
    button.className='runner';
    const form=horse.form.map(p=>p===1?'<b>1</b>':'<span>'+p+'</span>').join('');
    button.innerHTML=num(i)+'<span><span class="name">'+horse.name+'</span><span class="form">'+form+
      '</span><span class="note">'+styles[horse.style]+' · '+notes[horse.training]+'</span></span>';
    button.onclick=()=>{selected=i;select();draw(0);};
    $('entries').append(button);
  });
  select();
  if(state==='finished') results();
  if(state==='racing') liveText();
}
function select(){
  Array.from($('entries').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===selected));
  $('go').disabled=selected<0;
  say('go',selected<0?t('Choose a horse above','Yukarıdan bir at seç'):t('Race with #','#')+(selected+1)+(tr?' ile yarış':'')+' ▶');
}
function play(id){
  if(!audio) return;
  const sound=sounds[id];
  sound.currentTime=0;
  sound.play().catch(()=>{});
}
$('sound').onclick=()=>{
  audio=!audio;
  if(!audio) Object.values(sounds).forEach(s=>s.pause());
  else play(state==='racing'?'gallop':'gate');
  copy();
};
$('lang').onclick=()=>{tr=!tr;save('paddock.lang',tr?'tr':'en');copy();};
function tile(key,y,shift){
  const img=art[key];
  for(let x=-Math.round(shift%img.width);x<480;x+=img.width)ctx.drawImage(img,x,y);
}
function position(h,time){
  const last=h.cm.length-1;
  const tick=time*last/race.lanes[order[0]].ms;
  const i=Math.min(Math.floor(tick),last-1);
  const f=i===last-1?(time-race.lanes[order[0]].ms*i/last)/(h.ms-race.lanes[order[0]].ms*i/last):tick-i;
  return (h.cm[i]+(h.cm[i+1]-h.cm[i])*f)/100;
}
function draw(progress){
  const idle=state==='selecting';
  const ms=progress*race.lanes[order[0]].ms;
  const positions=race.lanes.map(h=>position(h,ms));
  const lead=Math.max(...positions), travel=lead*5;
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(art.sky_town,0,-74);
  tile('far_town',-1,travel*.065);
  tile('mid_town',65,travel*.36);
  tile(race.mud?'surface_mud':'surface_dry',105,travel);
  const front=Math.min(332,89+travel);
  const finish=front+(race.distance-lead)*5;
  if(finish<500){
    ctx.fillStyle='#fff';ctx.fillRect(Math.round(finish),104,2,112);
    ctx.drawImage(art.finish_post,Math.round(finish)-8,95);
  }
  race.lanes.forEach((h,i)=>{
    const laneY=93+15*i;
    const x=idle?42+i*68:Math.round(front-(lead-positions[i])*5)-46;
    const y=idle?93+15*(i%3)+9*(i%2):laneY;
    const frame=idle?2:Math.floor(progress*174+i*1.2)%8;
    ctx.drawImage(art.shadow,x,y+30);
    for(const sprite of ['horse_'+h.coat,'jockey_'+i]) ctx.drawImage(art[sprite],frame*48,0,48,36,x,y,48,36);
    const chosen=i===selected;
    if(idle||chosen||state==='finished'){
      const cx=idle?x+22:x-10, cy=idle?y-9:y+18;
      ctx.fillStyle=chosen?'#ffe169':'#12352e';
      ctx.fillRect(cx-10,cy-10,20,20);
      ctx.fillStyle=colors[i];ctx.fillRect(cx-8,cy-8,16,16);
      ctx.font='bold 14px monospace';ctx.textAlign='center';ctx.fillStyle=i===3?'#242015':'white';ctx.fillText(i+1,cx,cy+5);
    }
  });
  tile('rail',206,travel);
  $('progress').style.width=(100*progress)+'%';
  if(state==='racing'){
    const leader=positions.indexOf(lead);
    const left=Math.ceil((race.distance-lead)/10)*10;
    say('calling',left+' m · '+race.lanes[leader].name+t(' leads',' önde'));
  }
}
function view(next){
  state=next;
  $('choose').hidden=state!=='selecting';
  $('live').hidden=state!=='racing';
  $('done').hidden=state!=='finished';
  $('calling').hidden=state!=='racing';
}
function liveText(){
  say('livePick','#'+(selected+1)+' '+race.lanes[selected].name);
  say('liveHint',t('Follow the gold outline around your number.','Numaranı altın çerçeveden takip et.'));
}
function run(){
  if(state==='racing')return;
  if(raceDay()!==day){location.reload();return;}
  const prior=read(playKey);
  if(prior!==null && /^[0-5]$/.test(prior)) selected=Number(prior);
  if(selected<0)return;
  save(playKey,String(selected));
  view('racing');liveText();play('gate');play('gallop');
  start=performance.now();rendered=requestAnimationFrame(animate);
}
function animate(now){
  const p=Math.min(1,Math.max(0,(now-start)/12500));
  draw(p);
  if(p<1)rendered=requestAnimationFrame(animate);
  else finish();
}
function finish(){
  cancelAnimationFrame(rendered);
  sounds.gallop.pause();
  view('finished');draw(1);results();
  play(order[0]===selected?'win':'photo');
}
function results(){
  const winner=race.lanes[order[0]];
  const rank=order.indexOf(selected)+1;
  say('headline',rank===1?t('You picked the winner!','Kazananı bildin!'):winner.name+t(' wins!',' kazandı!'));
  const diff=(race.lanes[order[1]].ms-winner.ms)/1000;
  const margin=diff.toLocaleString(tr?'tr-TR':'en-US',{maximumFractionDigits:3});
  say('summary',race.lanes[selected].name+' · '+t('Your finish ','Sıran ')+rank+'/6 · '+t('Winning margin ','Fark ')+margin+t('s',' sn'));
  $('podium').innerHTML=order.map((i,j)=>{
    const h=race.lanes[i];
    return '<div class="place">'+(j+1)+'. '+num(i)+h.name+(i===selected?' ★':'')+'<span>'+(h.ms/1000).toFixed(3)+' s</span></div>';
  }).join('');
  countdown();
}
function countdown(){
  if(day!==raceDay() && state!=='racing'){ location.reload();return; }
  if(state!=='finished')return;
  const left=new Date(Math.max(0,(day+1)*dayMs+7*3600000-Date.now())).toISOString().slice(11,19);
  say('tomorrow',t('Next race in ','Sonraki yarışa ')+left);
}
$('go').onclick=run;$('again').onclick=run;$('skip').onclick=finish;
$('share').onclick=async()=>{
  const rank=order.indexOf(selected)+1;
  const url=new URL('./?via=share',location.href).href;
  const msg='Paddock 🏇 '+shortDate()+' · '+rank+'/6\n'+t('Can you pick today’s winner?','Bugünün kazananını bulabilir misin?');
  if(navigator.share){
    try {await navigator.share({text:msg,url});return;}catch(e){if(e.name==='AbortError')return;}
  }
  const text=msg+'\n'+url;
  try{await navigator.clipboard.writeText(text);say('share',t('Copied!','Kopyalandı!'));}
  catch{$('fallback').hidden=false;$('fallback').value=text;$('fallback').select();}
};
async function init(){
  copy();
  const sprites=['sky_town','mid_town','far_town','rail','finish_post','shadow','surface_dry','surface_mud'];
  for(let i=0;i<8;i++)sprites.push('horse_'+i);
  for(let i=0;i<6;i++)sprites.push('jockey_'+i);
  const response=await fetch('races/'+gameNo+'.json');
  if(!response.ok) throw Error('race missing');
  const card=await response.json();
  await Promise.all(sprites.map(async k=>{
    const img=new Image(); img.src='art/'+k+'.png'; await img.decode();art[k]=img;
  }));
  for(const k of ['gate','gallop','win','photo']){
    const a=new Audio('art/'+k+'.wav');a.loop=k==='gallop';a.volume=.45;sounds[k]=a;
  }
  race=card;
  order=race.lanes.map((_,i)=>i).sort((a,b)=>race.lanes[a].ms-race.lanes[b].ms);
  const pick=read(playKey);
  if(/^[0-5]$/.test(pick)) selected=Number(pick);
  view(selected<0?'selecting':'finished');copy();draw(selected<0?0:1);
  setInterval(countdown,1000);
}
init().catch(()=>{say('go',t('Reload race','Yeniden yükle'));$('go').disabled=false;$('go').onclick=()=>location.reload();});
