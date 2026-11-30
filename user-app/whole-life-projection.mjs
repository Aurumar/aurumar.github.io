import {requireValue} from '../multi-device/portable/errors.mjs';
import {eq} from '../core/package/parent/v2_phase2/source/canonical.mjs';
import {clock,FORMATS} from './action-model.mjs';
import {finTitle,FIN_TYPES} from './fin-model.mjs';
import {hltTitle,HLT_TYPES} from './public/hlt-model.mjs';
import {hltRawView} from './public/hlt-projection.mjs';
import {studyTitle,studyRawView,STUDY_TYPES} from './public/study-model.mjs';
import {lifeTitle,lifeRawView,lifeHistoryValue,LIFE_TYPES} from './public/life-model.mjs';
import {cardDayTitle,cardRawView,CARD_TYPES} from './public/study-cards-model.mjs';
import {eventDates,eventRepeatOf,eventOvernightEnd} from './public/life-plan.mjs';   // V12A: 반복 일정 펼치기(달력·오늘 탭과 같은 함수)
import {rangeDayTitle,rangeRawView,RANGE_TYPES} from './public/study-range-model.mjs';
import {investTitle,investRawView,INVEST_TYPES} from './public/invest-model.mjs';   // V16 투자 계획·한 달 투자 기록
import {loanTitle,loanRawView,LOAN_TYPES} from './public/loan-model.mjs';   // V17 대출 목록
import {assetTitle,assetRawView,ASSET_TYPES} from './public/asset-model.mjs';   // V18B 자산 목록 · 순자산
import {yearTitle,yearRawView,YEAR_TYPES} from './public/year-grid-model.mjs';   // V19B 과목별 연간 계획표
import {fixedTitle,fixedRawView,FIXED_TYPES} from './public/fixed-model.mjs';   // V19C 고정 지출 · 카드 결제 주기
import {xferTitle,xferRawView,XFER_TYPES} from './public/uni-board.mjs';   // V24D 지원 대학 보드 소유자 값
import {finView} from './fin-projection.mjs';
import {WL_FORMAT,DOMAIN_CODES,DOMAIN_NAMES,effectiveActions,entityKey,emptyDomain,financeTotals,shiftDate,dateOK,shape} from './whole-life-model.mjs';

import {MEASUREMENT_FORMAT,measurementProjection} from './measurement.mjs';
import {APP_VERSION,CLIENT} from '../product/runtime-contract.mjs';

export function entities(graph,type){
  return graph.project().filter(e=>e.status==='RESOLVED'&&e.value?.format===WL_FORMAT&&e.value.entityType===type)
    .map(e=>({...structuredClone(e.value),heads:e.heads}));
}
export function wholeHistory(graph,orderedOperations=null){
  if(orderedOperations!==null){
    const all=graph.operations(),seen=new Set();
    requireValue(Array.isArray(orderedOperations)&&orderedOperations.length===all.length,'HOLD_HISTORY_ORDER');
    for(const op of orderedOperations){
      requireValue(!seen.has(op.opId)&&graph.has(op.opId)&&eq(graph.op(op.opId),op)&&op.deps.every(id=>seen.has(id)),'HOLD_HISTORY_ORDER');
      seen.add(op.opId);
    }
  }
  const context=new Map(),heads=new Map(graph.project().map(e=>[e.id,e.heads])),rows=[];
  for(const op of orderedOperations??graph.operations().sort((a,b)=>a.seq-b.seq)){
    op.edits.forEach((e,i)=>{
      const v=e.value,revisionId=op.opId+'#'+i;
      let type,domain=null,title,actionId=v.actionId??null;
      if(v.format===FORMATS.definition){
        context.set(v.actionId,{title:v.title,domain:null});type='ACTION';title=v.title;
      }else if(v.format===WL_FORMAT){
        type=v.entityType;domain=type==='DOMAIN'?v.entityId:type==='FINANCE'||type.startsWith('FIN_')?'E':type.startsWith('HLT_')?'B':INVEST_TYPES.includes(type)||LOAN_TYPES.includes(type)?'E':ASSET_TYPES.includes(type)?'E':YEAR_TYPES.includes(type)?'F':FIXED_TYPES.includes(type)?'E':XFER_TYPES.includes(type)?'F':type.startsWith('STUDY_')?'F':type==='LIFE_DAY'||type==='HABIT_DEF'||type==='DIARY_DAY'||type==='WEEK_REVIEW'?'C':type==='SUBJECT_DEF'||type==='EXAM_SCHEDULE'||type==='PLAN_GOAL'||type==='EXAM_RESULT'||type==='GAME_PROFILE'||type==='PLAN_DAY'?'F':v.data.domain??null;
        title=type==='DOMAIN'?DOMAIN_NAMES[v.entityId]:type==='FINANCE'?v.data.snapshotDate+' 재정 스냅샷':type==='PREFERENCES'?'표시 설정':type.startsWith('FIN_')?finTitle(v):type.startsWith('HLT_')?hltTitle(v):CARD_TYPES.includes(type)?cardDayTitle(v):RANGE_TYPES.includes(type)?rangeDayTitle(v):INVEST_TYPES.includes(type)?investTitle(v):LOAN_TYPES.includes(type)?loanTitle(v):ASSET_TYPES.includes(type)?assetTitle(v):YEAR_TYPES.includes(type)?yearTitle(v):FIXED_TYPES.includes(type)?fixedTitle(v):XFER_TYPES.includes(type)?xferTitle(v):type.startsWith('STUDY_')?studyTitle(v):LIFE_TYPES.includes(type)?lifeTitle(v):v.data.title;
        if(type==='ACTION'){context.set(v.entityId,{title:v.data.title,domain:v.data.domain});actionId=v.entityId;}
      }else{
        type=v.format===FORMATS.result?'RESULT':v.format===MEASUREMENT_FORMAT?'MEASUREMENT':'RESTART';const current=context.get(v.actionId);
        title=current?.title??v.actionId;domain=current?.domain??null;
      }
      const currentHeads=heads.get(e.id)??[];
      // D49 4.4: 일기·리뷰 글은 글자 수만 싣는다(이력 API와 이력 화면의 저장값 칸이 모두 이 값을 쓴다, 원본 기록은 그대로).
      rows.push({revisionId,parents:[...e.parents],sequence:op.seq,entityKey:e.id,actionId,type,domain,title,
        localDate:v.localDate??op.provenance.recordedLocalDate??null,
        value:lifeHistoryValue(structuredClone(v)),intent:e.intent,reason:op.provenance.reason,recordedAt:op.provenance.recordedAt,
        currentHeads,canCorrect:['RESULT','RESTART','MEASUREMENT'].includes(type)&&currentHeads.length===1&&currentHeads[0]===revisionId});
    });
  }
  return rows.reverse();
}
export function filterHistory(rows,{date=null,domain=null,type=null}={}){
  return rows.filter(r=>(!date||r.localDate===date)&&(!domain||(domain==='UNASSIGNED'?r.domain===null:r.domain===domain))&&(!type||r.type===type));
}
export function expandCalendar(events,plans,from,to){
  requireValue(dateOK(from)&&dateOK(to)&&from<=to,'INVALID_CALENDAR_RANGE');
  const rows=[];
  const add=r=>{if(r.date>=from&&r.date<=to)rows.push(r);};
  for(const event of events){
    const d=event.data;if(d.deleted)continue;
    // V12A-3: 반복 펼치기 = life-plan eventDates(옛 recurrence는 예전과 같은 회차·id, 새 반복 줄 "[일정] 매주 토·일 …"은 범위 안 날만 · 회차 번호 = 시작일부터 날 수, 전체 횟수는 정해지지 않아 null).
    const r=d.recurrence,repeat=eventRepeatOf(d),count=repeat?null:r?.count??1;
    // V13 L-A9: 자정을 넘는 일정(15:45~01:00)은 다음 날 칸에도 이어지는 줄 하나(cont, 시각 없음 · "~01:00(전날부터)" · 누르면 원래 회차 날짜 contFrom으로 편집). 범위 첫날의 전날 회차도 본다.
    const overnight=eventOvernightEnd(d);
    for(const {date,i} of eventDates(d,overnight?shiftDate(from,-1):from,to)){
      add({id:event.entityId+':'+i,eventId:event.entityId,title:d.title,domain:d.domain,date,time:d.time,allDay:d.allDay,kind:d.kind,planId:d.planId,source:'EVENT',occurrence:i+1,totalOccurrences:count,notes:d.notes});
      if(overnight)add({id:event.entityId+':'+i+':cont',eventId:event.entityId,title:d.title,domain:d.domain,date:shiftDate(date,1),time:null,allDay:false,kind:d.kind,planId:d.planId,source:'EVENT',occurrence:i+1,totalOccurrences:count,notes:d.notes,cont:true,contEnd:overnight,contFrom:date});
    }
  }
  for(const plan of plans){
    const d=plan.data;if(d.status==='COMPLETE')continue;
    const shared={domain:d.domain,planId:plan.entityId,time:null,allDay:true,source:'PLAN',notes:''};
    if(d.dueDate)add({...shared,id:plan.entityId+':due',title:d.title+' · 기한',date:d.dueDate,kind:'DEADLINE'});
    if(d.reviewDate)add({...shared,id:plan.entityId+':review',title:d.title+' · 검토',date:d.reviewDate,kind:'REVIEW'});
    for(const m of d.milestones)if(m.dueDate&&!m.done)add({...shared,id:plan.entityId+':'+m.milestoneId,title:m.title,date:m.dueDate,kind:'MILESTONE'});
  }
  return rows.sort((a,b)=>a.date.localeCompare(b.date)||(a.time??'').localeCompare(b.time??'')||a.id.localeCompare(b.id));
}
export function calendarProjection(graph,body){
  shape(body,['mode','date']);requireValue(['TODAY','7_DAY','MONTH'].includes(body.mode)&&dateOK(body.date),'INVALID_CALENDAR_VIEW');
  const from=body.mode==='MONTH'?body.date.slice(0,7)+'-01':body.date;
  let to=body.mode==='7_DAY'?shiftDate(from,6):from;
  if(body.mode==='MONTH'){
    const d=new Date(from+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(0);to=d.toISOString().slice(0,10);
    requireValue(dateOK(to),'INVALID_CALENDAR_RANGE');
  }
  return {mode:body.mode,from,to,events:expandCalendar(entities(graph,'EVENT'),entities(graph,'PLAN'),from,to)};
}
export function progressProjection(graph,date=clock().localDate,orderedOperations=null){
  const history=wholeHistory(graph,orderedOperations),latest=new Map();
  for(const row of history)if(row.type==='RESULT'&&!latest.has(row.entityKey))latest.set(row.entityKey,row);
  const results=[...latest.values()],positive=results.filter(r=>['COMPLETE','PARTIAL'].includes(r.value.outcome));
  const counts={COMPLETE:0,PARTIAL:0,NOT_DONE:0};for(const r of results)counts[r.value.outcome]++;
  const domains=DOMAIN_CODES.map(domain=>({domain,name:DOMAIN_NAMES[domain],recorded:results.filter(r=>r.domain===domain).length,positive:positive.filter(r=>r.domain===domain).length}));
  const trend=Array.from({length:14},(_,i)=>{const day=shiftDate(date,i-13),r=results.filter(r=>r.value.localDate===day);return {date:day,recorded:r.length,complete:r.filter(v=>v.value.outcome==='COMPLETE').length,partial:r.filter(v=>v.value.outcome==='PARTIAL').length,notDone:r.filter(v=>v.value.outcome==='NOT_DONE').length};});
  const plans=entities(graph,'PLAN'),milestones=plans.flatMap(p=>p.data.milestones.map(m=>({...m,planId:p.entityId,planTitle:p.data.title,domain:p.data.domain})));
  const streaks=effectiveActions(graph).filter(a=>a.trackStreak).map(a=>{
    const days=new Map(results.filter(r=>r.actionId===a.actionId).map(r=>[r.value.localDate,r.value.outcome]));
    let day=days.has(date)?date:shiftDate(date,-1),length=0;
    while(days.get(day)==='COMPLETE'&&length<10000){length++;day=shiftDate(day,-1);}
    return {actionId:a.actionId,title:a.title,days:length,policy:'CONSECUTIVE_LOCAL_DAYS_WITH_COMPLETE_ONLY'};
  });
  const completedMilestones=milestones.filter(m=>m.done);
  return {measurement:measurementProjection(graph),game:{status:'HOLD',policy:'CONSERVATIVE_SEALED_RATIONAL_V1',code:'UF14_APPROVED_DAILY_CAP_UNDEFINED',xp:null,build:null,pace:null},actionAccumulation:counts,totalRecorded:results.length,positiveActionDays:positive.length,domainActivity:domains,
    unassignedActivity:results.filter(r=>r.domain===null).length,trend,streaks,
    planMilestones:plans.map(p=>({planId:p.entityId,title:p.data.title,total:p.data.milestones.length,done:p.data.milestones.filter(m=>m.done).length})),
    completedMilestones,house:{actionBlocks:positive.length,milestoneBlocks:completedMilestones.length,
      totalBlocks:positive.length+completedMilestones.length,policy:'ONE_CURRENT_POSITIVE_ACTION_DAY_OR_COMPLETED_MILESTONE_PER_BLOCK',
      visualCapacity:48,correctionsMayChangeProjection:true,lifeCompletionPercentage:null}};
}
export function wholeLifeView(graph,date=clock().localDate,orderedOperations=null){
  const domainRows=new Map(entities(graph,'DOMAIN').map(v=>[v.entityId,v]));
  const preferences=entities(graph,'PREFERENCES')[0]??{entityId:'display',data:{hiddenDomains:[],actionOrder:[]},heads:[]};
  const domains=DOMAIN_CODES.map(code=>({code,name:DOMAIN_NAMES[code],data:domainRows.get(code)?.data??emptyDomain(),heads:domainRows.get(code)?.heads??[],hidden:preferences.data.hiddenDomains.includes(code)}));
  const plans=entities(graph,'PLAN'),events=entities(graph,'EVENT');
  const finances=entities(graph,'FINANCE').sort((a,b)=>b.data.snapshotDate.localeCompare(a.data.snapshotDate)||b.updatedAt.localeCompare(a.updatedAt)||b.entityId.localeCompare(a.entityId));
  const history=wholeHistory(graph,orderedOperations),progress=progressProjection(graph,date,orderedOperations);
  const actions=effectiveActions(graph).map(a=>({...a,restartPoint:graph.entity('NOTE','sd1:restart:'+a.actionId).value?.text??''}));
  return {version:APP_VERSION,runtimeContract:CLIENT,localDate:date,domains,plans,events,finances,preferences,actions,
    finance:financeTotals(finances[0]??null,date),progress,
    fin:finView(FIN_TYPES.flatMap(type=>entities(graph,type))),
    hlt:hltRawView(HLT_TYPES.flatMap(type=>entities(graph,type))),
    study:studyRawView(STUDY_TYPES.flatMap(type=>entities(graph,type))),
    life:lifeRawView(LIFE_TYPES.flatMap(type=>entities(graph,type))),
    cards:cardRawView(CARD_TYPES.flatMap(type=>entities(graph,type))),   // V9A 공부 카드 하루 묶음
    range:rangeRawView(RANGE_TYPES.flatMap(type=>entities(graph,type))),   // V9B 공부 범위 하루 묶음(역산 계획·모의고사 목표선)
    invest:investRawView(INVEST_TYPES.flatMap(type=>entities(graph,type))),   // V16 투자 계획·한 달 투자 기록(계산은 화면이 investView로, 저장 0)
    loans:loanRawView(LOAN_TYPES.flatMap(type=>entities(graph,type))),   // V17 대출 목록(계산은 화면이 loanView로, 저장 0)
    assets:assetRawView(ASSET_TYPES.flatMap(type=>entities(graph,type))),   // V18B 자산 목록 · 날짜별 순자산(계산은 화면이 assetView로, 부채는 loans를 읽기만)
    yearPlans:yearRawView(YEAR_TYPES.flatMap(type=>entities(graph,type))),   // V19B 과목별 연간 계획표(사이클마다 1장, 화면은 지금 보는 사이클만)
    fixed:fixedRawView(FIXED_TYPES.flatMap(type=>entities(graph,type))),   // V19C 고정 지출 · 카드 결제 주기(계산은 화면이 fixedView로, 저장 0)
    xferBoard:xferRawView(XFER_TYPES.flatMap(type=>entities(graph,type))),   // V24D 지원 대학 보드 소유자 값(1장, 판정은 화면이 readiness로, 저장 0)
    home:{priorityActions:actions.filter(a=>a.active).slice(0,5),restartPoints:actions.filter(a=>a.restartPoint.trim()),
      upcoming:expandCalendar(events,plans,date,shiftDate(date,90)).filter(r=>!r.cont).slice(0,10),
      activePlans:plans.filter(p=>['ACTIVE','MAINTAIN'].includes(p.data.status)),
      recentActualActions:history.filter(r=>r.type==='RESULT').slice(0,6)}};
}
