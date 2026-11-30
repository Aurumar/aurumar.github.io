// V19B 과목별 연간 계획표 화면(소유자 요청 2026-11-23, 엑셀 캡처 모양, 통제탑 지시서 V19B_YEAR_GRID). 계획 탭 › 연간 계획(V12C-4 로드맵) 바로 아래에 그린다.
// 표 한 장: 열 = 위 로드맵과 같은 13달(같은 사이클, ◀▶로 사이클을 옮기면 같이 옮김) · 행 = 핵심 목표(낮은 줄) + 국어·수학·영어·한국사·사회·과학(높은 줄).
// 그리기는 앱이 넘기는 포트(h = {el,add,button})로만 한다. 이 파일은 app.mjs·life-plan.mjs를 불러오지 않는다(가짜 DOM 시험에서 그대로 돈다). innerHTML·인라인 style 0.
// 쓰기는 포트가 한다(act.open → 앱이 칸 시트를 열고 저장 = PLAN_YEAR 1장 고쳐 쓰기, 연산 1). 문이 닫혀 있으면 칸은 "켜기 전"만 보이고 누를 수 없다.
// 칸 아래 작은 글 "계획 n줄 · 벽돌 m장" = 그 달 그 과목의 하루 계획 줄 수·쌓은 벽돌(앱 기록 투영, 읽기만, 저장 0). 핵심 목표 줄은 과목이 아니라 없음.
import {YEAR_ROWS,YEAR_ROW_TEXT,YEAR_ROW_SUBJECT,YEAR_ROW_TEXT_XFER,YEAR_ROW_SUBJECT_XFER,YEAR_TEXT_MAX,YEAR_LINES_MAX,yearPlanOf,cellText,cleanYearText,validateYearText} from './year-grid-model.mjs';   // V25C: 편입 길 행 이름표·과목(stats.track === 'XFER', life-plan roadSubjectStats가 단다)

export const YEAR_GRID_TEXT=Object.freeze({
  title:'과목별 연간 계획',
  lead:'위 로드맵과 같은 13달 · 칸을 누르면 그 칸 글을 고쳐요',
  leadClosed:'켜기 전에는 칸을 고칠 수 없어요 · 아래에서 켜 주세요',
  before:'켜기 전',
  note:'칸 아래 작은 글 = 그 달 그 과목의 계획 줄 수 · 쌓은 벽돌(기록에서 읽기만) · 글이 넘치면 … 로 줄이고, 누르면 전체가 보여요',
  corner:'과목',
});
export const YEAR_DOOR_TEXT=Object.freeze({
  title:'연간 계획표 켜기',
  line:'4기기를 r89 이상으로 올린 뒤 켜기',
  why:'켜기 전에는 이 기기에서 연간 계획표를 쓰지 않아요(옛 앱 기기 보호). 다른 기기에서 켜고 적으면 그 기록을 받는 순간 이 기기도 자동으로 열려요.',
  ask:'PC · 노트북 · Fold · iPad 4기기 모두 r89 이상인가요? 켜면 이 기기부터 연간 계획표를 쓸 수 있어요.',
});
export const YEAR_SHEET_TEXT=Object.freeze({
  label:'칸 글',
  hint:'여러 줄로 적을 수 있어요 · '+YEAR_TEXT_MAX+'자 · '+YEAR_LINES_MAX+'줄까지',
  save:'저장',clear:'지우기',
  saveNote:'저장하면 이 사이클 표 1장을 고쳐 써요(저장 1번)',
  same:'이미 같은 내용이 저장돼 있어요',   // V21A: 오류처럼 읽히지 않게(안내 글 · 저장 0은 그대로)
});
const savedDay=u=>{const t=Date.parse(u??'');return Number.isFinite(t)?new Date(t+9*3600000).toISOString().slice(0,10):null;};   // 표 기록의 updatedAt → 한국 날짜(없으면 null)
// 오류 코드 → 화면 글(모르는 YEAR 코드는 "연간 계획표 검사 실패 · 코드").
const ERROR_TEXT={
  YEAR_DOOR_CLOSED:'연간 계획표가 꺼져 있어요 · 4기기를 r89 이상으로 올린 뒤 켜 주세요',
  INVALID_YEAR_TEXT:'칸 글은 '+YEAR_TEXT_MAX+'자까지, 줄바꿈 말고 다른 제어 문자 없이 적어 주세요',
  YEAR_TEXT_LINES:'칸 글은 '+YEAR_LINES_MAX+'줄까지 적을 수 있어요',
  YEAR_TEXT_DIGITS:'칸에 숫자 10자리 이상을 적을 수 없어요(번호 보호)',
  YEAR_PLAN_TOO_LARGE:'표가 너무 커요(40KB까지) · 다른 칸 글을 줄여 주세요',
  YEAR_SAME:YEAR_SHEET_TEXT.same,
};
export const yearErrorText=code=>ERROR_TEXT[code]??(typeof code==='string'&&(code.startsWith('YEAR_')||code.startsWith('INVALID_YEAR'))?'연간 계획표 검사 실패 · '+code:null);

// 벽돌 수 글(0.5장 단위): 3 → "3", 2.5 → "2.5"
const bricksText=v=>Number.isInteger(v)?String(v):v.toFixed(1);
// 칸 아래 작은 글. 0인 쪽은 빼고(V21A: "계획 0줄 · 벽돌 10.5장" → "벽돌 10.5장"), 둘 다 0이면 null.
export function cellStatText(s){
  if(!s||!(s.plans>0||s.bricks>0))return null;
  return [s.plans>0?'계획 '+s.plans+'줄':null,s.bricks>0?'벽돌 '+bricksText(s.bricks)+'장':null].filter(Boolean).join(' · ');
}
const monthLabel=m=>m.year+'년 '+m.month+'월';
function navOnly(b){b.dataset.navOnly='1';return b;}

function doorCard(h,act){
  const {el,add,button}=h,c=add(el('div',null,'yg-door'),el('strong',YEAR_DOOR_TEXT.title,'yg-door-title'),el('p',YEAR_DOOR_TEXT.line,'yg-door-line'),el('p',YEAR_DOOR_TEXT.why,'muted small'));
  const ask=add(el('div',null,'yg-door-ask'),el('p',YEAR_DOOR_TEXT.ask,'small yg-door-q'));ask.hidden=true;
  if(act?.openDoor)add(ask,add(el('div',null,'button-row'),navOnly(button('네, 켜기',()=>act.openDoor(),'primary yg-door-yes'))));
  const go=navOnly(button('켜기',()=>{ask.hidden=false;go.hidden=true;},'secondary yg-door-go'));
  add(c,add(el('div',null,'button-row'),go),ask);
  return c;
}

// 표 전체. ctx = {h, start(사이클 시작 'YYYY-MM'), months([{ym,year,month,state:'PAST'|'NOW'|'FUTURE'}] 13개 = 로드맵 달), raw(금고 yearRawView), door({open}),
//   stats(Map ym → Map 과목 id → {plans,bricks}, 없으면 작은 글 없음), act:{openDoor, open(month,row)}}
// 돌려주는 값 = 표 묶음(section). dataset.status = 'DOOR_CLOSED' | 'EMPTY' | 'OK'(시험·앱이 읽기만).
export function renderYearGrid(ctx){
  const {h,start,months=[],raw=null,door=null,stats=null,act={}}=ctx,{el,add,button}=h,open=Boolean(door?.open);
  const plan=yearPlanOf(raw,start),cells=plan?.cells??[];
  const xfer=stats?.track==='XFER',ROW_TEXT=xfer?YEAR_ROW_TEXT_XFER:YEAR_ROW_TEXT,ROW_SUBJECT=xfer?YEAR_ROW_SUBJECT_XFER:YEAR_ROW_SUBJECT;   // V25C
  const out=el('section',null,'yg');out.dataset.start=start;out.dataset.status=!open?'DOOR_CLOSED':cells.length?'OK':'EMPTY';out.setAttribute('aria-label',YEAR_GRID_TEXT.title);
  if(xfer){out.dataset.track='XFER';out.dataset.vault=raw?.exists?'1':'0';}   // V25C: 편입 판 표시 · 금고에 PLAN_YEAR가 있는지(life-plan 행 이름 안내)
  add(out,el('h3',YEAR_GRID_TEXT.title,'yg-title'),el('p',open?YEAR_GRID_TEXT.lead:YEAR_GRID_TEXT.leadClosed,'muted small yg-lead'));
  if(!open)add(out,doorCard(h,act));
  const scroll=el('div',null,'yg-scroll'),table=el('table',null,'yg-table');
  table.setAttribute('aria-label',YEAR_GRID_TEXT.title+' · '+(months[0]?monthLabel(months[0]):'')+' ~ '+(months.at(-1)?monthLabel(months.at(-1)):'')+' · 열 = 달, 줄 = 핵심 목표와 과목');
  const headRow=add(el('tr',null,'yg-head'),el('th',YEAR_GRID_TEXT.corner,'yg-corner'));
  months.forEach((m,k)=>{
    const th=add(el('th',null,'yg-mon'+(m.state==='NOW'?' now':m.state==='PAST'?' past':'')),el('small',m.month===1||k===0?String(m.year):' ','yg-mon-year'),el('strong',m.month+'월','yg-mon-name'));
    th.setAttribute('scope','col');th.dataset.ym=m.ym;th.setAttribute('aria-label',monthLabel(m)+(m.state==='NOW'?' · 이번 달':m.state==='PAST'?' · 지난 달':''));
    if(m.state==='PAST')th.setAttribute('data-past','');if(m.state==='FUTURE')th.setAttribute('data-ahead','');if(m.state==='NOW')th.setAttribute('aria-current','date');
    headRow.append(th);
  });
  const body=el('tbody');
  for(const row of YEAR_ROWS){
    const tr=el('tr',null,'yg-row yg-row-'+row+(row==='goal'?' low':' high'));tr.dataset.row=row;
    const name=el('th',ROW_TEXT[row],'yg-name yg-name-'+row);name.setAttribute('scope','row');tr.append(name);
    for(const m of months){
      const td=el('td',null,'yg-cell yg-cell-'+row+(m.state==='NOW'?' now':m.state==='PAST'?' past':''));td.dataset.ym=m.ym;td.dataset.row=row;
      if(m.state==='PAST')td.setAttribute('data-past','');else if(m.state==='FUTURE')td.setAttribute('data-ahead','');
      const text=cellText(cells,m.ym,row),sid=ROW_SUBJECT[row],stat=sid?cellStatText(stats?.get?.(m.ym)?.get?.(sid)):null;
      const label=monthLabel(m)+' · '+ROW_TEXT[row];
      if(!open){add(td,el('span',YEAR_GRID_TEXT.before,'yg-before'));td.setAttribute('aria-label',label+' · '+YEAR_GRID_TEXT.before);}
      else{
        const b=navOnly(button(null,()=>act.open?.(m.ym,row),'yg-cell-btn'+(text?' filled':'')));b.dataset.ym=m.ym;b.dataset.row=row;
        b.setAttribute('aria-label',label+' · '+(text?text.replace(/\n/g,' / '):'비어 있음')+(stat?' · '+stat:'')+' · 눌러서 고치기');
        add(b,text?el('span',text,'yg-text'):el('span',' ','yg-text none'));
        td.append(b);
      }
      if(stat)add(td,el('span',stat,'yg-stat'));
      tr.append(td);
    }
    body.append(tr);
  }
  add(table,add(el('thead'),headRow),body);
  add(out,add(scroll,table),el('p',YEAR_GRID_TEXT.note,'muted small yg-note'));
  return out;
}

// 칸 고치기 시트 몸통. ctx = {h, month 'YYYY-MM', monthText('2026년 12월'), row, text(지금 글), save(text) → Promise, close(), updatedAt(표 기록, 선택), filled(표에 적힌 칸 수, 선택)}
// 저장 = 정리한 글(cleanYearText)이 지금 글과 다를 때만(같으면 안내 글, 저장 0). 지우기 = 빈 글 저장(그 칸이 빠짐). 저장 전에 검사기와 같은 규칙으로 막는다.
// V21A: 같은 글 = 오류 줄이 아니라 안내 상자("이미 같은 내용이 저장돼 있어요 · 그대로 1칸" + 표에 적힌 칸 n개 · 마지막 저장 날).
export function yearCellForm(ctx){
  const {h,row,text='',save}=ctx,{el,add,button}=h;
  const box=el('div',null,'yg-sheet');box.dataset.row=row;box.dataset.ym=ctx.month;
  const area=el('textarea',null,'yg-sheet-text');area.value=text;area.setAttribute('aria-label',YEAR_SHEET_TEXT.label);area.rows=YEAR_LINES_MAX;area.maxLength=YEAR_TEXT_MAX+YEAR_LINES_MAX*2;
  const count=el('p',null,'muted small yg-sheet-count'),err=el('p',null,'yg-sheet-error');err.hidden=true;err.setAttribute('role','alert');
  const day=savedDay(ctx.updatedAt),tail=[Number.isInteger(ctx.filled)?'이 표에 적힌 칸 '+ctx.filled+'개':null,day?'마지막 저장 '+day:null].filter(Boolean);
  const same=add(el('div',null,'import-same yg-sheet-same'),el('p',YEAR_SHEET_TEXT.same+' · '+(cleanYearText(text)?'그대로 1칸':'빈 칸 그대로'),'import-same-head'),tail.length?el('p',tail.join(' · '),'small import-same-line'):null);
  same.hidden=true;same.setAttribute('role','status');
  const paint=()=>{const t=cleanYearText(area.value);count.textContent=[...t].length+' / '+YEAR_TEXT_MAX+'자 · '+(t?t.split('\n').length:0)+' / '+YEAR_LINES_MAX+'줄';};
  const say=code=>{err.textContent=yearErrorText(code)??'저장하지 못했어요';err.hidden=false;};
  const run=async next=>{
    err.hidden=true;same.hidden=true;
    if(next===cleanYearText(text)){same.hidden=false;return false;}
    if(next){try{validateYearText(next);}catch(e){say(e?.code);return false;}}
    try{await save(next);}catch(e){const t=yearErrorText(e?.code);if(t){say(e.code);return false;}throw e;}
    return true;
  };
  area.addEventListener('input',paint);paint();
  add(box,add(el('label',null,'yg-sheet-label'),el('span',YEAR_SHEET_TEXT.label),area),el('p',YEAR_SHEET_TEXT.hint,'muted small yg-sheet-hint'),count,err,same,
    add(el('div',null,'button-row yg-sheet-buttons'),button(YEAR_SHEET_TEXT.save,()=>void run(cleanYearText(area.value)),'primary yg-sheet-save'),text?button(YEAR_SHEET_TEXT.clear,()=>void run(''),'secondary yg-sheet-clear'):null),
    el('p',YEAR_SHEET_TEXT.saveNote,'muted small yg-sheet-note'));
  return box;
}
