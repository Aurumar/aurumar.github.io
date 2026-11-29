// V22D_PLAY_QUEST "살아 있는 첫 화면" 2: 퀘스트 층 [오늘 · 이번 주 · 큰 것](설계 V22A DESIGN 5절) · 돈·건강 퀘스트 줄(6절) · 행운 퀘스트 표시(8절).
// 이 모듈은 고르기(순수 함수)와 그리기만 한다. 값은 엔진(achieve)이 이미 낸 것 그대로다: 새 퀘스트 0, 새 XP 0, 기록 쓰기·저장소·통신 0.
// 누르기는 넘겨받은 io만 부른다(오늘 줄 = play-today press = 아래 기존 단추 click, 이번 주·큰 것 = 기존 퀘스트 시트·탑 탭·시즌).
// 화면 규칙: DOM 생성 함수만(innerHTML·인라인 style 0), 막대 폭은 5% 단위 CSS 클래스(lb-play-wNN).
import {QUEST_XP,QUEST_BONUS,XP,DIARY_XP,DIARY_BONUS,habitXpToday,moneyEntryDays} from './life-achieve.mjs';
import {buildingsOf,bricksOf} from './buildings.mjs';
import {countdown,examDisplayName,phaseOfWeek,PHASES} from './life-plan.mjs';
import {lifeDefs} from './life-model.mjs';
import {QUEST_MAX,QUEST_SHOWN,PLAY_TARGETS,habitTarget,pct5} from './play-today.mjs';

export const QUEST_TABS=Object.freeze([{key:'today',label:'오늘'},{key:'week',label:'이번 주'},{key:'big',label:'큰 것'}]);
export const QUEST_TEXT=Object.freeze({
  card:'퀘스트',tabs:'퀘스트 층',count:(d,t)=>'퀘스트 '+d+'/'+t+' · 누르면 모두',more:n=>'+'+n+'개 더',clear:'오늘 퀘스트 다 했어요',empty:'이 칸의 퀘스트가 아직 없어요',
  spend:'지출 기록 1건',spendSub:'돈 · 점심값 한 줄이면 끝',spendDone:'돈 · 오늘 지출 기록 완료',moneyLv:'돈 Lv',
  sleep:t=>'취침 '+(t==='24:00'?'자정':t)+' 전',sleepSub:'몸 · 제시간이면 ×1.5',body:'몸',
  luck:'✦ 행운',luckSub:n=>'행운 +'+n+' 더',
  weekBricks:l=>'이번 주 '+l,toSunday:(n,u)=>'일요일까지 '+n+u,weekly:'주간 퀘스트',heart:'마음',my:'내 퀘스트',unit:'이번 주 목표 단원',unitSub:(n,m)=>n+'/'+m+' · 공부 계획',review:'주간 리뷰',reviewSub:'이번 주 돌아보기',
  month:(m,l)=>m+'월 · '+l,monthLeft:n=>'남은 '+n+'일',budget:(p,x)=>'사용 '+(p===null?'?':p)+'% · 지키면 +'+x,season:n=>n+' · 메인 퀘스트',seasonSub:(d,p)=>d+' · '+p+' 시즌 · 누르면 시즌',seasonTag:'시즌',
  boss:n=>n+' 보스',bossPrep:(d,v)=>'D-'+d+' · 준비 벽돌 '+v+'장',bossUp:d=>'D-'+d+' · 시험날 쌓고 오답 5건이면 처치',bossOpen:m=>'오답 '+m+'/5건 · 시험날부터 7일 안',
  building:n=>'나의 건물 · '+n,buildingSub:(b,need,next)=>b+'/'+need+'장'+(next?' · 다음은 '+next:''),buildingAll:'나의 건물 · 모두 완성',buildingTag:'건물',
  // V22F H3 · M5
  bossKill:(m,d)=>'보스 처치 · 오답 '+m+'/5 · D+'+d,bossKillSub:n=>n+' · 시험날부터 7일 안',monthOver:n=>'목표 넘김 +'+n,
});
const MONEY_ROW_FROM='12:00',SLEEP_ID='hb-sleep';
const hmOK=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const nightHm=hm=>hmOK(hm)&&(hm>='21:00'||hm<'04:00');   // play-today PLAY_TIMES.night 와 같은 창(21:00~03:59)
const num=v=>Number.isFinite(v)?String(Math.round(v*10)/10):'0';

// ---------- P9 돈·건강 줄(엔진이 이미 XP를 주는 것만) ----------
// fin = whole.fin(가계부가 꺼져 있으면 없음), today = 엔진 오늘, ach = 화면 achieve(또는 previewAchieve) 결과, habits = playView habits.
// 지출 기록: 직접 입력한 지출이 있는 날 하루 1번 돈 영역 XP(life-achieve MONEY_DAY_XP = 10, 오늘 XP·연속·퀘스트에는 안 들어감) → 오늘 지출이 있으면 ✓.
// 취침: 21:00~03:59에 취침 습관(TIME)을 아직 안 적었고 목표 시각이 있을 때만. 보상 = 그 습관 XP × 시각 보너스 1.5(엔진 onTimeBonus).
export function p9Rows({hm,fin=null,today,ach=null,habits=[]}){
  const out=[];
  if(fin){
    const done=moneyEntryDays(fin,today).includes(today);
    out.push({key:'p9:spend',src:7,label:QUEST_TEXT.spend,sub:done?QUEST_TEXT.spendDone:QUEST_TEXT.spendSub,reward:'+'+(XP.HABIT_UNIT*2),rewardSub:QUEST_TEXT.moneyLv,state:done?'done':'todo',target:done?null:PLAY_TARGETS.quickSpend,p9:'money'});
  }
  const s=habits.find(h=>h.id===SLEEP_ID);
  if(s&&!s.hidden&&!s.done&&s.kind==='TIME'&&typeof s.target==='string'&&s.target&&nightHm(hm)&&ach){
    const xp=Math.round(habitXpToday(ach,SLEEP_ID)*XP.TIME_MULT);
    out.push({key:'p9:sleep',src:7,label:QUEST_TEXT.sleep(s.target),sub:QUEST_TEXT.sleepSub,reward:'+'+xp,rewardSub:QUEST_TEXT.body,state:'todo',target:habitTarget(SLEEP_ID,'TIME'),p9:'sleep'});
  }
  return out;
}
// 오늘 줄 = questRows 결과 + P9 줄 + 행운 표시. 순서(DESIGN 6절): 엔진 매일 → (취침) → (12시부터 지출) → 계획 … , 12시 전 지출은 끝에. 최대 5줄 · 첫 화면 4줄(questRows와 같은 규칙).
// lucky = 엔진 todayDay.daily 중 lucky 표시가 붙은 퀘스트 id(엔진에 없으면 null → 알약 없음).
export function todayRows(base,{p9=[],hm='12:00',lucky=null,boss=[]}={}){
  const all=[...(base?.all??[])].map(r=>r.key==='daily:'+lucky?luckyRow(r):r);
  const nDaily=all.filter(r=>r.src===1).length,sleep=p9.filter(r=>r.p9==='sleep'),money=p9.filter(r=>r.p9==='money');
  const early=hmOK(hm)&&hm>=MONEY_ROW_FROM||nightHm(hm)?money:[],late=early.length?[]:money;
  const rows=[...all.slice(0,nDaily),...(boss??[]),...sleep,...early,...all.slice(nDaily),...late];   // V22F H3: 열린 보스 = 엔진 매일 바로 뒤
  const list=rows.slice(0,QUEST_MAX);
  return {...base,rows:list,shown:Math.min(list.length,QUEST_SHOWN),more:Math.max(0,list.length-QUEST_SHOWN),done:list.filter(r=>r.state==='done').length,total:list.length,all:rows};
}
const luckyRow=r=>({...r,lucky:true,sub:r.state==='done'?r.sub:[r.sub,QUEST_TEXT.luckSub(QUEST_XP.DAILY)].filter(Boolean).join(' · '),reward:r.state==='done'?'+'+QUEST_XP.DAILY*2:r.reward});
export const luckyOf=ach=>(ach?.todayDay?.daily??[]).find(q=>q.lucky)?.id??null;

// ---------- 이번 주 · 큰 것(DESIGN 5절 표) ----------
// ach = 쌓은 기록 achieve 결과(엔진 값 그대로). life = 투영(시험 일정 = lifeDefs(life).exams). myQuest = playView myQuest. unit = 공부 계획 이번 주 목표 {n,m}(모듈이 없으면 null).
// weekReview = 오늘 줄과 같은 "주간 리뷰 열림"(일 18시~월). today = 엔진 오늘.
const SHEET=Object.freeze({sheet:'quest'}),SEASON=Object.freeze({season:true}),TOWER=Object.freeze({tower:true});
const st8=done=>done?'done':'todo';
export function weekRows({ach,myQuest=null,myTarget=null,unit=null,weekReview=false}){
  const w=ach?.currentWeek??null,rows=[];if(!w)return rows;
  for(const q of w.quests??[]){
    const left=Math.max(0,q.target-q.value),sub=num(q.value)+'/'+q.target+q.unit+(q.done?'':' · '+(q.id==='bricks'?QUEST_TEXT.toSunday(num(left),q.unit):QUEST_TEXT.weekly));
    rows.push({key:'week:'+q.id,label:q.id==='bricks'?QUEST_TEXT.weekBricks(q.label):q.label,sub,bar:pct5(q.value,q.target),reward:'+'+q.xp,rewardSub:'✦'+QUEST_BONUS.WEEK,state:st8(q.done),target:SHEET});
  }
  const d=w.diary?.quest;
  if(d)rows.push({key:'week:diary',label:d.label,sub:num(d.value)+'/'+d.target+d.unit+' · '+QUEST_TEXT.heart,bar:pct5(d.value,d.target),reward:'+'+DIARY_XP.QUEST,rewardSub:'✦'+DIARY_BONUS.QUEST,state:st8(d.done),target:SHEET});
  if(myQuest&&Number.isFinite(myQuest.target)&&myQuest.target>0){const v=myQuest.value??0;rows.push({key:'week:my',label:myQuest.name,sub:QUEST_TEXT.my+' · '+v+'/'+myQuest.target,bar:pct5(v,myQuest.target),reward:'+'+XP.WEEK_TARGET,state:st8(v>=myQuest.target),target:myTarget??SHEET});}
  if(unit&&unit.m>0)rows.push({key:'week:unit',label:QUEST_TEXT.unit,sub:QUEST_TEXT.unitSub(unit.n,unit.m),bar:pct5(unit.n,unit.m),reward:'',state:st8(unit.n>=unit.m),target:{chip:'study',sel:'.range-today'}});
  if(weekReview||w.diary?.review)rows.push({key:'week:review',label:QUEST_TEXT.review,sub:QUEST_TEXT.reviewSub,reward:'+'+DIARY_XP.REVIEW,rewardSub:'✦'+DIARY_BONUS.REVIEW,state:st8(Boolean(w.diary?.review)),target:w.diary?.review?null:PLAY_TARGETS.week});
  return rows;
}
const daysInMonth=ym=>new Date(Date.UTC(Number(ym.slice(0,4)),Number(ym.slice(5,7)),0)).getUTCDate();
const mondayOf=date=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);};
// 보스: 준비(PREP)·열림(OPEN)을 날짜 순으로 먼저, 그다음 가장 가까운 UPCOMING 1개. 끝난(DONE·PAST) 보스는 빼고 본다.
// V22F H3: 열린 보스(OPEN = 시험날부터 7일 처치 창) 줄. 큰 것 맨 위와 오늘 줄이 같이 쓴다(같은 값, 누르면 퀘스트 시트).
export const bossOpenRows=ach=>[...(ach?.bosses??[])].filter(b=>b.state==='OPEN'&&!b.done).sort((x,y)=>x.date<y.date?-1:x.date>y.date?1:0).map(b=>({key:'big:boss:'+b.id,src:8,label:QUEST_TEXT.bossKill(b.mistakes,-b.dDay),sub:QUEST_TEXT.bossKillSub(b.name),bar:pct5(b.mistakes,5),reward:'+'+QUEST_XP.BOSS_KILL,rewardSub:'✦'+QUEST_BONUS.BOSS,state:'todo',target:SHEET,boss:true}));
export const bossPick=bosses=>{const b=[...(bosses??[])].sort((x,y)=>x.date<y.date?-1:x.date>y.date?1:0);return [...b.filter(x=>x.state==='PREP'||x.state==='OPEN'),...b.filter(x=>x.state==='UPCOMING').slice(0,1)];};
export function bigRows({ach,life=null,today}){
  const rows=[];if(!ach)return rows;
  const exams=life?lifeDefs(life).exams:null;
  const m=ach.months?.at(-1)??null;
  if(m){
    const mm=Number(m.month.slice(5,7)),left=m.month===today.slice(0,7)?daysInMonth(m.month)-Number(today.slice(8,10)):0;
    if(m.kind==='BUDGET')rows.push({key:'big:month',label:QUEST_TEXT.month(mm,m.label),sub:QUEST_TEXT.budget(m.value,QUEST_XP.MONTH),bar:m.value===null?0:pct5(m.value,100),reward:'+'+QUEST_XP.MONTH,rewardSub:'✦'+QUEST_BONUS.MONTH,state:st8(m.done),target:SHEET});
    else rows.push({key:'big:month',label:QUEST_TEXT.month(mm,m.label),sub:num(m.value)+'/'+m.target+m.unit+(m.done?m.value>m.target?' · '+QUEST_TEXT.monthOver(num(m.value-m.target)):'':' · '+QUEST_TEXT.monthLeft(left)),bar:pct5(m.value,m.target),reward:'+'+QUEST_XP.MONTH,rewardSub:'✦'+QUEST_BONUS.MONTH,state:st8(m.done),target:SHEET});   // V22F M5: 끝난 뒤에도 넘친 양 계속 표시(엔진 그대로)
  }
  // V22F H3: 열린 보스(시험 뒤 7일 처치 창) = 맨 위. 값 = 엔진 bosses 그대로.
  const open=bossOpenRows(ach);
  if(open.length)rows.unshift(...open);
  const cd=exams?countdown(exams,today):null;
  if(cd&&(cd.state==='BEFORE'||cd.state==='DAY')){
    const d=cd.state==='DAY'?'D-DAY':'D-'+cd.dDay,phase=PHASES[phaseOfWeek(exams,mondayOf(today))]??PHASES[0];
    rows.push({key:'big:season',label:QUEST_TEXT.season(examDisplayName(cd.target)),sub:QUEST_TEXT.seasonSub(d,phase),reward:QUEST_TEXT.seasonTag,state:'todo',target:SEASON});
  }
  for(const b of bossPick(ach.bosses)){
    if(b.state==='OPEN')continue;   // V22F H3: 열린 보스는 위(bossOpenRows)
    const sub=b.state==='OPEN'?QUEST_TEXT.bossOpen(b.mistakes):b.state==='PREP'?QUEST_TEXT.bossPrep(b.dDay,num(b.prep?.value??0)):QUEST_TEXT.bossUp(b.dDay);
    rows.push({key:'big:boss:'+b.id,label:QUEST_TEXT.boss(b.name),sub,bar:b.state==='OPEN'?pct5(b.mistakes,5):0,reward:'+'+QUEST_XP.BOSS_KILL,rewardSub:'✦'+QUEST_BONUS.BOSS,state:'todo',target:SHEET});
  }
  const s=buildingsOf(bricksOf(ach));
  if(s.next){const after=s.list[s.list.findIndex(b=>b.id===s.next.id)+1]??null;rows.push({key:'big:building',label:QUEST_TEXT.building(s.next.name),sub:QUEST_TEXT.buildingSub(s.bricks,s.next.need,after?after.name+' '+after.need+'장':null),bar:Math.round(s.part*20)*5,reward:QUEST_TEXT.buildingTag,state:'todo',target:TOWER});}
  else rows.push({key:'big:building',label:QUEST_TEXT.buildingAll,sub:s.bricks+'장',bar:100,reward:QUEST_TEXT.buildingTag,state:'done',target:TOWER});
  return rows;
}

// ---------- 그리기: 탭 머리 + 줄 + 개수 단추 ----------
// st = play-today 메모리(createPlayState 결과, 같은 객체): qtab·qtabDate = 고른 탭(날이 바뀌면 "오늘"), done = 지난번 끝낸 오늘 줄(팝 연출, play-today와 같은 값).
// v = {date, today:todayRows 결과, week:[줄], big:[줄], shown(띠가 있으면 3)}. io = {press(target), sheet(), season(), tower()}.
export function renderQuestCard(doc,st,v,io){
  const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const add=(p,...ns)=>{p.append(...ns.filter(Boolean));return p;};
  const btn=(text,fn,cls)=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
  if(st.qtabDate!==v.date){st.qtab='today';st.qtabDate=v.date;}
  const shown=Number.isInteger(v.shown)&&v.shown>0?v.shown:QUEST_SHOWN;
  const qs=el('section',null,'lb-play-quests lb-qcard');qs.id='play-quests';qs.setAttribute('aria-label',QUEST_TEXT.card);
  const before=st.done?.date===v.date?st.done.keys:null;st.done={date:v.date,keys:(v.today?.all??[]).filter(r=>r.state==='done').map(r=>r.key)};
  const go=t=>{if(!t)return;if(t.sheet)io.sheet?.();else if(t.season)(io.season??io.sheet)?.();else if(t.tower)io.tower?.();else io.press?.(t);};
  const tabs=el('div',null,'lb-qtabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',QUEST_TEXT.tabs);
  const count=btn('',()=>{const on=!qs.classList.contains('all');qs.classList.toggle('all',on);count.setAttribute('aria-expanded',String(on));},'lb-qcount');
  const head=add(el('div',null,'lb-qhead lb-play-q-head'),tabs,count);
  const body=el('div',null,'lb-qbody');
  const tabBtns=QUEST_TABS.map(t=>{const b=btn(t.label,()=>{st.qtab=t.key;paint();},'lb-qtab');b.setAttribute('role','tab');b.dataset.qtab=t.key;add(tabs,b);return b;});
  const rowsOf=k=>k==='week'?v.week??[]:k==='big'?v.big??[]:v.today?.rows??[];
  function row(r,i,k){
    const pop=k==='today'&&before&&r.state==='done'&&!before.includes(r.key);
    const label=add(el('span',r.label,'lb-play-q-l'),r.lucky?el('span',QUEST_TEXT.luck,'lb-luck'):null);
    const sub=r.sub?(Number.isFinite(r.bar)?add(el('span',null,'sub lb-qsub'),add(el('span',null,'lb-qbar'),el('i',null,'lb-play-w'+r.bar)),el('span',r.sub,'lb-qsub-t')):el('span',r.sub,'sub')):null;
    const xp=r.reward?add(el('b',r.reward,'xp'),r.rewardSub?el('small',r.rewardSub):null):null;
    const q=add(btn(null,()=>go(r.target),'lb-play-q '+r.state+(pop?' pop':'')+(i>=shown?' extra':'')),el('span',r.state==='done'?'✓':'','box'),add(el('div',null,'t'),label,sub),xp);
    if(pop&&r.rewardSub&&r.p9==='money'){const f=el('span',r.reward+' '+r.rewardSub,'lb-qfloat');f.setAttribute('aria-hidden','true');add(q,f);}
    q.dataset.quest=r.key;if(r.state==='done'||!r.target)q.setAttribute('aria-disabled','true');
    return q;
  }
  function paint(){
    const k=QUEST_TABS.some(t=>t.key===st.qtab)?st.qtab:'today',list=rowsOf(k),done=list.filter(r=>r.state==='done').length,more=Math.max(0,list.length-shown);
    for(const b of tabBtns){const on=b.dataset.qtab===k;b.setAttribute('aria-selected',String(on));b.classList.toggle('on',on);}
    qs.dataset.qtab=k;qs.classList.remove('all');
    count.textContent=more?QUEST_TEXT.more(more):done+'/'+list.length;count.classList.toggle('lb-play-q-more',more>0);count.disabled=!more;
    count.setAttribute('aria-label',QUEST_TEXT.count(done,list.length)+(more?' · '+QUEST_TEXT.more(more):''));count.setAttribute('aria-expanded','false');
    body.replaceChildren(...list.map((r,i)=>row(r,i,k)));
    if(!list.length)add(body,el('p',k==='today'?QUEST_TEXT.clear:QUEST_TEXT.empty,'lb-play-q-empty'));
  }
  add(qs,head,body);paint();
  return qs;
}
