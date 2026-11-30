// V24C_TRACK_SCREENS 길(편입/수능) 화면 · 좌우명 · 길 고르기 · 지원 대학 보드 붙이기(설계 AUTOPILOT\out\V24A_TRACK_DESIGN\DESIGN.md 3·4·7절, 통제탑 결정 V24_DECISIONS 1·2·3).
// 길은 저장하지 않는다(V24B track-model: 과목 숨김 상태에서 읽음). 길 바꾸기 쓰기 = 기존 SUBJECT_DEF·EXAM_SCHEDULE를 습관·과목·시험 편집과 같은 묶음(collectRows → saveDefinitions)으로. 지운 기록 0.
// 좌우명 고친 글 = V24D XFER_BOARD 길(mottoOf · setMotto · saveBoard, 문이 닫히면 이 기기 저장). lb.motto.v1은 쓰지 않는다.
// 이 기기 표시 2개(기록 아님, lb.dday.active와 같은 종류): 길 고르기 물음(lb.track.asked) · 수능 D-day 보조 스위치(lb.track.aux, 기본 끔).
// 엔진(life-achieve) 코드·입력 0. 화면 규칙: DOM 생성 함수만(innerHTML·인라인 style 0). 저장소는 앱이 넘긴 포트(storage)만 쓴다.
import {trackOf,trackExams,planExams,trackWrites,mainTarget,mainName,phaseOf,isXferSubject,XFER_EXAMS,XFER_MAIN_ID,XFER_PHASES,XFER_PHASE_NAMES,CSAT_ONLY_SUBJECTS,trackOrder,alignSubjects,alignExams,XFER_KOR_NOTE} from './track-model.mjs';
import {lifeDefs,dDay,shiftDay,dateKeyOK} from './life-model.mjs';
import {collectRows,saveDefinitions} from './life-flow.mjs';
import {YEAR_ROW_TEXT_XFER} from './year-grid-model.mjs';
import {MOTTO_DEFAULT,MOTTO_MAX,mottoOf,setMotto,boardState,boardStable,saveBoard,xferDoorState,uniErrorText,readiness,mineFrom,renderUniBoard,EMPTY_XFER_VIEW} from './uni-board.mjs';
import {XFER_DATA} from './xfer-schools.mjs';

export const TRACK_ASK_KEY='lb.track.asked',TRACK_AUX_KEY='lb.track.aux';
export const TRACK_UI_TEXT=Object.freeze({
  pickTitle:'어느 길로 갈까요?',
  pickLead:'새 버전에서 한 번만 물어요. D-day·과목·시즌·보스가 고른 길에 맞춰져요.',
  pickNote:'어느 쪽을 골라도 기록·과목·시험 일정은 지우지 않아요. 설정 › 길에서 언제든 바꿔요.',
  xferOpt:'편입 · 2028 의대 편입',csatOpt:name=>'수능 · '+name,csatSub:'지금 화면 그대로',xferSubjects:'영어·화학·유기·생물·국어',
  startXfer:'편입으로 시작',startCsat:'수능으로 시작',later:'나중에',
  aux:'수능 D-day도 작게 보기',on:'켬',off:'끔',
  cardTitle:'길',xfer:'편입',csat:'수능',
  now:(name,main,d,tentative)=>'지금: '+name+' · '+main+' · '+d+(tentative?'(잠정)':'')+'. 바꿔도 기록·과목·시험 일정은 그대로 남아요(다른 길 과목은 숨김).',
  mixed:'섞여 있음 · 편입 과목과 수능 과목이 함께 보여요(지금은 수능 길로 셈)',
  dates:'편입 날짜(전부 잠정 · 날짜 고치기에서 바꿔요)',tentative:'잠정',fixed:'확정',
  editDates:'날짜 고치기',viewSubjects:'과목 보기',
  toXferAsk:'영어·화학·유기·생물·국어(수능 테스트)를 보이고 수능 전용 과목(수학·영어·한국사·통합사회·통합과학)은 숨겨요. 생물·국어는 두 길이 함께 써요. 수학(대학)·생화학·편입영어·서류·면접은 숨김으로 목록에 남아요. 편입 일정 5개를 시험 일정에 더해요. 지운 기록 0.',
  toCsatAsk:'다시 보일 수능 과목을 고르세요(기본 전부, 국어는 그대로 보여요). 편입 과목은 숨기고, 편입 일정은 그대로 남아요(지운 것 0).',
  toXferGo:'편입으로 바꾸기',toCsatGo:'수능으로 바꾸기',cancel:'그대로 두기',
  limit:'시험 일정이 12개 한도라 편입 일정을 더할 수 없어요 · 지난 회차를 빼거나 합친 뒤 다시 바꿔 주세요',
  reason:to=>'길 바꾸기 · '+(to==='XFER'?'편입':'수능'),
  switched:to=>(to==='XFER'?'편입':'수능')+' 길로 바꿨어요',same:'이미 그 길이에요',
  mottoTitle:'좌우명',line1:'첫 줄',line2:'둘째 줄',save:'저장',reset:'기본값으로',
  mottoWhere:'PC·Fold는 늘 보이고, 폰은 잠금 해제·아침 카드·마감 시트에 보여요. 길과 상관없이 같아요.',
  mottoSync:'4기기 동기화(지원 대학 보드와 같은 문)',mottoDevice:'이 기기에 저장 · 지원 대학 보드에서 동기화를 켜면 다른 기기에도 보여요',
  mottoSaved:'좌우명을 저장했어요',mottoSavedDevice:'이 기기에 저장했어요',mottoSame:'이미 같은 내용이에요',
  card:name=>'메인 퀘스트 · '+name,cardGo:'자세히',week:'이번 주',gate:'다음 관문',uni:'지원 대학',board:'지원 대학 보드 ›',
  ready:'준비',today:'오늘',boss:' 보스',aux2:(d,date)=>'수능(보조) '+d+' · '+date,
  uniSum:(n,a,b)=>n+'곳 · 자격 ✓'+a+' · 영어 ✓'+b,
  uniChip:'대학',uniViews:'계획 보기',
  showWarn:'이 과목을 보이면 길이 수능으로 바뀌어요(편입 과목과 수능 과목이 함께 보이면 수능 길). 그대로 저장해도 기록은 지워지지 않아요.',
});
const T=TRACK_UI_TEXT;
const byDate=(a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id<b.id?-1:a.id>b.id?1:0;
const mondayOf=date=>shiftDay(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
const md=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8,10));
const dText=n=>n===0?'D-DAY':n>0?'D-'+n:'D+'+(-n);

// ---------- 이 기기 표시(기록 아님) ----------
const get=(s,k)=>{try{return s?.getItem?.(k)??null;}catch{return null;}};
const put=(s,k,v)=>{try{s?.setItem?.(k,v);}catch{/* 막힌 저장소 = 그 화면 동안만 */}};
export const auxOn=storage=>get(storage,TRACK_AUX_KEY)==='1';
export const setAux=(storage,on)=>put(storage,TRACK_AUX_KEY,on?'1':'0');
// 금고에 편입 과목(x-)이 이미 저장돼 있으면(다른 기기가 골랐음) 묻지 않는다. [나중에] = 다음 날 한 번 더, 그 뒤에는 묻지 않는다.
export const storedXfer=life=>(life?.subjects??[]).some(x=>isXferSubject(x?.id??x?.data?.id));
export function pickDue({storage,life,today}){
  if(storedXfer(life))return false;
  const v=get(storage,TRACK_ASK_KEY);
  if(v===null)return true;
  return v.startsWith('later:')&&dateKeyOK(today)&&today>v.slice(6);
}
export function markPick(storage,how,today){put(storage,TRACK_ASK_KEY,how==='later'&&!String(get(storage,TRACK_ASK_KEY)??'').startsWith('later:')?'later:'+today:'done');}

// ---------- 길 바꾸기 쓰기(순수 고르기 + 기존 묶음 저장) ----------
// 3방향 병합 기준 = 지금 보이는 값(life-ui definitionBases와 같은 규칙의 짧은 사본 — life-ui는 브라우저 전역을 읽어 이 모듈이 import하지 않는다, 같음 시험 TU-2).
export function definitionBases(life,defs=lifeDefs(life)){
  const out={},put=(type,stored,list)=>list.forEach((x,i)=>{const old=stored.find(s=>s.id===x.id);out[type+'|'+x.id]=structuredClone(old?old.data:{...x,order:i});});
  put('HABIT_DEF',life?.habits??[],defs.habits);put('SUBJECT_DEF',life?.subjects??[],defs.subjects);
  out['EXAM_SCHEDULE|exams']=structuredClone(defs.exams);
  return out;
}
// 돌려주는 rows = 습관·과목·시험 편집 저장과 같은 모양(collectRows). 편입(저장 전 금고) = 과목 15 + 일정 1 = 16건(V25C: 유기 더함), 수능 선택 = 고르기 시트 쓰기 0.
// V25C: 목록 자리 = trackOrder(편입 = 영어·화학·유기·생물·국어 먼저, 수능 = 기본 수능 과목 먼저). collectRows가 order = 목록 자리로 쓴다.
export function switchRows(life,to,{keep=CSAT_ONLY_SUBJECTS}={}){
  const v=life??{habits:[],days:[],subjects:[],exams:null},defs=lifeDefs(life);
  const tw=trackWrites(defs,to,{stored:v.subjects.map(x=>x.id),keep});
  if(tw.code)return {rows:[],bases:null,code:tw.code};
  const map=new Map(tw.subjects.map(s=>[s.id,s]));
  const subjects=trackOrder([...defs.subjects.map(s=>map.has(s.id)?{...s,hidden:map.get(s.id).hidden}:{...s}),...tw.subjects.filter(s=>!defs.subjects.some(d=>d.id===s.id)).map(s=>({...s}))],to);
  const work={habits:defs.habits.map(x=>structuredClone(x)),subjects,exams:structuredClone(tw.exams??defs.exams)};
  return {rows:collectRows(work,v,defs),bases:definitionBases(life,defs),code:null};
}
// ---------- V25C 이미 편입인 금고: 새 구성으로 맞추기(한 번 누름 · 미리 보기 · 자동 쓰기 0) ----------
// 카드 = 이 기기에 한 번(lb.track.align25: [나중에]·[맞추기] 누르면 다시 안 띄움). 설정 길 칸의 같은 단추는 늘 있다(바꿀 것이 있을 때).
// 과목 쓰기 = SUBJECT_DEF 묶음(길 바꾸기와 같은 collectRows → saveDefinitions). 일정 쓰기는 따로 센다(EXAM_SCHEDULE 1).
export const TRACK_ALIGN_KEY='lb.track.align25';
export const ALIGN_TEXT=Object.freeze({
  title:'과목을 새 구성으로 맞추기',
  lead:'편입 과목이 영어·화학·유기·생물·국어(수능 테스트)로 바뀌었어요. 눌러야만 바꿔요(지운 기록 0).',
  show:'켜짐',hide:'숨김',add:'추가',rename:'이름',kept:'그대로(직접 고친 과목)',
  go:'과목 맞추기',later:'나중에',none:'이미 새 구성이에요',
  done:n=>'과목을 새 구성으로 맞췄어요 · 쓰기 '+n+'건',
  reason:'과목 새 구성 맞추기',settings:'새 구성으로 맞추기',
  // V25C 2-5: 일정 잠정값 새로 맞추기(같은 카드, 쓰기는 따로 = EXAM_SCHEDULE 1)
  examTitle:'일정 잠정값 새로 맞추기',examLead:'편입 일정 잠정값이 2027학년도 실제 일정 기준으로 바뀌었어요. 옛 기본값 그대로이고 잠정인 줄만 바꿔요(고친 줄은 그대로).',
  examGo:'일정 맞추기',examDone:'일정 잠정값을 새로 맞췄어요 · 쓰기 1건',examReason:'편입 일정 잠정값 맞추기',
});
export const ALIGN_EXAMS='EXAMS';   // switchTrack(ctx,'XFER',{keep:ALIGN_EXAMS}) = 일정만 맞추기(앱 p.switch(to,keep) 모양 그대로)
export const alignPlanOf=life=>{try{if(lifeTrackOf(life)!=='XFER')return null;const d=lifeDefs(life);return {subjects:alignSubjects(d),exams:alignExams(d.exams)};}catch{return null;}};
export const alignNeed=plan=>Boolean(plan&&(plan.subjects?.need||plan.exams?.need));
export const alignTitle=plan=>plan&&!plan.subjects?.need&&plan.exams?.need?ALIGN_TEXT.examTitle:ALIGN_TEXT.title;
export function alignDue({storage,life}){return get(storage,TRACK_ALIGN_KEY)===null&&alignNeed(alignPlanOf(life));}
export function markAlign(storage,how){put(storage,TRACK_ALIGN_KEY,how==='later'?'later':'done');}
// 맞추기 쓰기 줄(순수): what = 'SUBJECTS'(과목 SUBJECT_DEF 묶음) | 'EXAMS'(EXAM_SCHEDULE 1). 바꿀 것이 없으면 rows = [].
export function alignRows(life,what='SUBJECTS'){
  const v=life??{habits:[],days:[],subjects:[],exams:null},defs=lifeDefs(life);
  if(what==='EXAMS'){
    const e=alignExams(defs.exams);if(!e.need)return {rows:[],bases:null};
    const work={habits:defs.habits.map(x=>structuredClone(x)),subjects:defs.subjects.map(x=>structuredClone(x)),exams:e.exams};
    return {rows:collectRows(work,v,defs).filter(r=>r.type==='EXAM_SCHEDULE'),bases:definitionBases(life,defs)};
  }
  const p=alignSubjects(defs);
  if(!p.need)return {rows:[],bases:null};
  const work={habits:defs.habits.map(x=>structuredClone(x)),subjects:p.subjects,exams:structuredClone(defs.exams)};
  return {rows:collectRows(work,v,defs),bases:definitionBases(life,defs)};
}
export async function alignTrack(ctx,{after=null,what='SUBJECTS'}={}){
  const r=alignRows(ctx.getWhole?.().life??null,what);
  const n=r.rows.length?await saveDefinitions(ctx,r.rows,what==='EXAMS'?ALIGN_TEXT.examReason:ALIGN_TEXT.reason,{},r.bases):0;
  if(after)await after();
  return {saved:n};
}
// 미리 보기 + 단추. p = {h, life, go(what) → Promise({saved}), later()?, sheet?}. 과목·일정 두 묶음을 한 화면에, 단추·쓰기는 따로.
export function renderAlign(p){
  const {el,add,button}=p.h,plan=alignPlanOf(p.life??null),box=el('div',null,(p.sheet?'lb-play-sheet ':'')+'tu-align');box.setAttribute('aria-label',alignTitle(plan));
  const s=plan?.subjects,e=plan?.exams,btns=[];
  if(s?.need||!e?.need){
    add(box,el('p',ALIGN_TEXT.lead,'small'));
    const dl=el('dl',null,'tu-align-list'),row=(k,v)=>{if(v.length)add(dl,add(el('div',null,'tu-date'),el('dt',k),el('dd',v.join(' · '))));};
    if(s){row(ALIGN_TEXT.show,s.show);row(ALIGN_TEXT.hide,s.hide);row(ALIGN_TEXT.add,s.add);row(ALIGN_TEXT.rename,s.rename.map(([a,b])=>a+' → '+b));row(ALIGN_TEXT.kept,s.kept);}
    add(box,dl);
    if(s?.need)btns.push(button(ALIGN_TEXT.go,()=>p.go?.('SUBJECTS'),'primary tu-align-go'));
  }
  if(e?.need){
    add(box,el('p',ALIGN_TEXT.examLead,'small tu-align-exam-lead'));
    const dl=el('dl',null,'tu-align-list tu-align-exams');
    for(const c of e.changes)add(dl,add(el('div',null,'tu-date'),el('dt',c.name),el('dd',c.from+' → '+c.to+' (잠정)')));
    add(box,dl);btns.push(button(ALIGN_TEXT.examGo,()=>p.go?.(ALIGN_EXAMS),(btns.length?'secondary':'primary')+' tu-align-go tu-align-exam-go'));
  }
  if(!alignNeed(plan)){add(box,el('p',ALIGN_TEXT.none,'small muted'));return box;}
  add(box,add(el('div',null,p.sheet?'lb-play-sheet-btns':'button-row'),...btns,p.later?button(ALIGN_TEXT.later,()=>p.later(),'secondary tu-align-later'):null));
  return box;
}
// ctx = 앱 lifeCtx()(entity·reload·getWhole·draftMode), after = 저장 뒤 오늘 화면 상태 다시 읽기(앱이 life-ui prepareLife를 넘김). 돌려주는 값 = {saved, code}.
export async function switchTrack(ctx,to,{keep,after=null}={}){
  const life=ctx.getWhole?.().life??null;
  if(lifeTrackOf(life)===to&&to==='CSAT'&&!trackMixed(life))return {saved:0,code:null};
  // V25C: 이미 편입인 금고에서 [편입] = 새 구성으로 맞추기(소유자가 고친 과목은 그대로, alignRows). 맞출 것이 없으면 쓰기 0.
  if(lifeTrackOf(life)==='XFER'&&to==='XFER'){const r=await alignTrack(ctx,{after,what:keep===ALIGN_EXAMS?'EXAMS':'SUBJECTS'});return {saved:r.saved,code:null};}   // keep = ALIGN_EXAMS → 일정 잠정값만
  const p=switchRows(life,to,{keep});
  if(p.code)return {saved:0,code:p.code};
  const n=p.rows.length?await saveDefinitions(ctx,p.rows,T.reason(to),{},p.bases):0;
  if(after)await after();
  return {saved:n,code:null};
}
// 화면 표시용 그 길 일정(track-model trackExams, 수능 금고 = 같은 객체). 앱이 lifeSt.trackExams로 단다(life-ui 오늘 머리 D-day 칩 · STUDY LIVE).
export const trackExamsOf=defs=>trackExams(defs);
export const lifeTrackOf=life=>{try{return trackOf(lifeDefs(life).subjects);}catch{return 'CSAT';}};
// 길 판정이 섞임(편입 과목과 수능 전용 과목이 함께 보임)인지 — 설정 길 칸 표시용.
export function trackMixed(life){
  try{const shown=lifeDefs(life).subjects.filter(s=>!s.hidden);return shown.some(s=>isXferSubject(s.id))&&shown.some(s=>CSAT_ONLY_SUBJECTS.includes(s.id));}catch{return false;}
}
// 과목 편집: 편입 길에서 수능 전용 과목을 보이게 하면 길이 바뀐다는 확인 글(그 밖 = null).
export function subjectWarn(before,after){return trackOf(before)==='XFER'&&trackOf(after)!=='XFER'?T.showWarn:null;}

// ---------- 오늘: 메인 퀘스트(시즌) ----------
// play-hero seasonView에 줄 금고 투영: 편입 길이면 일정만 편입 항목으로(같은 금고 객체마다 1번 만들어 둠 = 그리기마다 같은 객체). 수능 길 = 같은 객체.
const seasonLifes=new WeakMap();
export function seasonLife(life){
  if(!life?.exams||lifeTrackOf(life)!=='XFER')return life;
  const hit=seasonLifes.get(life);if(hit)return hit;
  const out={...life,exams:{...life.exams,data:planExams(life.exams.data,'XFER')}};seasonLifes.set(life,out);return out;
}
// 지원 대학 한 줄: 보이는 학교 수 · 자격 ✓ 수 · 영어 ✓ 수(V24D readiness 그대로, 쓰기 0).
export function uniSummary({whole=null,storage=null,data=XFER_DATA}={}){
  try{
    const st=boardState({board:whole?.xferBoard??EMPTY_XFER_VIEW,storage}),mine=mineFrom({whole,values:st.values}),hidden=new Set(st.values.hidden);
    const list=data.schools.filter(s=>!hidden.has(s.id)).map(s=>readiness(s,mine,{common:data.common}).pills);
    const ok=k=>list.filter(p=>p.some(x=>x.key===k&&x.tone==='ok')).length;
    return {schools:list.length,elig:ok('elig'),eng:ok('eng'),text:T.uniSum(list.length,ok('elig'),ok('eng'))};
  }catch{return null;}
}
// seasonView 결과를 편입 길 글로(수능 길 = 같은 객체): 시즌 이름 = 편입 시즌 · 다음 관문 = 가장 가까운 t- 보스 · 연간 계획표 이름표 = 편입 판 · 카드 머리 작은 줄 · 수능 보조 줄.
export function seasonFix(s,{life=null,today,aux=false,uni=null}={}){
  if(!s||lifeTrackOf(life)!=='XFER')return s;
  const defs=lifeDefs(life),ex=planExams(defs.exams,'XFER'),ph=phaseOf(ex,mondayOf(today),true),pn=XFER_PHASE_NAMES[ph];
  const main=mainTarget(ex,'XFER'),g=[...(ex?.items??[])].filter(x=>x.id.startsWith('t-')&&dateKeyOK(x.date)&&x.date>=today).sort(byDate)[0]??null;
  const gd=g?dDay(today,g.date):null,gname=g?g.name:null;   // 관문 줄은 일정 이름 그대로(메인 = "편입 필기", 머리 "2028 편입"과 겹치지 않게)
  const gate=g?{id:g.id,text:gname+(g.id===XFER_MAIN_ID?'':T.boss)+' '+dText(gd),pill:gd===0?T.today:T.ready,status:g.status}:null;
  const nextExam=g&&g.id!==main?.id?gname+(gd===0?' 오늘':'까지 '+(gd>=7?Math.floor(gd/7)+'주':gd+'일')):null;
  let auxLine=null;
  if(aux){const c=mainTarget(planExams(defs.exams,'CSAT'),'CSAT');if(c&&dateKeyOK(c.date)&&c.date>=today)auxLine=T.aux2(dText(dDay(today,c.date)),c.date);}
  const phase=ph<XFER_PHASES.length?pn+' 시즌':pn;
  return {...s,track:'XFER',phase,nextExam,month:s.month.map(r=>({...r,label:YEAR_ROW_TEXT_XFER[r.row]??r.label})),
    sub:s.d+' · '+phase+(main&&dateKeyOK(main.date)?' · 필기 '+md(main.date)+(main.status==='잠정'?' 잠정':''):''),gate,aux:auxLine,uni};
}
// 퀘스트 '큰 것' 탭 줄(play-quest bigRows 결과)을 그 길로: 시즌 줄 = 그 길 메인 목표·시즌 이름, 보스 줄 = 다른 길의 앞으로 올 보스는 뺀다(지난 보스·열린 처치 창은 그대로, 엔진 값 0 변경).
// 다른 길 항목이 하나도 없는 금고(r93 금고 전부) = 같은 배열. text = play-quest QUEST_TEXT(season · seasonSub).
export function bigFix(rows,{life=null,today,text}={}){
  const defs=lifeDefs(life),items=defs.exams?.items??[],track=lifeTrackOf(life),other=x=>(track==='XFER')!==/^tx?-/.test(x.id);
  if(!Array.isArray(rows)||!items.some(other))return rows;
  const far=new Set(items.filter(x=>other(x)&&dateKeyOK(x.date)&&x.date>today).map(x=>x.id));
  let out=rows.filter(r=>!(typeof r?.key==='string'&&r.key.startsWith('big:boss:')&&far.has(r.key.slice(9))));
  if(track==='XFER'&&text){
    const ex=planExams(defs.exams,'XFER'),m=mainTarget(ex,'XFER'),i=out.findIndex(r=>r.key==='big:season');
    if(i>=0&&m&&dateKeyOK(m.date)&&m.date>=today){const ph=phaseOf(ex,mondayOf(today),true);out=[...out];out[i]={...out[i],label:text.season(mainName(m)),sub:text.seasonSub(dText(dDay(today,m.date)),XFER_PHASE_NAMES[ph])};}
    else if(i>=0&&!(m&&dateKeyOK(m.date)&&m.date>=today))out=out.filter(r=>r.key!=='big:season');
  }
  return out.length===rows.length&&out.every((r,k)=>r===rows[k])?rows:out;
}
const cardName=name=>/ 편입$/.test(name)?name.replace(/ 편입$/,' 의대 편입'):name;
// 폴드·PC 오른쪽 열 맨 위 "메인 퀘스트" 카드의 편입 길 판(시안 MOCK_today_xfer_1280·884). 같은 id·자리(play-hero renderSeasonCard와 같은 칸), 줄 = 이번 주 · 다음 관문 · 지원 대학 + [지원 대학 보드 ›] · 수능 보조.
export function renderXferCard(doc,s,io={}){
  const {el,add,btn}=kit(doc),card=el('section',null,'lb-season-card tu-xfer-card');card.id='play-season';card.setAttribute('aria-label',T.card(cardName(s.name)));
  const go=io.season?btn(T.cardGo,io.season,'secondary lb-season-card-go'):null;if(go)go.setAttribute('aria-haspopup','dialog');
  add(card,add(el('div',null,'lb-season-card-head'),add(el('h3',T.card(cardName(s.name))),el('span',s.sub)),go));
  const dl=el('dl',null,'lb-season-sub'),line=(k,...v)=>add(dl,el('dt',k),add(el('dd'),...v));
  for(const r of s.month)line(s.monthNo+'월 '+r.label,r.text);
  if(s.week)line(T.week,'벽돌 '+s.week.value+'/'+s.week.target+'장');
  if(s.gate){const p=el('span',s.gate.pill,'tu-pill');p.dataset.tone=s.gate.pill===T.today?'now':'ready';line(T.gate,s.gate.text+' ',p);}
  if(s.uni)line(T.uni,s.uni.text);
  add(card,dl);
  if(io.board){const b=btn(T.board,io.board,'secondary tu-board-go');b.dataset.navOnly='1';add(card,b);}
  if(s.aux)add(card,el('p',s.aux,'tu-aux'));
  return card;
}

// ---------- 좌우명 ----------
export function mottoLines({whole=null,storage=null}={}){try{return mottoOf(boardState({board:whole?.xferBoard??EMPTY_XFER_VIEW,storage}).values);}catch{return [...MOTTO_DEFAULT];}}
// where = rail(PC 1001 이상 레일 상표 아래) · side(Fold 오른쪽 열 맨 위) · sheet(폰 아침·마감 시트 머리) · unlock(잠금 해제 카드) · preview(설정).
export function mottoNode(doc,lines,where){
  const {el,add}=kit(doc),n=add(el('div',null,'tu-motto tu-motto-'+where),...lines.map(l=>el('p',l)));
  n.setAttribute('role','note');n.setAttribute('aria-label',T.mottoTitle);n.dataset.where=where;return n;
}
// 자리에 하나만(다시 그리면 바꿔 끼움). parent의 맨 앞(first) 또는 after 노드 뒤.
export function placeMotto(doc,parent,lines,where,{after=null}={}){
  if(!parent)return null;
  const old=[...(parent.children??[])].find(x=>x.dataset?.where===where),n=mottoNode(doc,lines,where);
  if(old)old.replaceWith(n);else if(after&&after.parentNode===parent)after.after(n);else parent.prepend(n);
  return n;
}

// ---------- V24E_FIRST_SCREEN 깜짝 1: "기차는 간다" 역 막대 (설계 V24A DESIGN 5-2 1, 엔진 0 · 쓰기 0) ----------
// 역 = 주(월~일), 종점 = 그 길 메인 목표(편입 = 필기, 수능 = 수능)가 있는 주. 기차 한 칸은 이번 주(월~오늘) 연속을 지킨 날 수만큼 두 역 사이를 간다.
// 지킨 날 = 엔진 날짜별 streak>0(쉬는 날·복구 다리 포함, 엔진이 낸 값 그대로). 끊긴 날은 수가 늘지 않으니 기차는 서 있기만 하고 뒤로 가지 않는다(지난 날 값은 그대로).
// 일요일 마감 정산 = "다음 역으로", 종점 주 = "…역 도착". 폰 첫 화면에는 없다(PC 레일·Fold 오른쪽 열 좌우명 아래 · 시즌 시트 · 일요일 마감 시트).
export const TRAIN_TEXT=Object.freeze({name:'기차는 간다',week:k=>'이번 주 '+k+'/7',left:(name,n)=>name+'역까지 '+n+'역',arrive:name=>name+'역 도착',next:'다음 역으로'});
const WEEK_MS=7*86400000;
export function trainView({ach=null,life=null,today}={}){
  if(!dateKeyOK(today))return null;
  const track=lifeTrackOf(life),main=mainTarget(planExams(lifeDefs(life).exams,track),track);
  if(!main||!dateKeyOK(main.date)||main.date<today)return null;
  const mon=mondayOf(today),days=Array.isArray(ach?.days)?ach.days:[];
  const kept=Math.min(7,days.filter(d=>d&&typeof d.date==='string'&&d.date>=mon&&d.date<=today&&d.streak>0).length);
  const left=Math.max(0,Math.round((Date.parse(mondayOf(main.date)+'T12:00:00Z')-Date.parse(mon+'T12:00:00Z'))/WEEK_MS));
  return {track,name:mainName(main),kept,left,sunday:new Date(today+'T12:00:00Z').getUTCDay()===0,today};
}
export function trainText(t,{settle=false}={}){
  if(!t)return '';
  if(t.left===0)return TRAIN_TEXT.week(t.kept)+' · '+TRAIN_TEXT.arrive(t.name);
  if(settle&&t.sunday)return TRAIN_TEXT.next+' · '+TRAIN_TEXT.left(t.name,Math.max(0,t.left-1));
  return TRAIN_TEXT.week(t.kept)+' · '+TRAIN_TEXT.left(t.name,t.left);
}
// moved = 같은 화면에서 지난번보다 기차가 앞으로 간 순간(앱이 메모리로 판단) → 한 번만 0.45초 움직임(움직임 줄이기면 자리만).
export function trainNode(doc,t,where,{moved=false,settle=false}={}){
  if(!t)return null;
  const {el,add}=kit(doc),text=trainText(t,{settle});
  const n=add(el('div',null,'tu-train tu-train-'+where+' tu-train-p'+t.kept+(moved?' tu-train-moved':'')),
    add(el('div',null,'tu-train-line'),el('span',null,'tu-train-st tu-train-st-a'),el('span',null,'tu-train-st tu-train-st-b'),el('span',null,'tu-train-car')),el('p',text,'tu-train-t'));
  n.setAttribute('role','img');n.setAttribute('aria-label',TRAIN_TEXT.name+' · '+text);n.dataset.where='train-'+where;return n;
}
// 자리에 하나만(다시 그리면 바꿔 끼움). after 노드 뒤(보통 좌우명), 없으면 parent 맨 앞. 값이 없으면(메인 목표 없음·지남) 옛 막대도 뺀다.
export function placeTrain(doc,parent,t,where,{after=null,moved=false,settle=false}={}){
  if(!parent)return null;
  const old=[...(parent.children??[])].find(x=>x.dataset?.where==='train-'+where),n=trainNode(doc,t,where,{moved,settle});
  if(!n){old?.remove?.();return null;}
  if(old)old.replaceWith(n);else if(after&&after.parentNode===parent)after.after(n);else parent.prepend(n);
  return n;
}

// ---------- 설정: 길 칸 · 좌우명 칸 (시안 MOCK_settings_360·_1280) ----------
// p = {h:{el,add,button}, life, whole, today, storage, perform(fn), switch(to,keep) → Promise({saved,code}), edit(), status(msg,err), write(type,id,data,heads), reload(), rerender()}
export function renderTrackCard(p){
  const {el,add,button}=p.h,life=p.life??null,defs=lifeDefs(life),track=lifeTrackOf(life);
  const sec=el('section',null,'panel tu-card');sec.id='track-card';sec.setAttribute('aria-label',T.cardTitle);
  add(sec,el('h2',T.cardTitle,'panel-title'));
  const ex=planExams(defs.exams,track),main=mainTarget(ex,track),dd=main&&dateKeyOK(main.date)&&dateKeyOK(p.today)?dDay(p.today,main.date):null;
  const ask=el('div',null,'tu-ask');ask.hidden=true;
  const opt=(to,label)=>{const b=button(label,()=>{if(to===track&&!trackMixed(life))return;openAsk(to);},'secondary tu-opt');b.setAttribute('aria-pressed',String(to===track));b.dataset.track=to;return b;};
  add(sec,add(el('div',null,'tu-seg'),opt('XFER',T.xfer),opt('CSAT',T.csat)));
  add(sec,el('p',main?T.now(track==='XFER'?T.xfer:T.csat,mainName(main),(track==='XFER'?'필기 ':'')+(dd===null?'':dText(dd)),main.status==='잠정'):T.now(track==='XFER'?T.xfer:T.csat,'-','',false),'small muted tu-now'));
  if(trackMixed(life))add(sec,el('p',T.mixed,'small tu-mixed'));
  const auxB=button(auxOn(p.storage)?T.on:T.off,()=>{const on=!auxOn(p.storage);setAux(p.storage,on);auxB.textContent=on?T.on:T.off;auxB.setAttribute('aria-checked',String(on));p.rerender?.();},'secondary tu-aux-go');
  auxB.setAttribute('role','switch');auxB.setAttribute('aria-checked',String(auxOn(p.storage)));auxB.setAttribute('aria-label',T.aux);
  add(sec,add(el('div',null,'tu-row'),el('span',T.aux,'tu-row-l'),auxB));
  if(track==='XFER'){
    const dl=el('dl',null,'tu-dates');dl.setAttribute('aria-label',T.dates);
    for(const x of [...(ex?.items??[])].sort(byDate)){const s=el('span',x.status==='확정'?T.fixed:T.tentative,'tu-pill');s.dataset.tone=x.status==='확정'?'ok':'ready';add(dl,add(el('div',null,'tu-date'),el('dt',x.id===XFER_MAIN_ID?x.name+'(메인)':x.name),el('dd',x.date),s));}
    add(sec,dl);
    // V25C: 새 구성으로 맞추기 단추(바꿀 것이 있을 때 늘). 누르면 아래에 미리 보기 → [맞추기] = 길 바꾸기 쓰기 길(switch 'XFER' = alignTrack).
    if(alignNeed(alignPlanOf(life))&&p.switch)add(sec,add(el('div',null,'tu-row tu-align-row'),el('span',alignTitle(alignPlanOf(life)),'tu-row-l'),button(ALIGN_TEXT.settings,()=>openAlign(),'secondary tu-align-open')));
  }
  add(sec,add(el('div',null,'button-row tu-btns'),p.edit?button(T.editDates,()=>p.edit(),'secondary'):null,p.edit?button(T.viewSubjects,()=>p.edit(),'secondary'):null));
  add(sec,ask);
  function openAsk(to){
    ask.replaceChildren();ask.hidden=false;
    const err=el('p',null,'notice error tu-err');err.hidden=true;err.setAttribute('role','alert');
    const keep=new Set(CSAT_ONLY_SUBJECTS);
    add(ask,el('p',to==='XFER'?T.toXferAsk:T.toCsatAsk,'small'));
    if(to==='CSAT'){
      const list=add(el('div',null,'tu-keep'),...defs.subjects.filter(s=>CSAT_ONLY_SUBJECTS.includes(s.id)).map(s=>{const b=button('✓ '+s.name,()=>{if(keep.has(s.id))keep.delete(s.id);else keep.add(s.id);b.textContent=(keep.has(s.id)?'✓ ':'')+s.name;b.setAttribute('aria-pressed',String(keep.has(s.id)));},'secondary tu-keep-b');b.setAttribute('aria-pressed','true');b.dataset.subject=s.id;return b;}));
      add(ask,list);
    }
    const go=button(to==='XFER'?T.toXferGo:T.toCsatGo,()=>{p.perform?.(async()=>{
      const r=await p.switch(to,[...keep]);
      if(r.code){err.textContent=r.code==='EXAM_ITEM_LIMIT'?T.limit:String(r.code);err.hidden=false;return;}
      p.status?.(T.switched(to));await p.rerender?.();
    });},'primary tu-go');go.dataset.to=to;
    add(ask,err,add(el('div',null,'button-row'),go,button(T.cancel,()=>{ask.hidden=true;ask.replaceChildren();},'secondary')));
  }
  function openAlign(){
    ask.replaceChildren();ask.hidden=false;
    add(ask,renderAlign({h:p.h,life,go:what=>p.perform?.(async()=>{const r=await p.switch('XFER',what===ALIGN_EXAMS?ALIGN_EXAMS:undefined);markAlign(p.storage,'done');p.status?.(what===ALIGN_EXAMS?ALIGN_TEXT.examDone:ALIGN_TEXT.done(r.saved??0));await p.rerender?.();}),later:()=>{ask.hidden=true;ask.replaceChildren();}}));
  }
  sec.ask=openAsk;sec.align=openAlign;   // 시험·연결용
  return sec;
}
export function renderMottoCard(p){
  const {el,add,button}=p.h,whole=p.whole??null;
  const st=boardState({board:whole?.xferBoard??EMPTY_XFER_VIEW,storage:p.storage}),lines=mottoOf(st.values),door=xferDoorState({board:whole?.xferBoard??EMPTY_XFER_VIEW,storage:p.storage});
  const sec=el('section',null,'panel tu-card tu-motto-card');sec.id='motto-card';sec.setAttribute('aria-label',T.mottoTitle);
  const doc={createElement:t=>el(t)};
  const prev=mottoNode(doc,lines,'preview');
  const inp=(label,v)=>{const i=el('input',null,'tu-input');i.type='text';i.value=v;i.maxLength=MOTTO_MAX;i.setAttribute('aria-label',label);return i;};
  const a=inp(T.line1,lines[0]),b=inp(T.line2,lines[1]),err=el('p',null,'notice error tu-err');err.hidden=true;err.setAttribute('role','alert');
  const save=async next=>{
    if(boardStable(next)===boardStable(st.values)){err.textContent=T.mottoSame;err.hidden=false;return;}
    try{
      const ports={doorOpen:()=>door.open,storage:p.storage,write:p.write,reload:p.reload,latest:()=>{const x=whole?.xferBoard;return x?.exists?{data:x.data,heads:x.heads}:null;}};
      const r=await saveBoard(ports,{next,heads:st.heads,base:st.base});
      if(r.where==='VAULT')await p.reload?.();
      p.status?.(r.where==='DEVICE'?T.mottoSavedDevice:T.mottoSaved);await p.rerender?.();
    }catch(e){const t=uniErrorText(e?.code);if(t){err.textContent=t;err.hidden=false;return;}throw e;}
  };
  add(sec,el('h2',T.mottoTitle,'panel-title'),prev,el('label',T.line1,'tu-label'),a,el('label',T.line2,'tu-label'),b,err,
    add(el('div',null,'button-row tu-btns'),button(T.save,()=>p.perform?.(()=>save(setMotto(st.values,[a.value,b.value]))),'primary tu-motto-save'),button(T.reset,()=>p.perform?.(()=>save(setMotto(st.values,null))),'secondary tu-motto-reset')),
    el('p',T.mottoWhere,'small muted'),el('p',door.open?T.mottoSync:T.mottoDevice,'small muted tu-motto-sync'));
  return sec;
}

// ---------- 첫 실행 "길 고르기" 시트 (시안 MOCK_pick_360·_1280) ----------
// p = {h, life, whole, storage, today, choose(to, aux) , later()}. 편입 = 미리 골라 둔 기본. 수능 = 쓰기 0.
export function renderPick(p){
  const {el,add,button}=p.h,defs=lifeDefs(p.life??null),body=el('div',null,'lb-play-sheet tu-pick');
  let pick='XFER',aux=auxOn(p.storage);
  const xm=mainTarget(planExams(defs.exams,'XFER'),'XFER')??XFER_EXAMS.items.find(x=>x.id===XFER_MAIN_ID),cm=mainTarget(planExams(defs.exams,'CSAT'),'CSAT');
  const dd=x=>x&&dateKeyOK(x.date)&&dateKeyOK(p.today)?dText(dDay(p.today,x.date)):'';
  add(body,mottoNode({createElement:t=>el(t)},mottoLines({whole:p.whole,storage:p.storage}),'pick'),el('p',T.pickLead,'small'));
  const list=el('div',null,'tu-pick-list');list.setAttribute('role','radiogroup');list.setAttribute('aria-label',T.pickTitle);
  const go=button('',()=>p.choose(pick,aux),'primary tu-pick-go');
  const opt=(to,title,sub)=>{const b=add(button(null,()=>{pick=to;paint();},'tu-pick-opt'),el('span',null,'tu-radio'),add(el('span',null,'tu-pick-t'),el('b',title),el('span',sub,'small')));b.setAttribute('role','radio');b.dataset.track=to;return b;};
  const ox=opt('XFER',T.xferOpt,'필기 '+(xm?.date??'')+(xm?.status==='잠정'?'(잠정)':'')+' · '+dd(xm)+' · '+T.xferSubjects);
  const oc=opt('CSAT',T.csatOpt(cm?mainName(cm):'수능'),(cm?.date??'')+' · '+dd(cm)+' · '+T.csatSub);
  const paint=()=>{for(const b of [ox,oc]){const on=b.dataset.track===pick;b.setAttribute('aria-checked',String(on));b.classList.toggle('on',on);}go.textContent=pick==='XFER'?T.startXfer:T.startCsat;};
  add(list,ox,oc);paint();
  const auxB=button(aux?T.on:T.off,()=>{aux=!aux;auxB.textContent=aux?T.on:T.off;auxB.setAttribute('aria-checked',String(aux));},'secondary tu-aux-go');auxB.setAttribute('role','switch');auxB.setAttribute('aria-checked',String(aux));auxB.setAttribute('aria-label',T.aux);
  add(body,list,add(el('div',null,'tu-row'),el('span',T.aux,'tu-row-l'),auxB),el('p',T.pickNote,'small muted'),add(el('div',null,'lb-play-sheet-btns'),go,button(T.later,()=>p.later(),'secondary tu-pick-later')));
  return body;
}

// ---------- 계획 탭 '대학' 보기 (편입 길에서만, 보기 칩 줄 끝 한 칸 · 고른 상태는 메모리) ----------
export const uniView={on:false};
// 계획 탭이 그린 보기 칩 줄(.plan-views) 끝에 [대학]. 다른 칩을 누르면 대학 보기를 끈다(그 칩의 기존 동작 그대로).
export function uniChip(root,p){
  const row=root?.querySelector?.('.plan-views');if(!row||lifeTrackOf(p.life)!=='XFER')return null;
  for(const b of [...row.children])b.addEventListener('click',()=>{uniView.on=false;},true);
  const b=p.h.button(T.uniChip,()=>{uniView.on=true;p.rerender?.();},'lb-chip');b.setAttribute('aria-pressed','false');b.dataset.view='UNI';row.append(b);
  return b;
}
// 대학 보기를 그렸으면 true(앱은 계획 탭의 나머지를 그리지 않는다). chips = [[key,text]] 계획 보기 칩(life-plan VIEW_CHIPS), pickView(key) = 그 보기로.
export function planUni(root,p){
  if(!uniView.on)return false;
  if(lifeTrackOf(p.life)!=='XFER'){uniView.on=false;return false;}
  const {el,add,button}=p.h,row=el('div',null,'plan-views');row.setAttribute('role','toolbar');row.setAttribute('aria-label',T.uniViews);
  for(const [key,text] of p.chips??[]){const b=button(text,()=>{uniView.on=false;p.pickView(key);},'lb-chip');b.setAttribute('aria-pressed','false');b.dataset.view=key;row.append(b);}
  const u=button(T.uniChip,()=>{},'lb-chip selected');u.setAttribute('aria-pressed','true');u.dataset.view='UNI';row.append(u);
  const host=el('div',null,'tu-uni');add(root,row,host);
  renderUniBoard(host,{names:Object.fromEntries(lifeDefs(p.life).subjects.map(s=>[s.id,s.name])),...p.board});   // 과목 이름 = 소유자 과목 이름(ctx.names)
  return true;
}

function kit(doc){
  const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const add=(p,...ns)=>{p.append(...ns.filter(Boolean));return p;};
  const btn=(text,fn,cls)=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
  return {el,add,btn};
}
