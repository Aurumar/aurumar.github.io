// V25D 편입 학교별 일정(통제탑 지시서 V25D_XFER_SCHEDULE · V25_FACTS 2-5절 · 3절). 자료 = xfer-schools.mjs 학교마다 schedule(2027학년도, 해마다 갈아 끼움).
// 이 파일 = ① 순수 규칙(옮기기 · 달력 줄 · 다음 관문 · 달 깃발 · 연간 계획 제안) ② 그리기(앱이 넘기는 포트 h = {el,add,button}로만, uni-board와 같은 방식).
// 겹쳐 보이기만 한다: 금고 쓰기 0 · 새 기록 종류 · 새 칸 0 · 엔진 호출 0 · 통신 0(자료는 파일 상수). 이 기기 저장소는 부른 쪽이 넘긴 storage 포트만(스위치 1키 · 문 닫힘 제안 1키).
// 두 묶음: 2027 = 자료 날짜 그대로("27 최종"/"27 안") · 2028 = 같은 달 · 같은 번째 · 같은 요일로 옮긴 값(다섯째가 없으면 마지막 그 요일, "잠정(27 기준)"). 기간 끝은 옮긴 시작 + 같은 길이. 달 정밀도(MONTH)는 달 줄로만.
// 연간 계획 제안: 시즌 × 행 본보기(일반 글, 개인 숫자 0)를 빈 칸에만 넣는다. 쓰기는 앱의 기존 PLAN_YEAR 저장 길(saveYearPlan)과 연간 계획표 문 규칙 그대로(이 파일은 칸 목록만 만든다).
// 행은 id로만 다룬다(이름표는 부른 쪽이 track-model yearRowLabels('XFER')로 읽어 넘긴다).
import {XFER_DATA} from './xfer-schools.mjs';
import {YEAR_ROWS,cycleMonths,cellText,cellPut,validateYearText} from './year-grid-model.mjs';
import {boardState,EMPTY_XFER_VIEW} from './uni-board.mjs';
import {yearRowLabels} from './track-model.mjs';

function requireValue(ok,code){if(!ok)throw Object.assign(new Error(code),{code});}

// ======================================================================
// 1. 자료 모양
// ======================================================================
export const SCHED_KINDS=Object.freeze(['APPLY','DOCS','WRITTEN','STAGE1','INTERVIEW','RESULT','REGISTER']);
export const KIND_TEXT=Object.freeze({APPLY:'원서',DOCS:'서류',WRITTEN:'필기',STAGE1:'1단계 발표',INTERVIEW:'면접',RESULT:'최종 발표',REGISTER:'등록'});
export const SCHED_STATUS=Object.freeze(['최종','안']);
export const SCHED_CYCLES=Object.freeze([2027,2028]);
export const BASE_CYCLE=2027;
export const XFER_ASOF=XFER_DATA.asOf;
export const XFER_NOTE=id=>XFER_DATA.schools.find(s=>s.id===id)?.schedNote??null;
// 연간 계획표 편입 행 이름표(행 id → 이름). 이름은 track-model yearRowLabels('XFER') 하나에서 읽는다(V25C가 바꾸면 따라감).
export const suggestLabels=()=>({...yearRowLabels('XFER').text});
const DATE_RE=/^\d{4}-\d{2}-\d{2}$/,MONTH_RE=/^\d{4}-(0[1-9]|1[0-2])$/,TIME_RE=/^([01]\d|2[0-3]):[0-5]\d$/;
const ITEM_KEYS='kind from to time status precision text'.split(' ');   // 글자 목록으로 쓰지 않는다: 빌드 도구가 "from" 뒤 따옴표를 import 후보로 읽음(R35B)
export const dayOK=v=>typeof v==='string'&&DATE_RE.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const text=v=>typeof v==='string'&&v.trim().length>0&&v===v.trim()&&v.length<=40;
// 학교 schedule 모양: 칸 이름 고정 · 날짜 형식 · 끝 ≥ 시작 · 같은 학교 같은 종류 1번 · 2027학년도 범위(2026-12 ~ 2027-02).
export function validateSchedule(data=XFER_DATA){
  requireValue(Array.isArray(data?.schools),'SCHED_LIST');
  for(const s of data.schools){
    requireValue(Array.isArray(s.schedule),'SCHED_LIST:'+s.id);
    const seen=new Set();
    for(const x of s.schedule){
      requireValue(x&&Object.keys(x).every(k=>ITEM_KEYS.includes(k)),'SCHED_KEYS:'+s.id);
      requireValue(SCHED_KINDS.includes(x.kind)&&!seen.has(x.kind),'SCHED_KIND:'+s.id);seen.add(x.kind);
      requireValue(SCHED_STATUS.includes(x.status),'SCHED_STATUS:'+s.id);
      if(x.precision==='DAY')requireValue(dayOK(x.from)&&(x.to===undefined||dayOK(x.to)&&x.to>x.from),'SCHED_DATE:'+s.id);
      else requireValue(x.precision==='MONTH'&&MONTH_RE.test(x.from)&&x.to===undefined&&x.time===undefined,'SCHED_DATE:'+s.id);
      requireValue(x.from.slice(0,7)>='2026-12'&&x.from.slice(0,7)<='2027-02','SCHED_RANGE:'+s.id);
      requireValue(x.time===undefined||TIME_RE.test(x.time),'SCHED_TIME:'+s.id);
      requireValue(x.text===undefined||text(x.text),'SCHED_TEXT:'+s.id);
    }
  }
  return true;
}

// ======================================================================
// 2. 옮기기(2028 잠정)
// ======================================================================
const utc=(y,m,d)=>new Date(Date.UTC(y,m-1,d));
const iso=d=>d.toISOString().slice(0,10);
// 같은 달 · 같은 번째 · 같은 요일(years년 뒤). 그 해 그 달에 그 번째가 없으면(다섯째) 마지막 그 요일.
export function nthWeekdayShift(date,years=1){
  requireValue(dayOK(date)&&Number.isInteger(years),'SCHED_DATE');
  const y=Number(date.slice(0,4)),m=Number(date.slice(5,7)),d=Number(date.slice(8,10));
  const wd=utc(y,m,d).getUTCDay(),nth=Math.floor((d-1)/7),ny=y+years;
  const first=1+((wd-utc(ny,m,1).getUTCDay()+7)%7),last=utc(ny,m+1,0).getUTCDate();
  let nd=first+7*nth;while(nd>last)nd-=7;
  return iso(utc(ny,m,nd));
}
export const shiftMonth=(ym,years=1)=>String(Number(ym.slice(0,4))+years)+ym.slice(4);

// ======================================================================
// 3. 달력 줄
// ======================================================================
// 화면 학교 이름: 낱말 끝 '대'를 뺀다(한림대 → 한림 · 연세대 미래 → 연세 미래 · 대구가톨릭대 → 대구가톨릭).
export const shortName=name=>String(name??'').replace(/대(?= |$)/g,'');
export const cycleTag=(cycle,status)=>cycle===BASE_CYCLE?String(cycle%100)+' '+status:'잠정';
export const cyclePill=(cycle,status)=>cycle===BASE_CYCLE?String(cycle%100)+' '+status:'잠정('+String(BASE_CYCLE%100)+' 기준)';
const md=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8,10));
// 달력용 줄 목록. cycle = 2027(자료 그대로) | 2028(옮긴 값 · 상태 '잠정'). hidden = 대학 보드에서 숨긴 학교 id(그 학교 줄 0).
// 줄 = {id, cycle, school, name, kind, kindText, precision, edge('ONE'|'START'|'END'), date?(DAY) | month?(MONTH), from, to?, time, status, tag, pill, text, title, order}.
// 기간(원서 12/1~12/6 · 등록)은 시작 줄(START) + 마감 줄(END) 두 줄. 줄 글 = "원서 · 연세 미래 [27 최종]" · "원서 마감 · 한림 [27 안]" · "필기 · 대구가톨릭 [잠정]".
export function cycleEvents(data=XFER_DATA,{cycle=BASE_CYCLE,hidden=[]}={}){
  requireValue(SCHED_CYCLES.includes(cycle),'SCHED_CYCLE');
  const hide=new Set(hidden??[]),out=[],mv=cycle-BASE_CYCLE;
  data.schools.forEach((s,order)=>{
    if(hide.has(s.id))return;
    for(const x of s.schedule??[]){
      const status=mv?'잠정':x.status,tag=cycleTag(cycle,x.status),pill=cyclePill(cycle,x.status),name=shortName(s.name),kindText=KIND_TEXT[x.kind];
      const text=x.text&&mv&&/\d{2}-\d{2}/.test(x.text)?x.text+' (27 기준)':x.text??'';   // 옮긴 묶음의 덧글 속 날짜(충원 02-13~02-19)는 옮기지 않으므로 27 값이라고 적는다
      const base={cycle,school:s.id,name,kind:x.kind,kindText,precision:x.precision,status,baseStatus:x.status,tag,pill,text,order};
      if(x.precision==='MONTH'){const month=mv?shiftMonth(x.from,mv):x.from;out.push({...base,id:cycle+':'+s.id+':'+x.kind,edge:'ONE',month,from:month,time:'',title:kindText+' · '+name+' ['+tag+']'});continue;}
      // 기간 끝은 따로 옮기지 않고 시작을 옮긴 뒤 같은 길이(끝을 따로 옮기면 12/8(둘째 화)~12/11(둘째 금) → 12/14~12/10처럼 뒤집힘)
      const from=mv?nthWeekdayShift(x.from,mv):x.from,to=x.to?(mv?iso(new Date(Date.parse(from+'T12:00:00Z')+dayDiff(x.from,x.to)*86400000)):x.to):undefined;
      const one={...base,from,...(to?{to}:{}),time:x.time??''};
      if(!to){out.push({...one,id:cycle+':'+s.id+':'+x.kind,edge:'ONE',date:from,title:kindText+' · '+name+' ['+tag+']'});continue;}
      out.push({...one,id:cycle+':'+s.id+':'+x.kind+':S',edge:'START',date:from,title:kindText+' · '+name+' ['+tag+']'});
      out.push({...one,id:cycle+':'+s.id+':'+x.kind+':E',edge:'END',date:to,time:'',title:kindText+' 마감 · '+name+' ['+tag+']'});
    }
  });
  return out.sort(lineOrder);
}
const keyOf=l=>l.date??l.month+'-00';
export function lineOrder(a,b){const ka=keyOf(a),kb=keyOf(b);return ka<kb?-1:ka>kb?1:(a.time||'99')<(b.time||'99')?-1:(a.time||'99')>(b.time||'99')?1:a.order-b.order||SCHED_KINDS.indexOf(a.kind)-SCHED_KINDS.indexOf(b.kind)||(a.edge==='END')-(b.edge==='END');}
// 두 묶음을 함께(달력 겹쳐 보이기 기본).
export const allEvents=(data=XFER_DATA,{hidden=[]}={})=>[...cycleEvents(data,{cycle:2027,hidden}),...cycleEvents(data,{cycle:2028,hidden})].sort(lineOrder);
// 날짜 → 줄(DAY만). 달 정밀도 줄은 monthFlags로.
export function dayMap(events){const m=new Map();for(const l of events??[])if(l.date)m.set(l.date,[...(m.get(l.date)??[]),l]);return m;}
const dayDiff=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
// 오늘 포함 앞으로 올 관문 n개(날짜 순). 기간은 한 줄로: 시작이 아직이면 시작 줄만, 시작이 지났고 마감이 남았으면 마감 줄. days = D-n.
export function nextGates(events,today,n=3){
  if(!dayOK(today))return [];
  const list=(events??[]).filter(l=>l.date&&l.date>=today&&!(l.edge==='END'&&l.from>=today));
  return list.sort(lineOrder).slice(0,Math.max(0,n)).map(l=>({...l,days:dayDiff(today,l.date)}));
}
// 그 달(YYYY-MM)의 깃발 줄: 그 달 날짜 줄(마감 줄은 시작이 다른 달일 때만) + 그 달 달 정밀도 줄.
export function monthFlags(events,ym){
  return (events??[]).filter(l=>l.month===ym||l.date&&l.date.slice(0,7)===ym&&!(l.edge==='END'&&l.from.slice(0,7)===ym)).sort(lineOrder);
}
// 줄의 짧은 때 글: "12/1~12/6" · "1/5 09:30" · "12월 중".
export function whenText(l){
  if(l.precision==='MONTH')return l.text&&/^\d+월/.test(l.text)?l.text:Number(l.month.slice(5,7))+'월';
  return md(l.from)+(l.to?'~'+md(l.to):'')+(l.time&&l.edge!=='END'?' '+l.time:'');
}
// 메인 카드 한 줄(가까운 within일 안 최대 n건, 없으면 null): "27 이번 주: 한림 원서 12/1~12/6 · 원광 원서 12/7~12/11"
export const CARD_DAYS=14,CARD_MAX=2;
export function cardLine(events,today,{within=CARD_DAYS,max=CARD_MAX}={}){
  const g=nextGates(events,today,50).filter(l=>l.days<=within).slice(0,max);
  if(!g.length)return null;
  const lead=g[0].cycle===BASE_CYCLE?String(BASE_CYCLE%100)+' 이번 주: ':String(g[0].cycle%100)+' 이번 주(잠정): ';
  return lead+g.map(l=>l.name+' '+l.kindText+(l.edge==='END'?' 마감 '+md(l.date):' '+md(l.from)+(l.to?'~'+md(l.to):''))).join(' · ');
}
export const dText=n=>n===0?'D-day':'D-'+n;

// ======================================================================
// 4. 스위치(이 기기) · 숨긴 학교
// ======================================================================
// 기본 = 편입 길 켜짐 · 수능 길 꺼짐(수능 길 화면은 r94와 같음). 고르면 '1'/'0' 한 키(길과 무관하게 그 값).
export const SCHED_SHOW_KEY='lb.xfer.sched.show';
let memoryShow=null;
export const schedDefault=track=>track==='XFER';
export function schedOn(storage,track){let v=null;try{v=storage?.getItem(SCHED_SHOW_KEY)??null;}catch{v=null;}if(v===null||v===undefined)v=memoryShow;return v==='1'?true:v==='0'?false:schedDefault(track);}
export function setSchedOn(storage,on){const v=on?'1':'0';try{storage.setItem(SCHED_SHOW_KEY,v);memoryShow=null;}catch{memoryShow=v;}return on;}
// 대학 보드에서 숨긴 학교(금고 값 → 이 기기 값, uni-board boardState 그대로). 읽기만.
export function hiddenSchools({board=null,storage=null}={}){try{return boardState({board:board??EMPTY_XFER_VIEW,storage}).values.hidden;}catch{return [];}}

// ======================================================================
// 5. 연간 계획 제안(빈 칸에만)
// ======================================================================
// 시즌 = 사이클 13달(0~12, 마지막 달 = 편입 필기 달)의 자리. 필기 · 면접은 마지막 달에 함께(두 줄이면 줄바꿈으로 이어 붙임).
export const SUGGEST_SEASONS=Object.freeze([
  Object.freeze({key:'base',name:'기초 개념',months:Object.freeze([0,1,2,3])}),
  Object.freeze({key:'deep',name:'심화',months:Object.freeze([4,5,6])}),
  Object.freeze({key:'past',name:'기출',months:Object.freeze([7,8])}),
  Object.freeze({key:'real',name:'실전',months:Object.freeze([9,10])}),
  Object.freeze({key:'apply',name:'원서',months:Object.freeze([11])}),
  Object.freeze({key:'written',name:'필기',months:Object.freeze([12])}),
  Object.freeze({key:'intv',name:'면접',months:Object.freeze([12])}),
]);
// 본보기 글(행 뜻 = V25_FACTS 2-1: kor 국어(테스트) · math 화학 · eng 유기 · hist 생물 · soc 영어 · sci 서류·면접). 일반 글 · 숫자 0.
export const SUGGEST_TEXT=Object.freeze({
  base:Object.freeze({goal:'기초 개념 · 개념 한 바퀴 · 공부 습관 잡기',kor:'국어 감 유지 · 수능 볼지 테스트',math:'일반화학 개념 한 바퀴',eng:'유기 기초(명명 · 구조 · 반응 틀)',hist:'일반생물 개념 한 바퀴',soc:'공인영어 기본 · 단어 매일',sci:'전적대 학점 · 선수과목 확인'}),
  deep:Object.freeze({goal:'심화 · 개념 두 바퀴 · 약한 단원 보강',kor:'테스트 결과 보고 국어 계속할지 정하기',math:'일반화학 심화 · 문제 풀이',eng:'유기 반응 메커니즘',hist:'세포 · 분자 · 생리 심화',soc:'공인영어 목표 점수 도전',sci:'자기소개서 소재 모으기'}),
  past:Object.freeze({goal:'기출 · 기출 한 바퀴 · 오답 정리',kor:'국어 유지(고른 경우만)',math:'화학 기출 단원별',eng:'유기 기출 단원별',hist:'생물 기출 단원별',soc:'공인영어 점수 확보(유효기간 확인)',sci:'자기소개서 첫 글 쓰기'}),
  real:Object.freeze({goal:'실전 · 실전 모의 · 시간 맞추기',kor:'국어 유지(고른 경우만)',math:'화학 실전 모의',eng:'유기 실전 모의',hist:'생물 실전 모의',soc:'영어 성적 마감 전 확인',sci:'서류 다듬기 · 요강 확인'}),
  apply:Object.freeze({goal:'원서 · 요강 확인 · 원서 접수',math:'화학 마무리 회독',eng:'유기 마무리 회독',hist:'생물 마무리 회독',soc:'영어 성적표 제출 준비',sci:'원서 · 서류 제출'}),
  written:Object.freeze({goal:'필기 시험',math:'화학 실전 감 유지',eng:'유기 실전 감 유지',hist:'생물 실전 감 유지'}),
  intv:Object.freeze({goal:'면접 · 발표',sci:'면접 준비(MMI · 인성)'}),
});
// 사이클 시작(start 'YYYY-MM') → 칸마다 본보기 글 [{month,row,text}] (행 순서 YEAR_ROWS, 달 순서).
export function suggestTemplate(start){
  const months=cycleMonths(start),out=[];
  months.forEach((ym,k)=>{
    for(const row of YEAR_ROWS){
      const t=SUGGEST_SEASONS.filter(s=>s.months.includes(k)).map(s=>SUGGEST_TEXT[s.key][row]).filter(Boolean).join('\n');
      if(t){validateYearText(t);out.push({month:ym,row,text:t});}
    }
  });
  return out;
}
// 미리 보기: 빈 칸에 넣을 것(add) · 이미 쓴 칸이라 건너뛴 수(kept). cells = 지금 그 사이클 칸 목록.
export function suggestPlan({start,cells=[]}){
  const add=[],kept=[];
  for(const c of suggestTemplate(start))(cellText(cells,c.month,c.row)?kept:add).push(c);
  return {start,add,kept:kept.length};
}
// 넣기: 넣는 순간에도 빈 칸만(그 사이 다른 기기가 쓴 칸은 그대로). 새 칸 목록을 돌려준다(입력 불변).
export function applySuggest(cells,add){
  let out=(cells??[]).map(c=>({...c}));
  for(const c of add??[])if(!cellText(out,c.month,c.row))out=cellPut(out,c.month,c.row,c.text);
  return out;
}
// 연간 계획표 문이 닫혀 있으면 금고 쓰기 0 → 제안을 이 기기 한 키에만 둔다(켜면 그 제안을 넣을 수 있다).
export const SUGGEST_LOCAL_KEY='lb.xfer.suggest.v1';
export function keepSuggestLocal(storage,plan){const v=JSON.stringify({start:plan.start,cells:plan.add});try{storage.setItem(SUGGEST_LOCAL_KEY,v);return true;}catch{return false;}}
export function readSuggestLocal(storage){try{const s=storage?.getItem(SUGGEST_LOCAL_KEY);if(!s)return null;const v=JSON.parse(s);return v&&typeof v.start==='string'&&Array.isArray(v.cells)?v:null;}catch{return null;}}
export function clearSuggestLocal(storage){try{storage?.removeItem?.(SUGGEST_LOCAL_KEY);}catch{}}

// ======================================================================
// 6. 그리기 (포트로만)
// ======================================================================
export const XS_TEXT=Object.freeze({
  switchOn:'편입 일정 켜짐',switchOff:'편입 일정 꺼짐',
  switchAria:on=>'편입 학교 일정 달력에 보이기 · 지금 '+(on?'켜짐':'꺼짐')+' · 이 기기 설정',
  fold:n=>'편입 일정 '+n+'건',
  mustCheck:'요강 확인 필요',
  asOf:d=>'자료 '+d,
  goBoard:'누르면 대학 보드 그 학교',
  monthTitle:'이 달 편입 일정(날짜 미정)',
  next:(d,l)=>'다음 일정 '+d+' · '+l,
  tableTitle:'일정표',
  cycle27:'2027학년도 · 실제 공고 · 안',cycle28:'2028학년도 · 잠정(27 날짜를 같은 달 · 같은 번째 · 같은 요일로 옮김 · 기간은 같은 길이)',
  none:'일정 미정 · 요강 나오면 확인',
  flagNote:'달 머리 깃발 = 그 달 편입 학교 일정(27 실제 · 안 · 28 잠정) · 학교 시트에 일정표',
  suggestTitle:'편입 연간 계획 제안',
  suggestLead:'시즌(기초 개념 · 심화 · 기출 · 실전 · 원서 · 필기 · 면접)마다 행별 본보기 한 줄을 빈 칸에만 넣어요 · 쓴 칸은 그대로',
  suggestGo:'제안 넣기',suggestPreview:(n,k)=>'빈 칸 '+n+'칸에 넣어요 · 이미 쓴 칸 '+k+'칸은 그대로',
  suggestYes:'넣기',suggestCancel:'그만',suggestNone:'넣을 빈 칸이 없어요 · 모든 칸을 이미 썼어요',
  suggestClosed:'연간 계획표가 꺼져 있어 금고에는 쓰지 않아요 · 이 기기에 제안을 두었어요 · 켜면 넣을 수 있어요',
  suggestLocal:n=>'이 기기에 둔 제안 '+n+'칸 · 연간 계획표를 켜면 넣을 수 있어요',
  suggestDone:n=>'빈 칸 '+n+'칸에 제안을 넣었어요',
});
const tagNode=(h,l)=>{const t=h.el('span',l.tag,'xs-tag');t.dataset.tone=l.cycle===BASE_CYCLE?(l.baseStatus==='최종'?'final':'draft'):'guess';return t;};
// 스위치 단추(오늘 탭 달력 · 계획 탭 머리 · 대학 보드 머리). changed() = 바꾼 뒤 다시 그리기.
export function schedSwitch(h,{storage,track,changed}){
  const on=schedOn(storage,track),b=h.button(on?XS_TEXT.switchOn:XS_TEXT.switchOff,()=>{setSchedOn(storage,!on);changed?.();},'secondary xs-switch');
  b.setAttribute('role','switch');b.setAttribute('aria-checked',String(on));b.setAttribute('aria-label',XS_TEXT.switchAria(on));b.dataset.on=on?'1':'0';b.dataset.navOnly='1';
  return b;
}
// 바깥 일정(ics outer)과 같은 모양의 보기: on(date) → 그날 항목(여러 줄이면 "편입 일정 n건" 하나로 접음) · chip(항목) → 단추 · month(ym) → 달 정밀도 줄 노드.
// ports = {h, go(school) = 대학 보드 그 학교로, sheet(title,node)?, asOf}.
export function scheduleView(events,ports){
  const {h}=ports,days=dayMap(events),asOf=ports.asOf??XFER_DATA.asOf;
  const itemOf=(date,lines)=>lines.length===1?{xfer:true,id:lines[0].id,date,time:lines[0].edge==='END'?'':lines[0].time,title:lines[0].title,lines}:{xfer:true,id:'fold:'+date,date,time:'',title:XS_TEXT.fold(lines.length),lines};
  const lineBtn=l=>{const b=h.button(l.title,()=>ports.go?.(l.school),'calendar-event xfer-outer');b.dataset.school=l.school;b.dataset.tone=l.cycle===BASE_CYCLE?(l.baseStatus==='최종'?'final':'draft'):'guess';
    b.setAttribute('aria-label',l.title+' · '+whenText(l)+(l.text?' · '+l.text:'')+' · '+XS_TEXT.mustCheck+' · '+XS_TEXT.asOf(asOf)+' · '+XS_TEXT.goBoard);return b;};
  const foldSheet=it=>{
    const box=h.add(h.el('div',null,'xs-fold'),h.el('p',XS_TEXT.mustCheck+' · '+XS_TEXT.asOf(asOf),'small muted xs-note'));
    for(const l of it.lines)h.add(box,h.add(h.el('div',null,'xs-fold-row'),h.el('span',whenText(l),'muted small'),lineBtn(l)));
    return ports.sheet?.(XS_TEXT.fold(it.lines.length)+' · '+md(it.date),box)??box;
  };
  return {
    on:date=>{const l=days.get(date);return l?.length?[itemOf(date,l)]:[];},
    chip:it=>{if(it.lines.length===1)return lineBtn(it.lines[0]);const b=h.button(it.title,()=>void foldSheet(it),'calendar-event xfer-outer xfer-fold');b.setAttribute('aria-haspopup','dialog');
      b.setAttribute('aria-label',it.title+' · '+it.lines.map(l=>l.title).join(', ')+' · '+XS_TEXT.mustCheck);return b;},
    month:ym=>{const list=(events??[]).filter(l=>l.month===ym);if(!list.length)return null;
      const box=h.add(h.el('div',null,'xs-month'),h.el('p',XS_TEXT.monthTitle+' · '+XS_TEXT.mustCheck+' · '+XS_TEXT.asOf(asOf),'small muted xs-note'));
      for(const l of list)h.add(box,lineBtn(l));return box;},
    lines:date=>days.get(date)??[],
  };
}
// 대학 보드 학교 줄의 "다음 일정 D-n · 원서 12/8 [27 최종]"(없으면 null).
export function schoolNext(h,events,school,today){
  const g=nextGates((events??[]).filter(l=>l.school===school),today,1)[0];if(!g)return null;
  const p=h.add(h.el('p',null,'xs-next'),h.el('span',XS_TEXT.next(dText(g.days),g.kindText+(g.edge==='END'?' 마감 ':' ')+whenText(g)),'xs-next-t'),tagNode(h,g));
  p.dataset.school=school;return p;
}
// 학교 시트 일정표(2027 · 2028 두 묶음, 줄 = 종류 · 때 · 덧글). 기간은 시작~끝 한 줄.
export function schoolTable(h,events,school,{note=null,asOf=XFER_DATA.asOf}={}){
  const {el,add}=h,box=add(el('div',null,'xs-table'),add(el('p',null,'xs-table-h'),el('strong',XS_TEXT.tableTitle),el('span',' '+XS_TEXT.mustCheck+' · '+XS_TEXT.asOf(asOf),'small muted')));
  const mine=(events??[]).filter(l=>l.school===school&&l.edge!=='END');
  if(!mine.length){add(box,el('p',note??XS_TEXT.none,'small muted xs-none'));return box;}
  for(const cyc of SCHED_CYCLES){
    const rows=mine.filter(l=>l.cycle===cyc);if(!rows.length)continue;
    const dl=el('dl',null,'xs-dl');dl.dataset.cycle=String(cyc);
    for(const l of rows)add(dl,el('dt',l.kindText),add(el('dd'),el('span',whenText(l)+(l.text&&l.text!==whenText(l)?' · '+l.text:'')),tagNode(h,l)));
    add(box,el('p',cyc===BASE_CYCLE?XS_TEXT.cycle27:XS_TEXT.cycle28,'small xs-cycle'),dl);
  }
  if(note)add(box,el('p',note,'small muted xs-none'));
  return box;
}
// 연간 계획표 달 머리 깃발: 표(.yg) 안 th[data-ym]마다 그 달 줄 종류를 짧게("원서 · 필기 3"). 이미 단 깃발은 바꿔 끼운다. 단 깃발 수를 돌려준다.
export function yearFlags(h,table,events){
  if(!table?.querySelectorAll)return 0;let n=0;
  for(const th of table.querySelectorAll('th.yg-mon[data-ym]')){
    for(const old of th.querySelectorAll('.xs-flag'))old.remove();
    const list=monthFlags(events,th.dataset.ym);if(!list.length)continue;
    const kinds=[...new Set(list.map(l=>l.kindText))],f=h.el('span','⚑ '+kinds.slice(0,2).join('·')+(kinds.length>2?'…':'')+' '+list.length,'xs-flag');
    f.setAttribute('title',list.map(l=>l.title).join(' / '));th.setAttribute('aria-label',(th.getAttribute('aria-label')??'')+' · 편입 일정 '+list.length+'건: '+list.map(l=>l.title).join(', '));
    th.append(f);n++;
  }
  return n;
}
// [제안 넣기] 칸. ports = {h, start, cells(), labels(행 id → 이름), doorOpen(), write(add) → Promise(넣은 칸 수, 기존 PLAN_YEAR 저장 길 · 빈 칸만), storage, status?(글), rerender?()}.
export function suggestPanel(ports){
  const {h}=ports,{el,add,button}=h,sec=add(el('section',null,'xs-suggest'),el('h4',XS_TEXT.suggestTitle,'xs-suggest-title'),el('p',XS_TEXT.suggestLead,'small muted'));
  sec.dataset.start=ports.start;
  const local=readSuggestLocal(ports.storage);
  if(local&&local.start===ports.start)add(sec,el('p',XS_TEXT.suggestLocal(local.cells.length),'small xs-local'));
  const body=el('div',null,'xs-suggest-body'),msg=el('p',null,'small xs-msg');msg.setAttribute('role','status');msg.hidden=true;
  const say=t=>{msg.textContent=t;msg.hidden=false;};
  const preview=()=>{
    const plan=suggestPlan({start:ports.start,cells:ports.cells()});body.replaceChildren();
    if(!plan.add.length){say(XS_TEXT.suggestNone);return plan;}
    const list=el('ul',null,'xs-suggest-list');
    for(const c of plan.add.slice(0,8))add(list,el('li',Number(c.month.slice(5,7))+'월 · '+(ports.labels?.[c.row]??c.row)+' · '+c.text.replace(/\n/g,' / ')));
    if(plan.add.length>8)add(list,el('li','… 외 '+(plan.add.length-8)+'칸','muted'));
    const yes=button(XS_TEXT.suggestYes,async()=>{
      if(!ports.doorOpen()){keepSuggestLocal(ports.storage,plan);body.replaceChildren();say(XS_TEXT.suggestClosed);ports.status?.(XS_TEXT.suggestClosed);return;}
      const n=await ports.write(plan.add);   // 쓰는 쪽이 넣는 순간의 금고 표에 applySuggest(빈 칸만) → 넣은 칸 수
      body.replaceChildren();if(!n){say(XS_TEXT.suggestNone);return;}
      clearSuggestLocal(ports.storage);say(XS_TEXT.suggestDone(n));ports.status?.(XS_TEXT.suggestDone(n));ports.rerender?.();
    },'primary xs-suggest-yes');
    add(body,el('p',XS_TEXT.suggestPreview(plan.add.length,plan.kept),'xs-suggest-sum'),list,add(el('div',null,'button-row'),yes,button(XS_TEXT.suggestCancel,()=>{body.replaceChildren();},'secondary xs-suggest-no')));
    return plan;
  };
  const go=button(XS_TEXT.suggestGo,()=>{msg.hidden=true;preview();},'secondary xs-suggest-go');go.dataset.navOnly='1';
  add(sec,add(el('div',null,'button-row'),go),body,msg);
  sec.preview=preview;   // 시험용(그린 화면에서 미리 보기 바로 열기)
  return sec;
}
