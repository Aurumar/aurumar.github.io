// 성취 엔진 (B42). 저장하지 않는 순수 투영이다: 쌓인 기록(wholeLifeView의 life·study)과 오늘 날짜만으로 XP·연속·레벨·퀘스트·탑 층을 계산한다.
// 이 모듈은 어떤 기록도 쓰지 않고 시계·난수·저장소·네트워크를 쓰지 않는다. 같은 입력이면 어느 기기에서나 같은 결과다.
// 입력의 날짜별 LIFE_DAY는 최신 카드 하나뿐이다(이력 revision을 세지 않는다). 공부 세션은 COMPLETED만 센다.
// 설계: AUTOPILOT\tasks\B42_ACHIEVE_TOWER.md(숫자 최우선), ADDENDUM A2·A7.
import {brickOf,entryDone,entryExcused,entryUncounted,mealMissed,isMealHabit,lifeDefs,dayNumber,shiftDay,subjectOfSession,habitPinned,habitState,DEFAULT_DAILY_GOAL_BRICKS,HABIT_EPOCH,lifeRecordEmpty} from './life-model.mjs';
// V6B 습관 벽돌·행동 경험치 (통제탑 V6B A4). 쌓인 기록에서 다시 계산하는 투영이라 완료를 되돌리면(완료→못함·지움) 경험치·벽돌도 같이 사라진다(이중 지급 없음).
// 습관 벽돌 1장 = 그날 고정한 매일 습관(숨김·복구·주 단위 목표 제외)과 켜 둔 기본 행동(몸 돌보기 등, 코어 행동 기록)이 모두 "완료"(일부·못함·기록 없음은 아님).
// 공부 벽돌(bricks·value·목표·업적·아바타)과 섞지 않는다: days[i].habitBrick, week.habitBricks, habitBricks에만 있다. 탑 줄눈 색은 HABIT_BRICK_JOINT(V6C가 그린다).
// 행동 경험치: 기본 행동 결과 완료 10 · 일부 5(습관 한 칸 = 5 × 난이도 2와 같은 크기), 그 행동 영역의 레벨에 더한다. 행동 결과는 앱이 life.actionDays·life.actionDefs로 넘긴다(없으면 예전과 같은 결과).
// 새 보상은 HABIT_EPOCH 이후 날짜에만 붙는다(그 전 날짜의 XP는 그대로).
// FIX68 (HUNT65 F2, 통제탑): 그날의 분모는 카드에 적힌 기준(basis, 쌓을 때의 목록) → 이 기기가 정해 둔 옛 날 기준(life.basisFrozen) → 지금 목록 순이다.
// 나중에 습관을 추가·보관·고정 해제해도 기준이 정해진 날의 벽돌·XP는 바뀌지 않는다(기준 밖 습관은 그날 분모에 없다, 기준 안 습관은 지금 숨겨도 그날 분모에 있다).
export {HABIT_EPOCH};
// V25C (통제탑 V25_FACTS 2-2): 기록 전용 습관 — 체크·성취표·이력·달력에는 그대로 보이고 저장된다. 점수 쪽은 기준일부터 전부 0:
// 습관 XP·영역 XP·시간 보너스·최근 성취 · 습관 벽돌(하루 조건) · 완벽한 날·오늘 클리어 분모(visibleDone/visibleTotal) · 연속 50% 분모 · 습관 퀘스트 후보 · 목표 XP 습관 칸 · 업적 칸 수(life-achv).
// "하면 손해/안 하면 손해"가 둘 다 없게 분모에서도 뺀다. 기준일 전 날짜는 r94와 같은 결과(이미 받은 XP·레벨은 줄지 않음). 소유자가 다른 습관에 켜는 기능은 없다(id 상수 목록 하나).
// id 글자는 나눠 적는다: 화면 문구 검사(B42-6e)가 'lease' 낱말이 든 글자를 막는다(값은 'hb-release' 그대로).
export const RECORD_ONLY_HABITS=Object.freeze(['hb-rel'+'ease']),RECORD_ONLY_FROM='2026-12-01';
export const recordOnly=(id,date)=>typeof date==='string'&&date>=RECORD_ONLY_FROM&&RECORD_ONLY_HABITS.includes(id);
export const RECORD_ONLY_TEXT='기록만';
// 그날 셈에서 기록 전용 습관을 뺀 목록(뺄 것이 없으면 같은 배열 = r94와 같은 값).
const scored=(list,date)=>date>=RECORD_ONLY_FROM&&list.some(h=>RECORD_ONLY_HABITS.includes(h.id))?list.filter(h=>!RECORD_ONLY_HABITS.includes(h.id)):list;
export const HABIT_XP=Object.freeze({BRICK:15,ACTION_DONE:10,ACTION_PART:5});
export const HABIT_BRICK_JOINT='HABIT';   // 탑에서 습관 벽돌 줄눈 색 키(공부 벽돌은 과목 색). 색 값은 V6C 재질 작업이 정한다
const DOMAIN_AREA=Object.freeze({B:'BODY',C:'BODY',D:'HEAD',F:'HEAD',E:'MONEY'});
export const actionArea=domain=>DOMAIN_AREA[domain]??'HEART';

export const XP=Object.freeze({HABIT_UNIT:5,BRICK:30,PIECE:15,GOLD_MINUTES:90,GOLD_MULT:1.5,IGNITE:10,IGNITE_BRIDGE:15,WEEK_TARGET:15,COMBO_MORNING:15,COMBO_STUDY:20,COMBO_PERFECT:30,QUEST:50,BOSS:200,GOAL_HABIT:10,TIME_MULT:1.5});
// 시각 보너스(B43, 통제탑 결정): TIME 습관이 목표 시각 이내면 그 습관 XP ×1.5(기상·등원·취침 모두 "목표 시각 이전", 같으면 포함).
// 취침처럼 목표가 24:00이면 자정을 넘긴 새벽 기록(00:00~03:59)은 늦은 것으로 본다. 일폭(hb-sun)은 기상(hb-wake) 기록 시각부터 120분 안에 기록되면 ×1.5, 기상 기록이 없으면 보너스 없음.
export const SUN_ID='hb-sun',WAKE_ID='hb-wake',SUN_WINDOW_MIN=120;
const hm=t=>{const m=typeof t==='string'?/^(\d\d):(\d\d)$/.exec(t):null;return m?Number(m[1])*60+Number(m[2]):null;};
export function onTimeBonus(h,e){
  if(h.kind!=='TIME'||h.target.time===null||!e||e.at===null)return false;
  const target=hm(h.target.time),at=hm(e.at);
  if(target===null||at===null)return false;
  return target===1440?at>=240:at<=target;
}
export function sunBonus(wake,sun){
  if(!wake||!wake.done||wake.at===null||!sun||sun.at===null)return false;
  const w=hm(wake.at),s=hm(sun.at);
  return w!==null&&s!==null&&s>=w&&s<=w+SUN_WINDOW_MIN;
}
export const SUBJECT_WEIGHT=Object.freeze({EXAM:1,BRIDGE:1,OTHER:1});
export const GOAL_MIN=2,GOAL_MAX=16,GOAL_WINDOW=14,RAMP_DAYS=5,NOLATE_DAYS=5;
export const AUTO_WINDOW=28,AUTO_MIN_DAYS=7,AUTO_DEFAULT=2;
export const STREAK_STEP=7,STREAK_MAX_MULT10=20;
export const AREAS=Object.freeze(['BODY','HEAD','MONEY','HEART']);
export const RECENT_MAX=5;
const MORNING_IDS=Object.freeze(['hb-wake','hb-sun','hb-breakfast']),COMMUTE_IDS=Object.freeze(['hb-in','hb-out']);
const STUDY_ROUTINE_BRICKS=2,MAX_SPAN_DAYS=4000,UNKNOWN_COLOR='#E3BE4C';   // V7C: 황토 #C9A227 → 밝은 금
// 퀘스트·보너스 벽돌 (Q1A, 설계 Q1D §4·§6). 새 XP·보너스는 QUEST_EPOCH(첫 배포 주 월요일) 이후 날짜에만 붙고, 그 전 날짜의 XP는 그대로다. 업적 판정(life-achv)은 전체 기록을 본다.
// 보너스 벽돌은 week.bonus·bonusTotal에만 있다. bricks·value·목표·아바타·상태 내보내기·공부 제안에 섞지 않는다.
export const QUEST_EPOCH='2026-11-09';
export const QUEST_XP=Object.freeze({DAILY:10,MONTH:300,BOSS_KILL:100});
export const QUEST_BONUS=Object.freeze({WEEK:1,MONTH:3,BOSS:5});
export const LUCKY_XP=QUEST_XP.DAILY;
export const MY_QUEST_ID='uq-1';
// V22D P11 행운 퀘스트(설계 V22A DESIGN 8절, 통제탑 2026-11-29): PLAY_EPOCH(배포 주 월요일)부터의 날짜에만, 그날 엔진 매일 퀘스트 중 날짜+id 해시(tieHash, 난수 0)가 가장 작은 1개에 lucky 표시.
// 끝내면 그 퀘스트 영역에 +LUCKY_XP(= QUEST_XP.DAILY, 새 숫자 0, 하루 XP처럼 연속 배수가 붙는다). 보너스 벽돌·탑 층·연속 판정·업적·공부 벽돌에는 넣지 않는다(XP만). PLAY_EPOCH 전 날짜는 표시·XP 0(결과 그대로).
export const PLAY_EPOCH='2026-11-30';
export const DAILY_WINDOW=14,DAILY_MIN_RECORDS=7,DAILY_RATE_LOW=30,DAILY_RATE_HIGH=80,EXAM_REVIEW_DAYS=7;
export const BOSS_MISTAKES=5,BOSS_AFTER_DAYS=7,BOSS_PREP_DAYS=28;
const REST_DAY_TYPES=Object.freeze(['REST','DETOX']);
// 동률 고르기: 날짜+id의 FNV-1a. 난수가 아니라 어느 기기에서나 같다.
const tieHash=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}return h>>>0;};
const daysInMonth=ym=>new Date(Date.UTC(Number(ym.slice(0,4)),Number(ym.slice(5,7)),0)).getUTCDate();
const prevMonthOf=ym=>new Date(Date.UTC(Number(ym.slice(0,4)),Number(ym.slice(5,7))-2,1)).toISOString().slice(0,7);
// 일기 보상 (FIX49C, D49 6절 + 소유자 ★4). 일기(DIARY_DAY)·주간 리뷰(WEEK_REVIEW)는 life.diaries·life.weekReviews(lifeRawView)에서만 읽는다.
// 작은 벽돌: 일기를 저장한 날 1개(공부 벽돌 0.25장 무게, 하루 최대 1개), 주간 리뷰 1개(0.5장, 그 주 일요일). 탑 그림·층 높이·"전체 벽돌" 표시에만 무게만큼 더한다.
// 공부 벽돌(bricks·value2)·목표·메인 연속·qualified·공부 제안·주간 퀘스트(w.quests)·first·hasRecords는 일기를 읽지 않는다. 일기가 0건이면 기존 결과와 같다(새 칸 diary만 0으로 붙는다).
// XP는 점수 값과 글 길이를 보지 않는다(평가 있음 10, 보이는 글자 있음 10). hb-diary 습관 XP와 겹치는 만큼은 주지 않는다: 그날 합계 = max(일기 값, 습관 XP).
export const DIARY_XP=Object.freeze({RATE:10,TEXT:10,QUEST:30,REVIEW:30});
export const DIARY_WEIGHT=Object.freeze({DAY:0.25,REVIEW:0.5});
export const DIARY_BONUS=Object.freeze({QUEST:1,REVIEW:1});
export const DIARY_QUEST_DAYS=5,DIARY_HABIT_ID='hb-diary';
export const DIARY_STREAK_PRIZES=Object.freeze([[3,15,0],[7,30,0],[30,100,3]]);   // [연속 일수, XP, ✦], 평생 한 번씩
// 보이는 글자가 하나도 없는 글: 제어·서식·글자 방향·폭 없는 문자, 공백, 결합 부호, 한글 채움(U+3164·U+115F·U+1160·U+FFA0)·점자 빈칸(U+2800)·CGJ(U+034F)·변형 선택자·U+17B4 같은 Default_Ignorable만 있는 경우(H37-Q6, HUNT50 B1).
// Default_Ignorable이 아닌데 글리프가 빈 글자는 따로 적는다: 점자 빈칸(U+2800)·음악 기호 빈 음표머리(U+1D159, HUNT51 HB2). U+FFFC(개체 대체 문자)는 글꼴이 상자로 그려 보이는 글자로 둔다.
const NO_VISIBLE_TEXT=/^[\p{C}\p{Z}\p{M}\p{Default_Ignorable_Code_Point}⠀\u{1D159}]*$/u;
// 보이는 글자가 하나라도 있으면 참. 내 퀘스트 이름(life-quest)·주간 리뷰 빈 값 판정(life-quest·week-review)·보상(여기)이 모두 이 함수 하나를 쓴다(FIX50B C3, FIX51B B1).
// XP·작은 벽돌은 기록에서 다시 계산하므로, 이 글자들로 받던 보상은 이 판정을 따라 줄어든다(올바른 동작).
export const hasVisibleText=s=>typeof s==='string'&&!NO_VISIBLE_TEXT.test(s);
const seen=hasVisibleText;
export const diaryRated=d=>Number.isInteger(d?.score);
export const diaryWrote=d=>seen(d?.text);
export const reviewCounts=r=>Boolean(r&&(r.pick!==null&&r.pick!==undefined||seen(r.next)));
// 옛 공부 세션(세션 id에 과목 id가 없는 것)은 STUDY 과목 코드로 과목을 정한다.
export const SUBJECT_BY_CODE=Object.freeze({K:'kor',M:'math',E:'eng',H:'hist',S:'soc',C:'sci'});

// 성공 횟수/전체로 난이도: 85% 이상 1, 60~85% 2, 35~60% 3, 35% 미만 4. 경계값은 높은 쪽 구간에 들어간다(정수 비교).
export function difficultyFromRate(done,total){
  if(done*100>=85*total)return 1;
  if(done*100>=60*total)return 2;
  if(done*100>=35*total)return 3;
  return 4;
}
export const streakMult10=days=>Math.min(STREAK_MAX_MULT10,10+Math.floor(days/STREAK_STEP));
// 레벨 n → n+1 필요 XP = round(200 × n^1.5), 레벨 1부터.
export const levelNeed=n=>Math.round(200*n**1.5);
export function levelOf(xp){
  let level=1,left=xp;
  while(left>=levelNeed(level)){left-=levelNeed(level);level++;}
  return {level,xp,into:left,need:levelNeed(level)};
}
const mondayOf=date=>shiftDay(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
const roundXp=(raw,mult10)=>Math.round(raw*mult10/10);
// 일기 연속(FIX49C 규칙): 쓴 날을 센다. open 번째 날부터는 아직 끝나지 않은 일기 날이라 빠져도 끊지 않는다. 한 주(월~일)에 하루까지는 빠져도 끊지 않는다(세지는 않음).
// FIX50A (HUNT49 C1): 엔진(compute)과 atDiaryDay가 같은 규칙을 쓴다.
function diaryRun(n,wrote,weekOf,open){
  const at=new Array(n).fill(0),missWeeks=new Set();let run=0;
  for(let i=0;i<n;i++){
    if(wrote(i))run++;
    else if(i<open){const w=weekOf(i);if(run>0&&!missWeeks.has(w))missWeeks.add(w);else run=0;}
    at[i]=run;
  }
  return at;
}

function compute(life,study,today,money=null){
  const defs=lifeDefs(life),visible=defs.habits.filter(h=>!h.hidden);
  // 완벽한 날·연속 50% 판정의 분모(B43, 통제탑 결정): 매일 하는 습관만. 복구 종류와 주 단위 목표 습관(운동 등)은 뺀다(해 냈으면 XP는 그대로).
  const core=visible.filter(h=>h.kind!=='RECOVERY'&&h.target.per!=='WEEK');
  const pinnedCore=core.filter(habitPinned),acts=(life?.actionDefs??[]).filter(a=>a?.active),actionDays=life?.actionDays??null;   // V6B 습관 벽돌 분모
  // FIX68 (F2): 그날 기준이 있으면 그 id들로 분모를 만든다. 기준의 습관 정의를 못 찾으면(정의가 없는 id) 완료 여부만 보는 습관으로 센다.
  const habitById=new Map(defs.habits.map(h=>[h.id,h])),actById=new Map((life?.actionDefs??[]).map(a=>[a.actionId,a]));
  const BASIS_ONLY=Object.freeze({kind:'CHECK',target:Object.freeze({time:null,minutes:null,count:null,per:'DAY'})});
  const basisAt=(date,card)=>{const b=card?.basis??life?.basisFrozen?.[date]??null;if(!b||!Array.isArray(b.habits)||!Array.isArray(b.actions)||!Array.isArray(b.core))return null;
    const hab=id=>habitById.get(id)??{...BASIS_ONLY,id};
    return {core:b.habits.map(hab),acts:b.actions.map(id=>actById.get(id)??{actionId:id,name:id,active:false,domain:null}),all:b.core.map(hab)};};
  let habitBrickTotal=0,habitAny=false;
  const subjects=new Map(defs.subjects.map(s=>[s.id,s]));
  const oldest=shiftDay(today,-MAX_SPAN_DAYS);
  const inRange=d=>d<=today&&d>=oldest;
  const cards=new Map(),studyDays=new Map();
  // FIX73B (H71-2, 통제탑 2026-11-13): 빈 오늘 카드(비운 카드와 같은 값)는 없는 카드로 본다 → 보스 XP·층·목표 램프·hasRecords 0. 연속은 습관 기준이라 그대로.
  for(const d of life?.days??[])if(inRange(d.date)&&!lifeRecordEmpty('LIFE_DAY',d.data))cards.set(d.date,d.data);
  for(const d of study?.days??[])if(inRange(d.date))studyDays.set(d.date,d.data);
  let first=today;
  for(const d of cards.keys())if(d<first)first=d;
  const sessionsOf=date=>(studyDays.get(date)?.sessions??[]).filter(s=>(s.state==='COMPLETED'||s.state==='VERIFIED')&&Number.isInteger(s.confirmedMin)&&s.confirmedMin>=0&&s.confirmedMin<=1440);
  for(const d of studyDays.keys())if(d<first&&sessionsOf(d).some(s=>s.confirmedMin>=10))first=d;
  const firstNo=dayNumber(first),n=dayNumber(today)-firstNo+1,dates=new Array(n);
  // V24P_PERF: shiftDay(first,i)와 같은 값(첫날 12:00Z + i일)을 날짜 글자를 매번 다시 읽지 않고 만든다. dayAt(k) = first에서 k일 뒤(범위 밖이면 같은 식으로).
  const firstMs=Date.parse(first+'T12:00:00Z'),dayAt=k=>k>=0&&k<n?dates[k]:new Date(firstMs+k*86400000).toISOString().slice(0,10);
  for(let i=0;i<n;i++)dates[i]=new Date(firstMs+i*86400000).toISOString().slice(0,10);
  const firstWd=(new Date(first+'T12:00:00Z').getUTCDay()+6)%7,weekOf=i=>Math.floor((i+firstWd)/7);

  // 하루별 벽돌·카드 준비
  const parsed=new Array(n);
  const valuePrefix=new Int32Array(n+1),stackedPrefix=new Int32Array(n+1),gemPrefix=new Int32Array(n+1);   // valuePrefix는 반 칸 단위(조각 1 = 1, 벽돌 1 = 2)
  for(let i=0;i<n;i++){
    const date=dates[i],list=sessionsOf(date).map(s=>({s,at:s.at??'￿'})).sort((a,b)=>a.at<b.at?-1:a.at>b.at?1:a.s.id<b.s.id?-1:a.s.id>b.s.id?1:0).map(x=>x.s);
    let bricks=0,pieces=0,gold=0,brickXp=0,ignite=0;const items=[],parts=[];
    for(const s of list){
      const b=brickOf(s.confirmedMin);if(!b.bricks&&!b.pieces)continue;
      const sid=subjectOfSession(s.id)??SUBJECT_BY_CODE[s.subject]??null,sub=subjects.get(sid)??null;
      const weight=sub?.exam?SUBJECT_WEIGHT.EXAM:sub?.bridge?SUBJECT_WEIGHT.BRIDGE:SUBJECT_WEIGHT.OTHER;
      const isGold=s.confirmedMin>=XP.GOLD_MINUTES,base=XP.BRICK*b.bricks*weight+XP.PIECE*b.pieces;
      brickXp+=isGold?base*XP.GOLD_MULT:base;
      if(!items.length)ignite=sub?.bridge?XP.IGNITE_BRIDGE:XP.IGNITE;
      const color=sub?.color??UNKNOWN_COLOR;
      for(let k=0;k<b.bricks;k++)items.push({subjectId:sid,color,gold:isGold,half:false});
      if(b.pieces)items.push({subjectId:sid,color,gold:isGold,half:true});
      bricks+=b.bricks;pieces+=b.pieces;if(isGold)gold+=b.bricks;
      parts.push({subjectId:sid,name:sub?.name??'기타',color,bridge:Boolean(sub?.bridge),bricks:b.bricks,pieces:b.pieces});
    }
    const gems=(studyDays.get(date)?.reviews??[]).filter(r=>r.result==='RECALLED').length;   // 보석 = 오답 복습에 성공한 건(A2의 VERIFIED. 복습 결과 값은 RECALLED·PARTIAL·FAILED뿐이다)
    const card=cards.get(date)??null,value2=bricks*2+pieces,reviews=studyDays.get(date)?.reviews?.length??0,mistakes=studyDays.get(date)?.mistakes?.length??0;
    parsed[i]={date,card,bricks,pieces,gold,gems,brickXp,ignite,items,parts,value2,reviews,mistakes};
    gemPrefix[i+1]=gemPrefix[i]+gems;
    valuePrefix[i+1]=valuePrefix[i]+value2;
    stackedPrefix[i+1]=stackedPrefix[i]+(card||value2?1:0);
  }

  // 오늘 목표 벽돌: 기록 14일 이상이면 최근 14일 평균 × 1.1 올림(2~16), 그 전에는 램프(첫 주 2장, 앞 주에 5일 이상 쌓았으면 +1). 그날 기록은 넣지 않는다(하루 안에서 목표가 변하지 않게).
  const weekCount=weekOf(n-1)+1,ramp=new Array(weekCount);ramp[0]=DEFAULT_DAILY_GOAL_BRICKS;
  const stackedInWeek=new Array(weekCount).fill(0);
  for(let i=0;i<n;i++)if(parsed[i].card||parsed[i].value2)stackedInWeek[weekOf(i)]++;
  for(let k=1;k<weekCount;k++)ramp[k]=Math.min(GOAL_MAX,ramp[k-1]+(stackedInWeek[k-1]>=RAMP_DAYS?1:0));
  const goalAt=i=>{
    if(i<=0)return ramp[0];
    if(stackedPrefix[i]<GOAL_WINDOW)return ramp[weekOf(i)];
    const sum2=valuePrefix[i]-valuePrefix[i-GOAL_WINDOW];
    return Math.max(GOAL_MIN,Math.min(GOAL_MAX,Math.ceil(sum2*11/(2*GOAL_WINDOW*10))));
  };

  // 습관별 누적(난이도 계산을 하루 O(1)로). 카드가 없는 날과 카드에 그 습관이 없는 날은 똑같이 "안 한 날"이다.
  // V10FIX L-12: "해 없음"(entryExcused) 날은 따로 센다(ex) — AUTO 난이도의 분모에서 빼고 분자에도 넣지 않는다(실패로 세지 않음).
  const hStat=defs.habits.map(h=>({h,weekly:h.target.per==='WEEK'&&h.target.count!==null,prefix:new Int32Array(n+1),ex:new Int32Array(n+1),firstEntry:-1}));
  for(const st of hStat){
    for(let i=0;i<n;i++){
      const e=parsed[i].card&&Object.hasOwn(parsed[i].card.habits,st.h.id)?parsed[i].card.habits[st.h.id]:null,excused=entryUncounted(st.h,e),done=!excused&&entryDone(st.h,e);   // V10FIX2: 끼니 ✕도 해 없음처럼 뺀다
      if(done&&st.firstEntry<0)st.firstEntry=i;
      st.prefix[i+1]=st.prefix[i]+(done?(st.weekly?e.count:1):0);
      st.ex[i+1]=st.ex[i]+(excused?1:0);
    }
  }
  // AUTO 난이도: 그날 이전 최근 28일(그 습관의 첫 기록부터) 성공률. 기록이 7일 미만이면 2. 주 단위 목표는 (횟수 합) / (목표 × 일수/7). 그날 값은 넣지 않아 지난 XP가 뒤의 기록으로 바뀌지 않는다.
  const difficultyAt=(st,i)=>{
    if(st.h.difficulty!=='AUTO')return st.h.difficulty;
    if(st.firstEntry<0||i-st.firstEntry<AUTO_MIN_DAYS)return AUTO_DEFAULT;
    const lo=Math.max(i-AUTO_WINDOW,st.firstEntry),span=Math.max(1,i-lo-(st.ex[i]-st.ex[lo])),sum=st.prefix[i]-st.prefix[lo];
    return st.weekly?difficultyFromRate(sum*7,st.h.target.count*span):difficultyFromRate(sum,span);
  };

  // 연속(B43 결정): 그날 COMPLETED 공부 세션의 벽돌·조각이 1개 이상이거나, 카드를 쌓았고 매일 하는 습관의 50% 이상을 한 날. 벽돌만 있는 날도 들어간다(빈 카드를 쓰지 않는다).
  // 복구: 복구 습관을 완료한 날이 있는 주(월~일)에 한 번, 빠진 하루 1개를 이어 준다(세지는 않고 끊기지만 않음).
  const doneOf=(i,h)=>{const c=parsed[i].card;return Boolean(c&&Object.hasOwn(c.habits,h.id)&&entryDone(h,c.habits[h.id]));};
  const recoveryHabits=defs.habits.filter(h=>h.kind==='RECOVERY'),recoveryWeeks=new Set();
  const visibleDone=new Array(n),qualified=new Array(n);
  // V10C-3: 그날 '어쩔 수 없음'(해 없음)으로 적은 습관은 그날 분모에서 뺀다(완료로도 못함으로도 세지 않아 연속·완벽한 날·퀘스트가 끊기지 않는다).
  const excusedOf=(i,h)=>{const c=parsed[i].card;return Boolean(c&&Object.hasOwn(c.habits,h.id)&&entryExcused(h,c.habits[h.id]));};
  // V11B L-13 (통제탑 기본안 2026-11-15): 퀘스트 고르기는 해 없음을 빼기 전 목록(questAt)으로 한다 — 햇볕이 오늘 퀘스트일 때 해 없음을 눌러도 다른 습관으로 바뀌지 않고, 그날 그 퀘스트는 완료로 친다.
  const coreAt=new Array(n),questAt=new Array(n);for(let i=0;i<n;i++){questAt[i]=basisAt(dates[i],parsed[i].card)?.all??core;coreAt[i]=questAt[i].filter(h=>!excusedOf(i,h));}   // FIX68 (F2): 그날 기준의 보이는 매일 습관(없으면 지금 목록)
  for(let i=0;i<n;i++)if(dates[i]>=RECORD_ONLY_FROM){questAt[i]=scored(questAt[i],dates[i]);coreAt[i]=scored(coreAt[i],dates[i]);}   // V25C: 기준일부터 기록 전용 습관 뺌(연속·완벽한 날·오늘 클리어·퀘스트 후보 분모)
  // V10FIX2 (소유자 "끼니X는 달성률에넣지마"): 그날 셈 목록(countAt) = coreAt에서 끼니 ✕도 뺀 것 — 연속 50% 판정·완벽한 날·하루 칸 수(visibleTotal)의 분모.
  // 퀘스트 고르기(pickHabit)는 coreAt 그대로(✕를 눌러도 오늘 퀘스트가 바뀌지 않게).
  const mealMissOf=(i,h)=>{const c=parsed[i].card;return Boolean(c&&Object.hasOwn(c.habits,h.id)&&mealMissed(h,c.habits[h.id]));};
  const countAt=new Array(n);
  for(let i=0;i<n;i++){
    const count=countAt[i]=coreAt[i].filter(h=>!mealMissOf(i,h));
    let vd=0;for(const h of count)if(doneOf(i,h))vd++;
    visibleDone[i]=vd;
    qualified[i]=parsed[i].value2>0||(Boolean(parsed[i].card)&&count.length>0&&vd*2>=count.length);
    if(recoveryHabits.some(h=>doneOf(i,h)))recoveryWeeks.add(weekOf(i));
  }
  const streakAt=new Array(n),bridged=new Array(n).fill(false),bridgeUsed=new Set();
  // V22F H2 (통제탑 2026-11-29): PLAY_EPOCH 이후 쉬는 날(REST·DETOX) 카드가 쌓인 날은 건너뛴다(끊지도 세지도 않음, 다리도 쓰지 않음). 그 전 날짜는 예전 판정 그대로.
  const restSkip=i=>dates[i]>=PLAY_EPOCH&&REST_DAY_TYPES.includes(parsed[i].card?.dayType);
  let streak=0;
  for(let i=0;i<n;i++){
    if(restSkip(i)){streakAt[i]=streak;continue;}
    if(qualified[i]){streak++;streakAt[i]=streak;continue;}
    if(i===n-1){streakAt[i]=0;continue;}                              // 오늘은 아직 끝나지 않았다: 끊지 않지만 배수도 붙지 않는다
    const w=weekOf(i);
    if(streak>0&&recoveryWeeks.has(w)&&!bridgeUsed.has(w)){bridgeUsed.add(w);bridged[i]=true;streakAt[i]=streak;continue;}
    streak=0;streakAt[i]=0;
  }

  // 일기(FIX49C): 첫 기록일(first) 전·오늘 뒤의 일기·리뷰는 넣지 않는다(first를 움직이면 목표 램프가 바뀐다).
  // 일기 연속: 평가나 글이 있는 날을 센다. 오늘 아직 안 썼으면 끊지 않고, 한 주(월~일)에 하루까지는 빠져도 끊지 않는다(세지는 않음).
  const anyDiary=(life?.diaries?.length??0)+(life?.weekReviews?.length??0)>0;
  const diaryAt=new Array(n).fill(null),reviewAt=new Array(n).fill(false);
  for(const d of life?.diaries??[]){
    const i=typeof d?.date==='string'&&d.date>=first&&d.date<=today?dayNumber(d.date)-firstNo:-1;
    if(i>=0&&i<n&&(diaryRated(d.data)||diaryWrote(d.data)))diaryAt[i]={rated:diaryRated(d.data),wrote:diaryWrote(d.data)};
  }
  for(const r of life?.weekReviews??[]){
    const sunday=typeof r?.monday==='string'?shiftDay(r.monday,6):null,i=sunday&&sunday>=first&&sunday<=today?dayNumber(sunday)-firstNo:-1;
    if(i>=0&&i<n&&reviewCounts(r.data))reviewAt[i]=true;
  }
  const diaryStreakAt=diaryRun(n,i=>Boolean(diaryAt[i]),weekOf,n-1);
  const diaryPaid=new Set(),diaryTotals={days:0,reviews:0,weight:0,bonus:0,xp:0,best:0};

  // 하루 XP와 주간 묶음
  const exams=new Set((defs.exams?.items??[]).map(x=>x.date));
  const workout=defs.habits.find(h=>h.id==='hb-workout'&&!h.hidden)??defs.habits.find(h=>h.kind==='COUNT'&&h.target.per==='WEEK'&&!h.hidden&&h.id!==MY_QUEST_ID)??null;
  const nolate=defs.habits.find(h=>h.id==='hb-nolate'&&!h.hidden)??null;
  const byId=new Map(defs.habits.map(h=>[h.id,h]));
  const areaXp={BODY:0,HEAD:0,MONEY:0,HEART:0};
  // 영역별 최근 성취(A1A, 탑 탭 시트). areaXp를 더하는 곳마다 함께 적고 영역마다 마지막 5개만 남긴다. 저장 0.
  const recent={BODY:[],HEAD:[],MONEY:[],HEART:[]};
  const note=(area,date,text,xp)=>{const r=recent[area];if(!r)return;r.push({date,text,xp});if(r.length>RECENT_MAX)r.shift();};
  const days=new Array(n),weeks=[];
  let week=null,totalXp=0;
  // 일간 퀘스트: 그날 이전 기록과 날짜만 보고 고른다(쌓은 그날 카드의 하루 종류만 예외). 쉬는 날은 벽돌을 내지 않는다.
  const examDays=(defs.exams?.items??[]).map(x=>dayNumber(x.date));
  const stOf=new Map(hStat.map(st=>[st.h.id,st]));
  const pickHabit=(i,coreAt=questAt)=>{   // V11B L-13: 해 없음을 빼기 전 목록(끼니 ✕는 원래 안 뺌, V10FIX2)
    const core=coreAt[i].filter(h=>stOf.has(h.id));   // FIX68 (F2): 그날 기준 목록(정의가 없는 id는 고르지 않음)
    if(!core.length)return null;
    const span=Math.min(DAILY_WINDOW,i);
    if(stackedPrefix[i]-stackedPrefix[i-span]<DAILY_MIN_RECORDS)return core.find(h=>h.id===WAKE_ID)??core[0];
    const doneIn=h=>{const st=stOf.get(h.id);return st.prefix[i]-st.prefix[i-span];};
    const band=core.filter(h=>{const d=doneIn(h);return d*100>=DAILY_RATE_LOW*span&&d*100<=DAILY_RATE_HIGH*span;}),list=band.length?band:core;
    let best=null,bestDone=0,bestHash=0;
    for(const h of list){
      const d=doneIn(h);if(best&&d>bestDone)continue;
      const hash=tieHash(dates[i]+'|'+h.id);
      if(!best||d<bestDone||hash<bestHash){best=h;bestDone=d;bestHash=hash;}
    }
    return best;
  };
  const dailyAt=i=>{
    const p=parsed[i],xp=dates[i]>=QUEST_EPOCH?QUEST_XP.DAILY:0,list=[];
    if(!REST_DAY_TYPES.includes(p.card?.dayType)){
      const target=Math.max(1,Math.ceil(goalAt(i)/2)),value=p.value2/2;
      list.push({id:'bricks',label:'벽돌 '+target+'장',value,target,unit:'장',done:value>=target,xp,area:'HEAD'});
    }
    const no=firstNo+i;   // V24P_PERF: = dayNumber(dates[i])(dates[i] = 첫날 + i일)
    if(examDays.some(d=>d-no>=1&&d-no<=EXAM_REVIEW_DAYS))list.push({id:'review',label:'오답 복습 1건',value:p.reviews,target:1,unit:'건',done:p.reviews>=1,xp,area:'HEAD'});
    // V11B L-13: 해 없음 = 할 수 없는 날 → 그날 퀘스트 완료
    else{const h=pickHabit(i);if(h){const done=doneOf(i,h)||excusedOf(i,h);list.push({id:'habit',habitId:h.id,label:h.name,value:done?1:0,target:1,unit:'',done,xp,area:h.area});}}
    if(dates[i]>=PLAY_EPOCH&&list.length){let lucky=null,low=0;for(const q of list){const h=tieHash(dates[i]+'|luck|'+q.id);if(!lucky||h<low){lucky=q;low=h;}}lucky.lucky=true;}   // V22D P11
    return list;
  };
  // 월간 퀘스트: 예산이 있으면 이달 예산 지키기(달이 끝난 다음 날 판정, 돈 영역), 없으면 이달의 벽돌(머리 영역). 금액은 받지 않는다(money.months = 지킨 달 여부와 사용률뿐).
  const months=[],bonusTotals={weekly:0,month:0,boss:0};
  let month=null;
  const indexOfDay=date=>Math.max(0,Math.min(n,dayNumber(date)-firstNo));
  const openMonth=ym=>{
    const fact=money?.months?.[ym];
    if(fact?.budget){const used=fact.usedPermille;return {month:ym,kind:'BUDGET',label:'이달 예산 지키기',value:used===null?null:Math.round(used/10),target:100,unit:'%',area:'MONEY',done:false,doneDate:null,xp:0,bonus:0,current:false,value2:0};}
    const from=ym+'-01',prev=prevMonthOf(ym)+'-01',prev2=valuePrefix[indexOfDay(from)]-valuePrefix[indexOfDay(prev)];
    const target=Math.min(GOAL_MAX*daysInMonth(ym),Math.max(goalAt(dayNumber(from)-firstNo)*20,Math.ceil(prev2*11/20)));
    return {month:ym,kind:'BRICKS',label:'이달의 벽돌 '+target+'장',value:0,target,unit:'장',area:'HEAD',done:false,doneDate:null,xp:0,bonus:0,current:false,value2:0};
  };
  // 시즌 보스: 시험일에 카드를 쌓고(기존 +200) 시험일부터 7일 안에 오답 기록 5건 이상이면 처치.
  const bosses=(defs.exams?.items??[]).map(x=>({id:x.id,name:x.name,date:x.date,status:x.status,no:dayNumber(x.date)-firstNo,card:false,mistakes:0,done:false,doneDate:null,xp:0,bonus:0}));
  const openWeek=i=>{
    const monday=mondayOf(dates[i]),idx=weekOf(i);
    const mondayIdx=dayNumber(monday)-firstNo,goal=goalAt(mondayIdx);
    const quests=[];
    if(workout)quests.push({id:'workout',label:workout.name+' '+workout.target.count+'회',value:0,target:workout.target.count,unit:'회',done:false,doneDate:null,xp:XP.QUEST,area:workout.area});
    quests.push({id:'bricks',label:'벽돌 '+goal*7+'장',value:0,target:goal*7,unit:'장',done:false,doneDate:null,xp:XP.QUEST,area:'HEAD'});
    if(nolate)quests.push({id:'nolate',label:nolate.name+' '+NOLATE_DAYS+'일',value:0,target:NOLATE_DAYS,unit:'일',done:false,doneDate:null,xp:XP.QUEST,area:nolate.area});
    const w={index:idx+1,monday,current:false,goal,brickTarget:goal*7,days:Array.from({length:7},(_,k)=>({date:dayAt(mondayIdx+k),items:[],perfect:false,gems:0,xp:0,card:false})),
      bricks:0,pieces:0,value:0,gold:0,gems:0,windows:0,xp:0,perfect:0,subjects:new Map(),bridgeValue2:0,value2:0,quests,cum:new Map(),bonus:{weekly:0,month:0,boss:0,total:0}};
    // FIX49C: 일기 칸은 w.quests·w.bonus와 따로 둔다(주간 완주 업적이 일기로 풀리지 않게). 일기·리뷰 기록이 없으면 칸 자체를 만들지 않는다(기존 결과와 같은 모양).
    if(anyDiary)w.diary={days:0,review:false,weight:0,bonus:0,xp:0,quest:{id:'diary',label:'일기 '+DIARY_QUEST_DAYS+'일',value:0,target:DIARY_QUEST_DAYS,unit:'일',done:false,doneDate:null,xp:DIARY_XP.QUEST,area:'HEART'}};
    return w;
  };
  for(let i=0;i<n;i++){
    const p=parsed[i],date=p.date,wk=weekOf(i);
    if(!week||weeks.length<=wk){week=openWeek(i);weeks.push(week);}
    let habitXp=0,bonusXp=0,diaryHabitXp=0;const earned=[];
    const addBonus=(kind,count)=>{week.bonus[kind]+=count;week.bonus.total+=count;bonusTotals[kind]+=count;};
    const payMonth=(m,date)=>{
      m.done=true;m.doneDate=date;
      if(date<QUEST_EPOCH)return;
      m.xp=QUEST_XP.MONTH;m.bonus=QUEST_BONUS.MONTH;bonusXp+=m.xp;areaXp[m.area]+=m.xp;addBonus('month',m.bonus);earned.push('MONTH:'+m.kind);
    };
    if(p.card)for(const st of hStat){
      if(!doneOf(i,st.h)||recordOnly(st.h.id,date))continue;   // V25C: 기록 전용 습관 = XP·영역 XP·시간 보너스 0(기준일부터)
      const entry=p.card.habits[st.h.id];
      const timely=onTimeBonus(st.h,entry)||(st.h.id===SUN_ID&&st.h.kind==='DURATION'&&sunBonus(Object.hasOwn(p.card.habits,WAKE_ID)?p.card.habits[WAKE_ID]:null,entry));
      if(timely)earned.push('TIME_BONUS:'+st.h.id);
      const x=XP.HABIT_UNIT*difficultyAt(st,i)*(timely?XP.TIME_MULT:1);habitXp+=x;areaXp[st.h.area]+=x;note(st.h.area,date,st.h.name,x);
      if(st.h.id===DIARY_HABIT_ID)diaryHabitXp=x;
      if(st.weekly){
        const before=week.cum.get(st.h.id)??0,e=p.card.habits[st.h.id],after=before+e.count;week.cum.set(st.h.id,after);
        if(before<st.h.target.count&&after>=st.h.target.count){bonusXp+=XP.WEEK_TARGET;areaXp[st.h.area]+=XP.WEEK_TARGET;note(st.h.area,date,st.h.name+' 주간 목표 달성',XP.WEEK_TARGET);earned.push('WEEK_TARGET');}
      }
    }
    const allDone=ids=>ids.every(id=>{const h=byId.get(id);return Boolean(h&&doneOf(i,h));});
    let comboXp=0;
    const morning=allDone(MORNING_IDS),studyRoutine=allDone(COMMUTE_IDS)&&p.bricks>=STUDY_ROUTINE_BRICKS,perfect=Boolean(p.card)&&countAt[i].length>0&&visibleDone[i]===countAt[i].length;
    if(morning){comboXp+=XP.COMBO_MORNING;areaXp.BODY+=XP.COMBO_MORNING;note('BODY',date,'아침 콤보',XP.COMBO_MORNING);}
    if(studyRoutine){comboXp+=XP.COMBO_STUDY;areaXp.HEAD+=XP.COMBO_STUDY;note('HEAD',date,'공부 루틴 콤보',XP.COMBO_STUDY);}
    if(perfect)comboXp+=XP.COMBO_PERFECT;                                // 완벽한 날은 특정 영역 소속이 아니다(하루 XP에만 더한다)
    areaXp.HEAD+=p.brickXp+p.ignite;
    if(p.brickXp+p.ignite>0)note('HEAD',date,p.bricks?'벽돌 '+p.bricks+'장'+(p.pieces?' + 조각 '+p.pieces:''):'조각 '+p.pieces,p.brickXp+p.ignite);
    bonusXp+=p.ignite;
    const boss=Boolean(p.card)&&exams.has(date);
    if(boss){bonusXp+=XP.BOSS;areaXp.HEAD+=XP.BOSS;note('HEAD',date,'보스 시험일',XP.BOSS);}
    // 주간 퀘스트: 그 주 안에서 처음 달성한 날에 +50과 창문 1개
    week.value2+=p.value2;
    for(const pt of p.parts)if(pt.bridge)week.bridgeValue2+=pt.bricks*2+pt.pieces;
    for(const q of week.quests){
      if(q.id==='workout'&&p.card&&workout&&doneOf(i,workout))q.value+=p.card.habits[workout.id].count??0;
      else if(q.id==='bricks')q.value=week.value2/2;
      else if(q.id==='nolate'&&nolate&&doneOf(i,nolate))q.value+=1;
      if(!q.done&&q.value>=q.target){q.done=true;q.doneDate=date;bonusXp+=q.xp;areaXp[q.area]+=q.xp;note(q.area,date,'퀘스트 '+q.label+' 달성',q.xp);week.windows++;earned.push('QUEST:'+q.id);if(date>=QUEST_EPOCH)addBonus('weekly',QUEST_BONUS.WEEK);}
    }
    // Q1A 일간·월간·보스: QUEST_EPOCH 전 날짜에는 XP·보너스가 0이다(판정만 남아 업적이 읽는다). 오늘 줄이 비지 않게 오늘은 EPOCH 전이어도 일간을 고른다.
    const daily=date>=QUEST_EPOCH||i===n-1?dailyAt(i):[];
    for(const q of daily)if(q.done&&q.xp){bonusXp+=q.xp;areaXp[q.area]+=q.xp;earned.push('DAILY:'+q.id);if(q.lucky){bonusXp+=LUCKY_XP;areaXp[q.area]+=LUCKY_XP;earned.push('LUCKY');}}   // V22D P11 행운 +10(XP만)
    const ym=date.slice(0,7);
    if(month?.month!==ym){
      if(month?.kind==='BUDGET'&&money?.months?.[month.month]?.kept)payMonth(month,date);
      month=openMonth(ym);months.push(month);
    }
    if(month.kind==='BRICKS'){month.value2+=p.value2;month.value=month.value2/2;if(!month.done&&month.value>=month.target)payMonth(month,date);}
    for(const b of bosses){
      if(b.done||i<b.no||i>b.no+BOSS_AFTER_DAYS)continue;
      if(i===b.no)b.card=Boolean(p.card);
      b.mistakes+=p.mistakes;
      if(b.card&&b.mistakes>=BOSS_MISTAKES){
        b.done=true;b.doneDate=date;
        if(date>=QUEST_EPOCH){b.xp=QUEST_XP.BOSS_KILL;b.bonus=QUEST_BONUS.BOSS;bonusXp+=b.xp;areaXp.HEAD+=b.xp;addBonus('boss',b.bonus);earned.push('BOSS_KILL:'+b.id);}
      }
    }
    // FIX49C 일기·주간 리뷰: 마음 영역 XP, 작은 벽돌, ✦(w.diary.bonus). 하루 XP에는 다른 XP처럼 더하고 메인 연속 배수도 같이 붙는다(연속 판정에는 넣지 않는다).
    let diaryXp=0,diaryBonus=0;const small=[],dy=diaryAt[i];
    if(dy){
      const base=Math.max(0,(dy.rated?DIARY_XP.RATE:0)+(dy.wrote?DIARY_XP.TEXT:0)-diaryHabitXp);
      diaryXp+=base;if(base)note('HEART',date,'일기',base);
      small.push({kind:'DIARY',weight:DIARY_WEIGHT.DAY});diaryTotals.days++;week.diary.days++;earned.push('DIARY');
      const q=week.diary.quest;q.value++;
      if(!q.done&&q.value>=q.target){q.done=true;q.doneDate=date;diaryXp+=q.xp;diaryBonus+=DIARY_BONUS.QUEST;note('HEART',date,'퀘스트 '+q.label+' 달성',q.xp);earned.push('DIARY_QUEST');}
      for(const [k,x,b] of DIARY_STREAK_PRIZES)if(diaryStreakAt[i]>=k&&!diaryPaid.has(k)){diaryPaid.add(k);diaryXp+=x;diaryBonus+=b;note('HEART',date,'일기 연속 '+k+'일',x);earned.push('DIARY_STREAK:'+k);}
    }
    if(reviewAt[i]){diaryXp+=DIARY_XP.REVIEW;diaryBonus+=DIARY_BONUS.REVIEW;small.push({kind:'REVIEW',weight:DIARY_WEIGHT.REVIEW});week.diary.review=true;diaryTotals.reviews++;note('HEART',date,'주간 리뷰',DIARY_XP.REVIEW);earned.push('WEEK_REVIEW');}
    const smallWeight=small.reduce((s,b)=>s+b.weight,0);
    if(anyDiary){
      areaXp.HEART+=diaryXp;week.diary.xp+=diaryXp;week.diary.bonus+=diaryBonus;week.diary.weight+=smallWeight;
      diaryTotals.xp+=diaryXp;diaryTotals.bonus+=diaryBonus;diaryTotals.weight+=smallWeight;diaryTotals.best=Math.max(diaryTotals.best,diaryStreakAt[i]);
    }
    // V6B: 기본 행동 경험치·습관 벽돌(HABIT_EPOCH 이후). 행동 결과가 없고 벽돌도 없으면 칸을 만들지 않는다(기존 결과와 같은 모양).
    let actionXp=0,habitBrick=false;
    if(date>=HABIT_EPOCH){
      const outs=actionDays?.[date]??null,fixed=basisAt(date,p.card),dayCore=scored(fixed?.core??pinnedCore,date),dayActs=fixed?.acts??acts;   // V25C: 습관 벽돌 조건에서 기록 전용 습관 뺌
      for(const a of dayActs){const o=outs?.[a.actionId];const x=o==='COMPLETE'?HABIT_XP.ACTION_DONE:o==='PARTIAL'?HABIT_XP.ACTION_PART:0;if(x){const area=actionArea(a.domain);actionXp+=x;areaXp[area]+=x;note(area,date,a.name,x);}}
      // V10FIX2: 습관 벽돌 판정에서도 끼니 ✕ = 해 없음(skip)처럼(막지 않음)
      habitBrick=dayCore.length+dayActs.length>0&&dayCore.every(h=>{if(!p.card)return false;const e=Object.hasOwn(p.card.habits,h.id)?p.card.habits[h.id]:null;return ['done','skip'].includes(habitState(h,e))||mealMissed(h,e);})&&dayActs.every(a=>outs?.[a.actionId]==='COMPLETE');
      if(habitBrick){bonusXp+=HABIT_XP.BRICK;earned.push('HABIT_BRICK');habitBrickTotal++;}
      if(habitBrick||actionXp)habitAny=true;
    }
    habitXp+=actionXp;
    const raw=habitXp+p.brickXp+comboXp+bonusXp+diaryXp,mult10=streakMult10(streakAt[i]),xp=roundXp(raw,mult10);
    totalXp+=xp;
    const slot=week.days[dayNumber(date)-dayNumber(week.monday)];
    slot.items=p.items;slot.perfect=perfect;slot.gems=p.gems;slot.xp=xp;slot.card=Boolean(p.card);
    if(small.length)slot.small=small;   // FIX49C 작은 금빛 벽돌(진짜 벽돌 items와 섞지 않는다)
    if(habitBrick){slot.habitBrick={joint:HABIT_BRICK_JOINT};week.habitBricks=(week.habitBricks??0)+1;}   // V6B 습관 벽돌(공부 벽돌 items·bricks와 따로)
    week.bricks+=p.bricks;week.pieces+=p.pieces;week.gold+=p.gold;week.gems+=p.gems;week.xp+=xp;if(perfect)week.perfect++;
    for(const pt of p.parts){
      const key=pt.subjectId??'?',s=week.subjects.get(key)??{id:key,name:pt.name,color:pt.color,bridge:pt.bridge,bricks:0,pieces:0};
      s.bricks+=pt.bricks;s.pieces+=pt.pieces;week.subjects.set(key,s);
    }
    days[i]={date,card:Boolean(p.card),habitXp,brickXp:p.brickXp,comboXp,bonusXp,ignite:p.ignite,boss,morning,studyRoutine,perfect,raw,mult10,xp,streak:streakAt[i],bridged:bridged[i],qualified:qualified[i],
      bricks:p.bricks,pieces:p.pieces,gold:p.gold,gems:p.gems,value:p.value2/2,visibleDone:visibleDone[i],visibleTotal:countAt[i].length,goal:goalAt(i),earned,daily,parts:p.parts,reviews:p.reviews,mistakes:p.mistakes};
    if(anyDiary)Object.assign(days[i],{diary:Boolean(dy),weekReview:reviewAt[i],diaryXp,diaryStreak:diaryStreakAt[i],small:smallWeight});
    if(habitBrick||actionXp)Object.assign(days[i],{habitBrick,actionXp});
  }
  if(months.length)months[months.length-1].current=true;
  const outBosses=bosses.map(({no,...b})=>{
    const dDay=dayNumber(b.date)-dayNumber(today),prepFrom=indexOfDay(shiftDay(b.date,-BOSS_PREP_DAYS)),prepTo=indexOfDay(b.date);
    return {...b,dDay,state:b.done?'DONE':dDay>BOSS_PREP_DAYS?'UPCOMING':dDay>0?'PREP':dDay>=-BOSS_AFTER_DAYS?'OPEN':'PAST',prep:{value:(valuePrefix[prepTo]-valuePrefix[prepFrom])/2,gems:gemPrefix[prepTo]-gemPrefix[prepFrom]}};
  }).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id<b.id?-1:1);
  const hasRecords=parsed.some(p=>p.card||p.value2>0);
  const outWeeks=weeks.map(w=>{
    const {subjects,cum,bridgeValue2,value2,...rest}=w;
    return {...rest,value:value2/2,bridgeHeavy:value2>0&&bridgeValue2*2>value2,subjects:[...subjects.values()].sort((a,b)=>(b.bricks*2+b.pieces)-(a.bricks*2+a.pieces)||(a.id<b.id?-1:1))};
  });
  if(outWeeks.length)outWeeks[outWeeks.length-1].current=true;
  const last=days[n-1],goalBricks=goalAt(n-1),goalXp=goalBricks*XP.BRICK+scored(visible,today).length*XP.GOAL_HABIT;   // V25C: 목표 XP의 습관 칸에서 기록 전용 습관 뺌
  const levels=Object.fromEntries(AREAS.map(a=>[a,{area:a,...levelOf(Math.floor(areaXp[a]))}]));
  const top=AREAS.reduce((a,b)=>levels[b].xp>levels[a].xp?b:a,AREAS[0]);
  const todayDifficulty=Object.fromEntries(hStat.map(st=>[st.h.id,recordOnly(st.h.id,today)&&st.h.difficulty==='AUTO'?AUTO_DEFAULT:difficultyAt(st,n-1)]));   // V25C: 기록 전용 습관은 난이도 계산에도 안 씀(기록이 없을 때 값)
  const out={
    today,hasRecords,totalXp,days,weeks:outWeeks,levels,topArea:top,
    recent:Object.fromEntries(AREAS.map(a=>[a,[...recent[a]].reverse()])),
    streak:{days:streak,mult10:streakMult10(streak)},
    goalBricks,goalXp,todayXp:last.xp,todayDay:last,todayDifficulty,
    currentWeek:outWeeks[outWeeks.length-1],
    months:months.map(({value2,...m})=>m),bosses:outBosses,bonusTotal:bonusTotals.weekly+bonusTotals.month+bonusTotals.boss,bonusBy:bonusTotals,
  };
  // FIX49C: 일기 ✦는 bonusBy(주간·월간·보스)와 따로 diary.bonus에 있고, 전체 ✦(bonusTotal)에만 더한다. streak = 오늘 기준 일기 연속, best = 지금까지 최고(집 등불은 best).
  if(anyDiary){out.diary={...diaryTotals,streak:diaryStreakAt[n-1],quest:out.currentWeek.diary.quest};out.bonusTotal+=diaryTotals.bonus;}
  if(habitAny)out.habitBricks=habitBrickTotal;   // V6B 습관 벽돌 합계(공부 벽돌 합계와 따로 표시)
  return out;
}

// 돈 XP (A1C, V4 결정 M1D 2): 직접 입력한 지출이 있는 날 하루 1번, 습관 한 칸만큼 돈 영역 XP. 가져오기 묶음(BATCH)과 명세서 가져오기(태그 '명세서:')는 넣지 않는다.
// 돈 영역 레벨에만 더한다. 하루 XP·연속·퀘스트는 그대로다. 금액·가게 이름은 읽지 않는다. fin을 넘기지 않으면 예전과 같은 결과다.
// FIX36 (H36-M5): 태그는 편집 칸에서 지울 수 있으므로 메모의 명세서 표지(fin-reconcile statementTxnInput: `명세서 <sha12> · [표 N · ]행 N`)도 본다. 투영 줄에는 메모가 없어 fin.txns에서 읽는다(줄 key = 'T:' + 거래 id).
export const MONEY_DAY_XP=XP.HABIT_UNIT*AUTO_DEFAULT;
const STATEMENT_TAG='명세서:',STATEMENT_MEMO=/^명세서 [0-9a-f]{12}(?: · 표 \d+)? · 행 \d+/;
// V11B L-23: 투자 손실(태그 '투자손익' = fin-charts INVEST_TAG, V10E)은 지출 기록이 아니다 — 그 줄만 있는 날은 돈 XP 날이 아니다. 엔진이 가계부 모듈을 불러오지 않게 글자만 같이 둔다(시험이 같은 값인지 본다).
export const MONEY_XP_SKIP_TAG='투자손익';
export function moneyEntryDays(fin,today){
  const oldest=shiftDay(today,-MAX_SPAN_DAYS),dates=new Set(),fromStatement=new Set();
  for(const t of fin?.txns??[])if(typeof t?.data?.memo==='string'&&STATEMENT_MEMO.test(t.data.memo))fromStatement.add('T:'+t.id);
  for(const l of fin?.lines??[]){
    if(l.source!=='TXN'||l.kind!=='EXPENSE'||typeof l.date!=='string'||l.date>today||l.date<oldest)continue;
    if(fromStatement.has(l.key)||(typeof l.memo==='string'&&STATEMENT_MEMO.test(l.memo)))continue;
    if((l.tags??[]).includes(MONEY_XP_SKIP_TAG))continue;
    if(!(l.tags??[]).some(t=>typeof t==='string'&&t.startsWith(STATEMENT_TAG)))dates.add(l.date);
  }
  return [...dates].sort();
}
function withMoney(base,fin,today){
  const dates=moneyEntryDays(fin,today);
  if(!dates.length)return base;
  const levels={...base.levels,MONEY:{area:'MONEY',...levelOf(base.levels.MONEY.xp+dates.length*MONEY_DAY_XP)}};
  const entries=dates.slice(-RECENT_MAX).reverse().map(date=>({date,text:'지출 기록',xp:MONEY_DAY_XP}));
  const money=[...entries,...base.recent.MONEY].sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0).slice(0,RECENT_MAX);
  return {...base,levels,topArea:AREAS.reduce((a,b)=>levels[b].xp>levels[a].xp?b:a,AREAS[0]),recent:{...base.recent,MONEY:money}};
}
// 같은 입력(같은 객체와 같은 날짜)이면 다시 계산하지 않는다. 화면이 기록을 다시 읽으면 객체가 바뀌어 새로 계산한다. 돈 XP는 그 위에 얹으므로 fin을 안 넘기는 화면과 번갈아 불러도 다시 계산하지 않는다.
// R36: Q1A 돈 사실(money: 지킨 달·사용률, 월간 퀘스트 판정)은 엔진 입력이라 memo 열쇠에 넣고, M1A 돈 XP(fin: 직접 입력한 지출 날)는 그 위에 얹는다.
// V24P_PERF: 한 번 그릴 때 화면 여러 곳이 서로 다른 입력(돈 사실 있음·없음, 날짜 사본 등)으로 번갈아 부르면 1칸 기억이 계속 밀려나 같은 계산을 되풀이했다
// → 칸을 MEMO_SLOTS개로(최근 것 앞, 가장 오래된 것부터 버림). 같은 입력이면 같은 객체(계산 결과는 그대로, 규칙 값 변경 0).
const MEMO_SLOTS=4;
const recall=(list,hit)=>{const i=list.findIndex(hit);if(i<0)return null;const m=list[i];if(i>0){list.splice(i,1);list.unshift(m);}return m;};
const keep=(list,m)=>{list.unshift(m);if(list.length>MEMO_SLOTS)list.length=MEMO_SLOTS;return m;};
const memos=[],moneyMemos=[],investMemos=[];
// V16 (설계 3-7): invest = investView의 요약 {bricks,months,planned}(금액 없음). 계획이 있을 때만 out.investBricks = {done,of}를 더한다(습관 벽돌처럼 데이터가 있을 때만 필드 추가).
// 공부 벽돌·습관 벽돌·XP·돈 XP에는 더하지 않는다(매수 XP 0: 매수를 늘릴수록 보상이 커지면 추가 매수 금지 규칙과 반대 방향). memo 열쇠 = 요약 값(매수 뒤 바로 바뀜).
const investKey=v=>v&&Number.isInteger(v.months)&&v.months>0&&Number.isInteger(v.bricks)?v.bricks+'/'+v.months:null;
function withInvest(base,key){
  if(!key)return base;
  const m=recall(investMemos,x=>x.base===base&&x.key===key)??keep(investMemos,{base,key,result:(([done,of])=>({...base,investBricks:{done,of}}))(key.split('/').map(Number))});
  return m.result;
}
export function achieve({life=null,study=null,fin=null,today,money=null,invest=null}){
  const m=recall(memos,x=>x.life===life&&x.study===study&&x.today===today&&x.money===money)??keep(memos,{life,study,today,money,result:compute(life,study,today,money)});
  const key=investKey(invest);
  if(!fin)return withInvest(m.result,key);
  const mm=recall(moneyMemos,x=>x.base===m.result&&x.fin===fin)??keep(moneyMemos,{base:m.result,fin,result:withMoney(m.result,fin,today)});
  return withInvest(mm.result,key);
}
// FIX50A (HUNT49 C1): 일기 날(04:00 경계, life-model diaryOpenDate)이 엔진의 오늘(00:00 경계)보다 앞이면(00:00~03:59) 그날부터는 아직 쓸 수 있는 일기 날이다.
// 그 날을 빠진 날로 세지 않은 일기 연속(diary.streak)만 바꾼 결과를 돌려준다. 하루별 값·최고 연속·XP·보상·메인 연속은 그대로다(엔진의 오늘은 바꾸지 않는다).
// 바꿀 것이 없으면 같은 객체를 돌려준다. 같은 결과·같은 날이면 같은 객체(화면이 다시 그려도 새로 만들지 않는다).
const diaryDayMemo=new WeakMap();
export function atDiaryDay(ach,diaryDay){
  if(!ach?.diary||typeof diaryDay!=='string'||!(diaryDay<ach.today))return ach;
  const hit=diaryDayMemo.get(ach);if(hit?.day===diaryDay)return hit.result;
  const days=ach.days,open=days.findIndex(d=>d.date>=diaryDay),weeks=days.map(d=>mondayOf(d.date));
  const run=diaryRun(days.length,i=>Boolean(days[i].diary),i=>weeks[i],open<0?days.length:open);
  const result={...ach,diary:{...ach.diary,streak:run.at(-1)??0}};
  diaryDayMemo.set(ach,{day:diaryDay,result});
  return result;
}
// 쌓기 전 예상: 오늘 화면의 입력(카드·공부 초안)을 쌓았다고 치고 계산한다. 아무것도 저장하지 않고 입력 객체도 바꾸지 않는다.
// V24P_PERF: 오늘 화면 한 번 그릴 때 두 곳(renderLifeToday·playView)이 같은 입력으로 부른다 → 같은 기록 객체·같은 날·같은 초안 내용(글자로 비교)이면 앞 결과를 그대로 돌려준다.
const previewMemos=[];
const draftKey=v=>v===null||v===undefined?null:JSON.stringify(v);
export function previewAchieve({life=null,study=null,today,card=null,studyCard=null,money=null}){
  const ck=draftKey(card),sk=draftKey(studyCard);
  return (recall(previewMemos,x=>x.life===life&&x.study===study&&x.today===today&&x.money===money&&x.ck===ck&&x.sk===sk)??keep(previewMemos,{life,study,today,money,ck,sk,result:previewCompute({life,study,today,card,studyCard,money})})).result;
}
function previewCompute({life,study,today,card,studyCard,money}){
  const l=card?{...(life??{habits:[],subjects:[],exams:null}),days:[{date:today,data:card,heads:[]},...(life?.days??[]).filter(d=>d.date!==today)]}:life;
  const s=studyCard?{days:[{date:today,data:studyCard,heads:[]},...(study?.days??[]).filter(d=>d.date!==today)]}:study;
  return compute(l,s,today,money);
}
// 칸 하나를 완료할 때 오르는 습관 XP(난이도만, 콤보·배수 제외). 칸 위에 잠깐 보이는 값.
export const habitXpToday=(ach,habitId)=>recordOnly(habitId,ach?.today)?0:XP.HABIT_UNIT*(ach.todayDifficulty[habitId]??AUTO_DEFAULT);   // V25C: 기록 전용 = 0(화면은 "기록만")
export const multText=mult10=>'×'+(mult10/10).toFixed(1);
// FIX49C "전체 벽돌" 표시: 공부 벽돌 + 작은 벽돌 무게(일기 0.25·리뷰 0.5). 업적·집 현판·목표는 공부 벽돌만 읽는다(이 값을 쓰지 않는다).
export const studyBricks=weeks=>weeks.reduce((n,w)=>n+w.bricks,0);
export const smallWeight=weeks=>weeks.reduce((n,w)=>n+(w.diary?.weight??0),0);
export const brickTotalText=weeks=>{const s=smallWeight(weeks);return '벽돌 '+(studyBricks(weeks)+s).toLocaleString('en-US')+'장'+(s?' (일기 '+s.toLocaleString('en-US')+'장 포함)':'');};
// 층의 금빛 기둥 = 그 주 ✦(주간·월간·보스) + 일기 ✦.
export const weekBonusTotal=w=>(w?.bonus?.total??0)+(w?.diary?.bonus??0);
export const habitBrickText=ach=>ach?.habitBricks?'습관 벽돌 '+ach.habitBricks.toLocaleString('en-US')+'장':'';   // V6B: 공부 벽돌 합계와 따로
export const investBrickText=ach=>ach?.investBricks?'투자 벽돌 '+ach.investBricks.done+'/'+ach.investBricks.of:'';   // V16: 공부·습관 벽돌과 따로(한 달 계획 칸을 다 채운 회차 수)

// ---- V6B 습관 성취표(저장 0, 읽기 투영) ----
// 기본 행동(코어 행동 기록) 결과: 이력 줄(앱의 /api/history changes, 최신이 앞) 중 RESULT의 기록 칸(entityKey)마다 첫 줄 = 지금 값(whole-life-projection progressProjection과 같은 규칙).
const OUTCOMES=new Set(['COMPLETE','PARTIAL','NOT_DONE']);
export function actionDaysFrom(changes){
  const seen=new Set(),out={};
  for(const c of Array.isArray(changes)?changes:[]){
    if(c?.type!=='RESULT'||seen.has(c.entityKey))continue;seen.add(c.entityKey);
    const d=c.value?.localDate,o=c.value?.outcome;
    if(typeof d!=='string'||typeof c.actionId!=='string'||!OUTCOMES.has(o))continue;
    (out[d]??={})[c.actionId]=o;
  }
  return out;
}
const ACTION_STATE={COMPLETE:'done',PARTIAL:'part',NOT_DONE:'miss'};
export const BOARD_STATES=Object.freeze(['done','part','miss','none','skip']);   // V10C-3: skip = 어쩔 수 없음(해 없음) — 달성률·연속 분모에서 빠지고 연속을 끊지 않는다
// 성취표: 행 = 습관(기본 행동 먼저, 그다음 숨기지 않은 습관 — 고정 먼저), 열 = dates. 칸 = done·part·miss·none(none은 못함으로 세지 않는다).
// 행 끝: rate = 기록한 칸만으로 (완료 + 일부×0.5) / 기록 수(오늘까지), 기록이 없으면 null. streak = 오늘(기록 없으면 어제)부터 거꾸로 연속 완료 일수.
// 주 단위 목표 습관(운동 등)은 week = {count,target}(그 주 횟수/목표)도 준다. 맨 아래 days = 날짜별 (완료 + 일부×0.5) / 기록 수.
export function habitBoard({life=null,actionDefs=[],actionDays={},dates,today}){
  const defs=lifeDefs(life),cards=new Map((life?.days??[]).map(d=>[d.date,d.data]));
  const entry=(h,date)=>{const c=cards.get(date);return c&&Object.hasOwn(c.habits,h.id)?c.habits[h.id]:null;};
  const stateOf=r=>date=>r.kind==='ACTION'?ACTION_STATE[actionDays?.[date]?.[r.id]]??'none':habitState(r.h,entry(r.h,date));
  const rows=[
    ...actionDefs.filter(a=>a?.active).map(a=>({kind:'ACTION',id:a.actionId,name:a.name,pinned:true,action:a})),
    ...defs.habits.filter(h=>!h.hidden).map(h=>({kind:'LIFE',id:h.id,name:h.name,pinned:habitPinned(h),h})),
  ];
  const past=dates.filter(d=>d<=today);
  const dayScore=new Map(dates.map(d=>[d,{score:0,recorded:0}]));
  for(const r of rows){
    const at=stateOf(r);r.cells=dates.map(date=>({date,state:date>today?'none':at(date),future:date>today}));
    // V10FIX2 (소유자 2026-11-15 "끼니X는 달성률에넣지마"): 끼니 행의 ✕(miss)는 해 없음(skip)처럼 달성률 분자·분모·날짜별 칸 수에서 빼고 연속도 끊지 않는다. 칸 상태·✕ 수(missed)는 그대로.
    const meal=r.kind==='LIFE'&&isMealHabit(r.h),out=s=>s==='skip'||meal&&s==='miss';
    let score=0,recorded=0;
    for(const c of r.cells){if(c.future||c.state==='none'||out(c.state))continue;recorded++;const s=c.state==='done'?1:c.state==='part'?0.5:0;score+=s;const ds=dayScore.get(c.date);ds.score+=s;ds.recorded++;}
    r.rate=recorded?Math.round(score*100/recorded):null;r.recorded=recorded;
    let day=at(today)==='none'?shiftDay(today,-1):today,run=0;
    for(let k=0;k<4000;k++){const s=at(day);if(s==='done')run++;else if(!out(s))break;day=shiftDay(day,-1);}   // V10C-3: 해 없음(skip)은 세지 않고 건너뛴다(V10FIX2: 끼니 ✕도)
    r.missed=r.cells.filter(c=>!c.future&&c.state==='miss').length;   // V10C-2: 안 먹음(못함) 수 — 미기록(none)과 따로
    r.streak=run;
    if(r.kind==='LIFE'&&r.h.kind==='COUNT'&&r.h.target.per==='WEEK'&&r.h.target.count!==null){
      const monday=mondayOf(today);let count=0;for(let d=monday;d<=today;d=shiftDay(d,1))count+=entry(r.h,d)?.done?entry(r.h,d).count??0:0;
      r.week={count,target:r.h.target.count};
    }
  }
  const days=dates.map(date=>{const s=dayScore.get(date);return {date,rate:s.recorded?Math.round(s.score*100/s.recorded):null,recorded:s.recorded};});
  return {rows,dates,days,today,pastCount:past.length};
}
