// V22C_PLAY_HERO "살아 있는 첫 화면" 1(설계 V22A DESIGN 2·3·4절, 통제탑 승인 2026-11-29): 오늘 탭 맨 위 HUD → 히어로 카드 하나.
//  1줄 = 오늘의 캐릭터 64px(+Lv 배지) · 칭호 · 캐릭터 이름 · 변신 막대 | 날짜(한 줄) · 오늘 벽돌
//  2줄 = 연속 · 오늘 XP 막대 · [쌓기 n] · 상태 점(play-today가 만든 그 노드를 옮겨 놓음 = 같은 핸들러, V22B가 연속 칩 내용을 바꾸면 그대로 따라온다)
//  3줄 = 쟁반 44px: 왼쪽 메인 퀘스트 "D-354 2028 수능"(누르면 시즌 시트) · 오른쪽 다음 보상 1개(pickNext)
// 이 모듈은 고르기(순수 함수)와 그리기만 한다. 값은 기존 계산(dailyCharOf · achieve 결과 · buildingsOf · achievements/nearDone · countdown · stageOf/progressOf · 연간 계획표 칸)을 읽기만 한다.
// 기록 쓰기·기기 저장소·통신·시계 0(지금 시각은 앱이 넘긴다). 변신 기억은 메모리(playSt.hero)뿐. 화면 규칙: DOM 생성 함수만(innerHTML·인라인 style 0), 막대 폭은 5% 단위 CSS 클래스.
import {dailyCharOf,clockText,stageOf,progressOf,hoursLeftText,lifetimeMinutes,recentMinutes,todayMinutes,liveTick,AVATAR_ART_READY} from './study-stage.mjs';
import {buildingsOf,bricksOf} from './buildings.mjs';
import {STREAK_STEP,STREAK_MAX_MULT10,multText} from './life-achieve.mjs';
import {achievements,nearDone,TITLES} from './life-achv.mjs';
import {lifeDefs} from './life-model.mjs';
import {countdown,examDisplayName,phaseOfWeek,mondayOf,roadStart,PHASES} from './life-plan.mjs';
import {YEAR_ROWS,YEAR_ROW_TEXT,yearPlanOf,cellText} from './year-grid-model.mjs';

export {AVATAR_ART_READY};
export const HERO_TEXT=Object.freeze({
  hero:'나의 캐릭터 · 오늘 상태',av:(label,lv)=>'오늘의 캐릭터 '+label+' · 레벨 '+lv+' · 누르면 레벨·칭호·캐릭터',
  stage:(no,name)=>'평생 등급 '+no+' · '+name,lv:n=>'레벨 '+n,to:(label,m)=>label+'까지 '+clockText(m),top:'오늘 최고 단계',morph:'변신!',
  tray:'메인 퀘스트 · 다음 보상',season:(d,name)=>'메인 퀘스트 '+name+' '+d+' · 누르면 시즌',next:t=>'다음 보상 '+t,
  sheet:'메인 퀘스트',month:(m,n)=>'이번 달 계획 · 연간 계획표 '+m+'월|칸 '+n+'개',week:'이번 주 벽돌',weekDone:'이번 주 벽돌을 다 채웠어요',weekPer:n=>'하루 '+n+'장씩이면 일요일에 채워요',
  building:'쌓은 벽돌 → 다음 건물',allBuilt:(n)=>'모든 건물 완성 · '+n+' / '+n,life:(no,name)=>'평생 등급 '+no+' · '+name,
  yearGo:'연간 계획표',towerGo:'탑 탭',card:name=>'메인 퀘스트 · '+name,cardGo:'자세히',
  riskShort:(n,s)=>'습관 '+n+'개 더 → 연속 '+s+'일',riskShortNoNum:s=>'오늘 쌓기 → 연속 '+s+'일',   // V22G: 쟁반 위험 칸에 보이는 글만(읽기 글은 긴 문장 그대로)
});
// V22G: play-today streakRisk 결과({need,next}) → 쟁반 위험 칸에 보이는 짧은 글. 위험이 아니거나 모르면 null(긴 글 그대로 보임).
export const riskShortText=r=>r?.state!=='risk'||!Number.isInteger(r.next)?null:Number.isInteger(r.need)&&r.need>0?HERO_TEXT.riskShort(r.need,r.next):HERO_TEXT.riskShortNoNum(r.next);
const AREA_TEXT=Object.freeze({BODY:'몸',HEAD:'머리',MONEY:'돈',HEART:'마음'});   // life-ui·achv-panel과 같은 이름
const pct5=(v,g)=>{const p=Number(g)>0?Math.max(0,Math.min(1,Number(v)/Number(g))):0;return Math.round(p*20)*5;};   // play-today pct5와 같은 계산
const num=n=>Number.isInteger(n)?n.toLocaleString('en-US'):String(n);
const WEEKDAY='일월화수목금토';
const dayDiff=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);

// ---------- P1 히어로 값 ----------
// todayMin = 오늘 분(담은 세션 + 진행 중 타이머, todayCharNode와 같은 todayMinutes), level = 지금 HUD Lv, title = 칭호 이름(없으면 null), lifeStage = 평생 등급 {no,name}, study = 공부 모듈 켜짐.
export function heroView({todayMin=0,level=1,title=null,lifeStage=null,study=true}={}){
  const lv=Number.isFinite(level)?level:1;
  if(!study)return {char:null,level:lv,title:title??HERO_TEXT.lv(lv),pct:0,nextText:null};   // 공부 꺼짐 = 캐릭터 칸에 지금 Lv 메달 · 칭호 한 줄
  const c=dailyCharOf(todayMin);
  return {char:c,level:lv,title:title??(lifeStage?HERO_TEXT.stage(lifeStage.no,lifeStage.name):null),pct:c.next?pct5(60-c.toNextMin,60):100,nextText:c.next?HERO_TEXT.to(c.next.label,c.toNextMin):HERO_TEXT.top};
}
// 오늘 분(앱이 지금 시각을 넘김). 타이머가 도는 동안 30초마다 히어로를 다시 칠할 때 쓴다(쓰기 0).
export const heroMinutes=args=>todayMinutes(args).minutes;
// 변신 순간: 같은 날 지난번에 그린 단계(h)보다 이번 단계가 크면 true(올라갈 때마다 1번). 처음 그릴 때·날이 바뀐 때 = false. 기억은 메모리뿐.
export function morphMoment(st,{date,h}){
  const prev=st.hero?.date===date?st.hero.h:null;st.hero={date,h};
  return Number.isInteger(prev)&&Number.isInteger(h)&&h>prev;
}

// ---------- P2 다음 보상 한 줄 — pickNext(state) 순수 함수(DESIGN 3절) ----------
// state = {bricksTotal, levels:[{area,name,level,into,need}], achv:[{id,name,value,target,hidden,off,done,group}], streak:{days,mult10}, weekQuests:[{id,label,value,target,unit,done,xp}],
//          char:{toNextMin}|null, heroShown}
export const NEXT_KINDS=Object.freeze(['building','level','achv','streak','week','char']);   // 동률이면 이 순서
export const NEXT_NEAR=Object.freeze({building:1,week:1,level:30,streak:1});   // "직전": 건물·주간 1장 이하 · 레벨 30 XP(벽돌 1장 XP) 이하 · 연속 1일
export const NEXT_GO=Object.freeze({building:'tower',level:'level',achv:'achv',streak:'level',week:'quest',char:'char'});
export const NEXT_ICON=Object.freeze({building:'⌂',level:'↑',achv:'★',streak:'×',week:'✓',char:'◐'});
// 업적 남은 양 단위(업적 id → 단위). 모르는 것은 단위 없이 숫자만.
const ACHV_UNIT=id=>/^(brick-|gold-|day-|sub-(?!all))/.test(id)?'장':/^(streak-|dawn-|sun-|sleep-|nolate-|habit10-|ledger-|diary-)/.test(id)?'일':/^workout-/.test(id)?'회':/^gem-/.test(id)?'개':
  /^(budget-|month-)/.test(id)?'달':/^questfull-/.test(id)?'주':/^floor-/.test(id)?'층':/^(review-|boss-1|recover-)/.test(id)?'번':id==='sub-all'?'과목':'';
const TITLE_ACHV=new Set(TITLES.map(t=>t.achv));
export function nextCandidates(s={}){
  const out=[],push=(kind,key,name,left,span,text)=>{if(!(Number.isFinite(left)&&left>0&&Number.isFinite(span)&&span>0))return;out.push({kind,key,name,left,span,text,score:left/span,pct:pct5(span-left,span),near:NEXT_NEAR[kind]!==undefined&&left<=NEXT_NEAR[kind],go:NEXT_GO[kind],icon:NEXT_ICON[kind]});};
  const b=buildingsOf(s.bricksTotal??0);
  if(b.next){const near=b.next.left<=NEXT_NEAR.building;push('building',b.next.id,b.next.name,b.next.left,b.next.need-(b.latest?.need??0),near?b.next.name+' 완성까지 벽돌 '+num(b.next.left)+'장!':b.next.name+'까지 벽돌 '+num(b.next.left)+'장');}   // 마지막 건물까지 다 지음 = 후보 없음
  const lv=(s.levels??[]).map(l=>({...l,left:l.need-l.into})).filter(l=>l.left>0&&l.need>0).sort((x,y)=>Math.round(x.left/x.need*1000)-Math.round(y.left/y.need*1000)||(x.name<y.name?-1:x.name>y.name?1:0))[0];   // 영역 4개 중 비율이 가장 작은 1개만
  if(lv)push('level',lv.area,lv.name,lv.left,lv.need,lv.name+' Lv '+(lv.level+1)+'까지 '+num(lv.left)+' XP');
  for(const r of s.achv??[])if(!r.done&&!r.hidden&&!r.off)push('achv',r.id,r.name,r.target-r.value,r.target,"업적 '"+r.name+"'까지 "+num(r.target-r.value)+ACHV_UNIT(r.id)+(TITLE_ACHV.has(r.id)?' · 칭호':''));
  const k=s.streak;if(k&&Number.isFinite(k.days)&&Number.isFinite(k.mult10)&&k.mult10<STREAK_MAX_MULT10){const left=STREAK_STEP-k.days%STREAK_STEP;push('streak','streak','연속',left,STREAK_STEP,'연속 '+left+'일 더 → 배수 '+multText(k.mult10+1));}   // 배수 최대(×2.0) = 후보 없음
  for(const q of s.weekQuests??[])if(!q.done)push('week',q.id,q.label,q.target-q.value,q.target,'주간 퀘스트 '+q.label+'까지 '+num(q.target-q.value)+(q.unit??'')+(q.xp?' · +'+q.xp:''));
  if(s.char&&!s.heroShown)push('char','char','변신',s.char.toNextMin,60,'다음 변신까지 '+clockText(s.char.toNextMin));   // 히어로가 보이는 동안은 같은 말을 두 번 하지 않음
  return out;
}
// 남은 비율(left/span)이 가장 작은 것. 동률(소수 셋째 자리) = kind 순서 → 이름 순. 후보 0개 = null.
export function pickNext(s={}){
  const rank=k=>NEXT_KINDS.indexOf(k);
  return nextCandidates(s).sort((x,y)=>Math.round(x.score*1000)-Math.round(y.score*1000)||rank(x.kind)-rank(y.kind)||(x.name<y.name?-1:x.name>y.name?1:0))[0]??null;
}
// 직전이면 큰 단추("집중 시작")의 부제 앞에 붙는 말(30분 = 벽돌 1장). 건물·주간 벽돌 퀘스트만(집중 한 번으로 닿는 것).
export const nearFocusText=n=>!n?.near?null:n.kind==='building'?'30분이면 '+n.name+' 완성':n.kind==='week'&&n.key==='bricks'?'30분이면 주간 퀘스트 완성':null;
// 앱이 넘긴 성취 결과로 pickNext 입력을 만든다(값 = 엔진 결과 그대로, 새 계산 0). now = previewAchieve(쌓기 전 입력 있음) 또는 achieve.
export function nextState({now,life=null,money=null,heroShown=true,char=null}){
  const list=now?achievements(now,{life,money}).list:[];
  return {bricksTotal:bricksOf(now),levels:Object.entries(now?.levels??{}).map(([area,l])=>({area,name:AREA_TEXT[area]??area,level:l.level,into:l.into,need:l.need})),
    achv:nearDone(list,1),streak:now?.streak??null,weekQuests:now?.currentWeek?.quests??[],char,heroShown};
}

// ---------- P8 시즌(메인 퀘스트) ----------
// 시험 일정이 없거나(NONE) 수능이 지났으면(AFTER) null → 쟁반의 시즌 칸·시즌 시트·오른쪽 열 카드가 모두 빠진다.
// yearRaw = 연간 계획표 금고 뷰(문이 열렸을 때만 앱이 넘김, 닫혔으면 null → 이번 달 계획 줄만 빠짐). lifeMin = null이면(공부 꺼짐) 평생 등급 줄이 빠진다.
export function seasonView({life=null,study=null,today,now=null,yearRaw=null,studyOn=true}={}){
  const exams=lifeDefs(life).exams,c=countdown(exams,today);
  if(c.state==='NONE'||c.state==='AFTER')return null;
  const t=c.target,dt=new Date(t.date+'T12:00:00Z'),name=examDisplayName(t);
  const items=[...(exams?.items??[])].filter(x=>x.id!==t.id&&x.date>=today&&x.date<=t.date).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0),nx=items[0]??null;
  const nxDays=nx?dayDiff(today,nx.date):null,nxText=nx?examDisplayName(nx)+(nxDays===0?' 오늘':'까지 '+(nxDays>=7?Math.floor(nxDays/7)+'주':nxDays+'일')):null;
  const phase=PHASES[phaseOfWeek(exams,mondayOf(today))]+' 시즌';
  const ym=today.slice(0,7),plan=yearRaw?yearPlanOf(yearRaw,roadStart(exams,today)):null;
  const month=plan?YEAR_ROWS.map(row=>({row,label:YEAR_ROW_TEXT[row],text:cellText(plan.cells,ym,row).replace(/\n+/g,' · ')})).filter(r=>r.text):[];
  const cw=now?.currentWeek??null,wLeft=cw?Math.max(0,cw.brickTarget-cw.value):0,daysLeft=7-((new Date(today+'T12:00:00Z').getUTCDay()+6)%7);
  const week=cw?{value:cw.value,target:cw.brickTarget,pct:pct5(cw.value,cw.brickTarget),text:wLeft>0?HERO_TEXT.weekPer(Math.ceil(wLeft/daysLeft)):HERO_TEXT.weekDone}:null;
  const b=buildingsOf(bricksOf(now)),after=b.next?b.list[b.list.indexOf(b.list.find(x=>x.id===b.next.id))+1]??null:null;
  const building={bricks:b.bricks,need:b.next?.need??null,pct:b.next?Math.round(b.part*20)*5:100,next:b.next?.name??null,short:b.next?b.next.name+'까지 '+num(b.next.left)+'장':HERO_TEXT.allBuilt(b.total),
    text:b.next?b.next.name+'까지 '+num(b.next.left)+'장'+(after?' · 그다음 '+after.name+' '+num(after.need)+'장':''):HERO_TEXT.allBuilt(b.total)};
  let stage=null;
  if(studyOn){
    const proj=stageOf(lifetimeMinutes(study)),p=progressOf(proj,recentMinutes(study,today),today);
    stage={no:proj.stage.no,name:proj.stage.name,hours:Math.floor(proj.minutes/60),nextHours:proj.next?.hours??null,pct:pct5(proj.intoMin,proj.spanMin),next:proj.next?{no:proj.next.no,name:proj.next.name}:null,
      short:proj.next?proj.next.name+'까지 '+hoursLeftText(p.toNextMin):'다음 금빛 별까지 '+hoursLeftText(p.toNextMin),
      text:proj.next?proj.next.no+'단계 "'+proj.next.name+'"까지 '+hoursLeftText(p.toNextMin)+' · '+(p.assumed?'하루 4시간이면':'요즘 속도면')+' 약 '+num(p.nextEta.days)+'일':'다음 금빛 별까지 '+hoursLeftText(p.toNextMin)};
  }
  return {d:c.state==='DAY'?'D-DAY':'D-'+c.dDay,name,date:dt.getUTCFullYear()+'년 '+(dt.getUTCMonth()+1)+'월 '+dt.getUTCDate()+'일('+WEEKDAY[dt.getUTCDay()]+')',phase,nextExam:nxText,
    month:month.slice(0,4),monthNo:Number(ym.slice(5,7)),week,building,stage};
}

// ---------- 그리기 ----------
// parts = play-today ① HUD가 만든 노드 {hud, lv, date, streak, bnum, bar, barRow, pending}. 옮기기만 한다(같은 노드·같은 핸들러).
// h = heroView 결과 + {art, morph, next(pickNext 결과), season(seasonView 결과), risk(V22B 연속 위험 글, 띠와 함께일 때 쟁반 오른쪽이 대신 씀 = 규칙 A4), xp, goal, timer}
// io = {level(), season(), next(n), minutes()(타이머가 돌 때 지금 오늘 분), morph(h)(그 단계가 이번에 오른 것인지 = 앱의 morphMoment)}
export function renderHero(doc,parts,h,io={}){
  const {el,add,btn}=kit(doc),hero=el('section',null,'lb-hero');hero.id='play-hero';hero.setAttribute('aria-label',HERO_TEXT.hero);
  const txt=el('div',null,'lb-hero-t');let av=parts.lv,name=null,next=null,nt=null,bar=null,img=null,fb=null,pop=null;
  const morphOn=()=>{av.classList.add('morph');if(!pop){pop=el('span',HERO_TEXT.morph,'lb-hero-pop');pop.setAttribute('role','status');add(hero,pop);}};   // 테두리 빛 + "변신!" 배지 1개
  if(h.char){
    av=btn(null,()=>io.level?.(),'lb-hero-av');av.setAttribute('aria-label',HERO_TEXT.av(h.char.label,h.level));if(io.level)av.setAttribute('aria-haspopup','dialog');
    fb=el('span',h.char.h+'h','lb-hero-h');fb.setAttribute('aria-hidden','true');   // 그림이 꺼졌거나 못 읽으면 금 원 안에 단계 숫자
    if(h.art){img=el('img',null,null);img.alt='';img.setAttribute('aria-hidden','true');img.src=h.char.file;img.addEventListener('error',()=>{img.hidden=true;fb.hidden=false;});fb.hidden=true;add(av,img);}
    add(av,fb,el('span',String(h.level),'lb-hero-lv'));
    if(h.morph)morphOn();
    name=el('strong',h.char.label,'lb-hero-name');bar=el('i',null,'lb-play-w'+h.pct);nt=el('span',h.nextText,'lb-hero-next-t');next=add(el('span',null,'lb-hero-next'),add(el('span',null,'lb-hero-bar'),bar),nt);
  }
  add(txt,h.title?el('span',h.title,'lb-hero-title'):null,name,next);
  parts.date.classList.add('lb-hero-date');
  add(hero,add(el('div',null,'lb-hero-a'),av,txt,add(el('div',null,'lb-hero-r'),parts.date,parts.bnum)));
  // 둘째 줄 = 연속 칩 + 예전 막대줄 그대로([쌓기 n]이 있으면 막대 글을 "145/340"으로 줄임 = 꺾임 방지)
  if(parts.pending>0)for(const n of parts.bar.children??[])if(n.classList?.contains('lb-play-xp-txt'))n.textContent=h.xp+'/'+h.goal;
  add(hero,add(el('div',null,'lb-hero-b'),parts.streak,...[...(parts.barRow.children??[])]));
  for(const n of [...(parts.hud.children??[])])if(n.classList?.contains('lb-play-float')||n.classList?.contains('lb-play-pops'))add(hero,n);   // "+n XP" 떠오름도 같은 자리 · V22E: V22B "n연속"·"오늘 목표 달성" 배지도 히어로로(HUD 상자는 화면에 없음)
  // 셋째 줄 = 쟁반(시즌 · 다음 보상). 둘 다 없으면 줄 자체가 없다.
  const tray=renderTray(doc,h,io);if(tray)add(hero,tray);
  // 타이머가 도는 동안 30초마다 캐릭터 줄만 다시 칠한다(기존 liveTick, 기록 쓰기 0).
  let file=h.char?.file??null;
  if(h.char&&h.timer&&io.minutes)liveTick(hero,doc,()=>{
    const v=heroView({todayMin:io.minutes(),level:h.level,title:h.title,study:true});
    name.textContent=v.char.label;bar.className='lb-play-w'+v.pct;nt.textContent=v.nextText;fb.textContent=v.char.h+'h';if(img&&v.char.file!==file){file=v.char.file;img.src=file;}av.setAttribute('aria-label',HERO_TEXT.av(v.char.label,h.level));
    if(io.morph?.(v.char.h))morphOn();   // 집중 중에 시간 경계를 넘으면 그 자리에서 변신(같은 메모리 판정 morphMoment)
  });
  return hero;
}
export function renderTray(doc,h,io={}){
  const {el,add,btn}=kit(doc),s=h.season,n=h.next,risk=h.risk??null;
  if(!s&&!n&&!risk)return null;
  const tray=el('div',null,'lb-tray');tray.setAttribute('role','group');tray.setAttribute('aria-label',HERO_TEXT.tray);
  if(s){const b=add(btn(null,()=>io.season?.(),'lb-tray-season'),el('b',s.d),el('span',s.name));b.setAttribute('aria-label',HERO_TEXT.season(s.d,s.name));b.setAttribute('aria-haspopup','dialog');add(tray,b);}
  if(risk){const r=add(btn(null,()=>io.risk?.(),'lb-tray-next risk'),el('span','!','lb-tray-ic'),add(el('span',null,'lb-tray-t'),el('b',risk)));r.dataset.next='risk';add(tray,r);   // 규칙 A4: 띠와 위험 줄이 함께면 위험 글이 이 칸으로
    // V22G: 짧은 글이 있으면 보이는 글만 짧게(CSS 16-8 = .lb-tray-t[data-short]::after). DOM 글·aria-label·title = 긴 문장 그대로(읽기 글).
    if(h.riskShort){r.lastChild.dataset.short=h.riskShort;r.setAttribute('aria-label',risk);r.setAttribute('title',risk);}
  }
  else if(n){
    const fill=el('i',null,'lb-play-w'+n.pct),t=add(btn(null,()=>io.next?.(n),'lb-tray-next'+(n.near?' near':'')),el('span',n.icon,'lb-tray-ic'),add(el('span',null,'lb-tray-t'),el('b',n.text),add(el('span',null,'lb-hero-bar'),fill)),el('span','›','lb-tray-go'));
    t.setAttribute('aria-label',HERO_TEXT.next(n.text));t.dataset.next=n.kind;add(tray,t);
  }
  return tray;
}
// 시즌 시트 본문(시안 AFTER_p360_7_season). io = {year()(연간 계획표, 계획 탭 연간 보기), tower()}. 쓰기 0.
export function renderSeason(doc,s,io={}){
  const {el,add,btn}=kit(doc),body=el('div',null,'lb-season');
  add(body,add(el('div',null,'lb-season-hero'),el('b',s.d),add(el('div'),el('strong',s.name),el('span',[s.date,s.phase,s.nextExam].filter(Boolean).join(' · ')))));
  const row=(head,right,...kids)=>add(el('div',null,'lb-season-row'),add(el('h4',head),right!==null&&right!==undefined?el('span',right):null),...kids);
  const barOf=p=>add(el('span',null,'lb-hero-bar'),el('i',null,'lb-play-w'+p));
  if(s.month.length){const dl=el('dl',null,'lb-season-sub');for(const r of s.month)add(dl,el('dt',r.label),el('dd',r.text));const [hd,rt]=HERO_TEXT.month(s.monthNo,s.month.length).split('|');const n=row(hd,rt,dl);n.dataset.part='month';add(body,n);}
  if(s.week){const n=row(HERO_TEXT.week,num(s.week.value)+' / '+num(s.week.target)+'장',barOf(s.week.pct),el('p',s.week.text));n.dataset.part='week';add(body,n);}
  const b=s.building,bn=row(HERO_TEXT.building,b.need?num(b.bricks)+' / '+num(b.need)+'장':null,barOf(b.pct),el('p',b.text));bn.dataset.part='building';add(body,bn);
  if(s.stage){const st=s.stage,n=row(HERO_TEXT.life(st.no,st.name),st.nextHours!==null?num(st.hours)+' / '+num(st.nextHours)+'시간':null,barOf(st.pct),el('p',st.text));n.dataset.part='stage';add(body,n);}
  add(body,add(el('div',null,'lb-season-btns'),io.year?btn(HERO_TEXT.yearGo,io.year,'secondary'):null,io.tower?btn(HERO_TEXT.towerGo,io.tower,'secondary'):null));
  return body;
}
// 폴드·PC 2열: 오른쪽 열 맨 위 "메인 퀘스트" 카드(시즌 시트 요약, 시안 AFTER_f884_noon). 기존 오른쪽 칸(나의 탑·달력·가까운 날짜)은 그 아래 그대로.
export function renderSeasonCard(doc,s,io={}){
  const {el,add,btn}=kit(doc),card=el('section',null,'lb-season-card');card.id='play-season';card.setAttribute('aria-label',HERO_TEXT.card(s.name));
  const go=io.season?btn(HERO_TEXT.cardGo,io.season,'secondary lb-season-card-go'):null;if(go)go.setAttribute('aria-haspopup','dialog');
  add(card,add(el('div',null,'lb-season-card-head'),add(el('h3',HERO_TEXT.card(s.name)),el('span',s.d+' · '+s.phase)),go));
  const dl=el('dl',null,'lb-season-sub'),line=(k,v)=>add(dl,el('dt',k),el('dd',v));
  for(const r of s.month)line(s.monthNo+'월 '+r.label,r.text);
  if(s.week)line('이번 주','벽돌 '+num(s.week.value)+'/'+num(s.week.target)+'장');
  line('건물',s.building.short);
  if(s.stage)line('평생 등급',s.stage.no+' '+s.stage.name+' → '+s.stage.short);
  add(card,dl);
  return card;
}
function kit(doc){
  const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const add=(p,...ns)=>{p.append(...ns.filter(Boolean));return p;};
  const btn=(text,fn,cls)=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
  return {el,add,btn};
}
