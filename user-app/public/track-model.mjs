// V24B_TRACK_BASE 길(편입/수능) 바탕 — 순수 모듈(설계 AUTOPILOT\out\V24A_TRACK_DESIGN\DESIGN.md 1·2·3·7절, 통제탑 결정 V24_DECISIONS 1·4).
// 길은 저장하지 않는다(새 기록 종류·새 칸 0): 과목 숨김 상태에서 읽는다. 편입 과목(id 'x-')이 하나 이상 보이고 수능 전용 과목(kor·math·eng·hist·soc·sci)이 전부 숨김이면 편입, 그 밖은 수능.
// 편입 일정은 기존 EXAM_SCHEDULE 안에 id 't-'(보스)·'tx-'(일정)로 넣는다. 편입 과목·일정이 하나도 없는 금고(r93 이하가 쓴 금고 전부) = 수능 길 = 지금과 같은 값(같은 객체를 그대로 돌려준다).
// 시계·저장소·통신·DOM을 쓰지 않는다. 날짜는 전부 잠정(설정에서 고친다). 학교·개인 값은 넣지 않는다(공개 일정 틀만, V24_TRANSFER_FACTS 4·5절).
import {dDay,shiftDay,dateKeyOK,lifeDefs,MAX_EXAMS,MAX_NAME,MAX_ORDER,DEFAULT_SUBJECTS} from './life-model.mjs';
import {EXAM_REVIEW_DAYS} from './life-achieve.mjs';
import {YEAR_ROW_TEXT,YEAR_ROW_SUBJECT,YEAR_ROW_TEXT_XFER,YEAR_ROW_SUBJECT_XFER} from './year-grid-model.mjs';

export const TRACKS=Object.freeze(['CSAT','XFER']);
export const XFER_SUBJECT_PREFIX='x-',XFER_BOSS_PREFIX='t-',XFER_PLAN_PREFIX='tx-';
// 수능 전용 과목(길 판정에 쓴다). 생물(bio)은 두 길이 함께 쓴다(쌓인 생물 공부가 편입 길로 이어진다) → 판정에 쓰지 않는다.
// V25C (V25_FACTS 2-1): 국어(kor)도 공용으로 옮긴다 — 편입 길에서 국어를 켜도(수능 할지 말지 테스트) 길이 수능으로 바뀌지 않는다.
export const CSAT_ONLY_SUBJECTS=Object.freeze(['math','eng','hist','soc','sci']);
export const SHARED_SUBJECTS=Object.freeze(['bio','kor']);
// 편입 과목 8개(설계 2-2 + V25C 유기). 색: 설계 색 중 5개가 수능 과목 색과 가까웠다(life-model colorsNear < 40: 화학~통합과학, 수학(대학)~수학, 공인영어~영어, 서류~국어, 면접~한국사·생물)
// → 같은 색 계열에서 밝기·채도만 옮겨 수능 7색·서로 모두 48 이상 떨어지게 했다(15개가 다 보여도 nearSubjectPairs 0, 시험 B-T1). 소유자가 과목 색 설정에서 고칠 수 있다.
// 영어(x-toeic) 설계 색 #E0A030은 V7C 금지 띠(머스터드)라 조금 밝은 #FCA430(명도 59%)으로 했다(v7c-color-pass V7C-1). 유기 #8C3F6E = 다른 14색과 61 이상(out\V25C tools\color-orgc.mjs).
// V25C 기본 구성(2-1): 보임 = 영어(x-toeic, id 그대로 · 이름 '공인영어' → '영어') · 화학 · 유기(x-orgc, 새) · 생물(bio) · 국어(kor) 이 순서(XFER_SHOWN).
// 기본 숨김 = 수학(대학)·생화학·편입영어·서류·면접(지우지 않는다: 과목 편집에서 다시 켤 수 있고 기록·이력 그대로).
// order는 길을 바꿀 때 목록 자리로 다시 매긴다(trackWrites·collectRows).
const xs=(id,name,color,exam,order,hidden=false)=>Object.freeze({id,name,color,exam,bridge:false,hidden,order});
export const XFER_SUBJECTS=Object.freeze([
  xs('x-chem','화학','#3E6AA1',true,7),xs('x-bioc','생화학','#6E9A3A',true,8,true),xs('x-math','수학(대학)','#C05728',true,9,true),
  xs('x-toeic','영어','#FCA430',true,10),xs('x-eng','편입영어','#C2577E',true,11,true),xs('x-docs','서류','#725F9D',false,12,true),xs('x-intv','면접','#34836E',false,13,true),
  xs('x-orgc','유기','#8C3F6E',true,14),
]);
export const XFER_SHOWN=Object.freeze(['x-toeic','x-chem','x-orgc','bio','kor']);
export const XFER_DEFAULT_HIDDEN=Object.freeze(XFER_SUBJECTS.filter(s=>s.hidden).map(s=>s.id));
// r94(V24B)가 이미 편입으로 바꾼 금고에 쓴 기본값(맞추기 판정 = 이 값과 같으면 소유자가 안 고친 과목). 이름·색·숨김만 본다.
export const XFER_SUBJECTS_R94=Object.freeze(Object.fromEntries([
  ['x-chem','화학','#3E6AA1'],['x-bioc','생화학','#6E9A3A'],['x-math','수학(대학)','#C05728'],['x-toeic','공인영어','#FCA430'],['x-eng','편입영어','#C2577E'],['x-docs','서류','#725F9D'],['x-intv','면접','#34836E'],
].map(([id,name,color])=>[id,Object.freeze({name,color,hidden:false})])));
// 편입 일정 기본값(2028학년도, 전부 잠정). t- = 보스(시험날 카드·오답 5건 처치, 엔진 규칙 그대로), tx- = 일정(보스 아님). 메인 D-day = t-written.
// V25C (V25_FACTS 2-5): 2027학년도 실제 일정(3절 표)을 "같은 달 · 같은 번째 · 같은 요일"로 옮긴 잠정값. 요강·원서 = 27 한림 원서 시작 12/1(12월 첫째 화) → 2027-12-07 ·
// 편입 필기 = 가장 이른 필기 27 대구가톨릭 1/5(1월 첫째 화) → 2028-01-04 · 면접 = 27 대구가톨릭 1/23(1월 넷째 토) → 2028-01-22 · 발표 = 27 대구가톨릭 2/5(2월 첫째 금) → 2028-02-04. 공인영어 목표는 자기 목표(그대로).
export const XFER_MAIN_ID='t-written';
const xe=(id,name,date)=>Object.freeze({id,name,date,status:'잠정'});
export const XFER_EXAMS=Object.freeze({items:Object.freeze([
  xe('tx-eng','공인영어 목표','2027-09-30'),xe('tx-apply','요강·원서','2027-12-07'),xe(XFER_MAIN_ID,'편입 필기','2028-01-04'),
  xe('tx-intv','편입 면접','2028-01-22'),xe('tx-result','합격 발표','2028-02-04'),
])});
// r94(V24B)가 이미 편입으로 바꾼 금고에 쓴 옛 기본값(맞추기 판정 = 이름·날짜가 이 값 그대로이고 상태 '잠정'인 줄만 새 값으로).
export const XFER_EXAMS_R94=Object.freeze({'tx-eng':Object.freeze(['공인영어 목표','2027-09-30']),'tx-apply':Object.freeze(['요강·원서','2027-12-01']),[XFER_MAIN_ID]:Object.freeze(['편입 필기','2028-01-10']),'tx-intv':Object.freeze(['편입 면접','2028-01-20']),'tx-result':Object.freeze(['합격 발표','2028-02-05'])});
// 이미 편입인 금고의 일정 잠정값 새로 맞추기(순수): 바꿀 줄 = 옛 기본값 그대로 + '잠정'. 소유자가 고친 줄(이름·날짜·상태)은 그대로. 돌려주는 값 {exams|null, changes:[{id,name,from,to}], need}.
export function alignExams(exams){
  const items=Array.isArray(exams?.items)?exams.items:[],changes=[];
  const out=items.map(x=>{
    const old=XFER_EXAMS_R94[x?.id],now=XFER_EXAMS.items.find(y=>y.id===x?.id);
    if(old&&now&&x.name===old[0]&&x.date===old[1]&&x.status==='잠정'&&now.date!==x.date){changes.push({id:x.id,name:x.name,from:x.date,to:now.date});return {...x,date:now.date};}
    return {...x};
  });
  return {exams:changes.length?{...exams,items:out}:null,changes,need:changes.length>0};
}
// 시즌(설계 3-1): 경계 = 일정 날짜(일정을 고치면 따라간다). 첫 경계 = 공인영어 목표 − 150일. 경계 날은 앞 시즌에 든다. 마지막 경계(면접) 뒤 = 발표 기다리는 중.
export const XFER_PHASES=Object.freeze(['기초 개념','심화','기출·실전','원서·필기','면접']);
export const XFER_AFTER_PHASE='발표 기다리는 중';
export const XFER_BASE_DAYS=150;
const XFER_BOUNDS=Object.freeze([['tx-eng',-XFER_BASE_DAYS],['tx-eng',0],['tx-apply',0],[XFER_MAIN_ID,0],['tx-intv',0]]);
// 길마다 다른 화면 글(V24C·V24E가 쓴다). 수능 글은 지금 화면 글 그대로.
export const TRACK_TEXT=Object.freeze({
  CSAT:Object.freeze({name:'수능',main:'수능',farView:'수능까지',examSubjects:'수능 과목',resultName:'모의고사 결과',examsLeft:'남은 모의고사',focusExample:'(예: 영어 단어 30개)',
    itemGuide:'번호만: 예) 2026-06 평가원 12번 → KICE:2026-06-12',bookExample:'책 이름(예: 수능완성)'}),
  XFER:Object.freeze({name:'편입',main:'편입',farView:'편입까지',examSubjects:'시험 과목',resultName:'시험 결과(영어·필기 모의)',examsLeft:'남은 관문',focusExample:'(예: 생물 문제 30개)',
    itemGuide:'번호만: 예) 기출 2025 생물 12번 → 2025-12',bookExample:'책 이름(예: 일반생물학)',bossMock:'필기 모의 보스',bossEng:'TOEIC 응시 보스',after:XFER_AFTER_PHASE}),
});
export const trackText=track=>TRACK_TEXT[track]??TRACK_TEXT.CSAT;
export const T=Object.freeze({text:trackText});
// 오답 과목 코드(study-model K·M·E·H·S·C, 저장 칸 그대로)의 편입 길 화면 이름.
export const XFER_STUDY_TEXT=Object.freeze({K:'국어',M:'수학',E:'영어',H:'한국사',S:'통합사회',C:'화학·유기·생물'});   // V25C: 생화학 → 유기(2-1)
// V25C: 편입 길에서 국어 옆 작은 글(이름은 그대로 '국어').
export const XFER_KOR_NOTE='수능 테스트';

// ---------- 판정 ----------
const idOf=x=>typeof x?.id==='string'?x.id:'';
export const isXferSubject=id=>typeof id==='string'&&id.startsWith(XFER_SUBJECT_PREFIX);
export const isXferExam=id=>typeof id==='string'&&(id.startsWith(XFER_BOSS_PREFIX)||id.startsWith(XFER_PLAN_PREFIX));
export const isBossExam=id=>typeof id==='string'&&!id.startsWith(XFER_PLAN_PREFIX);
// subjects = 유효 과목 목록(lifeDefs(life).subjects).
export function trackOf(subjects){
  const list=Array.isArray(subjects)?subjects:[],shown=list.filter(s=>s&&!s.hidden);
  return shown.some(s=>isXferSubject(s.id))&&!shown.some(s=>CSAT_ONLY_SUBJECTS.includes(s.id))?'XFER':'CSAT';
}
// 일정 묶음만 보고 길 읽기(입력이 이미 planExams로 고른 일정일 때): 항목이 있고 전부 편입 id면 편입.
export function examTrackOf(exams){
  const items=exams?.items??[];
  return items.length>0&&items.every(x=>isXferExam(idOf(x)))?'XFER':'CSAT';
}

// ---------- 일정 고르기 ----------
const byDate=(a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id<b.id?-1:a.id>b.id?1:0;
const pick=(exams,keep)=>{const items=exams?.items??[],out=items.filter(keep);return out.length===items.length?exams:{...exams,items:out};};
// 그 길 일정: 편입 = t-·tx- 항목, 수능 = 그 밖 전부. 편입 항목이 없는 수능 금고는 같은 객체를 돌려준다(r93과 같은 입력).
export function planExams(exams,track){
  if(!exams)return exams??null;
  return track==='XFER'?pick(exams,x=>isXferExam(idOf(x))):pick(exams,x=>!isXferExam(idOf(x)));
}
export const trackExams=defs=>planExams(defs?.exams??null,trackOf(defs?.subjects));
// 화면이 금고 투영(life)만 가졌을 때. 읽지 못하면 수능 길(지금 화면 그대로).
export function lifeTrack(life){try{return trackOf(lifeDefs(life??null).subjects);}catch{return 'CSAT';}}
// 엔진(life-achieve)에 주는 일정(엔진 코드 0, 숫자 규칙 0): 그 길의 보스(tx- 뺌) + 다른 길 보스 중 날짜 ≤ 오늘 + EXAM_REVIEW_DAYS.
// 엔진은 시험일(보스 XP·처치)과 시험 7일 전(오답 복습 퀘스트)을 본다. 그래서 다른 길 항목을 "오늘 + 7일"까지 남기면 오늘 이전 날의 엔진 결과가 두 길에서 같다(시험 B-T3).
// 설계 2-4의 "날짜 ≤ 오늘"만으로는 오늘 직전 7일의 복습 퀘스트가 길에 따라 달라져서 7일 창을 더했다(REPORT).
export function engineExams(exams,track,today){
  if(!exams)return exams??null;
  const lim=dateKeyOK(today)?shiftDay(today,EXAM_REVIEW_DAYS):null,mine=x=>(track==='XFER')===isXferExam(idOf(x));
  return pick(exams,x=>isBossExam(idOf(x))&&(mine(x)||lim!==null&&typeof x.date==='string'&&x.date<=lim));
}
// V24C2 (통제탑 결정 A): 엔진에 넘기는 life = 길에 맞춘 투영 {...life, exams:{...life.exams, data:engineExams(…)}}. 일정 칸만 바뀐다(금고 기록·쓰기·편집 시트는 원래 life를 읽는다).
// 바꿀 것이 없으면(편입 항목 0인 수능 금고 = r93 금고) 같은 life 객체. 바뀌면 (life 객체, 날짜)마다 같은 객체 → 엔진 기억(객체 동일성, V24P)이 그대로 맞는다.
// 기억 칸은 import 목록이 고정이라 짧은 사본을 둔 모듈(life-plan planEngineLife · life-tower towerEngineLife)과 함께 쓴다(Symbol.for 열쇠 하나 → 어느 모듈이 불러도 같은 객체).
export const ENGINE_LIFE_KEY=Symbol.for('lifebrick.engineLife.v1'),ENGINE_LIFE_DAYS=16;
export function engineLife(life,today){
  if(!life||typeof life!=='object')return life??null;
  const memo=globalThis[ENGINE_LIFE_KEY]??=new WeakMap();
  let m=memo.get(life);if(!m)memo.set(life,m={track:lifeTrack(life),days:new Map()});
  if(m.days.has(today))return m.days.get(today);
  const data=lifeDefs(life).exams,out=engineExams(data,m.track,today),r=out===data?life:{...life,exams:{...(life.exams??{}),data:out}};
  if(m.days.size>=ENGINE_LIFE_DAYS)m.days.delete(m.days.keys().next().value);
  m.days.set(today,r);return r;
}
// 메인 목표(D-day): 수능 = 지금 csatTarget 규칙(e-csat → 이름 '수능' → 가장 늦은 날짜), 편입 = t-written → 가장 늦은 t- 보스. track을 안 주면 일정 묶음에서 읽는다(examTrackOf).
export function mainTarget(exams,track=examTrackOf(exams)){
  const items=[...(planExams(exams,track)?.items??[])].sort(byDate);
  if(track==='XFER')return items.find(x=>x.id===XFER_MAIN_ID)??items.filter(x=>isBossExam(x.id)).at(-1)??null;
  return items.find(x=>x.id==='e-csat')??items.find(x=>x.name==='수능')??items[items.length-1]??null;
}
// 화면 이름: 수능(이름이 정확히 '수능') = "시행 연도 + 1 수능", 편입 필기(t-written, 이름이 기본값 '편입 필기') = "필기 날짜의 해 편입"(2028-01-10 → "2028 편입", 그 해 = 학년도). 고친 이름은 그대로.
export const XFER_MAIN_NAME='편입 필기';
export function mainName(x){
  const n=String(x?.name??''),ok=typeof x?.date==='string'&&dateKeyOK(x.date);
  if(n.trim()==='수능'&&ok)return (Number(x.date.slice(0,4))+1)+' 수능';
  if(x?.id===XFER_MAIN_ID&&n.trim()===XFER_MAIN_NAME&&ok)return Number(x.date.slice(0,4))+' 편입';
  return n;
}

// ---------- 시즌 ----------
const mondayOf=date=>shiftDay(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
// 편입 시즌 번호(0~4 = XFER_PHASES, 5 = 발표 기다리는 중). 경계 항목이 없으면 그 시즌을 건너뛴다. week = true면 주(월요일) 단위: 경계 날이 든 주까지 앞 시즌.
export function phaseOf(exams,date,week=false){
  const items=exams?.items??[],at=id=>items.find(x=>x.id===id&&dateKeyOK(x.date))?.date??null;
  for(let i=0;i<XFER_BOUNDS.length;i++){
    const [id,off]=XFER_BOUNDS[i],d=at(id);if(!d)continue;
    const b=shiftDay(d,off);
    if(week?date<=mondayOf(b):date<=b)return i;
  }
  return XFER_PHASES.length;
}
export const XFER_PHASE_NAMES=Object.freeze([...XFER_PHASES,XFER_AFTER_PHASE]);
// 새 시즌이 시작하는 날(경계 다음 날) 목록, 날짜 순. 막대 그림(수능까지 보기)의 자르는 자리.
export function phaseStarts(exams){
  const items=exams?.items??[],out=new Set();
  for(const [id,off] of XFER_BOUNDS){const d=items.find(x=>x.id===id&&dateKeyOK(x.date))?.date;if(d)out.add(shiftDay(d,off+1));}
  return [...out].sort();
}

// ---------- 연간 계획표 이름표 (행 id 그대로) ----------
export function yearRowLabels(track){
  return track==='XFER'?{text:YEAR_ROW_TEXT_XFER,subject:YEAR_ROW_SUBJECT_XFER}:{text:YEAR_ROW_TEXT,subject:YEAR_ROW_SUBJECT};
}

// ---------- 공인영어 점수 (EXAM_RESULT 기존 칸, 결정 4: 점수 = std×5 + raw) ----------
// raw 0~100·std 0~200 정수 칸에 0~1000점을 손실 없이 담는다(TOEIC 990 → std 198 raw 0 · TEPS 559 → 111·4 · iBT 117 → 23·2). 화면에는 늘 원래 점수만 보인다.
export const ENG_TESTS=Object.freeze({toeic:Object.freeze({name:'TOEIC',max:990}),teps:Object.freeze({name:'TEPS',max:600}),ibt:Object.freeze({name:'TOEFL iBT',max:120})});
export const ENG_SCORE_MAX=1000;
export const isEngRow=row=>Object.hasOwn(ENG_TESTS,String(row?.subjectId??''));
export function encodeEng(score){
  if(!Number.isInteger(score)||score<0||score>ENG_SCORE_MAX)return null;
  return {std:Math.floor(score/5),raw:score%5};
}
export function decodeEng(v){
  const std=v?.std,raw=v?.raw;
  return Number.isInteger(std)&&Number.isInteger(raw)&&std>=0&&std<=ENG_SCORE_MAX/5&&raw>=0&&raw<=4&&std*5+raw<=ENG_SCORE_MAX?std*5+raw:null;
}
// EXAM_RESULT scores 한 줄(검사기 모양 그대로: subjectId·raw·std·pct·grade). 시험 종류 밖이거나 점수가 범위 밖이면 null.
export function engRow(kind,score){
  const e=encodeEng(score);
  return Object.hasOwn(ENG_TESTS,kind)&&e&&score<=ENG_TESTS[kind].max?{subjectId:kind,raw:e.raw,std:e.std,pct:null,grade:null}:null;
}

// ---------- 길 바꾸기 쓰기 목록 (순수: 무엇을 쓸지만 돌려준다, 쓰기는 화면이 한 묶음으로) ----------
// defs = lifeDefs(life), stored = 금고에 이미 있는 SUBJECT_DEF id 목록. 금고에 과목이 하나라도 저장되면 기본값은 목록에서 빠지므로(effectiveList) 지금 보이는 기본 과목도 같이 쓴다.
// to = 'XFER'(V25C 새 구성): 영어·화학·유기·생물·국어 보임 + 편입 기본 숨김 5개 숨김 + 수능 전용 과목 숨김 + 없는 편입 일정 덧붙임(12개 한도를 넘으면 exams = null, code = 'EXAM_ITEM_LIMIT').
// to = 'CSAT': keep(기본 수능 전용 5개 전부) 보임 + 국어 보임(공용, 수능에서도 그대로) + 편입 과목 숨김. 일정은 그대로(지운 것 0). 이미 그 상태인 과목은 쓰지 않는다.
// 목록 자리(order)는 화면이 trackOrder로 다시 매긴다(collectRows: order = 목록 자리).
const xferDef=id=>XFER_SUBJECTS.find(x=>x.id===id)??null;
export function trackWrites(defs,to,{stored=null,keep=CSAT_ONLY_SUBJECTS}={}){
  const subjects=Array.isArray(defs?.subjects)?defs.subjects:[],have=new Set(stored??subjects.map(s=>s.id)),out=[];
  let order=Math.max(-1,...subjects.map(s=>Number.isInteger(s.order)?s.order:0));
  const put=(s,hidden)=>{if(s.hidden!==hidden||!have.has(s.id))out.push({...s,hidden});};
  if(to==='XFER'){
    for(const s of subjects)put(s,CSAT_ONLY_SUBJECTS.includes(s.id)?true:SHARED_SUBJECTS.includes(s.id)?false:xferDef(s.id)?xferDef(s.id).hidden:isXferSubject(s.id)?false:Boolean(s.hidden));
    for(const x of XFER_SUBJECTS)if(!subjects.some(s=>s.id===x.id)){order=Math.min(MAX_ORDER,order+1);out.push({...x,order});}
  }else{
    for(const s of subjects)put(s,CSAT_ONLY_SUBJECTS.includes(s.id)?!keep.includes(s.id):s.id==='kor'?false:isXferSubject(s.id)?true:Boolean(s.hidden));
  }
  let exams=null,code=null;
  if(to==='XFER'){
    const items=defs?.exams?.items??[],add=XFER_EXAMS.items.filter(x=>!items.some(y=>y.id===x.id));
    if(add.length&&items.length+add.length>MAX_EXAMS)code='EXAM_ITEM_LIMIT';
    else if(add.length)exams={items:[...items.map(x=>({...x})),...add.map(x=>({...x}))]};
  }
  return {subjects:out,exams,code};
}
// V25C 목록 자리(순수): 편입 = 보이는 기본 구성(영어·화학·유기·생물·국어) 먼저 그 순서, 나머지는 지금 순서 그대로 뒤에.
// 수능 = 기본 수능 과목 7개(국어~생물) 먼저 기본 순서, 나머지(편입 과목·직접 만든 과목)는 지금 순서 그대로 뒤에 → r93 금고를 편입으로 바꿨다 되돌리면 r94와 같은 자리.
export function trackOrder(list,to){
  const head=to==='XFER'?XFER_SHOWN:DEFAULT_SUBJECTS.map(s=>s.id),items=Array.isArray(list)?list:[];
  return [...head.map(id=>items.find(s=>s?.id===id)).filter(Boolean),...items.filter(s=>!head.includes(s?.id))];
}
// V25C 이미 편입인 금고(r94 기본 과목이 저장돼 있음) → 새 구성으로 맞추기(순수, 쓰기는 화면이 한 묶음으로 · 자동 쓰기 0).
// 판정 = r94 기본값과 같음(이름·색·숨김). 소유자가 이름·색·숨김을 고친 과목은 그대로 둔다(kept). 국어 = 기본 이름·색이고 숨김이면 켬. 유기가 없으면 더함.
// 돌려주는 값: {subjects: 맞춘 뒤 전체 목록(자리 = trackOrder), show/hide/add/rename/kept: 미리 보기 이름 목록, need: 바꿀 것이 있음}.
export function alignSubjects(defs){
  const list=(Array.isArray(defs?.subjects)?defs.subjects:[]).map(s=>({...s})),show=[],hide=[],add=[],rename=[],kept=[];
  const same=(s,d)=>s.name===d.name&&String(s.color).toUpperCase()===d.color&&Boolean(s.hidden)===d.hidden;
  for(const s of list){
    const old=XFER_SUBJECTS_R94[s.id],now=xferDef(s.id);
    if(old&&now){
      if(!same(s,old)){if(s.name!==now.name||Boolean(s.hidden)!==now.hidden||String(s.color).toUpperCase()!==now.color)kept.push(s.name);continue;}
      if(s.name!==now.name){rename.push([s.name,now.name]);s.name=now.name;}
      if(Boolean(s.hidden)!==now.hidden){(now.hidden?hide:show).push(s.name);s.hidden=now.hidden;}
    }else if(s.id==='kor'){
      const d=DEFAULT_SUBJECTS.find(x=>x.id==='kor');
      if(s.hidden&&s.name===d.name&&String(s.color).toUpperCase()===d.color){s.hidden=false;show.push(s.name);}
      else if(s.hidden)kept.push(s.name);
    }
  }
  for(const x of XFER_SUBJECTS)if(!list.some(s=>s.id===x.id)&&!x.hidden){list.push({...x});add.push(x.name);}
  return {subjects:trackOrder(list,'XFER'),show,hide,add,rename,kept,need:show.length+hide.length+add.length+rename.length>0};
}
// 이름 길이 확인용(검사기 MAX_NAME = 20자). 기본값 전부 이 한도 안이다(시험 B-T6).
export const namesFit=list=>list.every(x=>typeof x?.name==='string'&&[...x.name].length<=MAX_NAME&&x.name.trim().length>0);
// 화면 보조: 메인 목표까지 남은 날(지났으면 음수). 시험 B-T2.
export const mainDday=(exams,track,today)=>{const t=mainTarget(exams,track);return t&&dateKeyOK(t.date)&&dateKeyOK(today)?dDay(today,t.date):null;};
