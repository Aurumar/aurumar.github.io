// V19C 고정 지출 화면(소유자 요청 2026-11-23, 통제탑 지시서 V19C_FIXED_CARDS). 돈 탭 하위 탭 "고정 지출"의 이번 달 나갈 돈(최소 ~ 최대 · 종류별) · 카드 결제(다음 결제일 · 이용 기간 · 오늘 쓰면 언제 나가는지) ·
// 고정 지출 줄(다음 예상일 · 남은 회차 · 끝나는 날 · 금액 범위) · 추가/수정 · 보관 · 다시 보이기 · 고정 지출 파일 가져오기 · 고정 지출 문 켜기 카드.
// 그리기는 app.mjs가 넘기는 포트(h = {el,add,button}, field)로만 한다. 이 파일은 app.mjs를 불러오지 않는다(가짜 DOM 시험에서 그대로 돈다). innerHTML · 인라인 style 0.
// 계산은 fixed-model fixedView(저장 0). 기존 정기 결제(FIN_RECURRING) 규칙은 이름 겹침 표시에만 읽는다(정기 결제 기록을 쓰지 않음 · 자동 합치기 0). 월말 예측(fin-forecast) 계산은 건드리지 않는다.
// 쓰기는 포트가 한다: 모든 바꿈 = 고정 지출 목록 FIXED_BOOK 1장 고쳐 쓰기(연산 1). 고정 지출 문이 닫혀 있으면 켜기 카드만 보이고 쓰기 단추는 없다.
// 문구는 사실만(금액 · 날짜 · 환율). 권유 문구 0. 맨 아래 고정 문구.
import {fixedView,ITEM_KINDS,ITEM_KIND_TEXT,CARD_MONTHS,CARD_MONTH_TEXT,FIXED_ITEM_MAX,FIXED_CARD_MAX,FIXED_NAME_MAX,FIXED_CARD_NAME_MAX,FIXED_NOTE_MAX,FIXED_WEEKS_MAX,FIXED_INSTALL_MAX,
  wonText,decText,rangeText,korDate,korMonth,periodText,cardRuleText,cardPeriod,cardPayDate,cardPeriodOK,shiftMonth,itemUnit,
  parseFixedWon,parseFixedDecimal,parseFixedInt,parseFixedDay,parseFixedCurrency,parseFixedMonth,itemDraft,cardDraft,fixedPut,fixedSetActive,
  parseFixedImport,fixedImportPlan,validateFixedBook,fixedStable} from './fixed-model.mjs';

const eulReul=s=>{const c=[...String(s)].at(-1)?.charCodeAt(0)??0;return c>=0xAC00&&c<=0xD7A3?((c-0xAC00)%28?'을':'를'):'을(를)';};   // V19D: 받침에 맞춘 조사(한글로 안 끝나면 을(를))
export const FIXED_FOOT_TEXT='이 화면은 내가 넣은 금액 · 날짜 · 환율로 계산한 예상이며 실제 결제와 다를 수 있어요.';
export const FIXED_DOOR_TEXT=Object.freeze({
  title:'고정 지출 기록 켜기',
  line:'4기기를 r89 이상으로 올린 뒤 켜기',
  why:'켜기 전에는 이 기기에서 고정 지출 기록을 쓰지 않아요(옛 앱 기기 보호). 다른 기기에서 켜고 기록하면 그 기록을 받는 순간 이 기기도 자동으로 열려요.',
  ask:'PC · 노트북 · Fold · iPad 4기기 모두 r89 이상인가요? 켜면 이 기기부터 고정 지출 기록을 쓸 수 있어요.',
});
export const FIXED_HOW_TEXT='외화는 넣은 환율로 · 몇 주마다는 이번 달에 드는 횟수로 · 할부는 이번 달 회차로 · 끝난 항목은 빼요';
export const FIXED_RECURRING_TEXT='정기 결제 탭과 따로 계산해요 · 겹치는 항목은 "정기 결제에도 있음"으로 보여요(합치지 않음)';
export const FIXED_EMPTY_TEXT='구독 · 생활 고정비 · 통신 · 할부와 카드 결제일을 넣으면 이번 달 나갈 돈과 카드 결제분이 여기에 보여요.';
export const FIXED_CARDS_EMPTY='카드를 넣으면 다음 결제일과 그 결제에 들어가는 이용 기간이 보여요.';
export const FIXED_SAVE_NOTE='바꾸면 고정 지출 목록 1장을 고쳐 써요(저장 1번)';
export const FIXED_PERIOD_UNKNOWN='이용 기간 확인 필요';
export const FIXED_OVERLAP_TAG='정기 결제에도 있음';

// 폭별 배치: >1000 2열(요약 · 카드 · 도구 | 고정 지출 줄) · 그 밖 1열. ≤420 줄 단추를 두 줄로.
export const fixedCols=w=>!Number.isFinite(w)||w>1000?2:1;
export const fixedCompact=w=>Number.isFinite(w)&&w<=420;

// 오류 코드 → 화면 글(모르는 FIXED 코드는 "고정 지출 검사 실패 · 코드").
const ERROR_TEXT={
  FIXED_DOOR_CLOSED:'고정 지출 기록이 꺼져 있어요 · 4기기를 r89 이상으로 올린 뒤 켜 주세요',
  FIXED_NAME:'이름을 넣어 주세요(항목 40자 · 카드 20자까지)',FIXED_AMOUNT_INPUT:'금액은 1원 이상 원 단위 정수로 넣어 주세요(쉼표 가능)',
  FIXED_AMOUNT:'금액 최소가 최대보다 클 수 없어요',FIXED_DECIMAL_INPUT:'외화 금액 · 환율은 0보다 큰 숫자, 소수 8자리까지 넣어 주세요',
  FIXED_CURRENCY_INPUT:'통화는 영문 3글자로 넣어 주세요(원화는 비워 둠 · 예: USD)',FIXED_FX_AMOUNT:'외화 금액을 넣어 주세요',FIXED_FX_RATE:'외화는 환율(1단위 = 원)을 넣어 주세요',
  FIXED_DAY_INPUT:'날은 1~31로 넣어 주세요',FIXED_WEEKS_INPUT:'주는 1~12로 넣어 주세요',FIXED_WEEKS:'최소 주가 최대 주보다 클 수 없어요',
  FIXED_INSTALL_INPUT:'할부 총 회차는 1~60회로 넣어 주세요',FIXED_MONTH_INPUT:'첫 회차 달은 YYYY-MM으로 넣어 주세요',
  FIXED_DATE:'날짜는 YYYY-MM-DD로 넣어 주세요',FIXED_DATES:'끝나는 날은 시작일 뒤여야 해요',FIXED_FUTURE:'마지막으로 낸 날은 오늘 뒤일 수 없어요',
  FIXED_CARD_PERIOD:'이용 기간을 확인해 주세요(시작 ≤ 끝 · 한 달 안 · 당월 끝 날은 결제일 전)',FIXED_CARD_UNKNOWN:'결제 수단 카드가 목록에 없어요',
  FIXED_TEXT_DIGITS:'글 칸에 숫자 10자리 이상을 적을 수 없어요(카드 · 계좌번호 보호)',INVALID_FIXED_TEXT:'이름 40자(카드 20자) · 메모 60자까지, 제어 문자 없이 넣어 주세요',
  FIXED_ITEM_LIMIT:'고정 지출은 80개까지 넣을 수 있어요',FIXED_CARD_LIMIT:'카드는 20장까지 넣을 수 있어요',FIXED_UNKNOWN:'없는 줄이에요 · 화면을 새로 고쳐 주세요',FIXED_SAME:'바뀐 것이 없어 저장하지 않아요',
  FIXED_IMPORT_NONE:'고정 지출 파일을 먼저 골라 주세요',FIXED_IMPORT_NOT_JSON:'.json 파일만 가져올 수 있어요',FIXED_IMPORT_TOO_LARGE:'96KB보다 큰 파일은 가져올 수 없어요',
  FIXED_IMPORT_UTF8:'UTF-8 글자가 아닌 파일이에요',FIXED_IMPORT_JSON:'JSON 형식이 아닌 파일이에요',FIXED_IMPORT_SHAPE:'파일 모양이 달라요(format과 cards · items 중 하나 이상, note는 선택)',
  FIXED_IMPORT_FORMAT:'형식 이름이 달라요(lifebrick-fixed-v1)',FIXED_IMPORT_EMPTY:'파일에 카드 · 고정 지출 줄이 없어요',
  DUPLICATE_FIXED_ID:'같은 id가 두 번 있어요',FIXED_KIND_CYCLE:'종류가 할부면 주기도 할부여야 해요',FIXED_CYCLE_FIELDS:'주기에 맞지 않는 칸이 있어요',FIXED_FX_FIELDS:'통화에 맞지 않는 금액 칸이 있어요',
  FIXED_INSTALL:'할부는 총 회차 · 첫 회차 달이 필요하고 시작일 · 끝나는 날 칸은 비워요',FIXED_TOO_LARGE:'고정 지출 목록이 너무 커요(48KB까지)',
};
export const fixedErrorText=code=>ERROR_TEXT[code]??(typeof code==='string'&&(code.startsWith('FIXED_')||code.startsWith('INVALID_FIXED'))?'고정 지출 검사 실패 · '+code:null);
const fail=code=>Object.assign(new Error(code),{code});
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const dayOK=v=>DAY.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;   // 13월 같은 글도 오류 글로(던지지 않음)

// ---- 글 조각 ----
export const cycleText=r=>r.cycle==='WEEKS'?(r.weeksMin===r.weeksMax?r.weeksMin+'주마다':r.weeksMin+'~'+r.weeksMax+'주마다'):r.cycle==='INSTALLMENT'?'할부 '+r.installTotal+'회':'매달'+(r.payDay?' '+r.payDay+'일':'');
// 카드 결제 줄: "다음 결제 12월 15일 · 11월 3일 ~ 12월 2일 이용분". 기간 모름 = "다음 결제 12월 15일"만(V21A: "이용 기간 확인 필요"는 이름 옆 태그 1곳만).
export function cardNextLine(r,today){
  const n=r.next,head=(n.pay===today?'오늘 결제 ':'다음 결제 ')+korDate(n.pay,today);
  return n.period?head+' · '+periodText(n.period,today)+' 이용분':head;
}
// 카드 줄의 규칙 글: 기간 모름이면 결제일만("매달 15일 결제"), 기간은 태그가 알린다. 가져오기 미리보기는 태그가 없어 cardRuleText 그대로("· 이용 기간 모름").
const cardRuleLine=r=>r.periodUnknown?'매달 '+(r.payDay===31?'말일':r.payDay+'일')+' 결제':cardRuleText(r);
// 오늘 쓴 돈이 나가는 날: "오늘 쓰면 12월 15일에 나가요". 기간 모름 · 기간 사이 빈 날이면 null(빈 날은 화면이 따로 알림).
export const cardTodayLine=(r,today)=>r.todayPay?'오늘 쓰면 '+korDate(r.todayPay.pay,today)+'에 나가요':null;
export function amountLine(r){
  if(r.currency!=='KRW')return decText(r.fxAmount)+' '+r.currency+' × 환율 '+decText(r.fxRate)+'원 = '+wonText(r.unitMin)+'원';
  return rangeText(r.unitMin,r.unitMax);
}
export function monthLine(r){
  if(r.countMax===0)return '이번 달 없음';
  const times=r.countMin===r.countMax?r.countMax+'번':r.countMin+'~'+r.countMax+'번';
  return '이번 달 '+(r.seq?r.seq+'회차':times)+' · '+rangeText(r.monthMin,r.monthMax);
}
export function nextLine(r,today){
  const n=r.next;
  if(n.ended)return '끝남 · 더 나갈 회차 없음';
  if(n.unknown)return r.cycle==='WEEKS'?'마지막으로 낸 날을 넣으면 다음 예상일이 보여요':'결제일 모름 · 매달 결제일을 넣으면 날짜가 보여요';
  if(n.from)return '다음 예상 '+korDate(n.from,today)+' ~ '+korDate(n.to,today)+(r.lastPaid?' · 마지막으로 낸 날 '+korDate(r.lastPaid,today)+' 기준':'');
  if(n.date)return '다음 예상 '+korDate(n.date,today);
  return '다음 회차 '+korMonth(n.month,today)+' · 결제일 모름';
}
export function endLine(r,today){
  if(r.install){const s=r.install;return s.total+'회 중 '+s.left+'회 남음 · '+korMonth(s.lastMonth,today)+'까지';}
  return r.endDate?korDate(r.endDate,today)+'까지':null;
}
export function payLine(r,today){
  if(!r.cardName)return null;
  return r.cardPay?r.cardName+' · '+korDate(r.cardPay.pay,today)+' 결제분':r.cardName;
}

// ---- 작은 조각 ----
function card(h,key,title,sub){const {el,add}=h,c=el('section',null,'panel fixed-card fixed-'+key);c.dataset.card=key;add(c,el('h2',title,'fixed-card-title'));if(sub)add(c,el('p',sub,'muted small fixed-card-sub'));return c;}
function navOnly(b){b.dataset.navOnly='1';return b;}
export function footNode(h){const p=h.el('p',FIXED_FOOT_TEXT,'fixed-foot');p.setAttribute('role','note');return p;}
const tag=(h,t,c)=>h.el('span',t,'fixed-tag'+(c?' '+c:''));

function summaryCard(h,v){
  const {el,add}=h,t=v.total,c=card(h,'sum','이번 달 나갈 돈',korMonth(v.month,v.today)+' · 고정 지출 '+t.count+'개');
  add(c,add(el('div',null,'fixed-total'),el('span',korMonth(v.month,v.today)+' 고정 지출','fixed-total-label'),el('strong',rangeText(t.min,t.max),'fixed-total-value'),
    t.min!==t.max?el('span','최소 ~ 최대 · 금액 범위 · 몇 주마다 횟수 범위','small fixed-total-foot'):null));
  if(t.groups.length){
    const list=el('div',null,'fixed-groups');list.setAttribute('role','list');
    for(const g of t.groups){const row=add(el('p',null,'fixed-group'),el('span',g.text+' '+g.count+'개','fixed-group-name'),el('span',rangeText(g.min,g.max),'fixed-group-num'));row.dataset.kind=g.kind;row.setAttribute('role','listitem');add(list,row);}
    add(c,list);
  }
  if(t.outside)add(c,el('p','이번 달에 없는 항목 '+t.outside+'개(끝남 · 아직 시작 전 · 할부 끝)는 합계에 넣지 않아요','muted small fixed-outside'));
  add(c,el('p',FIXED_HOW_TEXT,'muted small fixed-how'));
  if(t.recurring)add(c,el('p',FIXED_RECURRING_TEXT,'small fixed-recurring-line'));
  return c;
}
function cardRowNode(h,r,today,act,{compact=false}={}){
  const {el,add,button}=h,row=el('div',null,'fixed-card-row'+(compact?' compact':''));row.dataset.cardId=r.id;
  add(row,add(el('div',null,'fixed-row-head'),el('strong',r.name,'fixed-name'),r.periodUnknown?tag(h,FIXED_PERIOD_UNKNOWN,'fixed-warn'):null));
  add(row,el('p',cardNextLine(r,today),'fixed-pay-line'));
  const now=cardTodayLine(r,today);
  if(now)add(row,el('p',now,'small fixed-today-line'));
  else if(!r.periodUnknown)add(row,el('p','오늘은 어느 이용 기간에도 들지 않아요 · '+FIXED_PERIOD_UNKNOWN,'small fixed-today-line fixed-warn-line'));
  add(row,el('p',cardRuleLine(r)+(r.itemCount?' · 이 카드로 내는 고정 지출 '+r.itemCount+'개':'')+(r.note?' · '+r.note:''),'muted small fixed-card-rule'));
  if(act?.editCard)add(row,add(el('div',null,'button-row fixed-row-acts'),navOnly(button('수정',()=>act.editCard(r.id),'secondary fixed-card-edit-go')),navOnly(button('보관',()=>act.archiveCard(r.id),'secondary fixed-card-archive-go'))));
  return row;
}
function itemRowNode(h,r,today,act,{compact=false}={}){
  const {el,add,button}=h,row=el('div',null,'fixed-row'+(compact?' compact':'')+(r.countMax===0?' outside':''));row.dataset.item=r.id;
  add(row,add(el('div',null,'fixed-row-head'),el('strong',r.name,'fixed-name'),tag(h,r.kindText),tag(h,cycleText(r)),r.recurring?tag(h,FIXED_OVERLAP_TAG,'fixed-overlap'):null,r.ended?tag(h,'끝남','fixed-ended'):null));
  add(row,add(el('p',null,'fixed-nums'),el('span',amountLine(r),'fixed-amount'),el('span',monthLine(r),'small fixed-month')));
  add(row,el('p',nextLine(r,today),'small fixed-next'));
  const end=endLine(r,today),pay=payLine(r,today);
  if(end||pay)add(row,el('p',[pay,end].filter(Boolean).join(' · '),'small fixed-end'));
  if(r.note)add(row,el('p',r.note,'muted small fixed-note'));
  if(act?.editItem)add(row,add(el('div',null,'button-row fixed-row-acts'),navOnly(button('수정',()=>act.editItem(r.id),'secondary fixed-edit-go')),navOnly(button('보관',()=>act.archiveItem(r.id),'secondary fixed-archive-go'))));
  return row;
}
function archivedNode(h,rows,label,reopen){
  const {el,add,button}=h;if(!rows.length)return null;
  const d=el('details',null,'fixed-archived');
  add(d,el('summary','보관한 '+label+' '+rows.length+'개 · 합계에 넣지 않아요(지우지 않았어요)','fixed-archived-sum'));
  for(const r of rows){const li=add(el('div',null,'fixed-archived-row'),el('span',r.name+(r.kindText?' · '+r.kindText:''),'small'),reopen?navOnly(button('다시 보이기',()=>reopen(r.id),'secondary fixed-reopen-go')):null);li.dataset.id=r.id;add(d,li);}
  return d;
}
function cardsCard(h,v,act,o){
  const {el,add}=h,c=card(h,'cards','카드 결제',v.cards.length?'카드마다 다음 결제일 · 그 결제에 들어가는 이용 기간':null);
  if(!v.cards.length)add(c,el('p',FIXED_CARDS_EMPTY,'muted small'));
  const list=el('div',null,'fixed-card-list');list.setAttribute('role','list');
  for(const r of v.cards){const n=cardRowNode(h,r,v.today,act,o);n.setAttribute('role','listitem');add(list,n);}
  add(c,list,archivedNode(h,v.cardsArchived,'카드',act?.reopenCard));
  return c;
}
function itemsCard(h,v,act,o){
  const {el,add}=h,c=card(h,'items','고정 지출 '+v.items.length+'개','구독 → 생활 고정비 → 통신 → 할부 → 기타 · 묶음 안은 이번 달 금액 큰 순');
  const list=el('div',null,'fixed-list');list.setAttribute('role','list');
  for(const r of v.items){const n=itemRowNode(h,r,v.today,act,o);n.setAttribute('role','listitem');add(list,n);}
  add(c,list,archivedNode(h,v.archived,'항목',act?.reopenItem));
  return c;
}
function toolsCard(h,act,{count=0}={}){
  const {el,add,button}=h,c=card(h,'tools','고정 지출 넣기');
  const row=el('div',null,'button-row');
  if(act?.addItem)add(row,navOnly(button('고정 지출 추가',()=>act.addItem(),count?'secondary fixed-add-go':'primary fixed-add-go')));
  if(act?.addCard)add(row,navOnly(button('카드 추가',()=>act.addCard(),'secondary fixed-card-add-go')));
  if(act?.importFixed)add(row,navOnly(button('고정 지출 파일 가져오기',()=>act.importFixed(),'secondary fixed-import-go')));
  add(c,row,el('p',FIXED_SAVE_NOTE+' · 보관 = 합계에서 빼기(지우지 않음)','muted small'));
  return c;
}
function doorCard(h,act){
  const {el,add,button}=h,c=card(h,'door',FIXED_DOOR_TEXT.title);
  add(c,el('p',FIXED_DOOR_TEXT.line,'fixed-door-line'),el('p',FIXED_DOOR_TEXT.why,'muted small'));
  const ask=add(el('div',null,'fixed-door-ask'),el('p',FIXED_DOOR_TEXT.ask,'small fixed-door-q'));ask.hidden=true;
  if(act?.openDoor)add(ask,add(el('div',null,'button-row'),navOnly(button('네, 켜기',()=>act.openDoor(),'primary fixed-door-yes'))));
  const go=navOnly(button('켜기',()=>{ask.hidden=false;go.hidden=true;},'secondary fixed-door-go'));
  add(c,add(el('div',null,'button-row'),go),ask);
  return c;
}

// 화면 전체. ctx = {h, raw(금고 fixedRawView), rules(정기 결제 규칙, 읽기만), today, door({open}), width, act:{openDoor, addItem, editItem, archiveItem, reopenItem, addCard, editCard, archiveCard, reopenCard, importFixed}}
// 돌려주는 값 = {status:'DOOR_CLOSED'|'NONE'|'OK', view, cols}(시험 · 앱이 읽기만). 고정 문구는 모든 상태에서 맨 아래.
export function renderFixed(root,ctx){
  const {h,raw=null,rules=[],today,door=null,width,act={}}=ctx,{el,add}=h;
  const page=el('div',null,'fixed-page');page.id='fixed-page';
  const end=(status,view,cols)=>{add(page,footNode(h));root.append(page);return {status,view,cols};};
  if(!door?.open){add(page,doorCard(h,act));return end('DOOR_CLOSED',null,null);}
  const v=fixedView(raw??{cards:[],items:[]},{today,rules});
  const cols=fixedCols(width),o={compact:fixedCompact(width)};
  const tools=toolsCard(h,act,{count:v.items.length});
  if(v.status!=='OK'){
    const c=card(h,'empty','아직 넣은 고정 지출이 없어요');add(c,el('p',FIXED_EMPTY_TEXT,'small'),archivedNode(h,v.archived,'항목',act?.reopenItem),archivedNode(h,v.cardsArchived,'카드',act?.reopenCard));
    add(page,add(el('div',null,'fixed-grid fixed-cols-1'),add(el('div',null,'fixed-col'),c,tools)));
    return end('NONE',v,1);
  }
  const grid=el('div',null,'fixed-grid fixed-cols-'+cols);grid.dataset.cols=String(cols);
  const sum=summaryCard(h,v),cards=cardsCard(h,v,act,o),items=itemsCard(h,v,act,o);
  if(cols===2)add(grid,add(el('div',null,'fixed-col'),sum,cards,tools),add(el('div',null,'fixed-col'),items));
  else add(grid,add(el('div',null,'fixed-col'),sum,cards,items,tools));
  add(page,grid);
  return end('OK',v,cols);
}

// ---- 시트 공통 ----
const findRow=(rows,id)=>(rows??[]).find(a=>a.id===id)??null;
function readText(input,max,{need=false}={}){const s=String(input.value??'').trim();if(/\d{10,}/.test(s))throw fail('FIXED_TEXT_DIGITS');if([...s].length>max)throw fail('INVALID_FIXED_TEXT');if(need&&!s)throw fail('FIXED_NAME');return s;}
function readDate(input,{today=null}={}){const d=String(input.value??'').trim();if(!d)return null;if(!dayOK(d))throw fail('FIXED_DATE');if(today&&d>today)throw fail('FIXED_FUTURE');return d;}
const str=v=>v===null||v===undefined?'':String(v);
// 저장 직전 공통: 목록이 같으면 저장하지 않음 · 검사기 통과 · ctx.save({cards, items, heads}) 1번.
async function commit(ctx,next,notice){
  const old={cards:ctx.raw?.cards??[],items:ctx.raw?.items??[]};
  if(fixedStable(next)===fixedStable(old))throw fail('FIXED_SAME');
  validateFixedBook(next);
  await ctx.save({cards:next.cards,items:next.items,heads:[...(ctx.raw?.heads??[])]});
  return {notice};
}

// ---- 고정 지출 추가 · 수정 시트 ----
// ctx = {h, field, raw, today, id(수정할 항목 id, 없으면 추가), newId(), save({cards, items, heads}) → Promise}
// 칸: 종류 · 이름 · 주기(할부 밖) · (몇 주마다) 최소 주 · 최대 주 · 마지막으로 낸 날 · 통화 · (원화) 금액 최소 · 최대 · (외화) 외화 금액 · 환율 · 결제 수단 · 매달 결제일 ·
//     (할부 밖) 시작일 · 끝나는 날 · (할부) 총 회차 · 첫 회차 달 · 메모.
export function fixedItemForm(root,ctx){
  const {h,field,raw,today}=ctx,{el,add}=h,items=raw?.items??[],cards=raw?.cards??[],old=ctx.id?findRow(items,ctx.id):null;
  if(ctx.id&&!old){add(root,el('p',ERROR_TEXT.FIXED_UNKNOWN,'empty'));return async()=>{throw fail('FIXED_UNKNOWN');};}
  if(!old&&items.length>=FIXED_ITEM_MAX){add(root,el('p',ERROR_TEXT.FIXED_ITEM_LIMIT,'empty'));return async()=>{throw fail('FIXED_ITEM_LIMIT');};}
  const grid=el('div',null,'field-grid');add(root,grid);
  const kind=field(grid,'종류','select',old?.kind??'SUB',ITEM_KINDS.map(k=>[k,ITEM_KIND_TEXT[k]]));
  const name=field(grid,'이름','text',old?.name??'');name.maxLength=FIXED_NAME_MAX;name.placeholder='예: 합성 구독';
  const cycleBox=el('div',null,'field-grid fixed-opt fixed-opt-cycle');add(root,cycleBox);
  const cycle=field(cycleBox,'주기','select',old&&old.cycle!=='INSTALLMENT'?old.cycle:'MONTHLY',[['MONTHLY','매달'],['WEEKS','몇 주마다 (예: 3~4주)']]);
  const weeksBox=el('div',null,'field-grid fixed-opt fixed-opt-weeks');add(root,weeksBox);
  const wMin=field(weeksBox,'최소 주 (1~12)','text',str(old?.weeksMin));wMin.inputMode='numeric';
  const wMax=field(weeksBox,'최대 주 (1~12 · 비우면 최소와 같음)','text',str(old?.weeksMax));wMax.inputMode='numeric';
  const last=field(weeksBox,'마지막으로 낸 날 (다음 예상일 계산용)','date',old?.lastPaid??'');last.max=today;
  const curBox=el('div',null,'field-grid');add(root,curBox);
  const cur=field(curBox,'통화 (원화는 비워 둠 · 외화는 영문 3글자 · 예: USD)','text',old&&old.currency!=='KRW'?old.currency:'');cur.maxLength=3;
  const wonBox=el('div',null,'field-grid fixed-opt fixed-opt-won');add(root,wonBox);
  const aMin=field(wonBox,'금액 최소 (원)','text',str(old?.amountMin));aMin.inputMode='numeric';
  const aMax=field(wonBox,'금액 최대 (원 · 비우면 고정 금액)','text',old&&old.amountMax!==old.amountMin?str(old.amountMax):'');aMax.inputMode='numeric';
  const fxBox=el('div',null,'field-grid fixed-opt fixed-opt-fx');add(root,fxBox);
  const fxAmount=field(fxBox,'외화 금액','text',str(old?.fxAmount));fxAmount.inputMode='decimal';
  const fxRate=field(fxBox,'환율 (1단위 = 원 · 직접 넣어요)','text',str(old?.fxRate));fxRate.inputMode='decimal';
  const payBox=el('div',null,'field-grid');add(root,payBox);
  const cardOpts=[['','카드 아님 · 이체 등'],...cards.filter(c=>c.active||c.id===old?.payCard).map(c=>[c.id,c.name])];
  const pay=field(payBox,'결제 수단','select',old?.payCard??'',cardOpts);
  const day=field(payBox,'매달 결제일 (1~31 · 비우면 모름)','text',str(old?.payDay));day.inputMode='numeric';
  const dateBox=el('div',null,'field-grid fixed-opt fixed-opt-dates');add(root,dateBox);
  const start=field(dateBox,'시작일 (선택)','date',old?.startDate??'');
  const endD=field(dateBox,'끝나는 날 (선택)','date',old?.endDate??'');
  const instBox=el('div',null,'field-grid fixed-opt fixed-opt-install');add(root,instBox);
  const total=field(instBox,'할부 총 회차 (1~60)','text',str(old?.installTotal));total.inputMode='numeric';
  const first=field(instBox,'첫 회차 달 (YYYY-MM)','text',old?.installFirst??today.slice(0,7));first.maxLength=7;
  const more=el('div',null,'field-grid');add(root,more);
  const note=field(more,'메모 (선택 · 60자)','text',old?.note??'');note.maxLength=FIXED_NOTE_MAX;
  add(root,el('p','카드 · 계좌번호는 넣지 않아요 · 글 칸에 숫자 10자리 이상은 막아요 · 환율은 직접 넣어요 · '+FIXED_SAVE_NOTE,'muted small'));
  const curNow=()=>String(cur.value??'').trim().toUpperCase()||'KRW';
  const paint=()=>{const inst=kind.value==='INSTALLMENT',won=curNow()==='KRW';cycleBox.hidden=inst;weeksBox.hidden=inst||cycle.value!=='WEEKS';dateBox.hidden=inst;instBox.hidden=!inst;wonBox.hidden=!won;fxBox.hidden=won;};
  for(const t of ['input','change'])for(const n of [kind,cycle,cur])n.addEventListener(t,paint);
  paint();
  const read=()=>{
    const k=ITEM_KINDS.includes(kind.value)?kind.value:'OTHER',inst=k==='INSTALLMENT',cy=inst?'INSTALLMENT':cycle.value==='WEEKS'?'WEEKS':'MONTHLY';
    const n=readText(name,FIXED_NAME_MAX,{need:true});
    const c=parseFixedCurrency(cur.value);
    const base={id:old?.id??ctx.newId(),name:n,kind:k,cycle:cy,currency:c,payCard:String(pay.value??'')||null,payDay:parseFixedDay(day.value,{empty:true}),active:old?old.active:true,note:readText(note,FIXED_NOTE_MAX),lastPaid:old?.lastPaid??null};
    if(c==='KRW'){const a=parseFixedWon(aMin.value),b=parseFixedWon(aMax.value,{empty:true});Object.assign(base,{amountMin:a,amountMax:b??a});}
    else Object.assign(base,{fxAmount:parseFixedDecimal(fxAmount.value),fxRate:parseFixedDecimal(fxRate.value,{empty:true})});
    if(c!=='KRW'&&base.fxRate===null)throw fail('FIXED_FX_RATE');
    if(cy==='WEEKS'){const a=parseFixedInt(wMin.value,1,FIXED_WEEKS_MAX,'FIXED_WEEKS_INPUT'),b=parseFixedInt(wMax.value,1,FIXED_WEEKS_MAX,'FIXED_WEEKS_INPUT',{empty:true});Object.assign(base,{weeksMin:a,weeksMax:b??a,lastPaid:readDate(last,{today})});}
    if(inst)Object.assign(base,{installTotal:parseFixedInt(total.value,1,FIXED_INSTALL_MAX,'FIXED_INSTALL_INPUT'),installFirst:parseFixedMonth(first.value)});
    else Object.assign(base,{startDate:readDate(start),endDate:readDate(endD)});
    return itemDraft(base);
  };
  const save=async()=>{const it=read();return commit(ctx,{cards:cards.map(x=>({...x})),items:fixedPut(items,it,FIXED_ITEM_MAX,'FIXED_ITEM_LIMIT')},old?'고정 지출 고침 · '+it.name:'고정 지출 추가 · '+it.name);};
  save.read=read;
  return save;
}
// ---- 카드 추가 · 수정 시트 ----
// 칸: 카드 이름 · 결제일 · 이용 기간 모름 · (기간) 시작 달(전월/당월) · 시작 일 · 끝 달 · 끝 일 · 메모. 아래에 "12월 15일 결제 = 11월 3일 ~ 12월 2일 이용분" 미리보기.
export function fixedCardForm(root,ctx){
  const {h,field,raw,today}=ctx,{el,add}=h,cards=raw?.cards??[],old=ctx.id?findRow(cards,ctx.id):null;
  if(ctx.id&&!old){add(root,el('p',ERROR_TEXT.FIXED_UNKNOWN,'empty'));return async()=>{throw fail('FIXED_UNKNOWN');};}
  if(!old&&cards.length>=FIXED_CARD_MAX){add(root,el('p',ERROR_TEXT.FIXED_CARD_LIMIT,'empty'));return async()=>{throw fail('FIXED_CARD_LIMIT');};}
  const grid=el('div',null,'field-grid');add(root,grid);
  const name=field(grid,'카드 이름','text',old?.name??'');name.maxLength=FIXED_CARD_NAME_MAX;name.placeholder='예: 합성카드A';
  const payDay=field(grid,'결제일 (1~31)','text',str(old?.payDay));payDay.inputMode='numeric';
  const unknown=field(grid,'이용 기간 모름','checkbox',old?.periodUnknown??false);
  const box=el('div',null,'field-grid fixed-opt fixed-opt-period');add(root,box);
  const months=CARD_MONTHS.map(m=>[m,CARD_MONTH_TEXT[m]]);
  const sM=field(box,'이용 시작 달','select',old?.startMonth??'PREV',months);
  const sD=field(box,'이용 시작 일 (1~31)','text',str(old?.startDay));sD.inputMode='numeric';
  const eM=field(box,'이용 끝 달','select',old?.endMonth??'CUR',months);
  const eD=field(box,'이용 끝 일 (1~31 · 31 = 말일)','text',str(old?.endDay));eD.inputMode='numeric';
  const more=el('div',null,'field-grid');add(root,more);
  const note=field(more,'메모 (선택 · 60자)','text',old?.note??'');note.maxLength=FIXED_NOTE_MAX;
  const preview=el('p',null,'small fixed-card-preview');preview.setAttribute('role','status');add(root,preview);
  add(root,el('p','카드번호는 넣지 않아요 · 이용 기간은 결제 달 기준(전월 = 결제 전 달) · 그 달에 없는 날은 말일 · '+FIXED_SAVE_NOTE,'muted small'));
  const read=()=>{
    const n=readText(name,FIXED_CARD_NAME_MAX,{need:true}),u=Boolean(unknown.checked);
    const base={id:old?.id??ctx.newId(),name:n,payDay:parseFixedDay(payDay.value),periodUnknown:u,active:old?old.active:true,note:readText(note,FIXED_NOTE_MAX)};
    if(!u)Object.assign(base,{startMonth:sM.value==='CUR'?'CUR':'PREV',startDay:parseFixedDay(sD.value),endMonth:eM.value==='PREV'?'PREV':'CUR',endDay:parseFixedDay(eD.value)});
    const c=cardDraft(base);
    if(!u&&!cardPeriodOK(c))throw fail('FIXED_CARD_PERIOD');
    return c;
  };
  const paint=()=>{
    box.hidden=Boolean(unknown.checked);
    let t;try{const c=read(),M=shiftMonth(today.slice(0,7),1),p=cardPeriod(c,M);t='예: '+korDate(cardPayDate(c,M),today)+' 결제 = '+(p?periodText(p,today)+' 이용분':FIXED_PERIOD_UNKNOWN);}catch(e){t=e?.code==='FIXED_NAME'?'이름 · 결제일 · 이용 기간을 넣으면 예시가 보여요':fixedErrorText(e?.code)??'';}
    preview.textContent=t;
  };
  for(const t of ['input','change'])for(const n of [name,payDay,unknown,sM,sD,eM,eD])n.addEventListener(t,paint);
  paint();
  const save=async()=>{const c=read();return commit(ctx,{cards:fixedPut(cards,c,FIXED_CARD_MAX,'FIXED_CARD_LIMIT'),items:(raw?.items??[]).map(x=>({...x}))},old?'카드 고침 · '+c.name:'카드 추가 · '+c.name);};
  save.read=read;
  return save;
}
// ---- 보관 · 다시 보이기 확인 시트(지우지 않음). ctx.target = 'item' | 'card' ----
export function fixedArchiveForm(root,ctx){
  const {h,raw}=ctx,{el,add}=h,isCard=ctx.target==='card',rows=isCard?raw?.cards??[]:raw?.items??[],old=findRow(rows,ctx.id),on=ctx.active===true;
  if(!old){add(root,el('p',ERROR_TEXT.FIXED_UNKNOWN,'empty'));return async()=>{throw fail('FIXED_UNKNOWN');};}
  const used=isCard?(raw?.items??[]).filter(it=>it.active&&it.payCard===old.id).length:0;
  add(root,el('p',on?old.name+eulReul(old.name)+' 다시 보여요.':old.name+eulReul(old.name)+' 보관해요. '+(isCard?'카드 결제 목록에서 빼고':'합계에서 빼고')+' 지우지 않아요(다시 보이기 가능).','fixed-sheet-head'),
    used?el('p','이 카드로 내는 고정 지출 '+used+'개는 그대로 둬요','small'):null,
    el('p',FIXED_SAVE_NOTE,'muted small'));
  return async()=>{
    const next={cards:isCard?fixedSetActive(raw.cards,old.id,on):(raw?.cards??[]).map(x=>({...x})),items:isCard?(raw?.items??[]).map(x=>({...x})):fixedSetActive(raw.items,old.id,on)};
    return commit(ctx,next,(on?'다시 보임 · ':'보관 · ')+old.name);
  };
}

// ---- 고정 지출 파일 가져오기 시트 ----
// 고른 파일을 읽어 미리보기 · 기존 목록과의 차이를 보인다. 검사 실패 · 바뀐 것 없음이면 저장 단추를 막는다. 저장 = 고정 지출 목록 1장(연산 1).
// V21A: 새로 0·바뀜 0 = 같은 파일이 이미 저장돼 있음 → 오류처럼 읽히지 않게 안내 글(그대로 n개 · 이번 달 나갈 돈 · 마지막 저장 날). 저장 단추는 그대로 막음.
export const IMPORT_SAME_TEXT='이미 같은 내용이 저장돼 있어요';
const savedDay=u=>{const t=Date.parse(u??'');return Number.isFinite(t)?new Date(t+9*3600000).toISOString().slice(0,10):null;};   // 기록의 updatedAt → 한국 날짜(없으면 null)
export function fixedImportState(parsed,raw){
  if(!parsed)return {ok:false,canSave:false,code:'FIXED_IMPORT_NONE'};
  if(!parsed.ok)return {ok:false,canSave:false,code:parsed.code,text:fixedErrorText(parsed.code)??parsed.code};
  const plan=fixedImportPlan(raw,parsed);
  if(plan.code)return {ok:false,canSave:false,code:plan.code,text:fixedErrorText(plan.code)??plan.code};
  const same=!plan.cards.added&&!plan.cards.changed&&!plan.items.added&&!plan.items.changed;
  return {ok:true,cards:parsed.cards,items:parsed.items,plan,heads:[...(raw?.heads??[])],canSave:plan.canSave,same,day:same?savedDay(raw?.updatedAt):null};
}
// 같은 내용이면 합친 목록 = 저장된 목록이라 "이번 달 나갈 돈"은 지금 저장된 값이다.
function sameNode(h,st,v){
  const {el,add}=h,box=el('div',null,'import-same fixed-import-same');box.setAttribute('role','note');
  add(box,el('p',IMPORT_SAME_TEXT+' · 그대로 '+(st.plan.cards.same+st.plan.items.same)+'개','import-same-head'));
  add(box,el('p',['이번 달 나갈 돈 '+rangeText(v.total.min,v.total.max),st.day?'마지막 저장 '+st.day:null].filter(Boolean).join(' · '),'small import-same-line'));
  return box;
}
export function fixedImportPreviewNode(h,st,today){
  const {el,add}=h,box=el('div',null,'fixed-import-preview');
  if(!st.ok){add(box,el('p',st.code==='FIXED_IMPORT_NONE'?ERROR_TEXT.FIXED_IMPORT_NONE:'가져올 수 없어요 · '+st.text,st.code==='FIXED_IMPORT_NONE'?'muted small':'fin-warn'));return box;}
  const p=st.plan,line=(label,n,x)=>label+' '+n+'개 · 새로 '+x.added+' · 바뀜 '+x.changed+' · 그대로 '+x.same;
  add(box,el('p',line('파일의 카드',st.cards.length,p.cards)+' / '+line('항목',st.items.length,p.items),'fixed-import-head'));
  if(p.cards.kept||p.items.kept)add(box,el('p','파일에 없는 기존 카드 '+p.cards.kept+'개 · 항목 '+p.items.kept+'개는 그대로 둬요','small'));
  const v=fixedView(p.merged,{today});
  add(box,el('p','합친 뒤 이번 달 나갈 돈 '+rangeText(v.total.min,v.total.max)+' · 카드 '+v.cards.length+'장','small fixed-import-total'));
  const ul=el('ul',null,'fixed-import-rows');
  for(const c of st.cards)add(ul,el('li',c.name+' · '+cardRuleText(c)+(c.active?'':' · 보관'),'small'));
  for(const it of st.items){const u=itemUnit(it);add(ul,el('li',it.name+' · '+ITEM_KIND_TEXT[it.kind]+' · '+rangeText(u.min,u.max)+(it.active?'':' · 보관'),'small'));}
  add(box,ul);
  add(box,p.canSave?el('p','저장하면 고정 지출 목록 1장으로 저장해요(저장 1번)','small fixed-import-ok'):st.same?sameNode(h,st,v):el('p','바뀐 것이 없어 저장하지 않아요','muted small'));
  return box;
}
// ctx = {h, raw, today, readFile(file) → Promise<ArrayBuffer|Uint8Array>, setSaveEnabled(bool), save({cards, items, heads}) → Promise}
export function fixedImportForm(root,ctx){
  const {h,raw,today}=ctx,{el,add}=h;
  let st=fixedImportState(null,raw);
  const wrap=add(el('label',null,'fixed-file'),el('span','고정 지출 파일 (.json, 96KB 이하 · 형식 lifebrick-fixed-v1)'));
  const input=el('input');input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','고정 지출 파일');add(wrap,input);
  const out=el('div',null,'fixed-import-out');out.setAttribute('role','status');
  add(root,wrap,out,el('p','파일은 이 기기에서만 읽어요 · 파일 자체는 어디에도 올리지 않아요 · 같은 id 줄은 파일 값으로 바꾸고, 새 id는 더해요','muted small'));
  const paint=()=>{out.replaceChildren(fixedImportPreviewNode(h,st,today));ctx.setSaveEnabled?.(st.canSave);};
  const pick=async file=>{
    if(!file){st=fixedImportState(null,raw);paint();return st;}
    let bytes=null;try{bytes=await ctx.readFile(file);}catch{bytes=null;}
    st=fixedImportState(bytes?parseFixedImport(bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),{name:file.name??null}):{ok:false,code:'FIXED_IMPORT_SHAPE'},raw);paint();return st;
  };
  input.addEventListener('change',()=>{void pick(input.files?.[0]??null);});
  paint();
  const save=async()=>{
    if(!st.ok)throw fail(st.code==='FIXED_IMPORT_NONE'?'FIXED_IMPORT_NONE':st.code);if(!st.canSave)throw fail('FIXED_SAME');
    return commit({...ctx,raw:{...(raw??{}),heads:st.heads}},st.plan.merged,'고정 지출 파일 가져옴 · 카드 새로 '+st.plan.cards.added+' · 바뀜 '+st.plan.cards.changed+' · 항목 새로 '+st.plan.items.added+' · 바뀜 '+st.plan.items.changed);
  };
  save.pick=pick;   // 시험 · 앱이 파일을 직접 넘길 때
  return save;
}
