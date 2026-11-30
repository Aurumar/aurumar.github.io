// V24D 지원 대학 보드(통제탑 지시서 V24D_UNI_BOARD · 설계 V24A DESIGN 3-2절 · 통제탑 결정 3). 계획 탭 '대학' 보기에 그린다(붙이는 줄은 V24C가 app.mjs에 단다).
// 이 파일 = ① 새 기록 종류 XFER_BOARD(검사기 · 문 · 투영 · 합치기 · 저장) ② 순수 readiness(학교 자료 × 내 값) ③ 보드 그리기(앱이 넘기는 포트 h = {el,add,button}로만).
// 자료(학교 · 요강)는 xfer-schools.mjs 한 파일(해마다 갈아 끼움). 필기 진도는 이미 동기화되는 공부 범위(STUDY_RANGE_DAY) 진도에서 읽는다(study-range-model 투영, 읽기만).
// 공인영어 점수는 이미 동기화되는 EXAM_RESULT에서 읽는다(결정 4: 점수 = std×5 + raw). 규칙은 V24B track-model decodeEng 하나를 쓴다(V24M에서 임시 사본을 합침).
// 소유자 값(학교 숨김 · 학교 메모 · 자격 체크 · 내 학점/평점/백분위 · 좌우명 고친 글) = XFER_BOARD 1장(entityId 'main'). 연간 계획표 PLAN_YEAR와 같은 방식이다:
//  · 옛 앱(r93 이하)은 이 종류를 모른다 → 받으면 INVALID_ENTITY_ID로 "업데이트 필요 · 기록 보존". 그래서 쓰기는 보드 동기화 문(lb.xferboard.door)이 열려야만 한다.
//  · 문 = 이 기기 저장소가 켜짐 또는 금고에 이미 XFER_BOARD가 있음(다른 기기가 켰다는 뜻 → 받는 순간 자동으로 열림). 기본 닫힘.
//  · 문이 닫혀 있으면 금고 쓰기 0, 값은 이 기기 저장(localStorage lb.uni.board.v1 한 키)에만 둔다. 문을 연 뒤 첫 저장이 그 값을 금고로 옮긴다(그 뒤 이 기기 키는 지운다).
//  · 이력 제목 = "지원 대학 보드 · 숨김 n · 메모 m"(학교 이름 · 메모 글 · 학점 · 평점 0). 비서 내보내기(LIFE_STATE)에는 넣지 않는다(state-export가 이 파일을 불러오지 않음).
// 화면 코드는 document · localStorage · 시계를 직접 읽지 않는다(저장소는 부른 쪽이 넘긴 storage 포트만). innerHTML · 인라인 style 0.
import {XFER_DATA,PREREQ_TEXT} from './xfer-schools.mjs';
import {projectRange,subjectRows} from './study-range-model.mjs';
import {decodeEng as decodeEngRow} from './track-model.mjs';

function requireValue(ok,code){if(!ok)throw Object.assign(new Error(code),{code});}
const err=code=>Object.assign(new Error(code),{code});

// ======================================================================
// 1. 기록 종류 XFER_BOARD
// ======================================================================
export const XFER_TYPES=Object.freeze(['XFER_BOARD']);
export const XFER_LIMITS=Object.freeze({XFER_BOARD:1});
export const XFER_ID='main';
export const BOARD_KEYS=Object.freeze(['hidden','notes','checks','mine','motto']);
export const MINE_KEYS=Object.freeze(['credits','gpa','gpaOf','pctile']);
export const GPA_SCALES=Object.freeze([450,430,400]);
export const MAX_HIDDEN=40,MAX_NOTES=40,MAX_CHECKS=40,NOTE_MAX=120,NOTE_LINES=4,MOTTO_MAX=30,CREDITS_MAX=250;
export const BOARD_MAX_BYTES=16*1024;
const KEY_RE=/^[a-z][a-z0-9-]{0,23}$/;
const BAD_CHARS=/[\p{Cc}؜‎‏‪-‮⁦-⁩]/u,LONG_DIGITS=/\d{10,}/;   // 줄바꿈 말고 제어 · 양방향 문자 거절(연간 계획표와 같은 규칙)
export const boardKeyOK=v=>typeof v==='string'&&KEY_RE.test(v);
const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
const nullInt=(v,lo,hi)=>v===null||int(v,lo,hi);
function shape(v,keys,code){
  requireValue(v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype,code);
  const k=Object.keys(v);requireValue(k.length===keys.length&&keys.every(x=>k.includes(x)),code);
}
const strictAsc=list=>list.every((x,i)=>i===0||list[i-1]<x);
export function validateNoteText(v){
  requireValue(typeof v==='string'&&v.isWellFormed()&&[...v].length<=NOTE_MAX&&!BAD_CHARS.test(v.replace(/\n/g,''))&&v.trim().length>0&&v===v.trim(),'INVALID_XFER_NOTE');
  requireValue(v.split('\n').length<=NOTE_LINES,'XFER_NOTE_LINES');
  requireValue(!LONG_DIGITS.test(v),'XFER_NOTE_DIGITS');
}
export function validateMottoLine(v){
  requireValue(typeof v==='string'&&v.isWellFormed()&&[...v].length>=1&&[...v].length<=MOTTO_MAX&&!BAD_CHARS.test(v)&&!v.includes('\n')&&v.trim().length>0&&v===v.trim(),'INVALID_XFER_MOTTO');
  requireValue(!LONG_DIGITS.test(v),'XFER_MOTTO_DIGITS');
}
export const boardBytes=d=>new TextEncoder().encode(JSON.stringify(d)).length;
// 검사기: 칸 이름 고정(새 칸 0) · 목록은 늘 정렬(같은 값 = 같은 바이트) · 학교 id는 모양만 본다(자료 파일이 해마다 바뀌어도 옛 id 값이 거절되지 않게).
export function validateBoard(id,d){
  requireValue(id===XFER_ID,'INVALID_ENTITY_ID');
  shape(d,BOARD_KEYS,'INVALID_XFER_BOARD');
  requireValue(Array.isArray(d.hidden)&&d.hidden.length<=MAX_HIDDEN&&d.hidden.every(boardKeyOK)&&strictAsc(d.hidden),'INVALID_XFER_HIDDEN');
  requireValue(Array.isArray(d.checks)&&d.checks.length<=MAX_CHECKS&&d.checks.every(boardKeyOK)&&strictAsc(d.checks),'INVALID_XFER_CHECKS');
  requireValue(Array.isArray(d.notes)&&d.notes.length<=MAX_NOTES,'INVALID_XFER_NOTES');
  for(const n of d.notes){shape(n,['school','text'],'INVALID_XFER_NOTES');requireValue(boardKeyOK(n.school),'INVALID_XFER_NOTES');validateNoteText(n.text);}
  requireValue(strictAsc(d.notes.map(n=>n.school)),'INVALID_XFER_NOTES');
  shape(d.mine,MINE_KEYS,'INVALID_XFER_MINE');
  const m=d.mine;
  requireValue(nullInt(m.credits,0,CREDITS_MAX)&&nullInt(m.pctile,0,100),'INVALID_XFER_MINE');
  requireValue(m.gpa===null?m.gpaOf===null:GPA_SCALES.includes(m.gpaOf)&&int(m.gpa,0,m.gpaOf),'INVALID_XFER_MINE');
  requireValue(d.motto===null||Array.isArray(d.motto)&&d.motto.length===2,'INVALID_XFER_MOTTO');
  if(d.motto)for(const l of d.motto)validateMottoLine(l);
  requireValue(boardBytes(d)<=BOARD_MAX_BYTES,'XFER_BOARD_TOO_LARGE');
}
export function validateXferData(type,id,d){
  requireValue(XFER_TYPES.includes(type),'INVALID_ENTITY_ID');
  validateBoard(id,d);
}
// 확정 시점 검사: 종류별 개수 한도만(1장).
export function xferTransition(v,old,ctx){
  if(!old)requireValue([...ctx.entities.values()].filter(x=>x.entityType===v.entityType).length<XFER_LIMITS[v.entityType],'APP_ENTITY_LIMIT');
}
// 이력 제목: 개수만(학교 이름 · 메모 글 · 학점 · 평점 · 좌우명 글 0).
export function xferTitle(v){
  const d=v?.data,n=k=>Array.isArray(d?.[k])?d[k].length:0;
  return '지원 대학 보드 · 숨김 '+n('hidden')+' · 메모 '+n('notes');
}
export const EMPTY_MINE=Object.freeze({credits:null,gpa:null,gpaOf:null,pctile:null});
export const emptyBoard=()=>({hidden:[],notes:[],checks:[],mine:{...EMPTY_MINE},motto:null});
export const EMPTY_XFER_VIEW=Object.freeze({exists:false,data:null,heads:[],updatedAt:null});
// 금고 뷰: XFER_BOARD 1장(main). 없으면 exists:false.
export function xferRawView(entities){
  const e=(entities??[]).find(x=>x?.entityType==='XFER_BOARD'&&x.entityId===XFER_ID);
  return e?{exists:true,data:e.data??null,heads:e.heads??[],updatedAt:e.updatedAt??null}:{...EMPTY_XFER_VIEW};
}
const cloneBoard=d=>({hidden:[...(d?.hidden??[])],notes:(d?.notes??[]).map(n=>({...n})),checks:[...(d?.checks??[])],mine:{...EMPTY_MINE,...(d?.mine??{})},motto:d?.motto?[...d.motto]:null});
const okBoard=d=>{try{validateBoard(XFER_ID,d);return true;}catch{return false;}};

// ---- 쓰기 문 (연간 계획표 문 lb.yearplan.door와 같은 방식, 다른 문들과 따로) ----
export const XFER_DOOR_KEY='lb.xferboard.door';
export const XFER_LOCAL_KEY='lb.uni.board.v1';
let memoryDoor=false,memoryLocal=null;
export function xferDoorOn(storage){try{const v=storage?.getItem(XFER_DOOR_KEY);return v===null||v===undefined?memoryDoor:v==='1';}catch{return memoryDoor;}}
export function openXferDoor(storage){try{storage.setItem(XFER_DOOR_KEY,'1');}catch{memoryDoor=true;}return xferDoorOn(storage);}
export const xferInVault=raw=>raw?.exists===true;
export function xferDoorState({board=null,storage=null}={}){
  const device=xferDoorOn(storage),vault=xferInVault(board);
  return {open:device||vault,device,vault};
}
// ---- 이 기기 저장(문이 닫혀 있을 때) ----
export function readLocalBoard(storage){
  let s=null;try{s=storage?.getItem(XFER_LOCAL_KEY)??null;}catch{s=null;}
  if(s===null||s===undefined)return memoryLocal?cloneBoard(memoryLocal):null;
  try{const d=JSON.parse(s);return okBoard(d)?cloneBoard(d):null;}catch{return null;}
}
export function writeLocalBoard(storage,d){validateBoard(XFER_ID,d);const s=JSON.stringify(d);try{storage.setItem(XFER_LOCAL_KEY,s);memoryLocal=null;}catch{memoryLocal=cloneBoard(d);}return true;}
export function clearLocalBoard(storage){memoryLocal=null;try{storage?.removeItem?.(XFER_LOCAL_KEY);}catch{}}
// 지금 보이는 소유자 값: 금고 값(있으면) → 이 기기 값 → 빈 값. where = VAULT · DEVICE · NONE.
export function boardState({board=null,storage=null}={}){
  const door=xferDoorState({board,storage});
  if(xferInVault(board)&&okBoard(board.data))return {values:cloneBoard(board.data),where:'VAULT',heads:[...(board.heads??[])],base:cloneBoard(board.data),door};
  const local=readLocalBoard(storage);
  if(local)return {values:local,where:'DEVICE',heads:[],base:null,door};
  return {values:emptyBoard(),where:'NONE',heads:[],base:null,door};
}

// ---- 값 고치기(새 값을 돌려준다, 입력은 바꾸지 않는다) ----
const sortedSet=list=>[...new Set(list)].sort();
export function setHidden(d,school,on){const v=cloneBoard(d);v.hidden=sortedSet(on?[...v.hidden,school]:v.hidden.filter(x=>x!==school));return v;}
export function setCheck(d,key,on){const v=cloneBoard(d);v.checks=sortedSet(on?[...v.checks,key]:v.checks.filter(x=>x!==key));return v;}
export function cleanNote(s){return String(s??'').replace(/\r\n?/g,'\n').split('\n').map(l=>l.replace(/\s+$/u,'')).join('\n').trim();}
export function setNote(d,school,text){const v=cloneBoard(d),t=cleanNote(text);v.notes=v.notes.filter(n=>n.school!==school);if(t)v.notes.push({school,text:t});v.notes.sort((a,b)=>a.school<b.school?-1:a.school>b.school?1:0);return v;}
export const noteOf=(d,school)=>(d?.notes??[]).find(n=>n.school===school)?.text??'';
export function setMine(d,mine){const v=cloneBoard(d);v.mine={...v.mine,...mine};return v;}
// 좌우명(결정 2 기본 두 줄). 고친 글이 없으면(null) 기본값. 둘 다 기본값과 같으면 null로 저장(기본값이 바뀌면 따라감).
export const MOTTO_DEFAULT=Object.freeze(['개가 짖어도 기차는 간다.','의사, 나라고 못 될 것 있나?']);
export const mottoOf=d=>d?.motto&&d.motto.length===2?[...d.motto]:[...MOTTO_DEFAULT];
export function setMotto(d,lines){
  const v=cloneBoard(d);
  if(lines===null){v.motto=null;return v;}
  const l=(lines??[]).map(x=>String(x??'').replace(/\s+/gu,' ').trim());
  v.motto=l.length===2&&l[0]===MOTTO_DEFAULT[0]&&l[1]===MOTTO_DEFAULT[1]?null:l;
  return v;
}
// 평점 입력 '3.62' + 만점 450 → 362 (소수 둘째 자리까지, 넘거나 모양이 틀리면 null)
export function parseGpa(text,of){
  const s=String(text??'').trim();if(!s)return null;
  if(!/^\d(\.\d{1,2})?$/.test(s)||!GPA_SCALES.includes(of))return undefined;
  const v=Math.round(Number(s)*100);return v<=of?v:undefined;
}
export const gpaText=(v,of)=>v===null||v===undefined?'?':(v/100).toFixed(2).replace(/0$/,'').replace(/\.$/,'')+'/'+(of/100).toFixed(1);
export const boardStable=d=>JSON.stringify(cloneBoard(d));

// ---- 합치기(두 기기가 같은 보드를 고침, 연간 계획표 rebase와 같은 3자 비교) ----
// 칸 단위 = 숨김 학교 1개 · 체크 1개 · 학교 메모 1개 · 학점 · 평점(만점과 함께) · 백분위 · 좌우명(두 줄 함께).
// 내가 안 고친 칸 = 금고 값 · 금고가 안 바뀐 칸 = 내 값 · 둘 다 다르게 고침 = 내 값(conflicts에 셈, 상대 값은 이력에 남음).
const flat=d=>{const m=new Map();if(!d)return m;
  for(const x of d.hidden??[])m.set('h:'+x,'1');for(const x of d.checks??[])m.set('c:'+x,'1');for(const n of d.notes??[])m.set('n:'+n.school,n.text);
  const mi={...EMPTY_MINE,...(d.mine??{})};if(mi.credits!==null)m.set('m:credits',String(mi.credits));if(mi.gpa!==null)m.set('m:gpa',mi.gpa+'/'+mi.gpaOf);if(mi.pctile!==null)m.set('m:pctile',String(mi.pctile));
  if(d.motto)m.set('o',JSON.stringify(d.motto));return m;};
const unflat=m=>{const d=emptyBoard();
  for(const [k,v] of m){const [t,...r]=k.split(':'),key=r.join(':');
    if(t==='h')d.hidden.push(key);else if(t==='c')d.checks.push(key);else if(t==='n')d.notes.push({school:key,text:v});
    else if(k==='m:credits')d.mine.credits=Number(v);else if(k==='m:pctile')d.mine.pctile=Number(v);else if(k==='m:gpa'){const [g,o]=v.split('/').map(Number);d.mine.gpa=g;d.mine.gpaOf=o;}
    else if(k==='o')d.motto=JSON.parse(v);}
  d.hidden.sort();d.checks.sort();d.notes.sort((a,b)=>a.school<b.school?-1:a.school>b.school?1:0);return d;};
export function rebaseBoard({base=null,mine,latest=null}){
  if(latest&&boardStable(latest)===boardStable(mine))return {status:'ALREADY_APPLIED',data:cloneBoard(latest),conflicts:0};
  const B=flat(base),M=flat(mine),L=flat(latest),out=new Map();let conflicts=0;
  for(const k of new Set([...B.keys(),...M.keys(),...L.keys()])){
    const b=B.get(k)??null,m=M.get(k)??null,l=L.get(k)??null;let v;
    if(m===b)v=l;else if(l===b||l===m)v=m;else{v=m;conflicts++;}
    if(v!==null)out.set(k,v);
  }
  const data=unflat(out);
  try{validateBoard(XFER_ID,data);}catch(e){return {status:'REJECTED',code:e?.code??'INVALID_XFER_BOARD',conflicts};}
  return {status:'MERGED',data,conflicts};
}

// ---- 저장 ----
// ports = {doorOpen(), write(type,id,data,heads), storage, reload()?, latest()?: 다시 읽은 금고의 XFER_BOARD({data,heads} 또는 null)}.
// 문 닫힘 = 금고 쓰기 0 · 이 기기 저장만(where DEVICE). 문 열림 = 보드 1장 = 연산 1(where VAULT), STALE_HEADS면 다시 읽어 칸마다 합친 뒤 최대 3번. 금고에 쓰면 이 기기 키는 지운다.
export const XFER_SAVE_TRIES=3;
export async function saveBoard(ports,{next,heads=[],base=null}){
  validateBoard(XFER_ID,next);   // 받은 값 그대로 검사(모르는 칸이 섞이면 거절)
  let data=cloneBoard(next),h=[...heads],b=base;
  if(!ports.doorOpen()){writeLocalBoard(ports.storage,data);return {where:'DEVICE',data,merged:false};}
  for(let attempt=1;;attempt++){
    try{const r=await ports.write('XFER_BOARD',XFER_ID,data,h);clearLocalBoard(ports.storage);return {where:'VAULT',result:r,data,merged:attempt>1};}
    catch(e){
      if(e?.code!=='STALE_HEADS'||attempt>=XFER_SAVE_TRIES||typeof ports.reload!=='function'||typeof ports.latest!=='function')throw e;
      await ports.reload();
      const row=ports.latest(),latest=row?.data??null;
      const rb=rebaseBoard({base:b,mine:data,latest});
      if(rb.status==='REJECTED')throw err(rb.code);
      if(rb.status==='ALREADY_APPLIED'){clearLocalBoard(ports.storage);return {where:'VAULT',result:{status:'ALREADY_APPLIED'},data:rb.data,merged:true};}
      data=rb.data;h=row?[...(row.heads??[])]:[];b=latest;
    }
  }
}

// ======================================================================
// 2. 내 값 읽기(이미 동기화되는 기록에서, 저장 0)
// ======================================================================
// 공인영어 = EXAM_RESULT scores의 한 줄 {subjectId:'toeic'|'teps'|'ibt', std, raw}. 점수 = std×5 + raw (결정 4). 규칙은 track-model decodeEng 하나(V24M 합침, 임시 사본 지움).
export const ENG_TESTS=Object.freeze({toeic:'TOEIC',teps:'TEPS',ibt:'IBT'});
export const ENG_TEXT=Object.freeze({TOEIC:'TOEIC',TEPS:'TEPS',IBT:'TOEFL iBT'});
export const decodeEng=(std,raw)=>decodeEngRow({std,raw});
// 시험마다 가장 늦은 응시일 점수 하나. results = lifeRawView().results(응시일 늦은 순) 또는 같은 모양 배열.
export function engFromResults(results){
  const out={};
  const rows=[...(results??[])].filter(r=>r?.data&&Array.isArray(r.data.scores)).sort((a,b)=>a.data.takenOn<b.data.takenOn?1:a.data.takenOn>b.data.takenOn?-1:0);
  for(const r of rows)for(const s of r.data.scores){
    const t=ENG_TESTS[s?.subjectId];if(!t||out[t])continue;
    const v=decodeEng(s.std,s.raw);if(v!==null)out[t]={score:v,takenOn:r.data.takenOn};
  }
  return out;
}
// 필기 진도 = 공부 범위 과목별 진도 %(단원 진도 평균, study-range-model subjectRows). {과목 id: %}.
export function progressFrom(range){
  const out={};
  try{for(const r of subjectRows(projectRange(range?.days??[])))out[r.subjectId]=r.pct;}catch{}
  return out;
}
// whole(앱 금고 뷰) + 소유자 값 → readiness 입력.
export function mineFrom({whole=null,values=null}={}){
  const v=values??emptyBoard();
  return {...EMPTY_MINE,...v.mine,checks:[...(v.checks??[])],eng:engFromResults(whole?.life?.results),progress:progressFrom(whole?.range)};
}

// ======================================================================
// 3. readiness(학교 자료 × 내 값) — 순수 함수
// ======================================================================
// 알약 = {key, tone, text}. tone: ok(충족) · bad(안 됨) · warn(확인 필요 · 모자람) · info(참고) · unknown(값 없음).
// 미정 학교(tbd) = "요강 나오면 확인" 하나만.
export const SUBJECT_TEXT=Object.freeze({bio:'생물','x-chem':'화학','x-bioc':'생화학','x-math':'수학','x-eng':'편입영어','x-toeic':'공인영어'});
const pill=(key,tone,text,detail=[])=>({key,tone,text,detail});
function eligPill(school,mine,common){
  const e=school.elig??{},items=[];
  // 학점: 학교별 최저(60·65·70·80)는 요강마다 달라 공통 틀만 본다 → 공통 최저 미만이면 ✕, 그 위는 ✓(요강 확인 글은 늘 함께)
  if(mine.credits===null||mine.credits===undefined)items.push({label:'학점',st:'?'});
  else items.push({label:'학점',st:mine.credits>=(e.creditsMin??common?.creditsMin??0)?'ok':'bad'});
  if(e.gpaMin){
    if(mine.gpa===null||mine.gpa===undefined||!mine.gpaOf)items.push({label:'평점',st:'?'});
    else items.push({label:'평점',st:mine.gpa*e.gpaMin.of>=e.gpaMin.v*mine.gpaOf?'ok':'bad'});
  }
  if(Number.isInteger(e.pctileMin)){
    if(mine.pctile===null||mine.pctile===undefined)items.push({label:'백분위',st:'?'});
    else items.push({label:'백분위',st:mine.pctile>=e.pctileMin?'ok':'bad'});
  }
  if((e.prereq??[]).length){
    const checks=new Set(mine.checks??[]);
    items.push({label:'선수과목',st:e.prereq.every(g=>g.some(k=>checks.has(k)))?'ok':'?'});
  }
  const bad=items.filter(i=>i.st==='bad'),unk=items.filter(i=>i.st==='?');
  const detail=items.map(i=>i.label+(i.st==='ok'?' ✓':i.st==='bad'?' ✕':' ?'));
  if(bad.length)return pill('elig','bad','자격 ✕ '+bad.map(i=>i.label).join('·'),detail);
  if(unk.length)return pill('elig','warn',detail.join(' · '),detail);
  return pill('elig','ok','자격 ✓',detail);
}
function engPills(school,mine){
  const g=school.eng??{mode:'TBD'};
  if(g.mode==='WRITTEN')return [pill('eng','info','영어 = 필기로 평가')];
  if(g.mode!=='SCORE')return [pill('eng','unknown','영어 요강 확인')];
  const have=Object.keys(mine.eng??{});
  if(!have.length)return [pill('eng','unknown','영어 점수 없음')];
  const usable=(g.tests??[]).filter(t=>mine.eng[t]);
  if(!usable.length){
    const names=have.map(t=>ENG_TEXT[t]??t).join('·');
    return g.testsAll?[pill('eng','bad',names+' 불가')]:[pill('eng','warn',names+' 인정 요강 확인')];
  }
  // 인정 시험이 둘 이상이면 하한을 넘는 쪽 → 만점 구간에 가까운 쪽 순으로 고른다
  const rank=t=>{const s=mine.eng[t].score,f=g.floor?.[t],top=g.top?.[t];return [f!==undefined&&s<f?1:0,top!==undefined?top-s:0];};
  const t=[...usable].sort((a,b)=>{const ra=rank(a),rb=rank(b);return ra[0]-rb[0]||ra[1]-rb[1];})[0];
  const s=mine.eng[t].score,f=g.floor?.[t],top=g.top?.[t],out=[];
  if(f!==undefined)out.push(s<f?pill('eng','bad','영어 하한 미만 · '+ENG_TEXT[t]+' '+f):pill('eng','ok','영어 하한 통과'));
  else out.push(pill('eng','info',ENG_TEXT[t]+' 인정'));
  if(top!==undefined)out.push(s>=top?pill('engTop','ok','만점 구간'):pill('engTop','warn','만점 구간 −'+(top-s)));
  return out;
}
function writtenPill(school,mine,names){
  const subs=(school.writtenSubjects??[]).filter(id=>Number.isInteger(mine.progress?.[id]));
  if(!subs.length)return null;
  return pill('written','info',subs.map(id=>(names?.[id]??SUBJECT_TEXT[id]??id)+' '+mine.progress[id]+'%').join(' · '));
}
export function readiness(school,mine,{names=null,common=XFER_DATA.common}={}){
  const m={...EMPTY_MINE,checks:[],eng:{},progress:{},...(mine??{})};
  if(school?.tbd)return {tbd:true,pills:[pill('tbd','unknown','요강 나오면 확인')]};
  return {tbd:false,pills:[eligPill(school,m,common),...engPills(school,m),writtenPill(school,m,names)].filter(Boolean)};
}

// ======================================================================
// 4. 자료 파일 모양 검사(xfer-schools.mjs를 해마다 갈아 끼울 때 시험이 이걸로 본다)
// ======================================================================
const DATE_RE=/^\d{4}-\d{2}-\d{2}$/;
const ENG_MODES=['SCORE','WRITTEN','TBD'],ENG_CODES=['TOEIC','TEPS','IBT'];
const text=v=>typeof v==='string'&&v.trim().length>0&&v===v.trim()&&!BAD_CHARS.test(v);
export function validateSchoolData(data){
  requireValue(data&&data.version===1,'SCHOOL_DATA_VERSION');
  requireValue(typeof data.asOf==='string'&&DATE_RE.test(data.asOf)&&Number.isFinite(Date.parse(data.asOf+'T12:00:00Z'))&&new Date(data.asOf+'T12:00:00Z').toISOString().slice(0,10)===data.asOf,'SCHOOL_DATA_ASOF');
  requireValue(text(data.basis)&&text(data.source)&&text(data.canonical),'SCHOOL_DATA_SOURCE');
  const c=data.common;requireValue(c&&text(c.qualify)&&int(c.creditsMin,0,CREDITS_MAX)&&int(c.creditsMax,c.creditsMin,CREDITS_MAX)&&Array.isArray(c.schedule)&&c.schedule.length>0&&c.schedule.every(s=>text(s.key)&&text(s.label)&&text(s.when)),'SCHOOL_DATA_COMMON');
  requireValue(Array.isArray(data.schools)&&data.schools.length>0&&data.schools.length<=MAX_HIDDEN,'SCHOOL_DATA_LIST');
  const seen=new Set();
  for(const s of data.schools){
    requireValue(boardKeyOK(s.id)&&!seen.has(s.id),'SCHOOL_DATA_ID');seen.add(s.id);
    requireValue(text(s.name)&&text(s.region)&&text(s.seatsText)&&typeof s.tbd==='boolean'&&text(s.method)&&text(s.writtenText),'SCHOOL_DATA_TEXT:'+s.id);
    requireValue(s.seats===null||int(s.seats,0,999),'SCHOOL_DATA_SEATS:'+s.id);
    requireValue(Array.isArray(s.writtenSubjects)&&s.writtenSubjects.every(x=>Object.hasOwn(SUBJECT_TEXT,x)),'SCHOOL_DATA_SUBJECT:'+s.id);
    const g=s.eng;requireValue(g&&ENG_MODES.includes(g.mode)&&Array.isArray(g.tests)&&g.tests.every(t=>ENG_CODES.includes(t))&&typeof g.testsAll==='boolean'&&text(g.text),'SCHOOL_DATA_ENG:'+s.id);
    for(const k of ['floor','top'])requireValue(g[k]&&Object.entries(g[k]).every(([t,v])=>g.tests.includes(t)&&int(v,1,1000)),'SCHOOL_DATA_ENG:'+s.id);
    requireValue(g.mode==='SCORE'?g.tests.length>0:g.tests.length===0,'SCHOOL_DATA_ENG:'+s.id);
    const e=s.elig;requireValue(e&&(e.gpaMin===null||GPA_SCALES.includes(e.gpaMin.of)&&int(e.gpaMin.v,0,e.gpaMin.of))&&(e.pctileMin===null||int(e.pctileMin,0,100)),'SCHOOL_DATA_ELIG:'+s.id);
    requireValue(Array.isArray(e.prereq)&&e.prereq.every(gr=>Array.isArray(gr)&&gr.length>0&&gr.every(k=>Object.hasOwn(PREREQ_TEXT,k))),'SCHOOL_DATA_PREREQ:'+s.id);
    if(s.tbd)requireValue(s.method==='미정','SCHOOL_DATA_TBD:'+s.id);
  }
  return true;
}

// ======================================================================
// 5. 보드 그리기 (포트로만)
// ======================================================================
export const UNI_TEXT=Object.freeze({
  title:'지원 대학 보드 · 의대 편입',
  mustCheck:'요강 확인 필요',
  canonicalLead:'정본은 ',
  mineTitle:'내 값',
  editMine:'내 값 고치기',
  source:'자료 · 일정 보기',
  edit:'고치기',
  hide:'이 학교 숨기기',unhide:'다시 보이기',
  showHidden:n=>'숨긴 학교 '+n+'곳 보기',hideHidden:'숨긴 학교 접기',
  noteLabel:'메모',noteHint:NOTE_MAX+'자 · '+NOTE_LINES+'줄까지 · 이 보드에만 보여요',
  save:'저장',
  engNone:'없음 · 시험 결과에 넣으면 보여요',
  progressNone:'공부 범위 진도 없음',
  syncOn:'4기기 동기화 중',
  syncOff:'이 기기에만 저장 중',
  syncGo:'동기화 켜기',
  syncAsk:'PC · 노트북 · Fold · iPad 4기기 모두 r94 이상인가요? 켜면 이 기기부터 보드 값을 금고에 써요(이 기기에 둔 값도 함께 옮겨요).',
  syncYes:'네, 켜기',
  syncWhy:'켜기 전에는 금고에 쓰지 않아요(옛 앱 기기 보호). 다른 기기에서 켜고 적으면 그 기록을 받는 순간 이 기기도 자동으로 열려요.',
  savedVault:'보드 값을 저장했어요',savedDevice:'이 기기에 저장했어요 · 동기화를 켜면 다른 기기에도 보여요',merged:'다른 기기 수정과 합쳐 저장했어요',
  same:'이미 같은 내용이에요',
});
const ERROR_TEXT={
  INVALID_XFER_NOTE:'메모는 '+NOTE_MAX+'자까지, 줄바꿈 말고 다른 제어 문자 없이 적어 주세요',
  XFER_NOTE_LINES:'메모는 '+NOTE_LINES+'줄까지 적을 수 있어요',
  XFER_NOTE_DIGITS:'메모에 숫자 10자리 이상을 적을 수 없어요(번호 보호)',
  INVALID_XFER_MINE:'학점은 0~'+CREDITS_MAX+' 정수, 평점은 만점 이하(소수 둘째 자리까지), 백분위는 0~100 정수로 적어 주세요',
  INVALID_XFER_MOTTO:'좌우명은 줄마다 1~'+MOTTO_MAX+'자 한 줄로 적어 주세요',
  XFER_MOTTO_DIGITS:'좌우명에 숫자 10자리 이상을 적을 수 없어요',
  XFER_BOARD_TOO_LARGE:'보드 값이 너무 커요 · 메모를 줄여 주세요',
};
export const uniErrorText=code=>ERROR_TEXT[code]??(typeof code==='string'&&(code.startsWith('XFER_')||code.startsWith('INVALID_XFER'))?'보드 검사 실패 · '+code:null);
const navOnly=b=>{b.dataset.navOnly='1';return b;};
const tag=(h,p)=>{const n=h.el('span',p.text,'ub-tag');n.setAttribute('data-tone',p.tone);return n;};
// V24E_FIRST_SCREEN 깜짝 2: 관문 카드 뒤집기(설계 V24A DESIGN 5-2 2, 엔진 0 · 쓰기 0). readiness() 전후 비교만: 앱이 넘긴 seen(메모리 Map, 학교 id|알약 key → 글·색)에
// 지난번 값이 있고 달라졌으면(예: 공인영어 결과 저장 뒤 "영어 하한 통과") 그 알약에 한 번 뒤집기(CSS 0.45초, 움직임 줄이기면 글만). 처음 본 값은 적기만. seen이 없으면(시험·옛 경로) 그대로.
export function flipChanged(seen,id,p){
  if(!(seen instanceof Map)||!p)return false;
  const k=id+'|'+p.key,v=p.tone+'|'+p.text,was=seen.get(k);seen.set(k,v);
  return was!==undefined&&was!==v;
}
const flipMark=(n,seen,id,p)=>{if(flipChanged(seen,id,p)){n.classList.add('ub-flip');n.dataset.flip='1';}return n;};
const progressLine=(mine,names)=>{const e=Object.entries(mine.progress??{}).filter(([id])=>Object.hasOwn(SUBJECT_TEXT,id)||names?.[id]);return e.length?e.slice(0,4).map(([id,p])=>(names?.[id]??SUBJECT_TEXT[id]??id)+' '+p+'%').join(' · '):null;};
const engLine=mine=>{const e=Object.entries(mine.eng??{});return e.length?e.map(([t,x])=>ENG_TEXT[t]+' '+x.score).join(' · '):null;};

// 보드 진입 함수. root = 그릴 자리(안을 바꿔 끼움), ctx = {
//   h:{el,add,button}, whole: 앱 금고 뷰 또는 그것을 돌려주는 함수(life.results · range · xferBoard를 읽음), storage: 이 기기 저장소 포트(localStorage),
//   wide: 넓은 폭(≥1001px)이면 표 · 아니면 카드, data?: 자료(기본 xfer-schools XFER_DATA), names?: {과목 id: 소유자 과목 이름},
//   act: {write(type,id,data,heads) → Promise(금고 쓰기 1번), reload?() → Promise(금고 다시 읽기), sheet(title,node) → 대화상자({close}), status?(글), rerender?()},
//   schedule?: V25D 편입 일정 포트(xfer-schedule.mjs를 앱이 이어 줌, 없으면 일정 줄 0) = {next(학교 id) → 노드|null(학교 줄 "다음 일정 D-n"), table(학교 id) → 노드(학교 시트 일정표), switchNode?() → 스위치 단추, takeFocus?() → 학교 id|null(달력 줄을 눌러 온 학교 = 그 시트를 바로 엶)} }
// 돌려주는 값 = 그린 노드(section). 쓰기는 act.write 1곳뿐(문이 닫히면 0, 이 기기 저장만).
export function renderUniBoard(root,ctx){
  const {h,act={}}=ctx,{el,add,button}=h,data=ctx.data??XFER_DATA,names=ctx.names??null;
  const wholeNow=()=>typeof ctx.whole==='function'?ctx.whole():ctx.whole;
  const boardRaw=()=>wholeNow()?.xferBoard??EMPTY_XFER_VIEW;
  const st=boardState({board:boardRaw(),storage:ctx.storage});
  const mine=mineFrom({whole:wholeNow(),values:st.values});
  let showHidden=ctx.showHidden===true;
  const again=()=>{if(typeof act.rerender==='function')act.rerender();else if(root)renderUniBoard(root,{...ctx,showHidden});};
  const say=m=>{if(typeof act.status==='function')act.status(m);};
  const ports=()=>({doorOpen:()=>xferDoorState({board:boardRaw(),storage:ctx.storage}).open,storage:ctx.storage,write:act.write,reload:act.reload,
    latest:()=>{const b=boardRaw();return b.exists?{data:b.data,heads:b.heads}:null;}});
  // 저장 1곳: 같은 값이면 저장 0
  const commit=async(next,errLine)=>{
    if(boardStable(next)===boardStable(st.values)){if(errLine){errLine.textContent=UNI_TEXT.same;errLine.hidden=false;}return false;}
    try{
      const r=await saveBoard(ports(),{next,heads:st.heads,base:st.base});
      if(r.where==='VAULT'&&typeof act.reload==='function')await act.reload();
      say(r.where==='DEVICE'?UNI_TEXT.savedDevice:r.merged?UNI_TEXT.merged:UNI_TEXT.savedVault);
      return true;
    }catch(e){const t=uniErrorText(e?.code);if(t&&errLine){errLine.textContent=t;errLine.hidden=false;return false;}throw e;}
  };

  const sec=el('section',null,'panel ub-board');sec.setAttribute('aria-label','지원 대학 보드');
  // 머리: 제목 + 늘 보이는 알약 3개(기준 · 요강 확인 필요 · 자료 날짜)
  add(sec,add(el('div',null,'ub-head'),el('h2',UNI_TEXT.title,'ub-title'),
    add(el('div',null,'ub-src'),tag(h,{tone:'info',text:'기준: '+data.basis}),tag(h,{tone:'warn',text:UNI_TEXT.mustCheck}),tag(h,{tone:'info',text:'자료 '+data.asOf}))));
  const sched=ctx.schedule??null,schedSw=sched?.switchNode?.()??null;if(schedSw)add(sec.children[0],schedSw);   // V25D: 편입 일정 스위치(이 기기)
  // 동기화 줄(문)
  const sync=add(el('div',null,'ub-sync'),tag(h,{tone:st.door.open?'ok':'unknown',text:st.door.open?UNI_TEXT.syncOn:UNI_TEXT.syncOff}));
  if(!st.door.open){
    const ask=add(el('div',null,'ub-sync-ask'),el('p',UNI_TEXT.syncAsk,'small'),el('p',UNI_TEXT.syncWhy,'small muted'));ask.hidden=true;
    add(ask,add(el('div',null,'button-row'),navOnly(button(UNI_TEXT.syncYes,()=>{openXferDoor(ctx.storage);if(typeof act.openDoor==='function')act.openDoor();again();},'primary ub-sync-yes'))));
    const go=navOnly(button(UNI_TEXT.syncGo,()=>{ask.hidden=false;go.hidden=true;},'secondary ub-sync-go'));
    add(sync,go,ask);
  }
  add(sec,sync);
  // 내 값 줄
  const dl=el('dl',null,'ub-mine');dl.setAttribute('aria-label',UNI_TEXT.mineTitle);
  const cell=(k,v)=>add(el('div',null,'ub-mine-cell'),el('dt',k),el('dd',v));
  add(dl,cell('공인영어',engLine(mine)??UNI_TEXT.engNone),cell('이수 학점',mine.credits===null?'?':String(mine.credits)),
    cell('평점',gpaText(mine.gpa,mine.gpaOf)),cell('필기 진도',progressLine(mine,names)??UNI_TEXT.progressNone));
  add(sec,dl,add(el('div',null,'ub-btns'),
    button(UNI_TEXT.editMine,()=>openMineSheet(),'secondary ub-mine-edit'),
    button(UNI_TEXT.source,()=>openSourceSheet(),'secondary ub-source')));
  // 학교 목록
  const hidden=new Set(st.values.hidden),schools=data.schools.filter(s=>!hidden.has(s.id)),hiddenList=data.schools.filter(s=>hidden.has(s.id));
  const pills=s=>add(el('div',null,'ub-ready'),...readiness(s,mine,{names,common:data.common}).pills.map(p=>flipMark(tag(h,p),ctx.seen,s.id,p)));
  const editBtn=s=>{const b=button(UNI_TEXT.edit,()=>openSchoolSheet(s),'secondary ub-edit');b.setAttribute('aria-label',s.name+' 메모 고치기 · 숨기기');b.setAttribute('aria-haspopup','dialog');return b;};
  const noteNode=s=>{const t=noteOf(st.values,s.id);return t?el('p',t,'ub-note'):null;};
  const nextNode=s=>sched?.next?.(s.id)??null;   // V25D: 다음 일정 D-n(자료 일정 · 숨긴 학교도 보드 안에서는 보임)
  const listNode=(list,dim)=>{
    if(ctx.wide){
      const tb=el('table',null,'ub-table');tb.setAttribute('aria-label','학교별 전형 · 내 준비');
      add(tb,add(el('thead'),add(el('tr'),...['학교','인원','뽑는 방법','필기','영어 기준','내 준비',''].map(t=>el('th',t)))));
      const body=el('tbody');
      for(const s of list){const tr=add(el('tr',null,dim?'ub-dim':''),add(el('td'),el('b',s.name),el('small',s.region)),el('td',s.seatsText),el('td',s.method),el('td',s.writtenText),el('td',s.eng.text),add(el('td'),pills(s),nextNode(s),noteNode(s)),add(el('td'),editBtn(s)));tr.dataset.school=s.id;add(body,tr);}
      return add(tb,body);
    }
    const wrap=el('div',null,'ub-cards');
    for(const s of list){
      const c=add(el('article',null,'ub-school'+(dim?' ub-dim':'')),add(el('div',null,'ub-school-h'),el('b',s.name),el('span',s.region+' · '+s.seatsText)),
        add(el('p'),el('em','방법'),s.method),add(el('p'),el('em','필기'),s.writtenText),add(el('p'),el('em','영어'),s.eng.text),pills(s),nextNode(s),noteNode(s),add(el('div',null,'ub-btns'),editBtn(s)));
      c.dataset.school=s.id;add(wrap,c);
    }
    return wrap;
  };
  add(sec,listNode(schools,false));
  if(hiddenList.length){
    const foot=add(el('div',null,'ub-foot'),button(showHidden?UNI_TEXT.hideHidden:UNI_TEXT.showHidden(hiddenList.length),()=>{showHidden=!showHidden;again();},'secondary ub-hidden-go'));
    add(sec,foot);if(showHidden)add(sec,listNode(hiddenList,true));
  }
  add(sec,el('p',UNI_TEXT.canonicalLead+data.canonical+' · '+data.common.qualify+' · '+data.common.engValid,'small muted ub-foot-note'));

  // ---- 시트 ----
  function sheetOf(title,node){return typeof act.sheet==='function'?act.sheet(title,node):null;}
  function errLineNode(){const e=el('p',null,'ub-err');e.setAttribute('role','alert');e.hidden=true;return e;}
  function openSchoolSheet(s){
    const box=el('div',null,'ub-sheet'),err=errLineNode();
    const lab=el('label',UNI_TEXT.noteLabel,'ub-label'),ta=el('textarea',null,'ub-input ub-note-in');ta.value=noteOf(st.values,s.id);ta.rows=3;ta.maxLength=NOTE_MAX*2;ta.setAttribute('aria-label',s.name+' '+UNI_TEXT.noteLabel);
    let dlg=null;
    const save=button(UNI_TEXT.save,async()=>{if(await commit(setNote(st.values,s.id,ta.value),err)){dlg?.close?.();again();}},'primary ub-save');
    const isHidden=hidden.has(s.id);
    const hide=button(isHidden?UNI_TEXT.unhide:UNI_TEXT.hide,async()=>{if(await commit(setHidden(st.values,s.id,!isHidden),err)){dlg?.close?.();again();}},'secondary ub-hide');
    add(box,el('p',s.region+' · '+s.seatsText+' · '+s.method,'small muted'),add(el('div',null,'ub-ready'),...readiness(s,mine,{names,common:data.common}).pills.flatMap(p=>p.detail?.length?[tag(h,{tone:p.tone,text:p.detail.join(' · ')})]:[tag(h,p)])),
      sched?.table?.(s.id)??null,lab,ta,el('p',UNI_TEXT.noteHint,'small muted'),err,add(el('div',null,'ub-btns'),save,hide));
    dlg=sheetOf(s.name,box);return box;
  }
  function openMineSheet(){
    const box=el('div',null,'ub-sheet'),err=errLineNode(),m=st.values.mine;
    const field=(label,value,hint)=>{const i=el('input',null,'ub-input');i.type='text';i.inputMode='decimal';i.value=value;i.setAttribute('aria-label',label);return [el('label',label,'ub-label'),i,hint?el('p',hint,'small muted'):null,i];};
    const [l1,credits,h1]=field('이수 학점',m.credits===null?'':String(m.credits),'공통 틀: '+data.common.qualify);
    const [l2,gpa]=field('평점',m.gpa===null?'':(m.gpa/100).toFixed(2));
    let of=m.gpaOf??450;
    const scales=add(el('div',null,'ub-seg'),...GPA_SCALES.map(v=>{const b=button('만점 '+(v/100).toFixed(1),()=>{of=v;for(const x of scales.children)x.setAttribute('aria-checked',String(x.dataset.of===String(v)));},'secondary ub-scale');b.dataset.of=String(v);b.setAttribute('role','radio');b.setAttribute('aria-checked',String(v===of));return b;}));
    scales.setAttribute('role','radiogroup');scales.setAttribute('aria-label','평점 만점');
    const [l3,pct,h3]=field('전적대 백분위',m.pctile===null?'':String(m.pctile),'건국대 글로컬처럼 백분위 최저가 있는 학교만 써요');
    const checks=new Set(st.values.checks);
    const ck=add(el('div',null,'ub-checks'),el('p','선수과목 이수(체크하면 모든 학교에 같이 쓰여요)','ub-label'),...Object.entries(PREREQ_TEXT).map(([k,t])=>{const b=button((checks.has(k)?'✓ ':'')+t,()=>{if(checks.has(k))checks.delete(k);else checks.add(k);b.textContent=(checks.has(k)?'✓ ':'')+t;b.setAttribute('aria-pressed',String(checks.has(k)));},'secondary ub-check');b.setAttribute('aria-pressed',String(checks.has(k)));b.dataset.key=k;return b;}));
    let dlg=null;
    const save=button(UNI_TEXT.save,async()=>{
      const num=(v,hi)=>{const s=String(v??'').trim();if(!s)return null;return /^\d{1,3}$/.test(s)&&Number(s)<=hi?Number(s):undefined;};
      const c=num(credits.value,CREDITS_MAX),p=num(pct.value,100),g=parseGpa(gpa.value,of);
      if(c===undefined||p===undefined||g===undefined){err.textContent=ERROR_TEXT.INVALID_XFER_MINE;err.hidden=false;return;}
      let next=setMine(st.values,{credits:c,pctile:p,gpa:g,gpaOf:g===null?null:of});
      for(const k of Object.keys(PREREQ_TEXT))next=setCheck(next,k,checks.has(k));
      if(await commit(next,err)){dlg?.close?.();again();}
    },'primary ub-save');
    add(box,l1,credits,h1,l2,gpa,scales,l3,pct,h3,ck,el('p','내 값은 이 보드 판정에만 써요(이력 제목 · 비서 내보내기에 0)','small muted'),err,add(el('div',null,'ub-btns'),save));
    dlg=sheetOf(UNI_TEXT.editMine,box);return box;
  }
  function openSourceSheet(){
    const box=add(el('div',null,'ub-sheet'),el('p','기준: '+data.basis+' · 자료 '+data.asOf,'ub-label'),el('p','출처: '+data.source,'small'),el('p',UNI_TEXT.canonicalLead+data.canonical,'small'),
      add(el('dl',null,'ub-sched'),...data.common.schedule.flatMap(s=>[el('dt',s.label),el('dd',s.when)])),
      el('p','자료는 앱 파일 하나(xfer-schools)로 해마다 바꿔 끼워요 · 숨김 · 메모 · 체크는 학교 id로 이어져 그대로 남아요','small muted'));
    sheetOf(UNI_TEXT.source,box);return box;
  }
  if(root)root.replaceChildren(sec);
  {const f=sched?.takeFocus?.()??null,s=f?data.schools.find(x=>x.id===f):null;if(s)openSchoolSheet(s);}   // V25D: 달력 줄을 눌러 왔으면 그 학교 시트
  sec.open={school:openSchoolSheet,mine:openMineSheet,source:openSourceSheet};   // 시험·연결용(그린 화면에서 시트를 바로 열기)
  return sec;
}
