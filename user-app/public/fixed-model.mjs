// V19C 고정 지출 · 카드 결제 주기(소유자 요청 2026-11-23, 통제탑 지시서 V19C_FIXED_CARDS). 순수 모듈 — 어떤 모듈도 불러오지 않고 시계·저장소·네트워크를 직접 읽지 않는다(화면과 서버가 같은 파일을 쓴다).
// 새 기록 종류 1개: FIXED_BOOK(목록 1장, entityId = 'main') = cards(카드 결제 주기) + items(고정 지출). 대출 목록(LOAN_BOOK)·자산 목록(ASSET_BOOK)과 같은 모양이다.
//  · 기존 정기 결제(FIN_RECURRING, B48)는 "매달 · 가게 이름 매칭 · 금액 ±%" 규칙뿐이라 금액 범위 · n~m주 주기 · 끝나는 날 · 할부 회차 · 외화 · 카드 이용 기간을 담지 못하고,
//    기존 종류에 칸을 더하면 옛 앱이 거절한다 → 새 종류. 기존 정기 결제와 겹치는 항목은 "정기 결제에도 있음" 표시만(자동 합치기 0).
//  · 금액 = 원 단위 정수 문자열(계산은 BigInt). 외화 금액 · 환율 = 소수 문자열(소수 8자리까지, 계산은 10^8 정수, 원 단위 내림). 부동소수 저장 0. 환율은 소유자가 넣는다(시세 받기 0).
//  · 카드 결제: 결제일(1~31) + 이용 기간(전월/당월 + 일, 결제 달 기준). 그 달에 없는 날(31일 · 2월 29~31일)은 그 달 말일. 결제일이 주말 · 공휴일이어도 날짜 그대로 보인다.
//  · 계좌 · 카드 번호 칸 0, 글 칸에 숫자 10자리 이상 연속 거절(V16~V18B와 같은 규칙). 카드 · 기관 이름은 소유자가 적는 글(코드에 기본값 0).
//  · 이력 제목은 "고정 지출 · 항목 n개 · 카드 m장"(금액 · 이름 없음). 화면 문구는 사실만, 권유 문구 0.
// 옛 앱(r88 이하)은 이 종류를 모른다 → 받으면 INVALID_ENTITY_ID로 "업데이트 필요 · 기록 보존". 그래서 쓰기는 고정 지출 문(lb.fixed.door)이 열려야만 한다.
function requireValue(ok,code){if(!ok)throw Object.assign(new Error(code),{code});}

export const FIXED_TYPES=Object.freeze(['FIXED_BOOK']);
export const FIXED_LIMITS=Object.freeze({FIXED_BOOK:1});
export const FIXED_BOOK_ID='main';
export const FIXED_ITEM_MAX=80,FIXED_CARD_MAX=20;
export const FIXED_MAX_BYTES=48*1024;
export const FIXED_NAME_MAX=40,FIXED_CARD_NAME_MAX=20,FIXED_NOTE_MAX=60;
export const FIXED_WEEKS_MAX=12,FIXED_INSTALL_MAX=60;
export const ITEM_KINDS=Object.freeze(['SUB','LIVING','TELECOM','INSTALLMENT','OTHER']);
export const ITEM_KIND_TEXT=Object.freeze({SUB:'구독',LIVING:'생활 고정비',TELECOM:'통신',INSTALLMENT:'할부',OTHER:'기타'});
// 주기: MONTHLY 매달 · WEEKS n~m주마다(weeksMin ~ weeksMax) · INSTALLMENT 할부 회차(installFirst 달부터 installTotal번, 매달 1번). 종류가 할부면 주기도 할부(서로 같이 간다).
export const CYCLES=Object.freeze(['MONTHLY','WEEKS','INSTALLMENT']);
export const CYCLE_TEXT=Object.freeze({MONTHLY:'매달',WEEKS:'몇 주마다',INSTALLMENT:'할부'});
export const CARD_MONTHS=Object.freeze(['PREV','CUR']);
export const CARD_MONTH_TEXT=Object.freeze({PREV:'전월',CUR:'당월'});
// 카드 한 줄의 칸(정확히 이것만). 기간 모름(periodUnknown true)이면 기간 4칸 = null.
export const CARD_KEYS=Object.freeze(['id','name','payDay','startMonth','startDay','endMonth','endDay','periodUnknown','active','note']);
// 고정 지출 한 줄의 칸(정확히 이것만).
//  원화(currency 'KRW'): amountMin ≤ amountMax(원 정수, 같으면 고정 금액), fxAmount · fxRate = null.
//  외화(currency = 원화 밖 3글자): fxAmount(외화 금액) · fxRate(1단위의 원화 값) 필수, amountMin · amountMax = null.
//  payCard = 카드 id 또는 null(카드 목록에 있는 id만). payDay = 매달 결제일 1~31 또는 null(모름). startDate · endDate = 'YYYY-MM-DD' 또는 null.
//  WEEKS만 weeksMin · weeksMax(1~12주), INSTALLMENT만 installTotal(1~60회) · installFirst('YYYY-MM', 첫 회차 달) — 할부는 시작일 · 끝나는 날 칸 = null(회차로 끝이 정해짐).
//  lastPaid = 마지막으로 낸 날(n~m주 주기의 다음 예상일 계산용) 또는 null.
export const ITEM_KEYS=Object.freeze(['id','name','kind','cycle','weeksMin','weeksMax','currency','amountMin','amountMax','fxAmount','fxRate','payCard','payDay','startDate','endDate','installTotal','installFirst','lastPaid','active','note']);

const WON=/^[1-9]\d{0,14}$/;
const DEC=/^(0|[1-9]\d{0,14})(\.\d{1,8})?$/;
const CUR=/^[A-Z]{3}$/;
const MONTH=/^\d{4}-(0[1-9]|1[0-2])$/;
const ID=/^[A-Za-z0-9_-]{1,40}$/,RESERVED_IDS=new Set(['__proto__','constructor','prototype']);
const BAD_CHARS=/[\p{Cc}؜‎‏‪-‮⁦-⁩]/u,LONG_DIGITS=/\d{10,}/;
export const fixedIdOK=v=>typeof v==='string'&&ID.test(v)&&!RESERVED_IDS.has(v);
const dateOK=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const monthOK=v=>typeof v==='string'&&MONTH.test(v);
const bool=v=>typeof v==='boolean';
const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
const dec=v=>typeof v==='string'&&DEC.test(v);
const decPos=v=>dec(v)&&units(v)>0n;
const nullOr=(v,f)=>v===null||f(v);
function shape(v,keys,code){
  requireValue(v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype,code);
  const k=Object.keys(v);requireValue(k.length===keys.length&&keys.every(x=>k.includes(x)),code);
}
function text(v,max,empty=true){
  requireValue(typeof v==='string'&&v.isWellFormed()&&[...v].length<=max&&!BAD_CHARS.test(v)&&(empty||v.trim().length>0),'INVALID_FIXED_TEXT');
  requireValue(!LONG_DIGITS.test(v),'FIXED_TEXT_DIGITS');
}
export const fixedBytes=d=>new TextEncoder().encode(JSON.stringify(d)).length;

// ---- 소수 = 10^8 정수 ----
export const SCALE=100000000n;
export function units(s){const [a,b='']=String(s).split('.');return BigInt(a)*SCALE+BigInt((b+'00000000').slice(0,8));}

// 이용 기간 규칙(결제 달 기준): 시작 ≤ 끝(전월 < 당월), 전월 → 당월이면 시작 일 > 끝 일(한 달을 넘지 않음), 끝이 당월이면 끝 일 < 결제일(결제 뒤 이용분은 그 결제에 들 수 없음).
export function cardPeriodOK(c){
  const r=m=>m==='PREV'?0:1;
  if(r(c.startMonth)>r(c.endMonth))return false;
  if(c.startMonth===c.endMonth&&c.startDay>c.endDay)return false;
  if(c.startMonth==='PREV'&&c.endMonth==='CUR'&&c.startDay<=c.endDay)return false;
  if(c.endMonth==='CUR'&&c.endDay>=c.payDay)return false;
  return true;
}
export function validateCard(c){
  shape(c,CARD_KEYS,'INVALID_FIXED_CARD');
  text(c.name,FIXED_CARD_NAME_MAX,false);text(c.note,FIXED_NOTE_MAX);
  requireValue(fixedIdOK(c.id)&&int(c.payDay,1,31)&&bool(c.periodUnknown)&&bool(c.active),'INVALID_FIXED_CARD');
  if(c.periodUnknown){requireValue(c.startMonth===null&&c.startDay===null&&c.endMonth===null&&c.endDay===null,'FIXED_CARD_PERIOD');return;}
  requireValue(CARD_MONTHS.includes(c.startMonth)&&CARD_MONTHS.includes(c.endMonth)&&int(c.startDay,1,31)&&int(c.endDay,1,31),'FIXED_CARD_PERIOD');
  requireValue(cardPeriodOK(c),'FIXED_CARD_PERIOD');
}
export function validateItem(it){
  shape(it,ITEM_KEYS,'INVALID_FIXED_ITEM');
  text(it.name,FIXED_NAME_MAX,false);text(it.note,FIXED_NOTE_MAX);
  requireValue(fixedIdOK(it.id)&&ITEM_KINDS.includes(it.kind)&&CYCLES.includes(it.cycle)&&typeof it.currency==='string'&&CUR.test(it.currency)&&bool(it.active),'INVALID_FIXED_ITEM');
  requireValue((it.kind==='INSTALLMENT')===(it.cycle==='INSTALLMENT'),'FIXED_KIND_CYCLE');
  if(it.cycle==='WEEKS')requireValue(int(it.weeksMin,1,FIXED_WEEKS_MAX)&&int(it.weeksMax,1,FIXED_WEEKS_MAX)&&it.weeksMin<=it.weeksMax,'FIXED_WEEKS');
  else requireValue(it.weeksMin===null&&it.weeksMax===null,'FIXED_CYCLE_FIELDS');
  if(it.currency==='KRW'){
    requireValue(typeof it.amountMin==='string'&&WON.test(it.amountMin)&&typeof it.amountMax==='string'&&WON.test(it.amountMax),'FIXED_AMOUNT');
    requireValue(BigInt(it.amountMin)<=BigInt(it.amountMax),'FIXED_AMOUNT');
    requireValue(it.fxAmount===null&&it.fxRate===null,'FIXED_FX_FIELDS');
  }else{
    requireValue(it.amountMin===null&&it.amountMax===null,'FIXED_FX_FIELDS');
    requireValue(decPos(it.fxAmount),'FIXED_FX_AMOUNT');
    requireValue(decPos(it.fxRate),'FIXED_FX_RATE');
  }
  requireValue(nullOr(it.payCard,fixedIdOK)&&nullOr(it.payDay,v=>int(v,1,31))&&nullOr(it.startDate,dateOK)&&nullOr(it.endDate,dateOK)&&nullOr(it.lastPaid,dateOK),'INVALID_FIXED_ITEM');
  requireValue(it.startDate===null||it.endDate===null||it.startDate<=it.endDate,'FIXED_DATES');
  if(it.cycle==='INSTALLMENT')requireValue(int(it.installTotal,1,FIXED_INSTALL_MAX)&&monthOK(it.installFirst)&&it.startDate===null&&it.endDate===null,'FIXED_INSTALL');
  else requireValue(it.installTotal===null&&it.installFirst===null,'FIXED_CYCLE_FIELDS');
}
export function validateFixedBook(d){
  shape(d,['cards','items'],'INVALID_FIXED_BOOK');
  requireValue(Array.isArray(d.cards)&&d.cards.length<=FIXED_CARD_MAX,'FIXED_CARD_LIMIT');
  requireValue(Array.isArray(d.items)&&d.items.length<=FIXED_ITEM_MAX,'FIXED_ITEM_LIMIT');
  for(const c of d.cards)validateCard(c);
  for(const it of d.items)validateItem(it);
  requireValue(new Set(d.cards.map(c=>c.id)).size===d.cards.length,'DUPLICATE_FIXED_ID');
  requireValue(new Set(d.items.map(i=>i.id)).size===d.items.length,'DUPLICATE_FIXED_ID');
  const cardIds=new Set(d.cards.map(c=>c.id));
  for(const it of d.items)requireValue(it.payCard===null||cardIds.has(it.payCard),'FIXED_CARD_UNKNOWN');
  requireValue(fixedBytes(d)<=FIXED_MAX_BYTES,'FIXED_TOO_LARGE');
}
export function validateFixedData(type,id,d){
  requireValue(FIXED_TYPES.includes(type)&&id===FIXED_BOOK_ID,'INVALID_ENTITY_ID');
  validateFixedBook(d);
}
// 확정 시점 검사: 종류별 개수 한도만(목록 1장).
export function fixedTransition(v,old,ctx){
  if(!old)requireValue([...ctx.entities.values()].filter(x=>x.entityType===v.entityType).length<FIXED_LIMITS[v.entityType],'APP_ENTITY_LIMIT');
}
// 이력 제목: 보이는 항목 수 · 카드 수만(금액 · 이름 없음).
const activeCount=a=>Array.isArray(a)?a.filter(x=>x?.active===true).length:0;
export function fixedTitle(v){return '고정 지출 · 항목 '+activeCount(v?.data?.items)+'개 · 카드 '+activeCount(v?.data?.cards)+'장';}
export const EMPTY_FIXED_VIEW=Object.freeze({exists:false,cards:[],items:[],heads:[],updatedAt:null});
export function fixedRawView(entities){
  const e=(entities??[]).find(x=>x.entityType==='FIXED_BOOK'&&x.entityId===FIXED_BOOK_ID);
  if(!e)return {exists:false,cards:[],items:[],heads:[],updatedAt:null};
  return {exists:true,cards:Array.isArray(e.data?.cards)?e.data.cards:[],items:Array.isArray(e.data?.items)?e.data.items:[],heads:e.heads??[],updatedAt:e.updatedAt??null};
}

// ---- 쓰기 문 (V16 투자 · V17 대출 · V18B 순자산 문과 같은 방식) ----
// 열림 = ① 이 기기 저장소 lb.fixed.door가 켜짐 ② 금고에 이미 FIXED_BOOK이 있음(다른 기기가 켰다는 뜻이라 첫 기록을 받는 순간 자동으로 열린다).
// 닫혀 있으면 FIXED 기록을 쓰지 않는다(r88 이하 기기 보호). 저장소가 막힌 기기는 이번 실행 동안만 기억한다. 다른 문과 따로다.
export const FIXED_DOOR_KEY='lb.fixed.door';
let memoryDoor=false;
export function fixedDoorOn(storage){try{const v=storage?.getItem(FIXED_DOOR_KEY);return v===null||v===undefined?memoryDoor:v==='1';}catch{return memoryDoor;}}
export function openFixedDoor(storage){try{storage.setItem(FIXED_DOOR_KEY,'1');}catch{memoryDoor=true;}return fixedDoorOn(storage);}
export const fixedInVault=raw=>raw?.exists===true;
export function fixedDoorState({fixed=null,storage=null}={}){
  const device=fixedDoorOn(storage),vault=fixedInVault(fixed);
  return {open:device||vault,device,vault};
}

// ---- 날짜 ----
const pad=n=>String(n).padStart(2,'0');
export const daysIn=m=>new Date(Date.UTC(Number(m.slice(0,4)),Number(m.slice(5,7)),0)).getUTCDate();
export function shiftMonth(m,k){const n=Number(m.slice(0,4))*12+Number(m.slice(5,7))-1+k;return Math.floor(n/12)+'-'+pad(n%12+1);}
// 그 달의 day일(그 달에 없는 날이면 말일).
export const dateAt=(m,day)=>m+'-'+pad(Math.min(day,daysIn(m)));
const dayNo=d=>Math.floor(Date.parse(d+'T12:00:00Z')/86400000);
const dayOf=n=>new Date(n*86400000+43200000).toISOString().slice(0,10);
const monthNo=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7))-1;
const maxD=(a,b)=>a>b?a:b,minD=(a,b)=>a<b?a:b;

// ---- 카드 결제 주기(투영, 저장 0) ----
// M('YYYY-MM') 결제의 결제일 · 이용 기간. 기간 모름이면 기간 = null.
export const cardPayDate=(c,M)=>dateAt(M,c.payDay);
export function cardPeriod(c,M){
  if(c.periodUnknown)return null;
  return {from:dateAt(shiftMonth(M,c.startMonth==='PREV'?-1:0),c.startDay),to:dateAt(shiftMonth(M,c.endMonth==='PREV'?-1:0),c.endDay)};
}
// 오늘 이후(오늘 포함) 첫 결제와 그 결제에 들어가는 이용 기간.
export function cardNext(c,today){
  const m=today.slice(0,7);
  for(let k=0;k<2;k++){const M=shiftMonth(m,k),pay=cardPayDate(c,M);if(pay>=today)return {month:M,pay,period:cardPeriod(c,M)};}
  return null;
}
// date에 쓴 돈이 들어가는 결제(이용 기간에 date가 드는 가장 이른 결제). 기간 모름 · 기간 사이 빈 날이면 null.
export function cardForDate(c,date){
  if(c.periodUnknown)return null;
  const m=date.slice(0,7);
  for(let k=-1;k<=2;k++){const M=shiftMonth(m,k),p=cardPeriod(c,M);if(p.from<=date&&date<=p.to)return {month:M,pay:cardPayDate(c,M),period:p};}
  return null;
}

// ---- 고정 지출 계산(투영, 저장 0) ----
// 한 번 낼 때의 원화 금액 범위: 원화 = 최소 ~ 최대, 외화 = 외화 금액 × 환율(원 단위 내림, 최소 = 최대).
export function itemUnit(it){
  if(it.currency==='KRW')return {min:BigInt(it.amountMin),max:BigInt(it.amountMax)};
  const v=units(it.fxAmount)*units(it.fxRate)/(SCALE*SCALE);
  return {min:v,max:v};
}
// n~m주 주기(간격 g1 ~ g2일)로 낸다고 할 때 [A, B](일 번호) 안에 드는 횟수의 최소 · 최대. L = 기준이 되는 낸 날(일 번호, 모르면 null).
export function weeksCount(L,g1,g2,A,B){
  if(A>B)return {min:0,max:0};
  if(L===null){const D=B-A+1;return {min:Math.floor(D/g2),max:Math.ceil(D/g1)};}
  if(L>B)return {min:0,max:0};
  if(L>=A)return {min:1+Math.floor((B-L)/g2),max:1+Math.floor((B-L)/g1)};
  // 최대: 창에 닿을 수 있는 첫 회차를 창 첫날에 가장 가깝게 두고 가장 짧은 간격으로.
  let k=1;while(L+g2*k<A)k++;
  const p=Math.max(A,L+g1*k),max=p>B?0:1+Math.floor((B-p)/g1);
  // 최소: 창 앞에서 닿을 수 있는 가장 늦은 날 q에서 가장 긴 간격으로 넘는다.
  let q=L;for(let j=1;L+g1*j<=A-1;j++)q=Math.max(q,Math.min(A-1,L+g2*j));
  const t=q+g2,min=t>B?0:1+Math.floor((B-t)/g2);
  return {min,max};
}
// 그 달(month)에 나가는 횟수 범위 {min, max} · 아는 날짜(dates) · 할부 회차(seq).
export function itemMonth(it,month){
  const ms=month+'-01',me=dateAt(month,31),none={min:0,max:0,dates:[],seq:null};
  if(it.cycle==='INSTALLMENT'){
    const k=monthNo(month)-monthNo(it.installFirst)+1;
    if(k<1||k>it.installTotal)return none;
    return {min:1,max:1,dates:it.payDay===null?[]:[dateAt(month,it.payDay)],seq:k};
  }
  const A=maxD(ms,it.startDate??ms),B=minD(me,it.endDate??me);
  if(A>B)return none;
  if(it.cycle==='MONTHLY'){
    if(it.payDay===null){const full=A===ms&&B===me;return {min:full?1:0,max:1,dates:[],seq:null};}
    const d=dateAt(month,it.payDay);
    return d>=A&&d<=B?{min:1,max:1,dates:[d],seq:null}:none;
  }
  const anchor=it.lastPaid??it.startDate;
  const c=weeksCount(anchor===null?null:dayNo(anchor),it.weeksMin*7,it.weeksMax*7,dayNo(A),dayNo(B));
  return {min:c.min,max:c.max,dates:[],seq:null};
}
// 할부 회차: 낸 회차 = 결제일이 오늘 전인 회차(결제일 모름이면 지난 달까지). 남은 회차 · 마지막 달.
export function installState(it,today){
  const month=today.slice(0,7);let paid=0,next=null;
  for(let k=1;k<=it.installTotal;k++){
    const M=shiftMonth(it.installFirst,k-1),due=it.payDay===null?null:dateAt(M,it.payDay);
    const done=due===null?M<month:due<today;
    if(done)paid++;else if(next===null)next={seq:k,month:M,date:due};
  }
  return {total:it.installTotal,paid,left:it.installTotal-paid,next,lastMonth:shiftMonth(it.installFirst,it.installTotal-1)};
}
// 다음 예상일. {date}(하루) · {from,to}(n~m주 범위) · {unknown:true}(결제일 · 낸 날 모름) · {ended:true}(더 나갈 회차 없음).
export function itemNext(it,today){
  const month=today.slice(0,7);
  if(it.cycle==='INSTALLMENT'){const s=installState(it,today);if(!s.next)return {ended:true};return s.next.date?{date:s.next.date,seq:s.next.seq}:{month:s.next.month,seq:s.next.seq};}
  if(it.endDate!==null&&it.endDate<today)return {ended:true};
  if(it.cycle==='MONTHLY'){
    if(it.payDay===null)return {unknown:true};
    for(let k=0;k<=13;k++){
      const d=dateAt(shiftMonth(month,k),it.payDay);
      if(d<today||(it.startDate!==null&&d<it.startDate))continue;
      if(it.endDate!==null&&d>it.endDate)return {ended:true};
      return {date:d};
    }
    return {unknown:true};
  }
  if(it.lastPaid===null&&it.startDate!==null&&it.startDate>=today)return {date:it.startDate};
  const anchor=it.lastPaid??it.startDate;
  if(anchor===null)return {unknown:true};
  const L=dayNo(anchor),T=dayNo(today),g1=it.weeksMin*7,g2=it.weeksMax*7;
  let k=1;while(L+g2*k<T)k++;
  let from=dayOf(Math.max(T,L+g1*k)),to=dayOf(L+g2*k);
  if(it.endDate!==null){if(from>it.endDate)return {ended:true};to=minD(to,it.endDate);}
  return from===to?{date:from}:{from,to};
}
// 정기 결제(FIN_RECURRING) 규칙과 이름이 겹치는 항목 id(표시만, 합치기 0). 이름 키 = 가계부 merchantKey와 같은 규칙(대소문자 · 공백 무시, 숫자 → #).
export const nameKey=s=>String(s??'').toLowerCase().replace(/\s+/g,'').replace(/\d+/g,'#');
export function recurringOverlap(items,rules){
  const keys=new Set((Array.isArray(rules)?rules:[]).filter(r=>r&&!r.hidden).flatMap(r=>[typeof r.match?.merchant==='string'?r.match.merchant:'',nameKey(r.name)]).filter(Boolean));
  return new Set((items??[]).filter(it=>keys.has(nameKey(it.name))).map(it=>it.id));
}
const kindRank=k=>ITEM_KINDS.indexOf(k);
// raw = fixedRawView 결과. today = 'YYYY-MM-DD'. rules = 정기 결제 규칙 목록(읽기만, 겹침 표시용).
export function fixedView(raw,{today,rules=[]}={}){
  requireValue(dateOK(today),'INVALID_FIXED_DATE');
  const month=today.slice(0,7),allCards=raw?.cards??[],allItems=raw?.items??[];
  const cardById=new Map(allCards.map(c=>[c.id,c]));
  const overlap=recurringOverlap(allItems,rules);
  const cardRow=c=>({id:c.id,name:c.name,payDay:c.payDay,startMonth:c.startMonth,startDay:c.startDay,endMonth:c.endMonth,endDay:c.endDay,periodUnknown:c.periodUnknown,active:c.active,note:c.note,
    next:cardNext(c,today),todayPay:cardForDate(c,today),itemCount:allItems.filter(it=>it.active&&it.payCard===c.id).length});
  const itemRow=it=>{
    const unit=itemUnit(it),m=itemMonth(it,month),next=itemNext(it,today),card=it.payCard?cardById.get(it.payCard)??null:null;
    const install=it.cycle==='INSTALLMENT'?installState(it,today):null;
    const ended=Boolean(next.ended);
    const chargeDate=next.date??null,cardPay=card&&chargeDate?cardForDate(card,chargeDate):null;
    return {id:it.id,name:it.name,kind:it.kind,kindText:ITEM_KIND_TEXT[it.kind],cycle:it.cycle,weeksMin:it.weeksMin,weeksMax:it.weeksMax,currency:it.currency,amountMin:it.amountMin,amountMax:it.amountMax,fxAmount:it.fxAmount,fxRate:it.fxRate,
      payCard:it.payCard,cardName:card?.name??null,payDay:it.payDay,startDate:it.startDate,endDate:it.endDate,installTotal:it.installTotal,installFirst:it.installFirst,lastPaid:it.lastPaid,active:it.active,note:it.note,
      unitMin:String(unit.min),unitMax:String(unit.max),countMin:m.min,countMax:m.max,seq:m.seq,monthMin:String(unit.min*BigInt(m.min)),monthMax:String(unit.max*BigInt(m.max)),
      next,ended,install,cardPay,recurring:overlap.has(it.id)};
  };
  const cards=allCards.filter(c=>c.active).map(cardRow),cardsArchived=allCards.filter(c=>!c.active).map(cardRow);
  const rows=allItems.map(itemRow),order=(a,b)=>kindRank(a.kind)-kindRank(b.kind)||(BigInt(b.monthMax)>BigInt(a.monthMax)?1:BigInt(b.monthMax)<BigInt(a.monthMax)?-1:0)||(a.id<b.id?-1:a.id>b.id?1:0);
  const items=rows.filter(r=>r.active).sort(order),archived=rows.filter(r=>!r.active).sort(order);
  const inMonth=items.filter(r=>r.countMax>0);
  const min=inMonth.reduce((n,r)=>n+BigInt(r.monthMin),0n),max=inMonth.reduce((n,r)=>n+BigInt(r.monthMax),0n);
  const groups=ITEM_KINDS.map(k=>{const g=inMonth.filter(r=>r.kind===k);return {kind:k,text:ITEM_KIND_TEXT[k],count:g.length,min:String(g.reduce((n,r)=>n+BigInt(r.monthMin),0n)),max:String(g.reduce((n,r)=>n+BigInt(r.monthMax),0n))};}).filter(g=>g.count>0);
  return {status:items.length||cards.length?'OK':'NONE',today,month,cards,cardsArchived,items,archived,
    total:{min:String(min),max:String(max),count:inMonth.length,outside:items.length-inMonth.length,groups,fx:inMonth.filter(r=>r.currency!=='KRW').length,weeks:inMonth.filter(r=>r.cycle==='WEEKS').length,recurring:items.filter(r=>r.recurring).length}};
}

// ---- 숫자 · 날짜 표시 ----
export const wonText=n=>{const v=BigInt(n),neg=v<0n,s=String(neg?-v:v);return (neg?'-':'')+s.replace(/\B(?=(\d{3})+(?!\d))/g,',');};
export const decText=s=>{if(s===null||s===undefined)return '—';const [a,b]=String(s).split('.');return wonText(a)+(b?'.'+b:'');};
// 천 원 단위로 떨어지면 "5만 5천" · "1억 2천만" 꼴, 아니면 "17,900".
export function wonShort(n){
  const v=BigInt(n);
  if(v<1000n||v%1000n!==0n)return wonText(v);
  const eok=v/100000000n,man=v%100000000n/10000n,cheon=v%10000n/1000n,out=[];
  if(eok>0n)out.push(wonText(eok)+'억');if(man>0n)out.push(wonText(man)+'만');if(cheon>0n)out.push(String(cheon)+'천');
  return out.join(' ');
}
// V21A(V19D D5): 한 화면 안에서 "41,890원"과 "8만 5천 ~ 13만 원"이 섞이지 않게 합계 · 묶음 · 줄 · 범위 모두 쉼표 원 단위.
// "55,000 ~ 70,000원" · 같으면 "17,000원" · "9,900원". (wonShort는 그대로 둠 · 이 화면에서는 쓰지 않음)
export const rangeText=(a,b)=>BigInt(a)===BigInt(b)?wonText(a)+'원':wonText(a)+' ~ '+wonText(b)+'원';
// "12월 15일"(올해가 아니고 92일보다 멀면 "2027년 5월 31일").
export function korDate(d,today){
  const y=d.slice(0,4),m=Number(d.slice(5,7)),day=Number(d.slice(8,10)),far=Math.abs(dayNo(d)-dayNo(today))>92;
  return (y!==today.slice(0,4)&&far?y+'년 ':'')+m+'월 '+day+'일';
}
export function korMonth(M,today){const y=M.slice(0,4),far=Math.abs(monthNo(M)-monthNo(today.slice(0,7)))>3;return (y!==today.slice(0,4)&&far?y+'년 ':'')+Number(M.slice(5,7))+'월';}
export const periodText=(p,today)=>korDate(p.from,today)+' ~ '+korDate(p.to,today);
const dayWord=d=>d===31?'말일':d+'일';   // 31 = 그 달 말일
export const cardRuleText=c=>c.periodUnknown?'매달 '+dayWord(c.payDay)+' 결제 · 이용 기간 모름':'매달 '+dayWord(c.payDay)+' 결제 · '+CARD_MONTH_TEXT[c.startMonth]+' '+dayWord(c.startDay)+' ~ '+CARD_MONTH_TEXT[c.endMonth]+' '+dayWord(c.endDay)+' 이용분';

// ---- 목록 고치기(새 목록을 돌려준다, 입력은 바꾸지 않는다) ----
const err=code=>Object.assign(new Error(code),{code});
const copy=rows=>(rows??[]).map(a=>({...a}));
export function fixedPut(rows,row,max,limitCode){const out=copy(rows),i=out.findIndex(a=>a.id===row.id);if(i<0){if(out.length>=max)throw err(limitCode);out.push({...row});}else out[i]={...row};return out;}
export function fixedSetActive(rows,id,active){const out=copy(rows),i=out.findIndex(a=>a.id===id);if(i<0)throw err('FIXED_UNKNOWN');out[i]={...out[i],active:Boolean(active)};return out;}
// 새 줄(화면이 id를 넘긴다). 주기 · 통화 밖 칸은 null로 맞춘다.
export function cardDraft({id,name='',payDay=15,periodUnknown=false,startMonth='PREV',startDay=1,endMonth='PREV',endDay=31,active=true,note=''}){
  const u=Boolean(periodUnknown);
  return {id,name:String(name).trim(),payDay,startMonth:u?null:startMonth,startDay:u?null:startDay,endMonth:u?null:endMonth,endDay:u?null:endDay,periodUnknown:u,active:Boolean(active),note:String(note??'').trim()};
}
export function itemDraft({id,name='',kind='SUB',cycle='MONTHLY',weeksMin=null,weeksMax=null,currency='KRW',amountMin=null,amountMax=null,fxAmount=null,fxRate=null,payCard=null,payDay=null,startDate=null,endDate=null,installTotal=null,installFirst=null,lastPaid=null,active=true,note=''}){
  const inst=kind==='INSTALLMENT',cy=inst?'INSTALLMENT':cycle==='INSTALLMENT'?'MONTHLY':cycle,won=currency==='KRW';
  return {id,name:String(name).trim(),kind,cycle:cy,weeksMin:cy==='WEEKS'?weeksMin:null,weeksMax:cy==='WEEKS'?weeksMax:null,currency,
    amountMin:won?amountMin:null,amountMax:won?(amountMax??amountMin):null,fxAmount:won?null:fxAmount,fxRate:won?null:fxRate,
    payCard:payCard||null,payDay,startDate:inst?null:startDate,endDate:inst?null:endDate,installTotal:inst?installTotal:null,installFirst:inst?installFirst:null,lastPaid,active:Boolean(active),note:String(note??'').trim()};
}
// 입력 글 → 값. 원 "55,000" · "55000원" → 정수 문자열(1원 이상). 소수 "1,234.50" → "1234.5". 일 "15" · "15일" → 15.
export function parseFixedWon(s,{empty=false}={}){
  const t=String(s??'').replace(/[\s,]/g,'').replace(/원$/,'');
  if(t===''&&empty)return null;
  requireValue(WON.test(t),'FIXED_AMOUNT_INPUT');
  return t;
}
export function parseFixedDecimal(s,{empty=false}={}){
  const t=String(s??'').replace(/[\s,]/g,'');
  if(t===''){if(empty)return null;throw err('FIXED_DECIMAL_INPUT');}
  requireValue(DEC.test(t),'FIXED_DECIMAL_INPUT');
  const [a,b='']=t.split('.'),f=b.replace(/0+$/,''),v=f?a+'.'+f:a;
  requireValue(units(v)>0n,'FIXED_DECIMAL_INPUT');
  return v;
}
export function parseFixedInt(s,lo,hi,code,{empty=false,unit=''}={}){
  let t=String(s??'').replace(/\s/g,'');if(unit)t=t.replace(new RegExp(unit+'$'),'');
  if(t===''&&empty)return null;
  requireValue(/^\d{1,3}$/.test(t)&&Number(t)>=lo&&Number(t)<=hi,code);
  return Number(t);
}
export const parseFixedDay=(s,o={})=>parseFixedInt(s,1,31,'FIXED_DAY_INPUT',{...o,unit:'일'});
export function parseFixedCurrency(s){const t=String(s??'').trim().toUpperCase()||'KRW';requireValue(CUR.test(t),'FIXED_CURRENCY_INPUT');return t;}
export function parseFixedMonth(s){const t=String(s??'').trim().replace(/\./g,'-');requireValue(MONTH.test(t),'FIXED_MONTH_INPUT');return t;}

// ---- 가져오기 (lifebrick-fixed-v1) ----
// 파일 = {format:'lifebrick-fixed-v1', cards?:[카드 줄], items?:[고정 지출 줄], note?:글}. cards · items 중 하나 이상(1줄 이상). 앱의 파일 고르기로 이 기기에서만 읽는다(어디에도 올리지 않음).
// 합치기(카드 · 항목 따로): 같은 id = 그 줄을 파일 값으로 바꿈, 새 id = 뒤에 더함, 파일에 없는 기존 줄 = 그대로. 항목의 payCard는 합친 카드 목록에 있어야 한다.
// 저장 = FIXED_BOOK 1장(연산 1, 줄이 몇 개여도 1번).
export const FIXED_IMPORT_FORMAT='lifebrick-fixed-v1';
export const FIXED_IMPORT_MAX_BYTES=96*1024;
export const FIXED_IMPORT_NOTE_MAX=200;
const stableOf=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stableOf).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stableOf(v[k])).join(',')+'}';
export const fixedStable=stableOf;
export function parseFixedImport(input,{name=null}={}){
  const no=code=>({ok:false,code});
  if(name!==null&&!/\.json$/i.test(String(name)))return no('FIXED_IMPORT_NOT_JSON');
  const bytes=input instanceof Uint8Array?input:input instanceof ArrayBuffer?new Uint8Array(input):typeof input==='string'?new TextEncoder().encode(input):null;
  if(!bytes)return no('FIXED_IMPORT_SHAPE');
  if(bytes.length>FIXED_IMPORT_MAX_BYTES)return no('FIXED_IMPORT_TOO_LARGE');
  let txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return no('FIXED_IMPORT_UTF8');}
  if(txt.charCodeAt(0)===0xFEFF)txt=txt.slice(1);
  let doc;try{doc=JSON.parse(txt);}catch{return no('FIXED_IMPORT_JSON');}
  if(!doc||typeof doc!=='object'||Array.isArray(doc))return no('FIXED_IMPORT_SHAPE');
  const keys=Object.keys(doc);
  if(!keys.includes('format')||!keys.every(k=>['format','cards','items','note'].includes(k))||!(keys.includes('cards')||keys.includes('items')))return no('FIXED_IMPORT_SHAPE');
  if(doc.format!==FIXED_IMPORT_FORMAT)return no('FIXED_IMPORT_FORMAT');
  if(Object.hasOwn(doc,'note')&&!(typeof doc.note==='string'&&doc.note.isWellFormed()&&[...doc.note].length<=FIXED_IMPORT_NOTE_MAX))return no('FIXED_IMPORT_SHAPE');
  const cards=doc.cards??[],items=doc.items??[];
  if(!Array.isArray(cards)||!Array.isArray(items))return no('FIXED_IMPORT_SHAPE');
  if(!cards.length&&!items.length)return no('FIXED_IMPORT_EMPTY');
  try{
    for(const c of cards)validateCard(c);for(const it of items)validateItem(it);
    if(cards.length>FIXED_CARD_MAX)throw err('FIXED_CARD_LIMIT');if(items.length>FIXED_ITEM_MAX)throw err('FIXED_ITEM_LIMIT');
    if(new Set(cards.map(c=>c.id)).size!==cards.length||new Set(items.map(i=>i.id)).size!==items.length)throw err('DUPLICATE_FIXED_ID');
  }catch(e){return no(e?.code??'INVALID_FIXED_ITEM');}
  return {ok:true,cards,items};
}
function mergeRows(oldRows,fileRows){
  const old=copy(oldRows),O=new Map(old.map(a=>[a.id,a]));let added=0,changed=0,same=0;
  const merged=copy(old);
  for(const a of fileRows){
    const o=O.get(a.id);
    if(!o){added++;merged.push({...a});continue;}
    if(stableOf(o)===stableOf(a)){same++;continue;}
    changed++;merged[merged.findIndex(x=>x.id===a.id)]={...a};
  }
  return {added,changed,same,kept:old.filter(a=>!fileRows.some(f=>f.id===a.id)).length,merged};
}
// 기존 목록(raw)과 파일 줄을 합친 결과와 차이. canSave = 새로 · 바뀜이 1건 이상이고 합친 목록이 검사를 통과.
export function fixedImportPlan(raw,file){
  const c=mergeRows(raw?.cards,file.cards??[]),i=mergeRows(raw?.items,file.items??[]);
  const merged={cards:c.merged,items:i.merged};
  let code=null;try{validateFixedBook(merged);}catch(e){code=e?.code??'INVALID_FIXED_ITEM';}
  const pick=x=>({added:x.added,changed:x.changed,same:x.same,kept:x.kept});
  return {cards:pick(c),items:pick(i),merged,code,canSave:code===null&&c.added+c.changed+i.added+i.changed>0};
}
// 목록 저장(추가 · 수정 · 보관 · 다시 보이기 · 가져오기 = 연산 1). ports = {write(type,id,data,heads), doorOpen()}. 문이 닫혔으면 쓰지 않는다.
export async function saveFixedBook(ports,{cards,items,heads=[]}){
  if(!ports.doorOpen())throw err('FIXED_DOOR_CLOSED');
  const data={cards:copy(cards),items:copy(items)};
  validateFixedBook(data);
  return ports.write('FIXED_BOOK',FIXED_BOOK_ID,data,heads);
}
