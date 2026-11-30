// V20B_PLAY_IMPL "손이 가는 오늘" 첫 화면(설계 V20A DESIGN 1~6절, 통제탑 결정 2026-11-23).
// 오늘 탭 맨 위 한 화면 = ① HUD(Lv · 날짜 · 연속 · 오늘 벽돌 · 오늘 XP 막대 · [쌓기 n] · 상태 점) ② 지금 할 일 ③ 오늘 퀘스트 ④ 구역 칩 6개.
// 이 모듈은 고르기(순수 함수)와 그리기만 한다. 기록 쓰기·XP 계산은 하지 않는다: 단추는 아래 "나머지"(기존 renderHome이 그린 칸들) 안의
// 기존 단추를 그대로 누른다(press). 칩은 그 기존 칸을 보이게 할 뿐이다(접기·옮기기만, 기능 삭제 0). XP는 앱이 넘긴 previewAchieve·achieve 값만 쓴다.
// 화면 규칙: DOM 생성 함수만(innerHTML·인라인 style 0), 막대 폭은 5% 단위 CSS 클래스.

export const PLAY_TEXT=Object.freeze({
  hud:'머리 HUD',now:'지금 할 일',quests:'오늘 퀘스트',chips:'구역',more:n=>'+'+n+'개 더',
  date:'날짜 바꾸기',lv:n=>'레벨 '+n,streak:n=>'연속 '+n+'일',bricks:(n,g)=>'오늘 벽돌 '+n+'/'+g,xp:(v,g)=>'오늘 '+v+' / '+g+' XP',xpLabel:'오늘 XP / 오늘 목표 XP',
  stack:n=>'쌓기 '+n,stackLabel:n=>'아직 안 쌓은 입력 '+n+'개 · 지금 쌓기',
  dot:Object.freeze({ok:'저장·동기화 정상 · 누르면 상태 보기',info:'저장·동기화 안내 있음 · 누르면 상태 보기',warn:'저장·동기화 확인 필요 · 누르면 상태 보기',bad:'저장·동기화 문제 · 누르면 상태 보기'}),
  bandMore:n=>' 외 '+n+'건',bandGo:'자세히',
  focus:'집중 시작',focusMore:'한 장 더 집중',finish:'집중 중 · 끝내고 담기',wake:'일어났어요',sun:m=>'일폭 '+m+'분 했음',close:'오늘 마감',closeSub:'오늘 입력을 쌓아요',
  recovery:'복구 했음',meal:n=>n+' 먹음',workout:n=>n+' +1',check:'확인 필요',clear:'오늘 퀘스트 다 했어요',
  bricksQuest:l=>'공부 '+l,diary:'일기 쓰기',week:'주간 리뷰',yday:'어제 기록 마무리',myQuest:'내 퀘스트',
});
// 구역 칩(DESIGN 2절). sub = 칩 부제(숫자 대신 이름).
export const PLAY_SECTIONS=Object.freeze([
  {key:'habit',label:'습관'},{key:'study',label:'공부'},{key:'plan',label:'계획'},
  {key:'money',label:'돈'},{key:'mood',label:'기분'},{key:'more',label:'더보기'},
]);
// 기존 오늘 화면 칸 → 칩(DESIGN 2절 대응표). 여기 없는 칸(STUDY LIVE 자리·달성 알림·오류 알림·어제 카드)은 접지 않고 늘 보인다.
export const PLAY_PARTS=Object.freeze([
  ['.life-quest-slot','habit'],['.life-habits-head','habit'],['#life-today > .life-habits','habit'],['.life-habits-more-box','habit'],['#today-health','habit'],['#today-nap','habit'],
  ['.life-bricks','study'],['#cards-today','study'],['#focus-card','study'],
  ['#day-nav','plan'],['#home-cal','plan'],['#today-plan','plan'],['#urgent-date','plan'],['#week-review-entry','plan'],['#ipo-today','plan'],['#inbox-today','plan'],
  ['.native-pay-row','money'],['.vault-card','money'],['.lb-play-money','money'],
  ['.life-mood-box','mood'],['#diary-entry','mood'],
  ['#card-drafts-line','more'],['.life-head','more'],['#today-summary','more'],['#today-char','more'],['.life-status > .life-state','more'],['#life-notes','more'],['#today-glance','more'],['.save-state-card','more'],['#home-old','more'],['.life-stack-bar','more'],
]);
export const PLAY_STORE_KEY=null;   // 칩 열림·보상 기억은 메모리뿐(기기 저장소·기록 쓰기 0)

// ---------- 시각 ----------
const hmOK=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const mins=hm=>hmOK(hm)?Number(hm.slice(0,2))*60+Number(hm.slice(3)):null;
const inWin=(hm,a,b)=>{const m=mins(hm),x=mins(a),y=mins(b);if(m===null)return false;return x<=y?m>=x&&m<y:m>=x||m<y;};
// 계획 시간대(life-plan blockOfIso와 같은 경계: 05~11 오전 M · 12~17 오후 A · 18~04 저녁 E)
export const blockOfHm=hm=>{const h=Number(String(hm).slice(0,2));return h>=18||h<5?'E':h<12?'M':'A';};
export const MEAL_WINDOWS=Object.freeze({'hb-breakfast':['06:00','10:00'],'hb-lunch':['11:30','14:00'],'hb-dinner':['17:30','20:30']});
export const PLAY_TIMES=Object.freeze({morning:['04:00','11:00'],night:['21:00','04:00'],sunAfterWakeMin:120,diaryFrom:'20:00',dayEnd:'04:00'});
export const REST_TYPES=Object.freeze(['REST','DETOX']);

// ---------- 누르기 대상(기존 단추) ----------
// 모두 renderHome·renderLifeToday가 이미 그린 단추다. 찾지 못하면 그 칩을 연다(아무것도 쓰지 않음).
export const habitTarget=(id,kind,{meal=false,minutes=null}={})=>({chip:'habit',sel:meal?'.life-habit[data-habit-id="'+id+'"] .life-meal-btn':kind==='TIME'?'.life-habit[data-habit-id="'+id+'"] .life-habit-btn':kind==='DURATION'?'.life-habit[data-habit-id="'+id+'"] .life-chip-row .lb-chip':kind==='COUNT'?'.life-habit[data-habit-id="'+id+'"] .life-chip-row button.primary':'.life-habit[data-habit-id="'+id+'"] .lb-toggle input',text:kind==='DURATION'&&!meal&&minutes?minutes+'분':null});
export const PLAY_TARGETS=Object.freeze({
  focus:{chip:'study',sel:'.lb-btn-start'},
  finish:{chip:'study',sel:'.lb-btn-finish, #today-plan .pt-timer button.primary, .live-slot .lb-btn-finish'},
  stack:{chip:'more',sel:'.life-stack-btn'},
  diary:{chip:'mood',sel:'#diary-entry button'},
  week:{chip:'plan',sel:'#week-review-entry button'},
  yday:{chip:null,sel:'.life-yesterday button'},
  review:{chip:'study',sel:'#cards-today .cards-today-go'},
  quickSpend:{chip:'money',sel:'#today-summary .life-summary-quick'},
  status:{status:true},
});
export const planTarget=id=>({chip:'plan',sel:'#today-plan .pt-row[data-item-id="'+id+'"] .pt-focus:not([disabled])'});

// ---------- ② 지금 할 일 (DESIGN 3절 표, 위에서 처음 맞는 것 = 큰 단추, 다음 2개 = 작은 후보) ----------
// s = {hm, past, timer:{name,startHm,min}|null, bandBad:{text}|null, habits:{[id]:{name,kind,done,at,target,xp,meal,hidden}}, restDay, bricks, goalBricks,
//      study:{title,sub,target}|null, quests:[questRows 결과], allDone}
export function pickNow(s){
  const out=[],push=x=>{if(x&&!out.some(y=>y.key===x.key))out.push(x);},H=s.habits??{},vis=id=>H[id]&&!H[id].hidden;
  if(s.past)return [{key:'today',rule:0,title:'오늘로',sub:'',xp:null,target:{today:true}}];
  if(s.timer)push({key:'finish',rule:1,title:PLAY_TEXT.finish,sub:[s.timer.name,s.timer.startHm?s.timer.startHm+' 시작':null,Number.isFinite(s.timer.min)?s.timer.min+'분':null].filter(Boolean).join(' · '),xp:null,target:PLAY_TARGETS.finish,icon:'■'});
  if(s.bandBad)push({key:'check',rule:2,title:PLAY_TEXT.check,sub:s.bandBad.text,xp:null,target:PLAY_TARGETS.status,icon:'!'});
  const wake=H['hb-wake'];
  if(vis('hb-wake')&&!wake.done&&inWin(s.hm,...PLAY_TIMES.morning))push({key:'wake',rule:3,title:PLAY_TEXT.wake,sub:wake.target?'목표 '+wake.target:'',xp:wake.xp,target:habitTarget('hb-wake','TIME'),icon:'☀'});
  const sun=H['hb-sun'],wm=wake?.done?mins(wake.at):null,nm=mins(s.hm);
  if(vis('hb-sun')&&!sun.done&&wm!==null&&nm!==null&&nm>=wm&&nm-wm<=PLAY_TIMES.sunAfterWakeMin){const m=sun.target??15;push({key:'sun',rule:4,title:PLAY_TEXT.sun(m),sub:'기상 '+wake.at+' · 햇볕',xp:sun.xp,target:habitTarget('hb-sun','DURATION',{minutes:m}),icon:'☼'});}
  if(s.closed)push({key:'closed',rule:5,title:PLAY_FIX_TEXT.closed,sub:s.closed.sub??'',xp:null,target:null,icon:'✓'});   // V22F M3: [쌓고 마감] 뒤(이 기기 표시, 04:00에 풀림) — 누르면 정산 시트 다시
  else if(inWin(s.hm,...PLAY_TIMES.night))push({key:'close',rule:5,title:PLAY_TEXT.close,sub:PLAY_TEXT.closeSub,xp:null,target:PLAY_TARGETS.stack,icon:'☾'});
  if(s.restDay&&vis('hb-recovery')&&!H['hb-recovery'].done)push({key:'recovery',rule:6,title:PLAY_TEXT.recovery,sub:H['hb-recovery'].name,xp:H['hb-recovery'].xp,target:habitTarget('hb-recovery','RECOVERY'),icon:'♡'});
  if(!s.timer&&Number.isFinite(s.bricks)&&Number.isFinite(s.goalBricks)&&s.bricks<s.goalBricks&&s.study)push({key:'focus',rule:7,title:PLAY_TEXT.focus,sub:s.study.sub,xp:'+30 XP',target:s.study.target,icon:'▶'});
  for(const [id,win] of Object.entries(MEAL_WINDOWS))if(vis(id)&&!H[id].done&&inWin(s.hm,...win))push({key:'meal:'+id,rule:8,title:PLAY_TEXT.meal(H[id].name),sub:'',xp:H[id].xp,target:habitTarget(id,'TIME',{meal:true}),icon:'◔'});
  const wo=H['hb-workout'];if(vis('hb-workout')&&!wo.done)push({key:'workout',rule:8,title:PLAY_TEXT.workout(wo.name),sub:'',xp:wo.xp,target:habitTarget('hb-workout','COUNT'),icon:'＋'});
  for(const q of s.quests??[])if(q.state==='todo'&&q.target)push({key:'quest:'+q.key,rule:9,title:q.label,sub:q.sub,xp:q.reward&&q.reward.startsWith('+')?q.reward+' XP':null,target:q.target,icon:'○'});
  if(!s.timer&&s.study)push({key:'more-focus',rule:10,title:PLAY_TEXT.focusMore,sub:s.study.sub,xp:'+30 XP',target:s.study.target,icon:'▶'});
  return out;
}

// ---------- ③ 오늘 퀘스트 (DESIGN 3절 ③, 최대 5줄 · 첫 화면 4줄) ----------
export const QUEST_MAX=5,QUEST_SHOWN=4;
// q = {hm, daily:[todayQuestLine items + value/target/habitId], plan:[todayPlanModel rows], diary:{open,status}|null, weekReview:bool, myQuest:{name,done,value,target}|null,
//      yesterday:bool, habitTarget:(habitId)=>target, studyTarget}
export function questRows(q){
  const rows=[];
  for(const d of q.daily??[]){
    const isBricks=d.id==='bricks',isReview=d.id==='review';
    rows.push({key:'daily:'+d.id,src:1,label:isBricks?PLAY_TEXT.bricksQuest(d.label):d.label,sub:isBricks?(d.value??0)+'/'+(d.target??'?')+'장'+(d.state==='done'?' 완료':' · 누르면 집중 시작'):isReview?'시험 전 복습':'오늘의 습관 퀘스트',
      reward:'+10',state:d.state,target:isBricks?q.studyTarget??PLAY_TARGETS.focus:isReview?PLAY_TARGETS.review:d.habitId&&q.habitTarget?q.habitTarget(d.habitId):null});
  }
  const blk=blockOfHm(q.hm??'12:00'),plan=[...(q.plan??[])].sort((a,b)=>(a.block===blk?0:1)-(b.block===blk?0:1)).slice(0,3);
  for(const r of plan)rows.push({key:'plan:'+r.id,src:2,label:r.showTitle&&r.title?r.name+' · '+r.title:r.name,sub:(r.state==='DONE'?'완료 ':'')+({M:'오전',A:'오후',E:'저녁'}[r.block]??'')+' 계획 · 벽돌 1장',reward:'벽돌',state:r.state==='DONE'?'done':'todo',target:r.state==='DONE'?null:planTarget(r.id)});
  if(q.diary?.open&&hmOK(q.hm)&&(mins(q.hm)>=mins(PLAY_TIMES.diaryFrom)||mins(q.hm)<mins(PLAY_TIMES.dayEnd)))rows.push({key:'diary',src:3,label:PLAY_TEXT.diary,sub:'기분 · 한 줄 · 하루 돌아보기',reward:'+20',state:q.diary.status==='NONE'?'todo':'done',target:PLAY_TARGETS.diary});
  if(q.weekReview)rows.push({key:'week',src:4,label:PLAY_TEXT.week,sub:'이번 주 돌아보기',reward:'+30',state:'todo',target:PLAY_TARGETS.week});
  if(q.myQuest)rows.push({key:'my',src:5,label:q.myQuest.name,sub:PLAY_TEXT.myQuest+' · 이번 주 '+(q.myQuest.value??0)+'/'+(q.myQuest.target??'?'),reward:'+1',state:q.myQuest.done?'done':'todo',target:q.habitTarget?.('uq-1')??null});
  if(q.yesterday)rows.push({key:'yday',src:6,label:PLAY_TEXT.yday,sub:'어제 카드를 아직 쌓지 않았어요',reward:'',state:'todo',target:PLAY_TARGETS.yday});
  const list=rows.slice(0,QUEST_MAX);   // 최대 5줄(DESIGN ③). 폰 한 화면은 4줄까지 보이고 5번째는 머리의 "+n개 더"로 펼친다(DESIGN A)
  return {rows:list,shown:Math.min(list.length,QUEST_SHOWN),more:Math.max(0,list.length-QUEST_SHOWN),done:list.filter(r=>r.state==='done').length,total:list.length,all:rows};
}

// ---------- 상태 점 · 띠 (DESIGN 3절 B 표 전부) ----------
// 입력: save = 앱 saveState() {key,tone,title}, canWrite = 지금 기록 가능(바로·자동 준비·임시 저장·PC 저장), statusError = #status가 오류일 때 그 글,
// opWarn = fin-ledger opWarnLine(…) {tone:'gold'|'red',text}, signedOut, persistent(임시 저장 상자 있음), boxError(초안 상자 오류 글), backupDue.
// 띠 글자는 기존 글(SAVE_TEXT·autoSyncText·stackResultText·opWarnText·LOG_LIMIT_TEXT)을 그대로 받는다.
export const STATUS_RULES=Object.freeze([
  {key:'UPDATE_REQUIRED',tone:'bad'},{key:'HOLD',tone:'bad'},{key:'OUTCOME_UNKNOWN',tone:'bad'},{key:'SIGNED_OUT_ELSEWHERE',tone:'bad'},
  {key:'OP_RED',tone:'bad'},{key:'LOG_LIMIT',tone:'bad'},{key:'STACK_FAIL',tone:'bad'},
  {key:'SYNC_FAIL',tone:'warn'},{key:'MD_PENDING_UNRESOLVED',tone:'warn'},{key:'AUTH',tone:'warn'},
  {key:'FOLLOWER',tone:'warn'},{key:'PROBLEM',tone:'warn'},
  {key:'READ_ONLY',tone:'warn'},{key:'LOCKED',tone:'warn'},
  {key:'NO_BOX',tone:'warn'},{key:'BOX_ERROR',tone:'warn'},
  {key:'OFFLINE',tone:'info',dot:true},{key:'NOT_PROVISIONED',tone:'info',dot:true},{key:'OP_GOLD',tone:'info',dot:true},{key:'BACKUP',tone:'info',dot:true},
]);
const NO_BOX_TEXT='입력이 이 화면에만 있어요 · 쌓기 전에 닫지 마세요';
export function statusErrorKey(text){
  const t=String(text??'');
  if(!t)return null;
  if(t.includes('저장 공간이 꽉 찼어요'))return 'LOG_LIMIT';
  if(t.startsWith('쌓지 못한')||t.includes('쌓지 못했'))return 'STACK_FAIL';
  if(t.includes('앱 업데이트가 필요'))return 'UPDATE_REQUIRED';
  if(t.includes('결과 모르는 저장')||t.includes('장치 연결이 진행 중')||t.includes('동기화를 잠시 멈췄'))return 'MD_PENDING_UNRESOLVED';
  if(t.includes('로그인이 만료'))return 'AUTH';
  if(t.includes('로그아웃'))return 'SIGNED_OUT_ELSEWHERE';
  return 'SYNC_FAIL';
}
export function statusTone({save=null,canWrite=true,statusError=null,opWarn=null,signedOut=false,persistent=null,boxError=null,backupDue=false}={}){
  const hits=[],hit=(key,text)=>{const r=STATUS_RULES.find(x=>x.key===key);hits.push({key,tone:r.tone,text:String(text??''),dot:Boolean(r.dot)});};
  if(signedOut)hit('SIGNED_OUT_ELSEWHERE','다른 곳에서 로그아웃됐어요 · 다시 잠금 해제해 주세요');
  if(save){
    if(save.key==='UPDATE_REQUIRED'||save.key==='HOLD'||save.key==='OUTCOME_UNKNOWN')hit(save.key,save.title);
    else if(save.key==='FOLLOWER')hit('FOLLOWER',save.title);
    else if(save.key==='LOCKED')hit('LOCKED',save.title);
    else if(save.key==='READ_ONLY'&&!canWrite)hit('READ_ONLY',save.title);
    else if(save.key==='OFFLINE')hit('OFFLINE',save.title);
    else if(save.key==='NOT_PROVISIONED')hit('NOT_PROVISIONED',save.title);
    if(save.tone==='warn'&&save.key!=='FOLLOWER')hit('PROBLEM',save.problem??save.title);
  }
  if(statusError){const k=statusErrorKey(statusError);if(!hits.some(h=>h.key===k&&h.text===statusError))hit(k,statusError);}
  if(opWarn)hit(opWarn.tone==='red'?'OP_RED':'OP_GOLD',opWarn.text);
  if(persistent===false)hit('NO_BOX',NO_BOX_TEXT);
  if(boxError)hit('BOX_ERROR',boxError);
  if(backupDue)hit('BACKUP',typeof backupDue==='string'?backupDue:'주간 백업할 때예요');
  const order={bad:0,warn:1,info:2},bands=hits.filter(h=>!h.dot).sort((a,b)=>order[a.tone]-order[b.tone]);
  const dot=bands.length?bands[0].tone:hits.length?'info':'ok';
  return {dot,band:bands[0]??null,more:Math.max(0,bands.length-1),bands,notes:hits.filter(h=>h.dot)};
}

// ---------- 습관 묶음 (DESIGN 3절 D: 지금 · 끝낸 것 · 나중) ----------
// habits = [{id,name,kind,target:{time,minutes},done,at,hidden,meal}], hm = 지금 시각. 목표 시각 ±3시간 = 지금, 식사는 식사 창, 목표 없는 CHECK·RECOVERY = 저녁 묶음.
const tOf=h=>{const v=typeof h.target==='string'?h.target:h.target?.time??null;return v==='24:00'?'00:00':v;};   // 취침 24:00 = 자정
export function habitGroups(habits,hm){
  const now=[],done=[],later=[],m=mins(hm);
  for(const h of habits??[]){
    if(h.hidden)continue;
    if(h.done){done.push(h);continue;}
    let isNow;
    if(MEAL_WINDOWS[h.id])isNow=inWin(hm,...MEAL_WINDOWS[h.id]);
    else if(hmOK(tOf(h))&&m!==null){const t=mins(tOf(h)),d=Math.min(Math.abs(m-t),1440-Math.abs(m-t));isNow=d<=180;}
    else if(h.kind==='CHECK'||h.kind==='RECOVERY')isNow=blockOfHm(hm)==='E';
    else isNow=true;
    (isNow?now:later).push(h);
  }
  return {now,done,later};
}

// ---------- 보상(DESIGN 3절 C, 최소) ----------
// 막대 = 오늘 XP / 오늘 목표. 차이는 지난번 그린 값과 이번 값(둘 다 previewAchieve·achieve가 낸 값)의 차이뿐이다. 같은 날·같은 기기 메모리.
export const pct5=(v,g)=>{const p=Number(g)>0?Math.max(0,Math.min(1,Number(v)/Number(g))):0;return Math.round(p*20)*5;};
export const createPlayState=()=>({open:null,last:null});
export function rewardOf(st,{date,xp,goal,bricks}){
  const prev=st.last&&st.last.date===date?st.last:null;st.last={date,xp,bricks};
  if(!prev)return {gain:0,from:pct5(xp,goal),drop:false};
  return {gain:Math.max(0,xp-prev.xp),from:pct5(prev.xp,goal),drop:bricks>prev.bricks};
}

// ---------- 그리기 ----------
// v = 앱이 모은 값(아래 renderPlayToday 주석), io = {press(target), status(), dayNav(), stack()}. 돌려줌 = {node, rest, tag(), open(key)}.
// v: {date, dateText, hm, timeText, level, streak, xp, goal, bricks, goalBricks, pending, tone, now:[pickNow], quests:questRows 결과, chipSub:{key:text}, reduce}
export function renderPlayToday(doc,root,st,v,io){
  const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const add=(p,...ns)=>{p.append(...ns.filter(Boolean));return p;};
  const btn=(text,fn,cls)=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
  const play=el('div',null,'lb-play');play.id='play-today';
  const rest=el('div',null,'lb-play-rest');rest.id='play-rest';
  // 누르기 = 나머지 안의 기존 단추 click()(같은 핸들러·같은 쓰기 길). 못 찾거나 꺼져 있으면 그 칩만 연다(쓰기 0).
  const find=t=>[...rest.querySelectorAll(t.sel)].find(n=>!n.disabled&&(!t.text||n.textContent.trim()===t.text))??null;
  const press=t=>{if(!t)return false;if(t.status){io.status();return true;}if(t.today){io.dayNav();return true;}const n=t.sel?find(t):null;if(n){n.click();return true;}if(t.chip)open(t.chip);return false;};
  io={...io,press};
  // ① HUD
  const hud=el('section',null,'lb-play-hud');hud.setAttribute('aria-label',PLAY_TEXT.hud);
  const lv=add(io.level?btn(null,io.level,'lb-play-lv'):el('div',null,'lb-play-lv'),el('small','Lv'),el('strong',String(v.level)));lv.setAttribute('aria-label',PLAY_TEXT.lv(v.level));if(io.level)lv.setAttribute('aria-haspopup','dialog');   // V20C: 누르면 Lv 배지 시트
  const date=add(btn(v.dateText,io.dayNav,'lb-play-date'),el('span','▾'));date.setAttribute('aria-label',PLAY_TEXT.date+' · '+v.dateText);date.setAttribute('aria-haspopup','dialog');
  const streak=add(el('span',null,'lb-play-num'),el('span',null,'lb-play-flame'),String(v.streak),el('i','일'));streak.setAttribute('aria-label',PLAY_TEXT.streak(v.streak));
  // V22B: 칩 안 = 배수(×1.0이면 없음) · 오늘 채움 ✓(초록) · 18시부터 아직이면 주황. 앱이 오늘 판정(qualified)을 넘길 때만.
  const risk=v.qualified===undefined?null:streakRisk({hm:v.hm,streak:v.riskStreak??v.streak,qualified:v.qualified,done:v.habitsDone,total:v.habitsTotal});
  if(v.streakMult)add(streak,el('b',v.streakMult,'lb-play-mult'));
  if(risk?.state==='ok')add(streak,el('em','✓','lb-play-ok'));
  if(risk?.state==='risk')streak.classList.add('risk');
  if(v.streakMult||risk)streak.setAttribute('aria-label',[PLAY_TEXT.streak(v.streak),v.streakMult?PLAY_FEEL_TEXT.mult(v.streakMult):null,risk?.state==='ok'?PLAY_FEEL_TEXT.ok:risk?.state==='risk'?PLAY_FEEL_TEXT.riskLabel:null].filter(Boolean).join(' · '));
  const rw=rewardOf(st,{date:v.date,xp:v.xp,goal:v.goal,bricks:v.bricks});
  const bricks=el('span',null,'lb-play-bricks');bricks.setAttribute('aria-hidden','true');
  const shownGoal=Math.max(1,Math.min(6,v.goalBricks||1));
  for(let i=0;i<shownGoal;i++){const u=el('u',null,i<v.bricks?'on':'');if(rw.drop&&i===Math.min(v.bricks,shownGoal)-1)u.classList.add('drop');add(bricks,u);}
  const bnum=add(el('span',null,'lb-play-num'),bricks,el('i','벽돌'));bnum.setAttribute('aria-label',PLAY_TEXT.bricks(v.bricks,v.goalBricks));
  // V22F L3: 목표를 넘은 벽돌 = 금색 "+n"(칸은 목표 수만 그리므로)
  const bOver=overOf(v.bricks,v.goalBricks);if(bOver){add(bnum,el('b','+'+bOver,'lb-play-over'));bnum.setAttribute('aria-label',PLAY_TEXT.bricks(v.bricks,v.goalBricks)+' · '+PLAY_FIX_TEXT.over(bOver));}
  // V22F M8: 쉬는 날 표시 = 오늘 벽돌 칩 안(히어로가 그 칩을 오른쪽 칸으로 옮기므로 히어로에도 그대로 보임)
  if(v.restDay){add(bnum,el('span',PLAY_FIX_TEXT.rest,'lb-play-resttag'));bnum.setAttribute('aria-label',bnum.getAttribute('aria-label')+' · '+PLAY_FIX_TEXT.rest);}
  // V22F M1: Lv·연속은 미리보기 값(앱이 넘김). 같은 날 지난 그림보다 오르면 작은 연출 1번(쌓기 전 입력이 있을 때만 — 쌓은 뒤 정식 팝업과 겹치지 않게)
  const up=upMoment(st,{date:v.date,level:v.level,streak:v.streak,pending:v.pending});
  if(up.level)lv.classList.add('up');if(up.streak)streak.classList.add('up');
  add(hud,add(el('div',null,'lb-play-hud-top'),lv,date,add(el('div',null,'lb-play-stat'),streak,bnum)));
  const bar=el('div',null,'lb-play-xp');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',PLAY_TEXT.xpLabel);bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(v.goal));bar.setAttribute('aria-valuenow',String(v.xp));
  const to=pct5(v.xp,v.goal);add(bar,el('div',null,'lb-play-xp-fill lb-play-w'+(rw.gain?rw.from:to)));
  if(rw.gain&&to>rw.from)add(bar,el('div',null,'lb-play-xp-gain lb-play-l'+rw.from+' lb-play-w'+(to-rw.from)));
  add(bar,el('div',PLAY_TEXT.xp(v.xp,v.goal),'lb-play-xp-txt'));
  const xOver=overOf(v.xp,v.goal);if(xOver){add(bar,el('b','+'+xOver,'lb-play-over lb-play-over-xp'));bar.setAttribute('aria-valuetext',PLAY_TEXT.xp(v.xp,v.goal)+' · '+PLAY_FIX_TEXT.over(xOver));}   // V22F L3
  const barRow=add(el('div',null,'lb-play-hud-bar'),bar);
  if(v.pending>0){const p=btn(PLAY_TEXT.stack(v.pending),io.stack,'primary lb-play-pend');p.setAttribute('aria-label',PLAY_TEXT.stackLabel(v.pending));add(barRow,p);}
  const dot=btn(null,io.status,'lb-play-dot '+v.tone.dot);dot.setAttribute('aria-label',PLAY_TEXT.dot[v.tone.dot]);dot.dataset.tone=v.tone.dot;dot.setAttribute('aria-haspopup','dialog');add(barRow,dot);
  add(hud,barRow);
  if(rw.gain>0){const f=el('span','+'+rw.gain+' XP','lb-play-float');f.setAttribute('aria-hidden','true');add(hud,f);}
  // V22F L1: 돈 영역 XP(지출 기록 = 엔진 돈 XP, 오늘 XP와 따로)도 떠오름. 같은 날 지난 그림보다 늘었을 때만(메모리).
  const mGain=moneyGainOf(st,{date:v.date,xp:v.moneyXp});
  if(mGain>0){const f=el('span',PLAY_FIX_TEXT.money(mGain),'lb-play-float lb-play-float-money');f.setAttribute('aria-hidden','true');add(hud,f);}
  // V22B: 차오를 때 막대 반짝임 · 60초 안 이어 체크 = "n연속" · 오늘 목표를 처음 넘은 순간 "오늘 목표 달성"(그날 1번) · 체크·벽돌 소리·진동(io.feel, 방금 누른 뒤만)
  if(rw.gain>0)bar.classList.add('shine');
  const acted=io.feel?.recent?io.feel.recent():true,chain=rw.gain>0&&acted&&Number.isFinite(v.nowMs)?chainOf(st,v.nowMs):0;
  const goalHit=goalMoment({xp:v.xp,gain:rw.gain,goal:v.goal,date:v.date,mark:v.goalMark??null})&&st.goalSeen!==v.date;
  if(goalHit){st.goalSeen=v.date;io.goalSeen?.(v.date);}
  if(goalHit||chain>=2||up.level){const pops=add(el('div',null,'lb-play-pops'),up.level?el('span',PLAY_FIX_TEXT.lvUp(v.level),'lb-play-lvup'):null,goalHit?el('span',PLAY_FEEL_TEXT.goal,'lb-play-goal-hit'):null,chain>=2?el('span',PLAY_FEEL_TEXT.chain(chain),'lb-play-chain'):null);pops.setAttribute('role','status');add(hud,pops);}   // V22F M1: 레벨 오름 배지 1개
  if(rw.gain>0||rw.drop)io.feel?.cue?.(rw.drop?'brick':'check');
  // V22C: 앱이 히어로를 넘기면(io.hero, play-hero.mjs) 위 HUD 노드를 그대로 옮겨 히어로 카드 하나로(오늘의 캐릭터 · 날짜 한 줄 · 쟁반 = 시즌 + 다음 보상). 없으면 예전 HUD 그대로.
  const hero=io.hero?.(doc,{hud,lv,date,streak,bnum,bar,barRow,pending:v.pending})??null;if(hero)play.classList.add('v22',...(v.tone.band?['v22-band']:[]));   // 띠 있음 = 한 화면 규칙 A3(CSS 16-4)
  add(play,hero??hud);
  // 문제 띠(문제 있을 때만, 숨기지 않음)
  if(v.tone.band){const b=v.tone.band,band=add(el('div',null,'lb-play-band '+b.tone),add(el('p',null,null),el('strong',b.text),v.tone.more?PLAY_TEXT.bandMore(v.tone.more):null),btn(PLAY_TEXT.bandGo,io.status,'secondary'));band.setAttribute('role','alert');band.dataset.key=b.key;add(play,band);}
  // ② 지금 할 일
  const nowSec=add(el('section',null,'lb-play-now'),add(el('div',null,'lb-play-now-head'),el('span',PLAY_TEXT.now),el('em',v.timeText)));nowSec.setAttribute('aria-label',PLAY_TEXT.now);
  const [first,...alts]=v.now;
  if(first){
    // V20C: 밤 "오늘 마감" = 정산 시트(그 안 [쌓고 마감]이 같은 쌓기 단추). 정산 포트가 없으면 예전처럼 기존 쌓기 단추.
    const go=add(btn(null,()=>(first.key==='close'||first.key==='closed')&&io.settle?io.settle():io.press(first.target),'primary lb-play-go'+(first.key==='closed'?' closed':'')),el('span',first.icon??'▶','ic'),add(el('div',null,'lb-play-go-t'),first.title,first.sub?el('span',first.sub):null),first.xp?el('b',first.xp,'xp'):null);
    go.dataset.now=first.key;go.dataset.rule=String(first.rule);add(nowSec,go);
    const same=a=>a.target?.sel&&a.target.sel===first.target?.sel&&a.target.text===first.target?.text,alt=alts.filter(a=>!same(a));   // 큰 단추와 같은 단추를 누르는 후보는 빼고 다음 것
    if(!v.tone.band&&risk?.state!=='risk'&&!v.note&&alt.length){const row=el('div',null,'lb-play-now-alt');for(const a of alt.slice(0,2)){const b=btn(a.title,()=>io.press(a.target),'secondary');b.dataset.now=a.key;add(row,b);}add(nowSec,row);}   // V22B: 위험 줄이 있으면 후보 줄 숨김(한 화면)
  }
  add(play,nowSec);
  // V22B: 연속 위험 한 줄(퀘스트 카드 위). 문제 띠가 있으면 띠가 먼저라 이 줄은 숨긴다(칩의 주황은 그대로) — 폰 한 화면 지킴.
  if(risk?.state==='risk'&&!v.tone.band){const r=el('p',risk.text,'lb-play-risk');r.setAttribute('role','status');r.dataset.need=risk.need===null?'':String(risk.need);add(play,r);}
  // V22F H2·M2: 한 줄 알림(복구 다리로 이음 · 퀘스트 완료 뒤 남은 벽돌). 위험 줄·문제 띠가 있으면 그쪽이 먼저(한 화면 지킴, 줄은 최대 1개).
  else if(v.note&&!v.tone.band){const r=el('p',v.note.text,'lb-play-note '+v.note.kind);r.setAttribute('role','status');r.dataset.note=v.note.kind;add(play,r);}
  // ③ 퀘스트 — V22D: 앱이 퀘스트 층 카드(play-quest renderQuestCard, [오늘 · 이번 주 · 큰 것])를 넘기면 그것을 그린다. 문제 띠가 있으면 3줄(V22A 규칙 A3). 없으면 아래 예전 카드 그대로.
  const qcard=io.questCard??v.quests.card??null;
  if(qcard)add(play,qcard(doc,{st,press:io.press,shown:v.tone.band?QUEST_SHOWN-1:QUEST_SHOWN,date:v.date}));
  else{
  // ③ 오늘 퀘스트
  const qs=el('section',null,'lb-play-quests'),qhead=add(el('div',null,'lb-play-q-head'),el('span',PLAY_TEXT.quests),el('span',v.quests.done+'/'+v.quests.total,'lb-play-q-n'));qs.setAttribute('aria-label',PLAY_TEXT.quests);add(qs,qhead);
  if(v.quests.more){const m=btn(PLAY_TEXT.more(v.quests.more),()=>{const on=!qs.classList.contains('all');qs.classList.toggle('all',on);m.setAttribute('aria-expanded',String(on));},'secondary lb-play-q-more');m.setAttribute('aria-expanded','false');qhead.insertBefore(m,qhead.lastChild);}
  const before=st.done?.date===v.date?st.done.keys:null;st.done={date:v.date,keys:v.quests.all.filter(r=>r.state==='done').map(r=>r.key)};
  for(const [i,r] of v.quests.rows.entries()){
    const q=add(btn(null,()=>r.target&&io.press(r.target),'lb-play-q '+r.state+(before&&r.state==='done'&&!before.includes(r.key)?' pop':'')+(i>=QUEST_SHOWN?' extra':'')),el('span',r.state==='done'?'✓':'','box'),add(el('div',null,'t'),el('span',r.label,'lb-play-q-l'),r.sub?el('span',r.sub,'sub'):null),r.reward?el('b',r.reward,'xp'):null);
    q.dataset.quest=r.key;if(r.state==='done'||!r.target)q.setAttribute('aria-disabled','true');add(qs,q);
  }
  if(!v.quests.rows.length)add(qs,el('p',PLAY_TEXT.clear,'lb-play-q-empty'));
  add(play,qs);
  }
  // ④ 구역 칩
  const chips=el('div',null,'lb-play-chips');chips.setAttribute('role','group');chips.setAttribute('aria-label',PLAY_TEXT.chips);
  const chipBtns=new Map();
  for(const s of PLAY_SECTIONS){const c=add(btn(null,()=>open(st.open===s.key?null:s.key),'lb-play-chip'),el('b',s.label),el('span',v.chipSub?.[s.key]??'','lb-play-chip-sub'));c.dataset.sec=s.key;c.setAttribute('aria-expanded','false');chipBtns.set(s.key,c);add(chips,c);}
  add(play,chips);
  // V20C: 습관 칩 안 맨 위 = 습관 한 번 눌러 끝(지금 · 끝낸 것 · 나중). 짧게 = 그 습관의 기존 칸 단추, 길게(0.5초)·⋯ = 그 칸 그대로의 자세히 시트(시각 고치기 등).
  if(v.habitChips)add(rest,habitChipBox(doc,v.habitChips,{press:t=>press(t),habit:io.habit}));
  // V20C: 폴드·PC(앱이 넓다고 알려 줄 때) = 2열. 오른쪽 열 = 나의 탑(이번 주 벽돌) + 기존 칸(달력·가까운 날짜·집중 측정·받은 일정)을 그대로 옮겨 놓음.
  const side=v.wide?renderPlaySide(doc,v,io):null;
  root.append(play,rest);if(side)root.append(side);
  function open(key){
    st.open=key&&chipBtns.has(key)?key:null;
    if(st.open)rest.dataset.open=st.open;else delete rest.dataset.open;
    play.classList.toggle('lb-play-folded',Boolean(st.open));
    if(doc.body?.dataset){if(st.open)doc.body.dataset.playOpen=st.open;else delete doc.body.dataset.playOpen;}
    for(const [k,c] of chipBtns){c.classList.toggle('open',k===st.open);c.setAttribute('aria-expanded',String(k===st.open));}
  }
  // V20C: 그날 공모주 칸(#ipo-today, V19A 스위치가 켜져 있을 때만 앱이 그림)이 있으면 칩 줄에 "공모주" 칩 하나 더(강조 테두리). 그 칸은 계획 칩 대신 이 칩에.
  const ipoChip=()=>{const n=rest.querySelectorAll('#ipo-today')[0];if(!n||chipBtns.has('ipo'))return;n.dataset.playSec='ipo';
    const c=add(btn(null,()=>open(st.open==='ipo'?null:'ipo'),'lb-play-chip lb-play-chip-ipo'),el('b',PLAY_LOOP_TEXT.ipo),el('span',PLAY_LOOP_TEXT.ipoSub,'lb-play-chip-sub'));c.dataset.sec='ipo';c.setAttribute('aria-expanded','false');chipBtns.set('ipo',c);add(chips,c);chips.classList.add('seven');};
  // 펼친 칩은 다시 그려도 그대로(메모리). 처음 그릴 때는 닫힘.
  const tag=()=>{
    if(side)for(const sel of PLAY_SIDE)for(const n of [...rest.querySelectorAll(sel)])add(side,n);   // 옮기기만(같은 노드·같은 핸들러, 지우는 칸 0)
    ipoChip();
    for(const [sel,key] of PLAY_PARTS)for(const n of rest.querySelectorAll(sel))if(!n.dataset.playSec)n.dataset.playSec=key;open(st.open);};
  return {node:play,rest,side,tag,open};
}

// =====================================================================================================================
// V20C_PLAY_LOOP "손이 가는 오늘" 2: 하루의 시작과 끝(아침 수락 · 밤 정산 · 오늘 클리어) + Lv 배지 시트 + 습관 칩 + 폴드·PC 오른쪽 열.
// 여기도 고르기·그리기만 한다: 받기·내일 한 줄·쌓기·기기 설정 기억은 앱이 넘긴 io가 기존 쓰기 길(plan-today commitPlan · 기존 쌓기 단추)로 한다. 수치는 앱이 넘긴 기존 계산 값뿐.
export const PLAY_LOOP_TEXT=Object.freeze({
  morning:'오늘의 퀘스트',morningSub:'좋은 아침! 오늘 깰 퀘스트예요. 한 번에 받기',accept:n=>n>0?n+'개 받기':'받기',later:'나중에',
  engine:'매일 퀘스트 · 자동',carry:b=>'어제 못 한 계획 → 오늘 '+b,have:'이번 주 계획에서',copy:'어제처럼',copySub:(names,n)=>names.join(' · ')+' · 계획 '+n+'줄',brick:'벽돌 1',
  settle:'오늘 정산',settleSub:d=>d+' · 쌓으면 탑에 오늘 층이 올라가요',xp:'오늘 XP',bricks:'쌓은 벽돌',habits:'습관',streak:'연속',
  tomorrow:'내일 첫 할 일 한 줄 (예: 영어 단어 30개)',tomorrowLabel:'내일 첫 할 일',subject:n=>'과목 '+n+' · 내일 오전 계획에 들어가요',noSubject:'과목이 없어 내일 계획에 넣을 수 없어요 · 습관 편집에서 과목을 추가하세요',
  finish:'쌓고 마감',more:'조금 더',
  clear:'오늘 클리어!',clearSub:(n,s)=>'퀘스트 '+n+'개를 다 깼어요 · 연속 '+s+'일째',clearXp:'XP',clearBricks:'벽돌',clearStreak:'연속일',clearGo:'정산하고 쌓기',close:'닫기',
  level:'레벨 · 칭호 · 캐릭터',levelNext:n=>'다음 레벨까지 '+n+' XP',levelTitle:'칭호',levelChar:'오늘의 캐릭터',
  tower:'나의 탑',towerSub:n=>'Lv '+n+' · 탑 탭에서 크게',towerGo:'탑 탭',
  hbNow:'지금',hbDone:'끝낸 것',hbLater:n=>'나중 '+n+'개',hbMore:'자세히',hbHold:'길게 누르면 자세히 · 시각 고치기',
  ipo:'공모주',ipoSub:'오늘 · 내일 일정',
});
// 2열일 때 오른쪽 열로 옮기는 기존 칸(DESIGN G: 달력 = 이번 주·달, 가까운 날짜, PC 집중 측정 카드, 받은 일정)
export const PLAY_SIDE=Object.freeze(['#home-cal','#urgent-date','#focus-card','#inbox-today']);
export const PLAY_WIDE_MIN=840;
const BLOCK_NAME={M:'오전',A:'오후',E:'저녁',N:'저녁'};
// ---------- 아침 수락 카드(DESIGN E) ----------
// offer = plan-today morningPlanOffer 결과, daily = 엔진 매일 퀘스트(todayQuestLine items: id·label·state). 엔진 퀘스트는 자동(✓ 고정, 쓰기 0).
export function morningRows(offer,daily=[]){
  const rows=(daily??[]).map(d=>({key:'daily:'+d.id,label:d.label,sub:PLAY_LOOP_TEXT.engine,reward:'+10 XP',fixed:true,on:true,write:false}));
  for(const r of offer?.carry??[])rows.push({key:'carry:'+r.id,label:r.showTitle&&r.title?r.name+' · '+r.title:r.name,sub:PLAY_LOOP_TEXT.carry(BLOCK_NAME[r.block]??''),reward:PLAY_LOOP_TEXT.brick,fixed:false,on:true,write:true,item:r});
  for(const r of offer?.have??[])rows.push({key:'have:'+r.id,label:r.showTitle&&r.title?r.name+' · '+r.title:r.name,sub:PLAY_LOOP_TEXT.have,reward:PLAY_LOOP_TEXT.brick,fixed:true,on:true,write:false});
  if(offer?.copy)rows.push({key:'copy',label:PLAY_LOOP_TEXT.copy,sub:PLAY_LOOP_TEXT.copySub(offer.copy.names,offer.copy.n),reward:'',fixed:false,on:true,write:true,copy:true});
  return rows;
}
// 그날 처음(이 기기 표시 mark ≠ 오늘) · 04:00~20:59(밤 21시부터는 정산 몫) · 제안(엔진 말고)이 1개 이상일 때만.
export const morningShow=({hm,mark,date,rows})=>mark!==date&&hmOK(hm)&&!inWin(hm,...PLAY_TIMES.night)&&(rows??[]).some(r=>!r.key.startsWith('daily:'));
export const morningPicks=rows=>({carry:rows.filter(r=>r.on&&r.write&&r.item).map(r=>r.item),copy:rows.some(r=>r.on&&r.copy)});
export function renderMorning(doc,v,io){
  const {el,add,btn}=kit(doc),body=el('div',null,'lb-play-sheet lb-play-morning'),rows=v.rows.map(r=>({...r}));
  add(body,el('p',PLAY_LOOP_TEXT.morningSub,'lb-play-sheet-sub'));
  const list=el('div',null,'lb-play-pick-list'),go=btn('',()=>io.accept(morningPicks(rows)),'primary lb-play-accept');
  const count=()=>{const n=rows.filter(r=>r.on).length;go.textContent=PLAY_LOOP_TEXT.accept(n);};
  for(const r of rows){
    const b=add(btn(null,()=>{if(r.fixed)return;r.on=!r.on;b.classList.toggle('on',r.on);b.setAttribute('aria-pressed',String(r.on));box.textContent=r.on?'✓':'';count();},'lb-play-pick'+(r.on?' on':'')+(r.fixed?' fixed':'')),
      null,add(el('div',null,'t'),el('span',r.label,'lb-play-q-l'),el('span',r.sub,'sub')),r.reward?el('b',r.reward,'xp'):null);
    const box=el('span',r.on?'✓':'','box');b.insertBefore(box,b.children[0]??null);
    b.dataset.pick=r.key;b.setAttribute('aria-pressed',String(r.on));if(r.fixed)b.setAttribute('aria-disabled','true');add(list,b);
  }
  count();
  add(body,list,add(el('div',null,'lb-play-sheet-btns'),go,btn(PLAY_LOOP_TEXT.later,io.later,'secondary')));
  return body;
}
// ---------- 밤 정산 시트(DESIGN E) ----------
export const settleRows=v=>[[PLAY_LOOP_TEXT.xp,v.xp+' / 목표 '+v.goal],[PLAY_LOOP_TEXT.bricks,v.bricks+'장 (목표 '+v.goalBricks+'장)'],[PLAY_LOOP_TEXT.habits,v.habitsTotal+'개 중 '+v.habitsDone+'개'],[PLAY_LOOP_TEXT.streak,v.streak+'일 · '+v.mult]];
// 작은 탑: 이번 주 날짜별 벽돌(앱이 넘긴 값) — 위 = 오늘, 아래로 지난 날. 한 층 칸 = 그날 벽돌(없으면 빈 칸 1), 6칸까지.
export function towerRows(week,{max=4,goal=0}={}){
  const past=(week??[]).filter(d=>!d.future);
  return past.slice(-max).reverse().map(d=>{const n=Math.max(1,Math.min(6,Math.max(d.bricks,d.today?goal:0)));return {date:d.date,today:Boolean(d.today),cells:Array.from({length:n},(_,i)=>i<d.bricks)};});
}
export function miniTower(doc,week,opts={}){
  const {el,add}=kit(doc),t=el('div',null,'lb-play-tower'+(opts.cls?' '+opts.cls:''));t.setAttribute('role','img');
  const rows=towerRows(week,opts);t.setAttribute('aria-label','이번 주 벽돌 '+(week??[]).reduce((n,d)=>n+(d.bricks||0),0)+'장');
  for(const r of rows){const row=el('div',null,'lb-play-tower-row'+(r.today?' today':''));for(const on of r.cells)add(row,el('u',null,on?'on':''));add(t,row);}
  return t;
}
export function renderSettle(doc,v,io){
  const {el,add,btn}=kit(doc),body=el('div',null,'lb-play-sheet lb-play-settle');
  add(body,el('p',PLAY_LOOP_TEXT.settleSub(v.dateText),'lb-play-sheet-sub'),miniTower(doc,v.recent??v.week,{max:3,goal:v.goalBricks}));   // 작은 탑 = 최근 3일(위 = 오늘)
  add(body,gradeNode(doc,v));   // V22B: 오늘 등급 · 어제 대비(표시만)
  const dl=el('dl',null,'lb-play-settle-rows');for(const [k,val] of settleRows(v))add(dl,add(el('div'),el('dt',k),el('dd',val)));add(body,dl);
  const line=el('input',null,'lb-play-tomorrow');line.type='text';line.setAttribute('maxlength','40');line.setAttribute('placeholder',PLAY_LOOP_TEXT.tomorrow);line.setAttribute('aria-label',PLAY_LOOP_TEXT.tomorrowLabel);
  if(!v.subject){line.disabled=true;}
  add(body,line,el('p',v.subject?PLAY_LOOP_TEXT.subject(v.subject.name):PLAY_LOOP_TEXT.noSubject,'lb-play-sheet-note'));
  const err=el('p',null,'notice error lb-play-settle-err');err.hidden=true;add(body,err);
  add(body,add(el('div',null,'lb-play-sheet-btns'),btn(PLAY_LOOP_TEXT.finish,()=>{const code=io.finish(line.disabled?'':String(line.value??'').trim());if(code){err.textContent=code;err.hidden=false;}},'primary lb-play-finish'),btn(PLAY_LOOP_TEXT.more,io.later,'secondary')));
  return body;
}
// ---------- 오늘 클리어(DESIGN C) ----------
// 오늘 퀘스트를 다 끝낸 "순간"(같은 날, 지난번 그림은 덜 끝남 → 이번에 다 끝남)에만 true, 하루 1번(메모리). 처음 그릴 때 이미 다 끝났으면 연출 없음.
// V22F M2: 다 끝냄 = 퀘스트 전부 + 오늘 목표 벽돌(bricksOk, 쉬는 날은 조건 없음). 인자가 없으면 같은 날 앱이 메모리에 둔 문(st.clearGate = {date, ok})을 본다(없으면 예전처럼 퀘스트만).
export function clearMoment(st,{date,done,total,bricksOk=st.clearGate?.date===date?st.clearGate.ok:true}){
  const all=total>0&&done>=total&&bricksOk!==false,prev=st.clear?.date===date?st.clear:null;
  st.clear={date,all,shown:prev?.shown??false};
  if(prev&&!prev.all&&all&&!prev.shown){st.clear.shown=true;return true;}
  return false;
}
export function renderClear(doc,v,io){
  const {el,add,btn}=kit(doc),body=el('div',null,'lb-play-sheet lb-play-clear');
  const medal=el('div',null,'lb-play-medal');medal.setAttribute('aria-hidden','true');add(medal,el('span','★'));
  add(body,medal,el('h3',PLAY_LOOP_TEXT.clear,'lb-play-clear-h'),el('p',PLAY_LOOP_TEXT.clearSub(v.total,v.streak),'lb-play-sheet-sub'));
  const stats=el('div',null,'lb-play-clear-stats');for(const [n,l] of [['+'+v.xp,PLAY_LOOP_TEXT.clearXp],[String(v.bricks),PLAY_LOOP_TEXT.clearBricks],[String(v.streak),PLAY_LOOP_TEXT.clearStreak]])add(stats,add(el('div'),el('strong',n),el('span',l)));add(body,stats);
  add(body,gradeNode(doc,v));   // V22B: 오늘 등급 · 어제 대비(표시만, 목표가 넘어올 때만)
  if(v.title||(v.combos??[]).length){const badges=el('div',null,'lb-play-badges');if(v.title)add(badges,v.title);for(const c of v.combos??[]){const b=el('span',c.label+' +'+c.xp,'lb-play-combo');b.dataset.combo=c.key;add(badges,b);}add(body,badges);}
  add(body,add(el('div',null,'lb-play-sheet-btns'),io.settle?btn(PLAY_LOOP_TEXT.clearGo,io.settle,'primary'):null,btn(PLAY_LOOP_TEXT.close,io.close,'secondary')));
  return body;
}
// ---------- Lv 배지 시트(레벨 진행 · 칭호 · 캐릭터) ----------
export function renderLevel(doc,v,io={}){
  const {el,add,btn}=kit(doc),body=el('div',null,'lb-play-sheet lb-play-level');
  // V22B: 연속 배수 한 줄(앱이 엔진 배수 계단에서 읽은 "다음 배수까지 n일", 최고 배수면 그 글)
  if(v.multNow)add(body,el('p',v.multNext?PLAY_FEEL_TEXT.multNext(v.streak??0,v.multNow,v.multNext.days,v.multNext.mult):PLAY_FEEL_TEXT.multTop(v.streak??0,v.multNow),'lb-play-sheet-sub lb-play-multnext'));
  const list=el('div',null,'lb-play-levels');
  for(const l of v.levels??[]){
    const bar=el('div',null,'lb-play-xp lb-play-lvbar');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',l.name+' 레벨 '+l.level+' 진행');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(l.need));bar.setAttribute('aria-valuenow',String(l.into));
    add(bar,el('div',null,'lb-play-xp-fill lb-play-w'+pct5(l.into,l.need)),el('div',l.into+' / '+l.need+' XP','lb-play-xp-txt'));
    const row=add(el('div',null,'lb-play-lvrow'+(l.top?' top':'')),add(el('div',null,'lb-play-lvhead'),el('strong',l.name+' Lv '+l.level),el('span',PLAY_LOOP_TEXT.levelNext(Math.max(0,l.need-l.into)),'sub')),bar);row.dataset.area=l.area;add(list,row);
  }
  add(body,list);
  if(v.title)add(body,add(el('div',null,'lb-play-level-part'),el('h3',PLAY_LOOP_TEXT.levelTitle),v.title));
  if(v.char)add(body,add(el('div',null,'lb-play-level-part'),el('h3',PLAY_LOOP_TEXT.levelChar),v.char));
  if(io.tower)add(body,add(el('div',null,'lb-play-sheet-btns'),btn(PLAY_LOOP_TEXT.towerGo,io.tower,'secondary')));
  return body;
}
// ---------- 습관 칩(DESIGN D) ----------
// groups = habitGroups 결과, 칩 하나 = {id,name,kind,done,at,meal,target,xp}. 짧게 = habitTarget(기존 칸 단추) 누르기, 길게·⋯ = io.habit(id).
export const HOLD_MS=500;
export function habitChipBox(doc,groups,io){
  const {el,add,btn}=kit(doc),box=el('div',null,'lb-play-habits');box.dataset.playSec='habit';box.setAttribute('role','group');box.setAttribute('aria-label',PLAY_LOOP_TEXT.habits);
  const chip=(h,state)=>{
    const t=habitTarget(h.id,h.kind,{meal:h.meal,minutes:h.target});
    let timer=null,held=false;const stop=()=>{if(timer!==null){clearTimeout(timer);timer=null;}};
    const b=add(btn(null,()=>{if(held){held=false;return;}if(state==='done'){io.habit?.(h.id);return;}io.press(t);},'lb-play-hb '+state),el('b',h.name),el('span',state==='done'?'✓ '+(h.at??''):h.xp??'','sub'));
    b.dataset.habitId=h.id;b.setAttribute('aria-description',PLAY_LOOP_TEXT.hbHold);
    if(io.habit){b.addEventListener('pointerdown',()=>{held=false;stop();timer=setTimeout(()=>{timer=null;held=true;io.habit(h.id);},HOLD_MS);});for(const ev of ['pointerup','pointerleave','pointercancel'])b.addEventListener(ev,stop);b.addEventListener('contextmenu',e=>{e.preventDefault?.();io.habit(h.id);});}
    const more=io.habit?btn('⋯',()=>io.habit(h.id),'lb-play-hb-more'):null;if(more)more.setAttribute('aria-label',h.name+' '+PLAY_LOOP_TEXT.hbMore);
    return add(el('div',null,'lb-play-hb-cell'),b,more);
  };
  const grid=(list,state)=>{const g=el('div',null,'lb-play-hb-grid '+state);for(const h of list)add(g,chip(h,state));return g;};
  if(groups.now.length)add(box,el('h4',PLAY_LOOP_TEXT.hbNow,'lb-play-hb-h'),grid(groups.now,'now'));
  if(groups.done.length)add(box,el('h4',PLAY_LOOP_TEXT.hbDone,'lb-play-hb-h'),grid(groups.done,'done'));
  if(groups.later.length){const g=grid(groups.later,'later'),t=btn(PLAY_LOOP_TEXT.hbLater(groups.later.length)+' 펼치기 ▾',()=>{const on=!box.classList.contains('later-open');box.classList.toggle('later-open',on);t.setAttribute('aria-expanded',String(on));},'secondary lb-play-hb-toggle');t.setAttribute('aria-expanded','false');add(box,t,g);}
  return box;
}
// ---------- 폴드·PC 오른쪽 열(DESIGN G) ----------
export function renderPlaySide(doc,v,io){
  const {el,add,btn}=kit(doc),side=el('aside',null,'lb-play-side');side.id='play-side';side.setAttribute('aria-label',PLAY_LOOP_TEXT.tower+' · 이번 주 · 달');
  const head=add(el('div',null,'lb-play-side-head'),el('h3',PLAY_LOOP_TEXT.tower),io.tower?btn(PLAY_LOOP_TEXT.towerSub(v.level),io.tower,'secondary lb-play-side-go'):el('span',PLAY_LOOP_TEXT.towerSub(v.level),'sub'));
  add(side,add(el('section',null,'lb-play-side-tower'),head,miniTower(doc,v.week,{max:7,goal:v.goalBricks})));
  return side;
}
function kit(doc){
  const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const add=(p,...ns)=>{p.append(...ns.filter(Boolean));return p;};
  const btn=(text,fn,cls)=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
  return {el,add,btn};
}

// =====================================================================================================================
// V22B_PLAY_FEEL 손맛과 연속: 체크 소리·진동 · 연속 배수·위험 줄 · 연속 체크 배지 · XP 막대 반짝임·오늘 목표 달성 · 정산 등급 · 다시 시작 카드.
// 여기도 고르기·그리기만 한다. 수치는 앱(life-ui playView)이 엔진 결과에서 읽어 넘긴 값뿐이다(그날 연속 판정 qualified · 습관 완료/셈 목록 · 배수 글 · 어제 XP · 날짜별 연속 · 점화 상수).
// 새 XP·새 기록·새 칸 0. 이 기기 표시(목표 달성을 본 날 · 다시 시작 카드를 본 끊김)와 설정(lb.live.settings.v1의 체크 소리·진동)은 앱이 life-ui·study-chime로 읽고 쓴다.
export const PLAY_FEEL_TEXT=Object.freeze({
  risk:(n,s)=>'오늘 습관 '+n+'개만 더 하면 연속 '+s+'일이 이어져요',riskNoNum:'오늘 기록을 쌓으면 연속이 이어져요',riskLabel:'오늘 아직 연속 전',ok:'오늘 연속 채움',
  mult:m=>'배수 '+m,multNext:(s,now,n,next)=>'연속 '+s+'일 '+now+' · 다음 배수까지 '+n+'일 ('+next+')',multTop:(s,now)=>'연속 '+s+'일 · 최고 배수 '+now,
  chain:n=>n+'연속',goal:'오늘 목표 달성',
  grade:'오늘 등급',vs:d=>d>0?'어제보다 +'+d+' XP':d<0?'어제보다 −'+(-d)+' XP':'어제와 같은 XP',
  restart:'다시 시작',restartHead:'오늘 하나만 하면 다시 1일',restartBefore:'지난번 연속',restartBest:'지금까지 최고 연속',days:n=>n+'일',
  restartIgnite:(x,b,m)=>'매일 첫 공부('+m+'분 이상)를 끝내면 점화 +'+x+' XP'+(b&&b!==x?' · 이음 과목은 +'+b+' XP':''),restartGo:'다시 시작',
  settings:'체크 소리 · 진동',settingsNote:'이 기기에만 저장합니다. 소리·진동은 앱에서 무언가를 누른 뒤부터, 화면이 보일 때만 납니다.',checkSound:'체크 소리',vibrate:'진동',noVibrate:'이 기기에서는 진동을 쓸 수 없어요.',
});
export const RISK_FROM='18:00',CHAIN_MS=60000,FEEL_ACT_MS=5000,FEEL_MERGE_MS=40;
// 소리: 체크 = 짧은 한 음 · 벽돌 = 기존 벽돌 두 음(앱이 study-chime BRICK_NOTES를 넘김) · 오늘 클리어 = 세 음(오름). 진동: 체크 12ms · 벽돌 [20,40,20] · 클리어 [30,50,30,50,60].
export const FEEL_NOTES=Object.freeze({check:Object.freeze([987.77]),brick:Object.freeze([659.25,880]),clear:Object.freeze([659.25,830.61,987.77])});
export const FEEL_BUZZ=Object.freeze({check:12,brick:Object.freeze([20,40,20]),clear:Object.freeze([30,50,30,50,60])});
const FEEL_RANK=Object.freeze({check:1,brick:2,clear:3});
// 정산 등급(오늘 XP / 오늘 목표 XP, 경계는 높은 쪽): S 120% 이상 · A 100% · B 70% · C 40% · D 그 아래. 색만이 아니라 글자와 모양(★ ◆ ● ▲ ■)으로도 구분한다.
export const GRADES=Object.freeze([{key:'S',min:120,mark:'★'},{key:'A',min:100,mark:'◆'},{key:'B',min:70,mark:'●'},{key:'C',min:40,mark:'▲'},{key:'D',min:0,mark:'■'}]);

// 설정 두 칸은 저장값이 없으면 켬(기본 켬). 끈 것만 false로 저장된다.
export const feelSettings=s=>({checkSound:s?.checkSound!==false,vibrate:s?.vibrate!==false});
// 연속 위험 줄(18:00부터 그날 끝 00:00 전): 오늘이 엔진 연속 기준(qualified)을 아직 못 채웠고 이어 갈 연속이 있을 때. n = 엔진 규칙(셈 습관의 절반 이상 완료)의 남은 습관 수.
// 셈 목록이 비었으면(습관으로 채울 수 없음) 숫자 없이. 이미 채웠으면 {state:'ok'}(칩에 초록 ✓, 시각 상관없음).
export function streakRisk({hm,streak,qualified,done,total}){
  if(qualified)return {state:'ok'};
  if(!(streak>0)||!hmOK(hm)||mins(hm)<mins(RISK_FROM))return null;
  const need=Number.isInteger(total)&&total>0&&Number.isInteger(done)?Math.max(1,Math.ceil(total/2)-done):null;
  return {state:'risk',need,next:streak+1,text:need?PLAY_FEEL_TEXT.risk(need,streak+1):PLAY_FEEL_TEXT.riskNoNum};
}
export function gradeOf(xp,goal){
  if(!Number.isFinite(xp)||!Number.isFinite(goal)||goal<=0)return null;
  return GRADES.find(g=>xp*100>=g.min*goal)??GRADES.at(-1);
}
export const vsYesterday=(xp,y)=>Number.isFinite(xp)&&Number.isFinite(y)?{diff:xp-y,text:PLAY_FEEL_TEXT.vs(xp-y)}:null;
export function gradeNode(doc,{xp,goal,ydayXp}={}){
  const g=gradeOf(xp,goal);if(!g)return null;
  const {el,add}=kit(doc),vs=vsYesterday(xp,ydayXp??null);
  const badge=add(el('span',null,'lb-play-grade-badge'),el('b',g.mark,'mk'),el('strong',g.key));badge.setAttribute('aria-hidden','true');
  const n=add(el('div',null,'lb-play-grade g-'+g.key),badge,add(el('div',null,'t'),el('span',PLAY_FEEL_TEXT.grade+' '+g.key,'lb-play-grade-l'),vs?el('span',vs.text,'sub'+(vs.diff>0?' up':vs.diff<0?' down':'')):null));
  n.dataset.grade=g.key;n.setAttribute('role','group');n.setAttribute('aria-label',PLAY_FEEL_TEXT.grade+' '+g.key+(vs?' · '+vs.text:''));
  return n;
}
// 연속 체크 배지: 앞 체크에서 60초 안(같으면 포함)이면 n+1, 아니면 1. 표시만(메모리, XP·기록 0).
export function chainOf(st,nowMs){
  const p=st.chain,d=p?nowMs-p.at:-1,n=p&&d>=0&&d<=CHAIN_MS?p.n+1:1;
  st.chain={at:nowMs,n};return n;
}
// 오늘 목표 달성: 이번 그림에서 오늘 XP가 목표를 처음 넘은 순간(지난 그림 < 목표 ≤ 이번)이고 이 기기에서 그날 아직 안 봤을 때 1번.
export const goalMoment=({xp,gain,goal,date,mark})=>gain>0&&goal>0&&xp>=goal&&xp-gain<goal&&mark!==date;
// 다시 시작 카드: 어제 연속이 0(엔진 날짜별 streak, 복구로 이어 준 날은 0이 아님)이고 그 전에 연속이 있었으며 오늘은 아직 기준 전일 때.
// 끊김 하나에 1번(이 기기 표시 = 끊기기 전 마지막 연속 날). before = 그날 연속일, best = 날짜별 연속의 최고값.
export function restartOf({days,qualified,mark}){
  if(qualified||!Array.isArray(days)||days.length<2||days.at(-2).streak>0)return null;
  let j=days.length-2;while(j>=0&&!(days[j].streak>0))j--;
  if(j<0||days[j].date===mark)return null;
  let best=0;for(const d of days)if(d.streak>best)best=d.streak;
  return {key:days[j].date,before:days[j].streak,best};
}
export function renderRestart(doc,v,io){
  const {el,add,btn}=kit(doc),body=el('div',null,'lb-play-sheet lb-play-restart');
  const ic=el('div',null,'lb-play-restart-ic');ic.setAttribute('aria-hidden','true');add(ic,el('span',null,'lb-play-flame'));
  add(body,ic,el('h3',PLAY_FEEL_TEXT.restartHead,'lb-play-restart-h'));
  const dl=el('dl',null,'lb-play-settle-rows');
  add(dl,add(el('div'),el('dt',PLAY_FEEL_TEXT.restartBefore),el('dd',PLAY_FEEL_TEXT.days(v.before))));
  if(v.best)add(dl,add(el('div'),el('dt',PLAY_FEEL_TEXT.restartBest),el('dd',PLAY_FEEL_TEXT.days(v.best))));
  add(body,dl);
  if(v.ignite?.xp)add(body,el('p',PLAY_FEEL_TEXT.restartIgnite(v.ignite.xp,v.ignite.bridge,v.ignite.min),'lb-play-sheet-sub lb-play-ignite'));
  add(body,add(el('div',null,'lb-play-sheet-btns'),btn(PLAY_FEEL_TEXT.restartGo,io.close,'primary lb-play-restart-go')));
  return body;
}
// 손맛 묶음: touch()는 사용자 동작(누름·키, 앱이 잡는 단계에서) 안에서만 불러 AudioContext를 만든다(chime.arm). cue(kind)는 방금(5초 안) 누른 뒤이고 화면이 보일 때만
// 소리(체크 소리 켬)·진동(진동 켬, navigator.vibrate가 있을 때)을 낸다. 같은 순간의 신호는 센 것 하나만(체크 < 벽돌 < 클리어). 진동이 없거나 막혀도 조용히 넘어간다.
export function createFeel({chime=null,notes={},settings=()=>null,nav=null,doc=null,nowMs=()=>Date.now(),later=(f,ms)=>setTimeout(f,ms)}={}){
  let touched=-Infinity,pending=null,last=null,buzzer=null;
  const N={...FEEL_NOTES,...notes},hidden=()=>doc?.visibilityState==='hidden',recent=()=>nowMs()-touched<=FEEL_ACT_MS;
  // V24K: 앱 다리 진동(useBuzz로 꽂음, 새 APK만)이 true/false를 주면 그것으로, null(다리 없음·옛 APK)이면 지금처럼 navigator.vibrate.
  const viaBridge=p=>{try{return buzzer?buzzer(p):null;}catch{return false;}};
  const fire=kind=>{
    const s=feelSettings(settings()),out={kind,sound:'OFF',buzz:'OFF'};
    if(s.checkSound&&chime)try{out.sound=chime.notes(N[kind]);}catch{out.sound='SILENT';}
    const b=s.vibrate?viaBridge(FEEL_BUZZ[kind]):null;
    if(b===true||b===false)out.buzz=b?'BUZZ':'REFUSED';
    else if(s.vibrate){if(typeof nav?.vibrate!=='function')out.buzz='NONE';else try{out.buzz=nav.vibrate(FEEL_BUZZ[kind])===false?'REFUSED':'BUZZ';}catch{out.buzz='REFUSED';}}
    return out;
  };
  return {
    useBuzz(fn){buzzer=typeof fn==='function'?fn:null;},
    touch(){touched=nowMs();if(feelSettings(settings()).checkSound)try{chime?.arm?.();}catch{/* 소리만 안 난다 */}},
    recent,
    cue(kind){
      if(!FEEL_RANK[kind]||hidden()||!recent())return false;
      if(pending){if(FEEL_RANK[kind]>FEEL_RANK[pending])pending=kind;return true;}
      pending=kind;
      later(()=>{const k=pending;pending=null;if(k&&!hidden())last=fire(k);},FEEL_MERGE_MS);
      return true;
    },
    last:()=>last,
  };
}
// 설정 화면 한 절(스위치 2개). ctx: {h:{el,add},kit:{toggle},read()=lb.live.settings.v1 값,set(key,on),vibrateSupported}
export function renderFeelSettings(root,ctx){
  const {h,kit}=ctx,sec=h.add(h.el('section',null,'panel native-settings lb-play-feel-settings'),h.el('h2',PLAY_FEEL_TEXT.settings,'panel-title'));
  h.add(sec,h.el('p',PLAY_FEEL_TEXT.settingsNote,'muted'));
  const on=feelSettings(ctx.read?.());
  for(const key of ['checkSound','vibrate'])h.add(sec,h.add(h.el('div',null,'native-row'),kit.toggle(PLAY_FEEL_TEXT[key],on[key],v=>{ctx.set?.(key,Boolean(v));})));
  if(ctx.vibrateSupported===false)h.add(sec,h.el('p',PLAY_FEEL_TEXT.noVibrate,'muted small'));
  h.add(root,sec);return sec;
}

// =====================================================================================================================
// V22F_PLAY_FIXES 14일 여정 점검(V22S) 흠 고치기: 쉬는 날 표시·집중 후보 빼기(M8) · 미리보기 Lv·연속 연출(M1) · 오늘 클리어 = 퀘스트 + 오늘 목표 벽돌(M2) ·
// 마감 뒤 큰 단추(M3) · 복구 다리 한 줄(H2) · 목표 넘김 +n(L3) · 돈 영역 떠오름(L1). 여기도 고르기·그리기만(값 = 앱이 엔진 결과에서 읽어 넘긴 것, 새 계산·기록 쓰기 0).
export const PLAY_FIX_TEXT=Object.freeze({
  rest:'쉬는 날',over:n=>'목표보다 '+n+' 더',money:n=>'+'+n+' 돈',lvUp:n=>'Lv '+n+' ↑',
  closed:'오늘 마감 ✓',grade:g=>'등급 '+g,tomorrow:t=>'내일 첫 할 일 '+t,
  bridge:(when,n)=>when+' 빈 날을 복구로 이었어요 · 연속 '+n+'일',yday:'어제',
  clearLeft:n=>'퀘스트 완료 · 벽돌 '+n+'장 더 하면 오늘 클리어',
});
const dayShift=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const dateOK=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
// 목표를 넘은 양(넘지 않았거나 모르면 0). 소수는 첫째 자리까지.
export const overOf=(v,g)=>Number.isFinite(v)&&Number.isFinite(g)&&g>0&&v>g?Math.round((v-g)*10)/10:0;
// M8: 쉬는 날이면 큰 단추·후보에서 "집중 시작"(규칙 7·10)을 뺀다. pickNow 규칙표는 그대로(공부 칩 안 집중 단추도 그대로).
export const REST_HIDE=Object.freeze(['focus','more-focus']);
export const restDayNow=(list,restDay)=>restDay?(list??[]).filter(x=>!REST_HIDE.includes(x.key)):list??[];
// M1: 같은 날 지난 그림보다 Lv·연속이 오른 순간(쌓기 전 입력이 있을 때 = 미리보기로 오른 것만). 처음 그림·날 바뀜·쌓은 뒤 = 연출 없음(정식 팝업 몫).
export function upMoment(st,{date,level,streak,pending=0}){
  const prev=st.up?.date===date?st.up:null;st.up={date,level,streak};
  if(!prev||!(pending>0))return {level:false,streak:false};
  return {level:Number.isFinite(level)&&level>prev.level,streak:Number.isFinite(streak)&&streak>prev.streak};
}
// L1: 돈 영역 XP가 같은 날 지난 그림보다 늘어난 양(처음 그림 = 0). 메모리뿐.
export function moneyGainOf(st,{date,xp}){
  if(!Number.isFinite(xp))return 0;
  const prev=st.money?.date===date?st.money.xp:null;st.money={date,xp};
  return prev===null?0:Math.max(0,xp-prev);
}
// M3: [쌓고 마감] 표시가 풀리는 날짜(그날 04:00 KST). 04:00 전에 마감하면 그날 04:00, 뒤면 다음 날 04:00.
export const closeRelease=(date,hm)=>dateOK(date)?(hmOK(hm)&&hm<PLAY_TIMES.dayEnd?date:dayShift(date,1)):null;
export const closedNow=(mark,date,hm)=>dateOK(mark)&&dateOK(date)&&(date<mark||date===mark&&hmOK(hm)&&hm<PLAY_TIMES.dayEnd);
export const closedSub=({grade=null,tomorrow=null}={})=>[grade?PLAY_FIX_TEXT.grade(grade):null,tomorrow?PLAY_FIX_TEXT.tomorrow(tomorrow):null].filter(Boolean).join(' · ');
// H2: 복구 다리로 이은 빈 날(엔진 날짜별 bridged, 최근 7일)이 있으면 한 줄. mark = 이 기기 표시 {b:이은 날, d:처음 보인 날} — 처음 보인 그날만 보이고 다음 날부터는 같은 다리를 다시 말하지 않음.
export function bridgeNote({days,today,streak,mark=null}){
  const b=[...(days??[])].reverse().find(d=>d?.bridged&&d.date<today&&d.date>=dayShift(today,-7))??null;
  if(!b||!(streak>0))return null;
  if(mark&&mark.b===b.date&&mark.d!==today)return null;
  const when=b.date===dayShift(today,-1)?PLAY_FIX_TEXT.yday:Number(b.date.slice(5,7))+'/'+Number(b.date.slice(8));
  return {kind:'bridge',key:b.date,text:PLAY_FIX_TEXT.bridge(when,streak)};
}
// M2: 오늘 클리어 조건의 벽돌 몫. 쉬는 날 = 조건 없음. 퀘스트는 다 끝났는데 벽돌이 모자라면 한 줄.
export const bricksOkOf=({restDay,bricks,goalBricks})=>Boolean(restDay)||!(Number.isFinite(goalBricks)&&goalBricks>0)||Number(bricks)>=goalBricks;
export function clearNote({done,total,restDay,bricks,goalBricks}){
  if(!(total>0&&done>=total)||bricksOkOf({restDay,bricks,goalBricks}))return null;
  return {kind:'clear',text:PLAY_FIX_TEXT.clearLeft(Math.ceil(goalBricks-Number(bricks||0)))};
}

// ---------- V24E_FIRST_SCREEN 첫 화면 글 줄이기 (설계 V24A DESIGN 5-1, 통제탑 결정 V24_DECISIONS 5) ----------
// 폰 한 열(2열이 아닐 때)은 상태가 있는 칩만 부제를 남긴다: 계획 = "다음: …"(앱 값 그대로) · 돈 = "결제 알림 n건"(V23A C) 또는 "빠른 지출". 습관·공부·기분·더보기 부제는 뺀다(칩 높이 = 최소 높이 그대로).
// 2열(폴드·PC)은 그대로. 퀘스트 벽돌 줄 부제의 "누르면 집중 시작"은 모든 폭에서 뺀다(누르면 집중 시작인 것은 누르는 순간 안다). 늘리는 글 0, 값·쓰기 0.
export const LEAN_TEXT=Object.freeze({money:'빠른 지출',focusTail:' · 누르면 집중 시작'});
export const LEAN_KEEP=Object.freeze(['plan','money']);
// plan = 계획 칩에 상태(다음 계획)가 있음(없으면 기본 글 "계획 · 달력"도 뺀다).
export function leanChipSub(sub,{wide=false,pay=0,plan=true}={}){
  if(wide||!sub)return sub;
  const out={};for(const k of Object.keys(sub))out[k]=LEAN_KEEP.includes(k)?sub[k]:'';
  if(!plan&&'plan' in out)out.plan='';
  if(!(pay>0)&&'money' in out)out.money=LEAN_TEXT.money;
  return out;
}
const leanRow=r=>r?.key==='daily:bricks'&&typeof r.sub==='string'&&r.sub.includes(LEAN_TEXT.focusTail)?{...r,sub:r.sub.replace(LEAN_TEXT.focusTail,'')}:r;
// questRows(·play-quest todayRows) 결과의 rows·all만 같은 모양으로 바꿔 돌려준다(바뀔 줄이 없으면 같은 배열). 앱은 같은 객체에 덮어쓴다(퀘스트 카드가 그 객체를 읽음).
export function leanQuests(q){
  if(!q||!Array.isArray(q.rows))return q;
  const map=a=>{if(!Array.isArray(a))return a;const b=a.map(leanRow);return b.every((r,i)=>r===a[i])?a:b;};
  return {rows:map(q.rows),all:map(q.all)};
}
