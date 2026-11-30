// V24K_APK_PLAY: Fold 홈 위젯 캐릭터 줄. 히어로 카드와 같은 계산(오늘의 캐릭터 dailyCharOf · 다음 보상 pickNext · 메인 퀘스트 countdown)을 읽어 짧은 글 3개와 D-day 숫자 1개만 만든다.
// 새 APK의 다리 setWidgetHero로만 넘긴다(native-bridge.mjs pushWidgetHero, 옛 APK는 메서드가 없어 보내지 않음 → 옛 위젯 요약 모양은 그대로).
// 시계·저장소·네트워크·DOM 0(today는 부르는 쪽이 준다). 기록 쓰기 0. 잠금 화면·위젯 글 규칙: 과목·금액·일기 글 0.
//  - 다음 보상: 사람이 이름 붙인 습관이 들어가는 주간 퀘스트(운동·늦잠 없음 = 습관 이름)는 빼고 고른다. 건물·영역 Lv·업적·연속 배수·주간 벽돌 = 앱이 정한 이름뿐.
//  - 목표 이름·D-day: 지금 시험 일정에서 앱이 보여 주는 이름(examDisplayName) 그대로. 길(편입/수능) 글자를 여기서 박지 않는다(V24A 설계가 정함).
import {achieve} from './life-achieve.mjs';
import {engineLife} from './track-model.mjs';   // V24C2: 엔진 입력 = 그 길 투영(수능 금고 = 같은 life 객체)
import {dailyCharOf,todayMinutes} from './study-stage.mjs';
import {pickNext,nextState} from './play-hero.mjs';
import {lifeDefs} from './life-model.mjs';
import {countdown,examDisplayName} from './life-plan.mjs';
import {trackExams} from './track-model.mjs';   // V24M: 같은 위젯의 D-day 칸(state-export widgetDday)과 같은 그 길 일정(수능 금고 = 같은 객체)

export const HERO_WIDGET_VERSION=1;
export const HERO_WIDGET_KEYS=Object.freeze(['v','date','stage','reward','goal','dday']);
export const HERO_WIDGET_LIMITS=Object.freeze({stage:20,reward:40,goal:24,dday:9999});   // 앱(PlayNative.Hero)과 같은 상한
const SAFE_WEEK=new Set(['bricks','review']);   // 앱이 이름을 정하는 주간 퀘스트(벽돌 n장 · 오답 복습 1건)
const DATE=/^\d{4}-\d{2}-\d{2}$/,CONTROL=/[\u0000-\u001f\u007f\u2028\u2029]/;
// 한 줄 글: 제어 글자를 빼고 상한까지(반쪽 서로게이트로 끝나지 않게). 비면 null.
function line(text,max){
  let s=String(text??'').replace(/[\u0000-\u001f\u007f\u2028\u2029]/g,' ').replace(/\s+/g,' ').trim();
  if(s.length>max){s=s.slice(0,max-1);if(/[\ud800-\udbff]$/.test(s))s=s.slice(0,-1);s=s.trimEnd()+'…';}
  return s||null;
}

// 쌓인 기록 → 캐릭터 줄. money = moneyFacts 결과(없으면 null), studyOn = 공부 모듈 켜짐. 성취는 위젯 요약(widget-summary)과 같은 achieve 호출.
// 앱은 새 APK(다리에 setWidgetHero가 있음)일 때만 부른다 — PC·iPad·옛 APK는 이 계산을 하지 않는다.
export function widgetHeroOf({life=null,study=null,fin=null,money=null,today,studyOn=true}){
  if(!DATE.test(today??''))throw new Error('BAD_TODAY');
  const ach=achieve({life:engineLife(life,today),study,fin,today,money});
  const stage=studyOn?line(dailyCharOf(todayMinutes({study,date:today,nowIso:null}).minutes).label,HERO_WIDGET_LIMITS.stage):null;
  let reward=null;
  {const s=nextState({now:ach,life,money,heroShown:Boolean(stage)});s.weekQuests=(s.weekQuests??[]).filter(q=>SAFE_WEEK.has(q?.id));const n=pickNext(s);reward=n?line(n.text,HERO_WIDGET_LIMITS.reward):null;}
  const c=countdown(trackExams(lifeDefs(life)),today);let goal=null,dday=null;
  if((c.state==='BEFORE'||c.state==='DAY')&&Number.isInteger(c.dDay)){goal=line(examDisplayName(c.target),HERO_WIDGET_LIMITS.goal);dday=goal?Math.min(HERO_WIDGET_LIMITS.dday,c.dDay):null;}   // 히어로 쟁반과 같은 값(D-DAY = 0)
  return {v:HERO_WIDGET_VERSION,date:today,stage,reward,goal,dday};
}

// 허용 목록 검사(앱 PlayNative.Hero.parse 와 같은 규칙). 키가 정확히 같고 값 모양이 맞을 때만 true.
const text=(v,max)=>v===null||(typeof v==='string'&&v.trim().length>0&&v.length<=max&&!CONTROL.test(v));
export function checkWidgetHero(h){
  if(!h||typeof h!=='object'||Array.isArray(h)||Object.keys(h).length!==HERO_WIDGET_KEYS.length||!HERO_WIDGET_KEYS.every(k=>Object.hasOwn(h,k)))return false;
  if(h.v!==HERO_WIDGET_VERSION||!DATE.test(h.date))return false;
  if(!text(h.stage,HERO_WIDGET_LIMITS.stage)||!text(h.reward,HERO_WIDGET_LIMITS.reward)||!text(h.goal,HERO_WIDGET_LIMITS.goal))return false;
  if(!(h.dday===null||(Number.isSafeInteger(h.dday)&&h.dday>=0&&h.dday<=HERO_WIDGET_LIMITS.dday)))return false;
  return (h.goal===null)===(h.dday===null);
}
