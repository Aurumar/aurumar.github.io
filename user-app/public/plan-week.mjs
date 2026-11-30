// P1A: 계획 탭 '주' 보기 = 7열(월~일) × 시간대 + 합 격자. V7B: 시간대는 3줄(오전·오후·저녁), 옛 밤(N) 줄은 저장값 그대로 저녁 칸에 보인다(life-plan shownBlock). 앱이 ctx.planWeek로 넘겨 주면 life-plan의 주 보기가 이것을 그린다(못 받으면 옛 막대 보기).
// 설계: AUTOPILOT\design\P1D_PLAN_CALENDAR_DESIGN.md 2.3·5(P1A). 합성 데이터로만 시험한다. 화면 규칙: DOM 생성 함수만(innerHTML·인라인 style·외부 라이브러리 없음), 과목 색은 SVG stroke 속성, 그 밖의 색은 styles.css 토큰.
// 입력(탭-탭): 아래 과목 칩을 고른 채 칸의 "+"를 누르면 그 과목 1장, 같은 칸을 다시 누르면 +0.5장. 과목을 안 고르고 누르거나 줄을 길게 누르면 칩 시트(plan-today의 openChipSheet 재사용: 벽돌·시간대·할 일·지우기).
// 이 모든 입력은 이 화면 메모리의 초안(st.week)만 바꾼다(쓰기 0, 누르는 동안에도 0). 기록은 "저장 (바뀐 날 n)" 단추 하나에서만: 바뀐 날마다 기존 savePlanDay(PLAN_DAY 1개 = 연산 1, 줄 id 3자 병합·STALE_HEADS 재시도)를 차례로 부른다.
// 일부 날만 실패하면 성공한 날은 초안에서 빼고 실패한 날만 초안으로 남긴다. 달성률 분모 = 오늘까지의 계획(남은 날의 계획은 "남은 계획 n장"으로 따로). 계획 = 과목 색 테두리, 실제 벽돌 = 금 채움.
// 새 기록 종류·필드 0. 이 기기 저장소에는 칩 시트가 적는 마지막 벽돌 수(lb.plan.chip)뿐이다. 로그아웃 잠금(세션 번호가 바뀜) 뒤에는 초안을 버린다.
import {lifeDefs,kstDate,shiftDay,validateLifeData,SUBJECT_COLOR_KEYS,PLAN_BLOCKS} from './life-model.mjs';
import {achieve} from './life-achieve.mjs';
import {stable} from './life-rebase.mjs';
import {planEngineLife as engineLife,planOf,sortedItems,actualOf,planVsActual,copyPlan,savePlanDay,planErrorText,unknownOutcome,PLAN_NOTICE_TEXT,barsText,rateText,RATE_MEANING,mondayOf,dateLabel,NO_SUBJECT_COLOR,choosePlanDate,followPlanToday,weekDraftChanged,
  daySessions,linkPlan,readPlanMarks,writePlanMarks,itemStateText,oldTarget,goalVsText,NEW_ITEM_BRICKS,todayDraft,studyDraftOf,SHOWN_BLOCKS,shownBlock,weekSpanText,weekSpanLabel,planItemEdited,planItemDone,planDoneSet,PLAN_DONE_SYNC} from './life-plan.mjs';
import {openChipSheet,blockLabel,BLOCK_SHORT,titleOr,slotLabel} from './plan-today.mjs';
export const WEEKDAYS=Object.freeze(['월','화','수','목','금','토','일']);
export const CELL_SHOW=3,LONG_PRESS_MS=450;
export const ITEMS_MEANING='달성 = 그 과목을 공부해 벽돌 1장 이상이 붙은 계획 줄(오늘까지) · 목표 대비 = 하루 목표 × 7일';
const short=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8,10));
const num=v=>Number.isInteger(v)?String(v):v.toFixed(1);

// ---------- 초안(메모리만) ----------
// base = 그 날을 처음 고친 순간의 저장된 계획(3자 병합의 기준), items = 내 초안 줄. session = 만든 때의 로그아웃 세대. sealed = 임시 저장(봉인 초안)으로 들어간 날의 내용(같은 내용을 또 쌓지 않으려고).
export const createWeekDraft=(session=null)=>({session,base:new Map(),items:new Map(),sealed:new Map(),pick:null,message:null,error:false,notices:[],failed:[]});
export const dayItems=(life,draft,date)=>draft.items.has(date)?draft.items.get(date):planOf(life,date)?.items??[];
// 바뀐 날 = 초안이 처음 고친 때의 계획과 다른 날(넣었다 지워 되돌린 날은 빠진다). FIX55C1: 자정 따라가기(life-plan followPlanToday)와 같은 규칙을 함께 쓴다.
export const changedDates=weekDraftChanged;
// 그 날 초안에 change를 적용한다. 계획 규칙(20줄·0.5~8장·할 일 1~40자)에 걸리면 초안을 바꾸지 않고 오류 코드를 돌려준다.
export function editDay(life,draft,date,change){
  const cur=structuredClone(dayItems(life,draft,date)),next=change(cur);
  try{validateLifeData('PLAN_DAY',date,{date,items:next});}catch(e){return e?.code??'INVALID_PLAN_DAY';}
  if(!draft.base.has(date))draft.base.set(date,structuredClone(planOf(life,date)));
  draft.items.set(date,next);
  return null;
}
// 새 줄 id: 그 날 줄과 겹치지 않게(uid가 같아도 뒤에 번호).
export function newItemId(items,uid){
  const head='p'+String(uid()).replace(/[^A-Za-z0-9_-]/g,'').slice(0,10);let id=head,k=0;
  while(items.some(x=>x.id===id))id=head+(k++).toString(36);
  return id;
}
// 탭-탭(V6A): 고른 과목이 그 칸에 없으면 줄 하나를 넣는다(세부내용 = 과목 이름, bricks 칸 = NEW_ITEM_BRICKS). 이미 있으면 아무것도 바꾸지 않는다(장수를 올리지 않음).
export function tapCell(life,draft,{date,block,subjectId,name,uid}){
  if(dayItems(life,draft,date).some(x=>shownBlock(x.block)===shownBlock(block)&&x.subjectId===subjectId))return null;
  return editDay(life,draft,date,items=>{items.push({id:newItemId(items,uid),subjectId,title:titleOr('',name),bricks:NEW_ITEM_BRICKS,block});return items;});
}
// 복사 줄 id = 대상 날짜 + 원본 줄 id(H37-P2): 두 기기가 같은 주를 복사해도 같은 줄이 되어 3자 병합이 두 배로 만들지 않는다. 복사의 복사는 앞 꼬리표를 떼어 길이가 늘지 않는다.
export const copyItemId=(sourceId,date)=>'w'+date.slice(2).replaceAll('-','')+'-'+String(sourceId).replace(/^w\d{6}-/,'').slice(0,32);
// 지난주처럼: 이 주에서 계획이 빈 날에만 지난주 같은 요일 계획을 새 id로 넣는다(있는 날은 건드리지 않음). 넣은 날 수를 돌려준다.
export function copyLastWeek(life,draft,monday){
  let n=0;
  for(let k=0;k<7;k++){
    const date=shiftDay(monday,k),prev=planOf(life,shiftDay(date,-7));
    if(!prev?.items?.length||dayItems(life,draft,date).length)continue;
    if(!editDay(life,draft,date,()=>copyPlan(prev,date,i=>copyItemId(prev.items[i].id,date)).items))n++;
  }
  return n;
}
// 다음 주 채우기(B61): 제안 초안 {monday,days:[{date,items:[{subjectId,title,bricks,block}]}]}을 그 날 초안 뒤에 더한다. 넣은 날 수와 못 넣은 날(오류) 목록.
export function fillFromSuggest(life,draft,plan,uid){
  let n=0;const bad=[];
  for(const day of plan?.days??[]){
    const code=editDay(life,draft,day.date,items=>{for(const x of day.items)items.push({...x,id:newItemId(items,uid)});return items;});
    if(code)bad.push({date:day.date,code});else n++;
  }
  return {n,bad};
}

// ---------- 계산(시계·저장소·DOM 없음) ----------
// 같은 첫 글자를 가진 과목(통합사회·통합과학)은 공통 앞부분 다음 글자로 구분한다.
export function shortNames(subjects){
  const out=new Map();
  for(const s of subjects){
    const chars=[...String(s.name)];let at=0;
    for(const o of subjects){if(o===s)continue;const oc=[...String(o.name)];let i=0;while(i<chars.length-1&&chars[i]===oc[i])i++;if(i>at)at=i;}
    out.set(s.id,chars[Math.min(at,chars.length-1)]??'?');
  }
  return out;
}
// 그 주의 격자 내용. V6A: 줄마다 그 날 공부 세션을 자동으로 붙인 상태(life-plan linkPlan, 오늘 카드와 같은 규칙)를 got·state로 둔다.
// 벽돌 기준 planned·rate는 예전 값(옛 줄의 bricks 합)으로 남겨 두고(다른 화면이 읽을 수 있게), 머리줄은 목표 대비(하루 목표 × 7)와 줄 수 기준 달성을 쓴다.
// FIX68 (HUNT65 F7): studyDraft = 아직 쌓지 않은 오늘 공부 카드. 오늘 칸의 연결·"n개 중 m개"는 오늘 카드와 같이 초안으로 센다(표시만, 저장 0).
export function weekGridModel({life=null,study=null,monday,today,draft=createWeekDraft(),storage=null,studyDraft=null}){
  const defs=lifeDefs(life),subjects=new Map(defs.subjects.map(s=>[s.id,s])),letters=shortNames(defs.subjects);
  const ach=achieve({life:engineLife(life,today),study,today}),weeks=new Map(ach.weeks.map(w=>[w.monday,w])),changed=new Set(changedDates(draft));
  const days=[],subjectActual=new Map();let planned=0,actual=0,plannedToDate=0,achievedToDate=0,plannedLater=0,itemsTotal=0,itemsDone=0,itemsLater=0;
  for(let k=0;k<7;k++){
    const date=shiftDay(monday,k),items=sortedItems(dayItems(life,draft,date)),act=actualOf(weeks,date),pva=planVsActual(items,act),future=date>today;
    const link=linkPlan(items,daySessions(study,date,todayDraft(studyDraft,date,today)),readPlanMarks(storage,date));
    const rows=items.map(x=>{
      const r=link.rows.get(x.id),s=subjects.get(x.subjectId)??null;
      return {...x,name:s?.name??'기타',color:s?.color??NO_SUBJECT_COLOR,letter:letters.get(x.subjectId)??'?',got:r.bricks+r.pieces*0.5,state:future?'PLAN':r.state,stateText:itemStateText(r,future),oldTarget:oldTarget(x)};
    });
    planned+=pva.planned;actual+=act.total;
    for(const [id,s] of act.bySubject)subjectActual.set(id,(subjectActual.get(id)??0)+s.value);
    if(!future){plannedToDate+=pva.planned;achievedToDate+=pva.achieved;itemsTotal+=link.total;itemsDone+=link.done;}else{plannedLater+=pva.planned;itemsLater+=link.total;}
    days.push({date,weekday:WEEKDAYS[k],cells:SHOWN_BLOCKS.map(b=>rows.filter(r=>shownBlock(r.block)===b)),planned:pva.planned,items:items.length,actual:act.total,isToday:date===today,past:date<today,changed:changed.has(date)});
  }
  const end=shiftDay(monday,6),state=monday>today?'FUTURE':end<today?'PAST':'NOW';
  return {monday,end,state,days,subjectActual,planned,actual,plannedToDate,achievedToDate,plannedLater,rate:plannedToDate>0?achievedToDate/plannedToDate:null,
    itemsTotal,itemsDone,itemsLater,goal:ach.goalBricks,
    changed:[...changed],subjects:defs.subjects.filter(s=>!s.hidden),maxDay:Math.max(1,ach.goalBricks,...days.map(d=>d.actual))};
}
// 머리 한 줄(V6A): "목표 대비 실제 / 하루 목표 × 7 · 계획 n개 중 m개 달성 · 남은 계획 k개". 빈칸을 0으로 채우지 않는다(계획도 실제도 없으면 null).
export function weekHeadText(m){
  const n=m.itemsTotal+m.itemsLater;
  if(!(m.actual>0)&&!n)return null;
  const parts=[];
  if(m.state!=='FUTURE')parts.push(goalVsText(m.actual,m.goal,7));
  if(m.itemsTotal>0)parts.push('계획 '+m.itemsTotal+'개 중 '+m.itemsDone+'개 달성');
  if(m.itemsLater>0)parts.push((m.state==='FUTURE'?'계획 ':'남은 계획 ')+m.itemsLater+'개');
  return parts.length?parts.join(' · '):null;
}

// ---------- 기록 쓰기(한 곳) ----------
// 바뀐 날마다 savePlanDay 1번(그 날 PLAN_DAY 1개 = 연산 1, 같은 내용이면 0). 성공한 날은 초안에서 빼고, 실패한 날은 그대로 남긴다. 잠금으로 세션이 바뀌면 남은 날은 쓰지 않는다.
// 임시 저장 모드(sealed)는 성공이 아니다: 초안에 남기고 sealed로 돌려준다(H37-P1). 결과를 모르는 오류는 그 자리에서 멈추고 던진다(H37-P3, 명세서 저장과 같은 방식). e.savedDays = 그 전에 저장한 날 수.
const dropDay=(draft,date)=>{draft.items.delete(date);draft.base.delete(date);draft.sealed?.delete(date);};
// 지금도 임시 저장 모드이고 같은 내용을 이미 봉인했으면 또 쌓지 않는다.
const sealedAlready=async(ctx,draft,date)=>draft.sealed?.get(date)===stable(draft.items.get(date))&&await ctx.draftMode?.();
export async function saveWeek(ctx,draft){
  const dates=changedDates(draft),seq=ctx.session?.(),ok=[],fail=[],notices=[],sealed=[];
  for(const date of [...draft.items.keys()])if(!dates.includes(date))dropDay(draft,date);   // 고쳤다 되돌린 날은 쓸 것이 없다
  for(const date of dates){
    if(ctx.session?.()!==seq){fail.push({date,code:'MD_SIGNED_OUT_ELSEWHERE'});continue;}
    try{
      if(await sealedAlready(ctx,draft,date)){sealed.push({date});continue;}
      const r=await savePlanDay(ctx,{date,base:draft.base.get(date)??null,mine:{date,items:draft.items.get(date)}});
      if(r.sealed){sealed.push({date});draft.sealed?.set(date,stable(draft.items.get(date)));notices.push(...r.notices.filter(n=>n.code!=='PLAN_LOCAL_DRAFT'));continue;}
      ok.push({date,status:r.status});notices.push(...r.notices);dropDay(draft,date);
    }catch(e){
      if(unknownOutcome(e?.code)){e.savedDays=ok.length;throw e;}
      fail.push({date,code:e?.code??null});
    }
  }
  return {ok,fail,notices,sealed};
}
export function saveText(r){
  const kept=r.sealed?.length?r.sealed.length+'일은 '+PLAN_NOTICE_TEXT.PLAN_LOCAL_DRAFT+' 임시 입력은 그대로 있습니다.':null;
  if(!r.fail.length)return kept?(r.ok.length?r.ok.length+'일 저장 · ':'')+kept:r.ok.length+'일 계획을 저장했습니다.';
  const why=planErrorText(r.fail[0].code);
  const text=r.ok.length?r.ok.length+'일 저장 · '+r.fail.length+'일 다시 — '+why:why+' (바뀐 '+r.fail.length+'일은 임시 입력에 그대로 있습니다)';
  return kept?text+' · '+kept:text;
}

// ---------- 화면 ----------
const SVGNS='http://www.w3.org/2000/svg';
function maker(doc){
  const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const add=(p,...ns)=>{p.append(...ns.filter(Boolean));return p;};
  const button=(text,fn,cls='secondary')=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
  const svg=(tag,attrs={},text=null)=>{const n=doc.createElementNS(SVGNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==null)n.textContent=String(text);return n;};
  return {el,add,button,svg};
}
// 줄 하나 = 작은 SVG 칸: 과목 색 테두리(계획), 자동 연결 상태만큼 아래부터 금 채움(완료 = 가득, 조각 = 반), 글자 = 과목 한 글자(V6A: 장 수 없음).
function itemNode(h,r,{onTap,onLong}){
  const ratio=r.state==='DONE'?1:r.state==='PIECE'?0.5:0,kind=ratio>=1?'done':ratio>0?'part':'plan';
  const b=h.el('button',null,'pw-item '+kind);b.type='button';b.dataset.itemId=r.id;b.dataset.state=r.state;
  b.setAttribute('aria-label',r.name+' · '+r.stateText+(r.title!==r.name?' · '+r.title:'')+(r.oldTarget!==null?' · 예전 목표 '+num(r.oldTarget)+'장':''));
  const s=h.svg('svg',{class:'pw-item-svg',viewBox:'0 0 40 20',width:'100%','aria-hidden':'true'});
  if(ratio>0)s.append(h.svg('rect',{class:'pw-fill',x:1,y:1+18*(1-ratio),width:38,height:18*ratio,rx:2}));
  s.append(h.svg('rect',{class:'pw-item-box'+(kind==='plan'?' dashed':''),x:1,y:1,width:38,height:18,rx:3,stroke:r.color}),h.svg('text',{class:'pw-item-text',x:20,y:14},r.letter));
  b.append(s);
  // 길게 누르기: 누른 시각과 뗀 시각의 차이로 판정(타이머 없음), 뗀 뒤에만 시트를 연다. 길게 누른 뒤 따라오는 click은 무시. contextmenu(마우스 오른쪽·안드로이드 길게 누르기)도 같다.
  let down=null,skip=false;
  b.addEventListener('pointerdown',e=>{down=Number(e?.timeStamp);});
  b.addEventListener('pointerup',e=>{const t=Number(e?.timeStamp);if(Number.isFinite(down)&&Number.isFinite(t)&&t-down>=LONG_PRESS_MS){skip=true;onLong();}down=null;});
  b.addEventListener('pointercancel',()=>{down=null;});
  b.addEventListener('contextmenu',e=>{e?.preventDefault?.();skip=true;down=null;onLong();});
  b.addEventListener('click',()=>{if(skip){skip=false;return;}onTap();});
  return b;
}
function subjectChip(h,s,on,pick){
  const key=SUBJECT_COLOR_KEYS[String(s.color).toUpperCase()]??null;
  const b=h.button(null,pick,'lb-chip pw-subject'+(key?' lb-chip-'+key:' lb-chip-custom')+(on?' selected':''));
  b.setAttribute('aria-pressed',String(on));b.dataset.subjectId=s.id;
  if(!key){const d=h.svg('svg',{class:'life-dot',width:10,height:10,viewBox:'0 0 10 10','aria-hidden':'true'});d.append(h.svg('circle',{cx:5,cy:5,r:5,fill:s.color}));b.append(d);}
  b.append(h.el('span',s.name));return b;
}

// st = 계획 탭 상태(life-plan createPlanState): st.monday를 같이 쓰고 초안은 st.week. opts.today(없으면 ctx.now). ctx.suggest(box,{fillWeek})가 있으면 "다음 주 채우기".
export function renderWeekGrid(ctx,st,{today=null}={}){
  const doc=ctx.document??globalThis.document,h=maker(doc),{el,add,button}=h,day0=today??kstDate(ctx.now()),sess=ctx.session?.()??null;
  if(!st.week||st.week.session!==sess)st.week=createWeekDraft(sess);
  followPlanToday(st,day0);   // FIX53C (HW1): 날이 바뀌었으면 고르지 않은 주는 이번 주로. FIX55C1 (HL2): 그 주에 저장 안 한 입력이 있으면 머문다
  const w=st.week,monday=st.monday??=mondayOf(day0),whole=ctx.getWhole(),life=whole.life??null;
  const m=weekGridModel({life,study:whole.study??null,monday,today:day0,draft:w,storage:ctx.storage??null,studyDraft:studyDraftOf(ctx,day0)});   // V6A: 손 완료·"다른 항목으로" 값(앱 ctx의 기기 저장소)을 읽기만
  if(w.pick&&!m.subjects.some(s=>s.id===w.pick))w.pick=null;
  const rerender=()=>{void ctx.rerender();};
  const say=(text,error=false)=>{w.message=text;w.error=error;w.notices=[];};
  // V6F (지시서 3): 앱이 ctx.planAutoSave를 켜면 오늘 계획 카드처럼 고친 즉시 저장한다(바뀐 날마다 PLAN_DAY 1개, 기존 saveWeek 그대로) + "저장됨 · 되돌리기"(1회).
  // 되돌리기 = 저장 직전 계획으로 그 날들을 다시 저장(연산 1씩). 실패·임시 저장이면 예전처럼 임시 입력에 남고 [저장]이 보인다.
  const autoSave=Boolean(ctx.planAutoSave);
  const saveRef={btn:null};   // 아래 "저장" 단추(쓰기 한 곳). 즉시 저장은 그 단추를 누른 것과 같다.
  const commit=()=>{if(!autoSave||!changedDates(w).length||!saveRef.btn){rerender();return;}saveRef.btn.disabled=false;saveRef.btn.click();};   // 그릴 때 바뀐 날이 0이면 단추가 꺼져 있다(꺼진 단추는 click이 무시된다)
  const change=code=>{if(code){say(planErrorText(code),true);rerender();return;}if(w.error)say(null);commit();};
  const nameOf=id=>m.subjects.find(s=>s.id===id)?.name??'기타';
  // V12C-1: 오늘까지의 날 줄은 칩 시트에서 "완료 표시"(오늘 카드 ✓과 같은 lb.plan.link 값 → 오늘 계획·오늘 탭 목록도 같이 완료). 오지 않은 날은 없음(오늘 카드와 같은 규칙).
  // V15_LC3: 스위치(PLAN_DONE_SYNC)가 켜져 있으면 그 줄의 done도 바꿔 다른 줄 고치기와 같은 길(임시 입력 → 즉시 저장)로 저장한다. 지금 완료인지 = 기록의 done 먼저, 없으면 이 기기 손 완료.
  const store=ctx.storage??null;
  const markFor=(date,item)=>{
    if(!item||date>day0)return {};
    const marked=planItemDone(item,readPlanMarks(store,date).done.includes(item.id));
    return {marked,onMark:close=>{
      writePlanMarks(store,date,k=>{k.done=marked?k.done.filter(x=>x!==item.id):[...k.done.filter(x=>x!==item.id),item.id];});
      if(!PLAN_DONE_SYNC){close();rerender();return;}
      const code=editDay(life,w,date,items=>planDoneSet(items,item.id,!marked));close();
      if(code){say(planErrorText(code),true);rerender();return;}
      say(marked?'완료 표시를 취소했습니다 · 아직 저장 전':'완료로 표시했습니다 · 아직 저장 전');commit();
    }};
  };
  const sheetFor=(date,block,item)=>()=>openChipSheet(ctx,{date,block,item,...markFor(date,item),
    onPut:(next,close)=>{const code=editDay(life,w,date,items=>{const i=items.findIndex(x=>x.id===item?.id);if(i>=0)items[i]=planItemEdited(items[i],next);else items.push({...next,id:newItemId(items,ctx.uid)});return items;});if(code)return code;close();say('임시 입력에 넣었습니다 · 아직 저장 전');commit();return null;},
    onDelete:item?close=>{const code=editDay(life,w,date,items=>items.filter(x=>x.id!==item.id));if(code)return code;close();say('임시 입력에서 지웠습니다 · 아직 저장 전');commit();return null;}:null});
  const tap=(date,block)=>()=>{if(!w.pick){sheetFor(date,block,null)();return;}change(tapCell(life,w,{date,block,subjectId:w.pick,name:nameOf(w.pick),uid:ctx.uid}));};
  // "+n": 그 칸의 줄 전체 목록. 줄을 누르면 목록을 닫고 그 줄의 칩 시트를 연다(H37-P4).
  const listFor=(date,block,rows)=>()=>{
    let dlg=null;const box=el('div',null,'pt-sheet pw-cell-list');
    for(const r of rows){const b=button(r.name+' · '+r.stateText+(r.title!==r.name?' · '+r.title:''),()=>{dlg?.close?.();sheetFor(date,block,r)();},'secondary pw-cell-row');b.dataset.itemId=r.id;box.append(b);}
    dlg=ctx.sheet?.(dateLabel(date)+' · '+blockLabel(block),box)??null;
  };

  const out=el('section',null,'plan-card pw-week');out.id='plan-week';out.dataset.monday=monday;
  const nav=add(el('div',null,'plan-nav'),button('◀',()=>{choosePlanDate(st,'monday',shiftDay(monday,-7));rerender();},'secondary'),el('strong',weekSpanLabel(monday),'plan-nav-label'),button('▶',()=>{choosePlanDate(st,'monday',shiftDay(monday,7));rerender();},'secondary'));   // V8W3-1: "11/9(월) ~ 11/15(일)"
  if(monday!==mondayOf(day0))nav.append(button('이번 주',()=>{choosePlanDate(st,'monday',mondayOf(day0),false);rerender();},'secondary'));
  const head=weekHeadText(m);
  const timeLine=ctx.weekTimeLine?.(monday,day0)??null;   // FIX45 (AUD1 #6): 이 주 공부 시간·그 전 주 비교(study-stats, 앱이 넘긴다)
  add(out,nav,head?el('p',head,'plan-sum pw-sum'):null,timeLine?el('p',timeLine,'muted small pw-time'):null,m.itemsTotal>0?el('p',ITEMS_MEANING,'muted small pw-rate-note'):null);   // FIX44 (AUD1 #16)→V6A: 달성의 뜻
  // FIX46B: 이번 주 과목 목표·"목표 대비" 줄(life-quest가 그린다, 앱이 넘겨 준다). 계획 달성률과 분모를 섞지 않는다.
  add(out,ctx.weekGoals?.({monday,state:m.state,subjects:m.subjects,actual:m.subjectActual,report:(text,error,notices)=>{w.message=text;w.error=error;w.notices=notices;}})??null);
  add(out,ctx.weekReview?.({monday,today:day0})??null);   // FIX49D: 이 주 돌아보기(지난 주·이번 주만, 쓰기 문이 열렸을 때만, week-review가 그린다)
  // V9B: D-day 역산 이번 주 목표 제안(study-plan이 그린다, 앱이 넘긴다). 받아들이면 "다음 주 채우기"와 같은 길(fillFromSuggest)로 이 주 임시 입력에 들어간다.
  add(out,ctx.rangeWeek?.({monday,today:day0,planned:m.days.flatMap(d=>dayItems(life,w,d.date)),counts:Object.fromEntries(m.days.map(d=>[d.date,dayItems(life,w,d.date).length])),fill:plan=>{const r=fillFromSuggest(ctx.getWhole().life??null,w,plan,ctx.uid);say(r.bad.length?planErrorText(r.bad[0].code)+' (넣은 날 '+r.n+'일)':'이번 주 목표 단원을 '+r.n+'일에 넣었습니다 · 확인하고 저장하세요',r.bad.length>0);if(r.n&&!r.bad.length)commit();else rerender();}})??null);
  if(w.message)add(out,el('p',w.message,w.error?'notice error pw-message':'notice pw-message'));
  for(const n of w.notices)add(out,el('p',PLAN_NOTICE_TEXT[n.code]??'알림을 읽지 못했어요'+' · 문의 코드 ▾\u2060'+n.code+'\u2060','notice plan-notice'));

  const grid=el('div',null,'pw-grid');grid.setAttribute('role','grid');grid.setAttribute('aria-label',short(monday)+' 주 계획, 칸 = 그 날 그 시간대');
  grid.append(el('span',null,'pw-corner'));
  // CAL1B: 오늘 머리·열 = CAL1과 같은 금빛 채움·"오늘"(머리 셋째 자식)·aria-current, 지난 날 = data-past, 토·일 머리 = sat·sun(글자 색).
  // V8W3-1: "오늘" 표지는 칸 안이 아니라 칸 위(CSS absolute)라 요일·날짜는 모든 칸 같은 자리·크기. 요일 PC 16px·폰 14px 굵게, 날짜 PC 24px·폰 20px, 지난 날 = 회색 빗금(0절).
  for(const d of m.days){
    const c=add(el('span',null,'pw-dayhead'+(d.isToday?' today':'')+(d.changed?' changed':'')+(d.weekday==='토'?' sat':d.weekday==='일'?' sun':'')),el('strong',d.weekday),el('small',String(Number(d.date.slice(8,10)))));c.dataset.date=d.date;
    if(d.isToday){c.setAttribute('aria-current','date');c.append(el('span','오늘','calendar-today-badge'));}else if(d.past)c.setAttribute('data-past','');else c.setAttribute('data-ahead','');
    grid.append(c);
  }
  SHOWN_BLOCKS.forEach((b,bi)=>{
    const lab=slotLabel(h,b,'pw-block');lab.title=blockLabel(b);grid.append(lab);   // V7B: 시간대 이름 + 아이콘(시간대 색)
    for(const d of m.days){
      const rows=d.cells[bi],cell=el('div',null,'pw-cell'+(d.isToday?' today':'')+(d.past?' past':'')+(rows.length?'':' empty'));cell.dataset.date=d.date;cell.dataset.block=b;if(d.past)cell.setAttribute('data-past','');else if(!d.isToday)cell.setAttribute('data-ahead','');
      for(const r of rows.slice(0,CELL_SHOW))cell.append(itemNode(h,r,{onTap:w.pick?tap(d.date,b):sheetFor(d.date,b,r),onLong:sheetFor(d.date,b,r)}));
      if(rows.length>CELL_SHOW){const more=button('+'+(rows.length-CELL_SHOW),listFor(d.date,b,rows),'pw-more');more.setAttribute('aria-label','숨은 줄 '+(rows.length-CELL_SHOW)+'개');cell.append(more);}
      const plus=button('+',tap(d.date,b),'pw-add');plus.setAttribute('aria-label',dateLabel(d.date)+' '+blockLabel(b)+(w.pick?' · '+nameOf(w.pick)+' 넣기':' · 줄 넣기'));cell.append(plus);
      ctx.freshLock?.(cell,d.date,{note:false});   // V7D2: 새 시작 전 날짜 칸은 읽기 전용(줄 넣기·고치기 단추 잠금)
      grid.append(cell);
    }
  });
  grid.append(el('span','합','pw-block pw-total-label'));
  for(const d of m.days){
    const t=el('div',null,'pw-total');t.dataset.date=d.date;t.setAttribute('aria-label',dateLabel(d.date)+(d.items>0?' 계획 '+d.items+'개':'')+(d.actual>0?' 실제 '+barsText(d.actual):'')+' · 하루 목표 '+barsText(m.goal));
    t.append(el('span',d.actual>0?num(d.actual):null,'pw-total-plan'));   // V6A: 합 = 그 날 쌓은 벽돌(막대는 하루 목표 대비)
    const s=h.svg('svg',{class:'pw-total-bar',viewBox:'0 0 40 6',width:'100%',preserveAspectRatio:'none','aria-hidden':'true'});s.append(h.svg('rect',{class:'pw-total-bg',x:0,y:0,width:40,height:6,rx:2}));
    if(d.actual>0)s.append(h.svg('rect',{class:'pw-fill',x:0,y:0,width:40*Math.min(1,d.actual/m.maxDay),height:6,rx:2}));
    t.append(s);grid.append(t);
  }
  add(out,grid);
  // V7D2: 이 주에 새 시작 전 날짜가 있으면 한 줄. 주 전체가 기준 전이면 이 주의 쓰기 단추를 모두 잠근다(날짜 이동 줄은 그대로).
  const freshDays=m.days.filter(d=>ctx.freshBefore?.(d.date));
  if(freshDays.length){if(nav.dataset)nav.dataset.freshKeep='1';if(freshDays.length<m.days.length)add(out,el('p',(ctx.freshText?.lock??'새 시작 전 기록이라 읽기만 할 수 있어')+' ('+short(freshDays[0].date)+'~'+short(freshDays.at(-1).date)+')','notice fresh-lock-note pw-fresh'));}

  const picks=el('div',null,'pt-chips pw-picks');picks.setAttribute('role','toolbar');picks.setAttribute('aria-label','넣을 과목');
  for(const s of m.subjects)picks.append(subjectChip(h,s,w.pick===s.id,()=>{w.pick=w.pick===s.id?null:s.id;rerender();}));
  if(!m.subjects.length)picks.append(el('p','보이는 과목이 없습니다. 오늘 탭의 습관 편집에서 과목을 추가하세요.','muted small'));
  add(out,picks,el('p',w.pick?nameOf(w.pick)+' 고름 · 칸의 +를 누르면 그 시간대에 넣기 · 길게 누르면 고치기·지우기 · 벽돌은 공부하면 자동으로 채워져요':'과목을 고르고 칸을 누르세요 · 고르지 않고 누르면 칩 시트','muted small pw-hint'));

  const n=m.changed.length,buttons=el('div',null,'buttons pw-actions');
  const hasLast=m.days.some(d=>!dayItems(life,w,d.date).length&&planOf(life,shiftDay(d.date,-7))?.items?.length);
  const last=button('지난주처럼',()=>{const k=copyLastWeek(life,w,monday);say(k?'지난주 계획을 '+k+'일에 넣었습니다 · 아직 저장 전':'넣을 빈 날이 없습니다.',!k);if(k)commit();else rerender();},'secondary pw-last');
  if(!hasLast){last.disabled=true;last.setAttribute('aria-disabled','true');last.title='계획이 빈 날에 넣을 지난주 계획이 없습니다';}
  add(buttons,last);
  if(ctx.suggest){
    add(buttons,button('다음 주 채우기',()=>{
      const box=el('div',null,'pw-suggest');let dlg=null;
      ctx.suggest(box,{fillWeek:plan=>{const r=fillFromSuggest(ctx.getWhole().life??null,w,plan,ctx.uid);choosePlanDate(st,'monday',plan.monday);say(r.bad.length?planErrorText(r.bad[0].code)+' (넣은 날 '+r.n+'일)':'제안을 '+r.n+'일에 넣었습니다 · 확인하고 저장하세요',r.bad.length>0);dlg?.close?.();if(r.n&&!r.bad.length)commit();else rerender();}});
      dlg=ctx.sheet?.('다음 주 채우기',box)??null;
    },'secondary pw-next'));
  }
  if(n)add(buttons,button('임시 입력 버리기',()=>{st.week=createWeekDraft(sess);st.week.pick=w.pick;rerender();},'secondary pw-drop'));
  const save=button('저장 (바뀐 날 '+n+')',()=>{
    if(!changedDates(w).length)return;
    const before=new Map(changedDates(w).map(d=>[d,structuredClone(w.base.get(d)?.items??[])]));   // V6F: 되돌리기 1회용(저장 직전 계획)
    void ctx.perform(async()=>{
      let r;
      try{r=await saveWeek(ctx,w);}
      catch(e){   // 결과 모름: 남은 날은 쓰지 않았다. 화면에 알리고 앱의 perform→fail로 넘긴다(새로 저장하지 말고 확인).
        w.message=(e?.savedDays?e.savedDays+'일 저장 · ':'')+planErrorText(e?.code);w.error=true;w.notices=[];w.failed=[];w.undo=null;
        try{await ctx.rerender();}catch{/* 안내가 먼저다 */}
        throw e;
      }
      const clean=!r.fail.length&&!r.sealed.length;
      w.message=autoSave&&clean?PLAN_SAVED_TEXT+' ('+r.ok.length+'일)':saveText(r);w.error=r.fail.length>0;w.notices=r.notices;w.failed=r.fail.map(f=>f.date);w.undo=autoSave&&clean&&r.ok.length?{days:before}:null;await ctx.rerender();
    });
  },'primary pw-save');
  saveRef.btn=save;
  if(!n){save.disabled=true;save.setAttribute('aria-disabled','true');}
  // V6F: 즉시 저장일 때 [저장]은 저장 못 한 날이 남았을 때만 보이고, 방금 저장한 것은 한 번 되돌릴 수 있다.
  const undo=autoSave&&w.undo?button(PLAN_UNDO_TEXT,()=>{const days=w.undo.days;w.undo=null;let bad=null;for(const [d,items] of days){const code=editDay(ctx.getWhole().life??null,w,d,()=>structuredClone(items));if(code)bad=code;}if(bad){say(planErrorText(bad),true);rerender();return;}commit();},'secondary pw-undo'):null;
  add(out,add(buttons,autoSave&&!n?null:save,undo));
  if(freshDays.length===m.days.length)ctx.freshLock?.(out,m.days[0].date);   // V7D2: 주 전체가 새 시작 전
  else if(freshDays.length&&!last.disabled){last.disabled=true;last.setAttribute('aria-disabled','true');last.title=ctx.freshText?.lock??'';}   // 지난주처럼은 기준 전 날짜에도 넣으려 하므로 이 주에서는 막는다
  return out;
}
export const PLAN_SAVED_TEXT='저장됨',PLAN_UNDO_TEXT='되돌리기';
