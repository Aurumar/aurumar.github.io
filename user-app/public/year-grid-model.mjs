// V19B 과목별 연간 계획표(소유자 요청 2026-11-23, 엑셀 캡처 모양, 통제탑 지시서 V19B_YEAR_GRID). 순수 모듈 — 어떤 모듈도 불러오지 않고 시계·저장소·네트워크를 직접 읽지 않는다(화면과 서버가 같은 파일을 쓴다).
// 새 기록 종류 1개: PLAN_YEAR(사이클 1장, entityId = 사이클 시작 달 'YYYY-MM' = 계획 탭 연간 로드맵의 시작 달). 표 = 13달(열) × 7줄(행: 핵심 목표 + 국어·수학·영어·한국사·사회·과학).
//  · 칸 = {month 'YYYY-MM', row 행 id, text 글}. 빈 칸은 저장하지 않는다(글을 지우면 그 칸이 빠진다). 칸 순서 = 달 → 행 순서(검사기가 확인, 같은 표는 늘 같은 바이트).
//  · 행 id는 고정 7개. 과목 줄 id는 앱의 기본 과목 id(kor·math·eng·hist·soc·sci)와 같다 → 아래 작은 글(그 달 그 과목 계획 줄 수·벽돌)을 그 과목에서 읽는다.
//  · 글 = 칸마다 120자 · 6줄까지, 줄바꿈(\n)만 허용하고 다른 제어·양방향 문자 거절, 숫자 10자리 이상 연속 거절(V16~V18과 같은 규칙). 한 장 40KB까지.
//  · 이력 제목은 "연간 계획표 · 칸 n개"(글 내용 없음). 비서 내보내기(LIFE_STATE)에는 넣지 않는다(이 파일을 state-export가 불러오지 않음).
// 옛 앱(r88 이하)은 이 종류를 모른다 → 받으면 INVALID_ENTITY_ID로 "업데이트 필요 · 기록 보존". 그래서 쓰기는 연간 계획표 문(lb.yearplan.door)이 열려야만 한다.
function requireValue(ok,code){if(!ok)throw Object.assign(new Error(code),{code});}

export const YEAR_TYPES=Object.freeze(['PLAN_YEAR']);
export const YEAR_LIMITS=Object.freeze({PLAN_YEAR:24});
export const YEAR_MONTHS=13;
export const YEAR_ROWS=Object.freeze(['goal','kor','math','eng','hist','soc','sci']);
export const YEAR_ROW_TEXT=Object.freeze({goal:'핵심 목표',kor:'국어',math:'수학',eng:'영어',hist:'한국사',soc:'사회',sci:'과학'});
// 과목 줄 ↔ 앱 기본 과목 id(life-model DEFAULT_SUBJECTS). 핵심 목표 줄은 과목이 아니다(null).
export const YEAR_ROW_SUBJECT=Object.freeze({goal:null,kor:'kor',math:'math',eng:'eng',hist:'hist',soc:'soc',sci:'sci'});
// V24B 편입 길 판(사이클 시작 = 편입 필기 달 − 12): 행 id는 위 7개 그대로(검사기·저장 칸 0 변경), 화면 이름표와 작은 글을 읽을 과목만 다르다. 고르기는 track-model yearRowLabels.
// V25C (V25_FACTS 2-1): 편입 새 구성 = 국어(테스트)·화학·유기·생물·영어·서류·면접. r94 판(kor 생물 · math 화학 · eng 생화학 · hist 수학 · soc 영어(공인+편입))과 행 뜻이 달라 글은 옮기지 않고 안내 한 줄(YEAR_ROW_TEXT_XFER_R94).
export const YEAR_ROW_TEXT_XFER=Object.freeze({goal:'핵심 목표',kor:'국어(테스트)',math:'화학',eng:'유기',hist:'생물',soc:'영어',sci:'서류·면접'});
export const YEAR_ROW_SUBJECT_XFER=Object.freeze({goal:null,kor:'kor',math:'x-chem',eng:'x-orgc',hist:'bio',soc:'x-toeic',sci:'x-docs'});
export const YEAR_ROW_TEXT_XFER_R94=Object.freeze({goal:'핵심 목표',kor:'생물',math:'화학',eng:'생화학',hist:'수학',soc:'영어(공인+편입)',sci:'서류·면접'});
export const YEAR_TEXT_MAX=120,YEAR_LINES_MAX=6;
export const YEAR_CELL_MAX=YEAR_MONTHS*YEAR_ROWS.length;
export const YEAR_MAX_BYTES=40*1024;
export const CELL_KEYS=Object.freeze(['month','row','text']);
export const YEAR_MONTH_RE=/^\d{4}-(0[1-9]|1[0-2])$/;
// 줄바꿈(\n)만 빼고 제어 문자(\r·\t 포함)·양방향 문자 거절.
const BAD_CHARS=/[\p{Cc}؜‎‏‪-‮⁦-⁩]/u,LONG_DIGITS=/\d{10,}/;
export const yearMonthOK=v=>typeof v==='string'&&YEAR_MONTH_RE.test(v);
export function shiftYm(ym,n){const y=Number(ym.slice(0,4)),m=Number(ym.slice(5,7))-1+n,yy=y+Math.floor(m/12),mm=((m%12)+12)%12+1;return String(yy).padStart(4,'0')+'-'+String(mm).padStart(2,'0');}
export const cycleMonths=start=>Array.from({length:YEAR_MONTHS},(_,k)=>shiftYm(start,k));
function shape(v,keys,code){
  requireValue(v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype,code);
  const k=Object.keys(v);requireValue(k.length===keys.length&&keys.every(x=>k.includes(x)),code);
}
export function validateYearText(v){
  requireValue(typeof v==='string'&&v.isWellFormed()&&[...v].length<=YEAR_TEXT_MAX&&!BAD_CHARS.test(v.replace(/\n/g,''))&&v.trim().length>0&&v===v.trim(),'INVALID_YEAR_TEXT');
  requireValue(v.split('\n').length<=YEAR_LINES_MAX,'YEAR_TEXT_LINES');
  requireValue(!LONG_DIGITS.test(v),'YEAR_TEXT_DIGITS');
}
export const yearBytes=d=>new TextEncoder().encode(JSON.stringify(d)).length;
const rowRank=r=>YEAR_ROWS.indexOf(r);
export const cellOrder=(a,b)=>a.month<b.month?-1:a.month>b.month?1:rowRank(a.row)-rowRank(b.row);
export function validateYearPlan(id,d){
  requireValue(yearMonthOK(id),'INVALID_ENTITY_ID');
  shape(d,['start','cells'],'INVALID_YEAR_PLAN');
  requireValue(d.start===id,'INVALID_YEAR_PLAN');
  requireValue(Array.isArray(d.cells)&&d.cells.length<=YEAR_CELL_MAX,'YEAR_CELL_LIMIT');
  const months=new Set(cycleMonths(id)),seen=new Set();
  for(const c of d.cells){
    shape(c,CELL_KEYS,'INVALID_YEAR_CELL');
    requireValue(yearMonthOK(c.month)&&months.has(c.month),'YEAR_CELL_MONTH');
    requireValue(typeof c.row==='string'&&YEAR_ROWS.includes(c.row),'YEAR_CELL_ROW');
    validateYearText(c.text);
    const k=c.month+'|'+c.row;requireValue(!seen.has(k),'DUPLICATE_YEAR_CELL');seen.add(k);
  }
  for(let i=1;i<d.cells.length;i++)requireValue(cellOrder(d.cells[i-1],d.cells[i])<0,'YEAR_CELL_ORDER');
  requireValue(yearBytes(d)<=YEAR_MAX_BYTES,'YEAR_PLAN_TOO_LARGE');
}
export function validateYearData(type,id,d){
  requireValue(YEAR_TYPES.includes(type),'INVALID_ENTITY_ID');
  validateYearPlan(id,d);
}
// 확정 시점 검사: 종류별 개수 한도만(사이클 24장 = 24년).
export function yearTransition(v,old,ctx){
  if(!old)requireValue([...ctx.entities.values()].filter(x=>x.entityType===v.entityType).length<YEAR_LIMITS[v.entityType],'APP_ENTITY_LIMIT');
}
// 이력 제목: 칸 수만(글 내용 없음).
export function yearTitle(v){return '연간 계획표 · 칸 '+(Array.isArray(v?.data?.cells)?v.data.cells.length:0)+'개';}
export const EMPTY_YEAR_VIEW=Object.freeze({exists:false,plans:[]});
// 금고 뷰: 사이클마다 {start, cells, heads, updatedAt}(시작 달 순). 화면은 지금 보는 사이클 1장만 고른다.
export function yearRawView(entities){
  const plans=(entities??[]).filter(e=>e?.entityType==='PLAN_YEAR'&&yearMonthOK(e.entityId))
    .map(e=>({start:e.entityId,cells:Array.isArray(e.data?.cells)?e.data.cells:[],heads:e.heads??[],updatedAt:e.updatedAt??null}))
    .sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:0);
  return {exists:plans.length>0,plans};
}
export const yearPlanOf=(raw,start)=>(raw?.plans??[]).find(p=>p.start===start)??null;

// ---- 쓰기 문 (V16 투자 문 · V17 대출 문 · V18B 순자산 문과 같은 방식) ----
// 열림 = ① 이 기기 저장소 lb.yearplan.door가 켜짐 ② 금고에 이미 PLAN_YEAR가 1장이라도 있음(다른 기기가 켰다는 뜻이라 첫 기록을 받는 순간 자동으로 열린다).
// 닫혀 있으면 PLAN_YEAR를 쓰지 않는다(r88 이하 기기 보호). 저장소가 막힌 기기는 이번 실행 동안만 기억한다. 다른 문들과 따로다.
export const YEAR_DOOR_KEY='lb.yearplan.door';
let memoryDoor=false;
export function yearDoorOn(storage){try{const v=storage?.getItem(YEAR_DOOR_KEY);return v===null||v===undefined?memoryDoor:v==='1';}catch{return memoryDoor;}}
export function openYearDoor(storage){try{storage.setItem(YEAR_DOOR_KEY,'1');}catch{memoryDoor=true;}return yearDoorOn(storage);}
export const yearInVault=raw=>raw?.exists===true;
export function yearDoorState({plans=null,storage=null}={}){
  const device=yearDoorOn(storage),vault=yearInVault(plans);
  return {open:device||vault,device,vault};
}

// ---- 칸 고치기(새 목록을 돌려준다, 입력은 바꾸지 않는다) ----
// 입력 글 정리: 줄 끝 \r\n·\r → \n, 줄마다 끝 공백 지움, 앞뒤 빈 줄 지움. 빈 글 = 칸 지우기.
export function cleanYearText(s){return String(s??'').replace(/\r\n?/g,'\n').split('\n').map(l=>l.replace(/\s+$/u,'')).join('\n').trim();}
export const cellText=(cells,month,row)=>(cells??[]).find(c=>c.month===month&&c.row===row)?.text??'';
export function cellPut(cells,month,row,text){
  const t=cleanYearText(text),out=(cells??[]).filter(c=>!(c.month===month&&c.row===row)).map(c=>({...c}));
  if(t)out.push({month,row,text:t});
  return out.sort(cellOrder);
}
const stableOf=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stableOf).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stableOf(v[k])).join(',')+'}';
export const yearStable=stableOf;

// ---- 합치기(같은 사이클을 두 기기가 고침) ----
// base = 내가 고치기 시작할 때의 금고 값(없으면 null), mine = 내 표, latest = 지금 금고 값(없으면 null). 칸마다 3자 비교:
//  내가 안 고친 칸 = 금고 값 · 금고가 안 바뀐 칸 = 내 값 · 둘 다 같은 값 = 그 값 · 둘 다 다르게 고침 = 내 값(상대 값은 이력에 남음, conflicts에 셈).
// 결과: ALREADY_APPLIED(금고가 이미 내 표와 같음) · MERGED(합친 표) · REJECTED(합친 표가 검사기를 못 지남, code).
export function rebaseYearPlan({start,base=null,mine,latest=null}){
  const map=d=>new Map((d?.cells??[]).map(c=>[c.month+'|'+c.row,c.text]));
  const B=map(base),M=map(mine),L=map(latest);
  if(latest&&stableOf((latest.cells??[]).slice().sort(cellOrder))===stableOf((mine.cells??[]).slice().sort(cellOrder)))return {status:'ALREADY_APPLIED',data:{start,cells:(latest.cells??[]).map(c=>({...c}))},conflicts:0};
  const cells=[];let conflicts=0;
  for(const k of new Set([...B.keys(),...M.keys(),...L.keys()])){
    const b=B.get(k)??null,m=M.get(k)??null,l=L.get(k)??null;
    let v;
    if(m===b)v=l;else if(l===b||l===m)v=m;else{v=m;conflicts++;}
    if(v!==null){const [month,row]=k.split('|');cells.push({month,row,text:v});}
  }
  const data={start,cells:cells.sort(cellOrder)};
  try{validateYearPlan(start,data);}catch(e){return {status:'REJECTED',code:e?.code??'INVALID_YEAR_PLAN',conflicts};}
  return {status:'MERGED',data,conflicts};
}

// ---- 저장(칸 하나를 고쳐도 표 1장 = 연산 1) ----
// ports = {write(type,id,data,heads), doorOpen(), reload()?: 금고 다시 읽기, latest(start)?: 다시 읽은 금고의 그 사이클({cells,heads} 또는 null)}.
// 문이 닫혔으면 쓰지 않는다. STALE_HEADS(다른 기기가 먼저 같은 사이클을 고침)면 다시 읽어 칸마다 합친 뒤 한 번 더 쓴다(최대 3번).
const err=code=>Object.assign(new Error(code),{code});
export const YEAR_SAVE_TRIES=3;
export async function saveYearPlan(ports,{start,cells,heads=[],base=null}){
  if(!ports.doorOpen())throw err('YEAR_DOOR_CLOSED');
  let data={start,cells:(cells??[]).map(c=>({...c})).sort(cellOrder)},h=[...heads],b=base;
  validateYearPlan(start,data);
  for(let attempt=1;;attempt++){
    try{const r=await ports.write('PLAN_YEAR',start,data,h);return {result:r,data,merged:attempt>1};}
    catch(e){
      if(e?.code!=='STALE_HEADS'||attempt>=YEAR_SAVE_TRIES||typeof ports.reload!=='function'||typeof ports.latest!=='function')throw e;
      await ports.reload();
      const row=ports.latest(start),latest=row?{start,cells:row.cells}:null;
      const rb=rebaseYearPlan({start,base:b,mine:data,latest});
      if(rb.status==='REJECTED')throw err(rb.code);
      if(rb.status==='ALREADY_APPLIED')return {result:{status:'ALREADY_APPLIED'},data:rb.data,merged:true};
      data=rb.data;h=row?[...row.heads]:[];b=latest;
    }
  }
}
