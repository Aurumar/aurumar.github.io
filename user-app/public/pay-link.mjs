// V25A: Fold 결제 초안 → 가계부 거래 입력의 카드(계정)·분류 미리 고르기와 [모두 넣기] 계획. 순수 함수(DOM·통신 0). 저장소는 주입한다(이 기기 기억 한 키만).
// - 계정 고르는 순서(V25_FACTS 2-3): ① 이 기기 기억(앱 별칭 + 끝 4자리 → 계정 id) ② 끝 4자리가 이름·발급사·메모에 든 활성 계정 1개
//   ③ 앱 별칭 낱말(신한·국민 …, 켠 후보 앱은 앱 이름)이 이름·발급사에 든 활성 카드 계정이 정확히 1개 ④ 같은 가맹점(merchantKey) 최근 거래의 계정 ⑤ 없음(null = 지금 기본값, "카드 고르기 필요").
// - 분류 고르는 순서: ① 같은 가맹점 최근 12개월 거래에서 가장 많이 쓴 분류(동률이면 최근) ② 정기 결제 규칙이 맞으면 그 규칙이 맡은 거래의 최근 분류
//   ③ 분류 규칙(가맹점 낱말, fin-reconcile suggestContext의 규칙 목록) ④ 없음(null, "분류 고르기 필요" — 식비로 조용히 넣지 않는다).
// - 이 기기 기억: localStorage 키 하나(PAY_LINK_KEY). 줄 = [열쇠 해시, 계정 id]뿐(카드 번호·별칭 원문 0). 끝 4자리가 없는 알림은 기억하지 않는다(같은 별칭 카드가 2개면 틀린 카드로 굳는다). 200줄 상한, 넘으면 오래된 것부터 버린다. 다른 기기로 가지 않는다.
// - [모두 넣기]: 카드·분류가 정해진 승인 초안만(금액 모름·예상 금액·이미 넣음 의심·같은 결제 의심·취소는 뺌). 쓰기는 부르는 쪽 save(건마다 기존 FIN_TXN 쓰기 길 1번)이다.
import {merchantKey} from './fin-plan.mjs';
import {matchDraft,within,wonOf} from './fin-recurring.mjs';
import {opsAfter} from './fin-ledger.mjs';

export const PAY_LINK_KEY='lb.pay.link.v1';
export const PAY_LINK_LIMITS=Object.freeze({memory:200,historyMonths:12});
// 앱 별칭(PayPackages.java) → 화면 이름·계정 이름 낱말·고를 계정 종류. 카드사 = 카드 계정만, 간편결제 = 카드·간편결제 계정.
const CARD=['CARD'],PAY=['CARD','EPAY'],APP=['CARD','EPAY','BANK'];
export const PAY_ALIASES=Object.freeze({
  SHINHAN:{name:'신한',words:['신한'],types:CARD},
  SAMSUNG_CARD:{name:'삼성카드',words:['삼성'],types:CARD},
  KB:{name:'KB국민',words:['국민','kb'],types:CARD},
  HYUNDAI:{name:'현대',words:['현대'],types:CARD},
  HANA:{name:'하나',words:['하나'],types:CARD},
  WOORI:{name:'우리',words:['우리'],types:CARD},
  LOTTE:{name:'롯데',words:['롯데'],types:CARD},
  NH:{name:'NH농협',words:['농협','nh'],types:CARD},
  BC:{name:'BC',words:['비씨','bc'],types:CARD},
  KAKAOPAY:{name:'카카오페이',words:['카카오'],types:PAY},
  NAVERPAY:{name:'네이버페이',words:['네이버'],types:PAY},
  TOSS:{name:'토스',words:['토스'],types:PAY},
  SAMSUNG_WALLET:{name:'삼성페이',words:['삼성페이','삼성월렛','samsungpay','samsungwallet'],types:PAY},
});
export const PAY_LINK_TEXT=Object.freeze({
  card:'카드',category:'분류',needCard:'카드 고르기 필요',needCategory:'분류 고르기 필요',
  fixCard:'카드 바꾸기',fixCategory:'분류 바꾸기',picked:'고름',
  memory:'이 기기 기억',last4:n=>'끝 '+n,aliasOne:'카드 1개',aliasMany:n=>'카드 '+n+'개 · 하나를 골라 주세요',merchantAcct:'같은 가게 지난 거래',
  merchantCat:n=>'같은 가게 지난 거래 '+n+'번',recurring:name=>'정기 결제 "'+name+'"',rule:w=>'분류 규칙 "'+w+'"',mine:'직접 고름',
  bulk:n=>n+'건 모두 가계부에 넣기',bulkHold:m=>m+'건은 하나씩 확인',bulkNone:'모두 넣기: 카드·분류가 정해진 결제가 없어요 · 하나씩 확인해 주세요',
  bulkTitle:n=>n+'건을 가계부에 넣을까요',bulkSum:(n,won)=>'합계 '+won+' · 저장 '+n+'번(1건 = 저장 1번)',bulkGo:n=>'넣기 ('+n+'건)',bulkBack:'돌아가기',
  bulkNote:'건마다 거래 입력의 저장과 같은 길로 1번씩 저장해요. 저장하지 못한 건은 결제 알림 목록에 그대로 남아요.',
  bulkDone:(n,m)=>n+'건 넣음'+(m?' · '+m+'건은 하나씩 확인':''),bulkStop:(n,left)=>n+'건 넣음 · '+left+'건은 저장하지 못해 결제 알림 목록에 남았어요',
  budgetShort:'남은 저장 횟수가 모자라요 — 하나도 넣지 않았어요',budgetAfter:n=>'넣은 뒤 남는 저장 횟수 '+n.toLocaleString('en-US')+'개',budgetUnknown:'남은 저장 횟수 확인 불가(서버가 최종 판정)',
  hold:Object.freeze({CANCEL:'취소',AMOUNT:'금액 모름',ESTIMATE:'예상 금액',TWIN:'같은 결제 의심',ADDED:'이미 넣은 결제일 수 있음',PICK:'카드·분류 고르기 필요'}),
});

// ---- 이 기기 기억 ----
// FNV-1a 32비트 두 시드(같은 기기 구분용, 암호용 아님). 열쇠 = 별칭 + 끝 4자리. 끝 4자리가 없으면 null(기억 안 함). 옛 다리(별칭 없음)는 끝 4자리만.
function fnv(text,seed){let h=seed>>>0;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h.toString(16).padStart(8,'0');}
const LAST4=/^\d{4}$/,ID=/^[A-Za-z0-9_.:-]{1,80}$/,KEY=/^k[0-9a-f]{16}$/;
export function memoryKey(source,last4){
  const s=typeof source==='string'?source.slice(0,160):'',l=typeof last4==='string'&&LAST4.test(last4)?last4:'';
  if(!l)return null;
  const t='pay|'+s+'|'+l;return 'k'+fnv(t,2166136261)+fnv(t,0x9747b28c);
}
function readList(storage){
  try{const v=JSON.parse(storage?.getItem(PAY_LINK_KEY)??'[]');return Array.isArray(v)?v.filter(x=>Array.isArray(x)&&x.length===2&&KEY.test(x[0])&&typeof x[1]==='string'&&ID.test(x[1])).slice(-PAY_LINK_LIMITS.memory):[];}
  catch{return [];}
}
export const readMemory=storage=>new Map(readList(storage));
// 저장이 받아들여진 뒤에만 부른다. 같은 열쇠는 맨 뒤로 옮긴다(최근). 저장소가 막혀 있으면 false(거래 저장은 그대로).
export function learn(storage,{source=null,last4=null}={},accountId){
  const k=memoryKey(source,last4);if(!k||typeof accountId!=='string'||!ID.test(accountId))return false;
  const list=readList(storage).filter(x=>x[0]!==k);list.push([k,accountId]);
  try{storage?.setItem(PAY_LINK_KEY,JSON.stringify(list.slice(-PAY_LINK_LIMITS.memory)));return Boolean(storage);}catch{return false;}
}

// ---- 계정 고르기 ----
const flat=s=>String(s??'').toLowerCase().replace(/\s+/g,'');
const activeOf=accounts=>(accounts??[]).filter(a=>a?.data?.active===true&&typeof a.id==='string');
const nameOf=a=>a.data.name;
// 별칭 정보. 'APP:패키지' = 소유자가 켠 후보 앱 → 앱 이름(appLabel)이 낱말이다. 모르는 별칭은 낱말 없음.
export function aliasInfo(source,appLabel=null){
  if(typeof source!=='string'||!source)return null;
  if(Object.hasOwn(PAY_ALIASES,source))return PAY_ALIASES[source];
  if(source.startsWith('APP:')){const label=typeof appLabel==='function'?appLabel(source.slice(4)):null,w=flat(label).replace(/앱$/,'');return w.length>=2?{name:String(label).trim(),words:[w],types:APP}:null;}
  return null;
}
// draft = native-bridge 초안({amount,merchant,at,last4,kind}), source = 다리가 준 앱 별칭(옛 다리면 null).
// 결과 {accountId|null, why, sure, step}. sure = ①~③(카드 단서로 고름), ④는 추정(sure:false).
export function pickAccount(draft,{accounts=[],ledger=[],memory=new Map(),source=null,appLabel=null}={}){
  const live=activeOf(accounts),byId=new Map(live.map(a=>[a.id,a])),last4=typeof draft?.last4==='string'&&LAST4.test(draft.last4)?draft.last4:null;
  const alias=aliasInfo(source,appLabel),head=[alias?.name,last4?PAY_LINK_TEXT.last4(last4):null].filter(Boolean).join(' · ');
  const got=(a,why,step,sure=true)=>({accountId:a.id,why:why+' → '+nameOf(a),sure,step});
  const k=memoryKey(source,last4),mem=k?byId.get(memory.get(k)):null;
  if(mem)return got(mem,PAY_LINK_TEXT.memory+(head?' · '+head:''),1);
  if(last4){const re=new RegExp('(?<!\\d)'+last4+'(?!\\d)'),hit=live.filter(a=>re.test([a.data.name,a.data.issuer,a.data.note].join(' ')));if(hit.length===1)return got(hit[0],head,2);}
  let many=0;
  if(alias){
    const hit=live.filter(a=>alias.types.includes(a.data.type)&&alias.words.some(w=>flat(a.data.name+' '+(a.data.issuer??'')).includes(w)));
    if(hit.length===1)return got(hit[0],alias.name+' · '+PAY_LINK_TEXT.aliasOne,3);
    many=hit.length;
  }
  const mk=merchantKey(draft?.merchant);
  if(mk){const l=[...ledger].filter(x=>x.kind==='EXPENSE'&&byId.has(x.accountId)&&merchantKey(x.merchant)===mk).sort((p,q)=>q.date.localeCompare(p.date)||String(p.key).localeCompare(String(q.key)))[0];if(l)return got(byId.get(l.accountId),PAY_LINK_TEXT.merchantAcct,4,false);}
  return {accountId:null,why:(many>1?alias.name+' '+PAY_LINK_TEXT.aliasMany(many):head?head+' · '+PAY_LINK_TEXT.needCard:PAY_LINK_TEXT.needCard),sure:false,step:5};
}

// ---- 분류 고르기 ----
const shiftMonth=(ym,n)=>{const [y,m]=ym.split('-').map(Number),t=y*12+m-1+n;return Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0');};
// rules = fin-reconcile suggestContext(fin).rules(활성·지출 분류만, 우선순위 순). recurring = 정기 결제 규칙 목록. labels = 지출 분류 표.
export function pickCategory(draft,{ledger=[],rules=[],recurring=[],labels={},today=null,accountId=null}={}){
  const ok=c=>typeof c==='string'&&Object.hasOwn(labels,c),mk=merchantKey(draft?.merchant),none={category:null,subcategory:'',why:PAY_LINK_TEXT.needCategory,step:4};
  if(!mk)return none;
  const from=typeof today==='string'&&/^\d{4}-\d{2}/.test(today)?shiftMonth(today.slice(0,7),-(PAY_LINK_LIMITS.historyMonths-1)):null;
  const mine=ledger.filter(l=>l.kind==='EXPENSE'&&ok(l.category)&&merchantKey(l.merchant)===mk);
  const recent=mine.filter(l=>!from||String(l.date).slice(0,7)>=from),tally=new Map();
  for(const l of recent){const t=tally.get(l.category)??{n:0,last:null};t.n++;if(!t.last||l.date>t.last.date)t.last=l;tally.set(l.category,t);}
  const top=[...tally.entries()].sort((a,b)=>b[1].n-a[1].n||b[1].last.date.localeCompare(a[1].last.date)||a[0].localeCompare(b[0]))[0];
  if(top)return {category:top[0],subcategory:top[1].last.subcategory??'',why:PAY_LINK_TEXT.merchantCat(top[1].n)+' → '+labels[top[0]],step:1};
  const rule=matchDraft(recurring,draft);
  if(rule){const l=mine.filter(x=>{const a=wonOf(x.net);return a!==null&&within(a,BigInt(rule.match.amount),rule.match.tolerancePct);}).sort((p,q)=>q.date.localeCompare(p.date))[0];
    if(l)return {category:l.category,subcategory:l.subcategory??'',why:PAY_LINK_TEXT.recurring(rule.name)+' → '+labels[l.category],step:2};}
  const low=String(draft.merchant).toLowerCase(),r=rules.find(x=>ok(x.category)&&(x.accountId===null||x.accountId===undefined||x.accountId===accountId)&&x.merchantContains&&low.includes(String(x.merchantContains).toLowerCase()));
  if(r)return {category:r.category,subcategory:r.subcategory??'',why:PAY_LINK_TEXT.rule(r.merchantContains)+' → '+labels[r.category],step:3};
  return none;
}

// ---- 초안 하나의 미리 고름(소유자가 시트에서 고친 값이 있으면 그것) ----
// ctx: {accounts,ledger,memory,sourceOf(draft),appLabel(pkg),rules,recurring,labels,today,override:Map(초안 열쇠 → {accountId?,category?,subcategory?})}
export const draftKey=d=>Array.isArray(d?.keys)&&d.keys.length?d.keys[0]:null;
export function linkOf(draft,ctx={}){
  const o=ctx.override?.get(draftKey(draft))??{},live=new Map(activeOf(ctx.accounts).map(a=>[a.id,a])),labels=ctx.labels??{};
  const source=typeof ctx.sourceOf==='function'?ctx.sourceOf(draft)??null:null;
  const account=o.accountId&&live.has(o.accountId)?{accountId:o.accountId,why:PAY_LINK_TEXT.mine+' → '+nameOf(live.get(o.accountId)),sure:true,step:0}
    :pickAccount(draft,{accounts:ctx.accounts,ledger:ctx.ledger??[],memory:ctx.memory??new Map(),source,appLabel:ctx.appLabel});
  const category=o.category&&Object.hasOwn(labels,o.category)?{category:o.category,subcategory:o.subcategory??'',why:PAY_LINK_TEXT.mine+' → '+labels[o.category],step:0}
    :pickCategory(draft,{ledger:ctx.ledger??[],rules:ctx.rules??[],recurring:ctx.recurring??[],labels,today:ctx.today??null,accountId:account.accountId});
  return {source,account,category,accountName:account.accountId?nameOf(live.get(account.accountId)):null,categoryName:category.category?labels[category.category]:null};
}
// 거래 입력 미리 채움(입력칸만). 계정을 못 고르면 계정은 비워 둔다(= 지금 기본값). 분류를 못 고르면 ''(빈 칸 = 고르게 함).
export function prefillOf(draft,ctx={}){
  const l=linkOf(draft,ctx);
  return {...(l.account.accountId?{accountId:l.account.accountId}:{}),category:l.category.category??'',subcategory:l.category.subcategory??''};
}

// ---- [모두 넣기] 계획 ----
const kstDate=at=>new Date(at+9*3600000).toISOString().slice(0,10);
// ctx = linkOf의 ctx + alreadyAdded(draft)(장부에 같은 결제로 보이는 거래가 있으면 참). 뺄 까닭은 앞에서부터 하나.
export function holdReason(d,ctx={},link=null){
  if(d.kind==='CANCEL')return 'CANCEL';
  if(d.needsAmount||d.amount===null||d.amount===undefined)return 'AMOUNT';
  if(d.estimate)return 'ESTIMATE';
  if(d.twin||d.maybeSame||d.checkAmount)return 'TWIN';
  if(d.added||d.addedUnread||ctx.alreadyAdded?.(d)===true)return 'ADDED';
  const l=link??linkOf(d,ctx);
  if(!l.account.accountId||!l.category.category)return 'PICK';
  return null;
}
export function bulkPlan(drafts,ctx={}){
  const ready=[],hold=[],today=typeof ctx.today==='string'?ctx.today:null;let total=0n;
  for(const d of drafts??[]){
    const l=d.kind==='CANCEL'?null:linkOf(d,ctx),reason=holdReason(d,ctx,l);
    if(reason){hold.push({draft:d,reason});continue;}
    const date=kstDate(d.at);
    ready.push({draft:d,source:l.source,date:today&&date>today?today:date,amount:d.amount,merchant:d.merchant??'',accountId:l.account.accountId,category:l.category.category,subcategory:l.category.subcategory??'',accountName:l.accountName,categoryName:l.categoryName});
    total+=BigInt(d.amount);
  }
  return {ready,hold,total:total.toString()};
}
// 저장 전 예산: 기존 opsAfter 규칙(모자라면 시작하지 않음 = 0건). 이 실행 세션 예산(HEAD)·거래 한도도 같은 뜻으로 본다. 모르면 막지 않는다(서버가 최종 판정).
export function bulkBudget(n,{ops=null,local=null,txnCount=0,txnLimit=8000}={}){
  const after=opsAfter({known:ops?.known===true,remaining:ops?.remaining,need:n});
  const session=local?.mode==='HEAD'&&Number.isSafeInteger(local.remainingOps)&&n>local.remainingOps,full=txnCount+n>txnLimit;
  const ok=n>0&&after.short===0&&!session&&!full;
  return {ok,text:!ok?PAY_LINK_TEXT.budgetShort:after.known?PAY_LINK_TEXT.budgetAfter(after.after):PAY_LINK_TEXT.budgetUnknown,after};
}
// 건마다 save(줄) 1번(= 기존 FIN_TXN 쓰기 길). 예산이 모자라면 0건. 받아들여진 건만 처리됨(br.markAdded)·이 기기 기억(learn). 던지면 거기서 멈추고 남은 건은 초안으로 둔다.
// 저장 사이에 다리 목록을 다시 읽었으면(새 초안 객체) 같은 열쇠의 지금 초안을 처리됨으로 표시한다(거래 입력의 저장과 같은 효과).
export async function runBulk({plan,budget,save,br=null,storage=null}){
  if(!budget?.ok)return {saved:0,left:plan.ready.length,error:'BUDGET'};
  let saved=0;
  for(const it of plan.ready){
    try{await save(it);}catch(e){return {saved,left:plan.ready.length-saved,error:typeof e?.code==='string'?e.code:'SAVE_FAILED',failed:it};}
    try{const cur=br?.pending?.().find(x=>x.keys.some(k=>it.draft.keys.includes(k)))??it.draft;br?.markAdded?.(cur);}catch{/* 처리됨 표시 실패는 저장을 되돌리지 않는다 */}
    learn(storage,{source:it.source,last4:it.draft.last4},it.accountId);saved++;
  }
  return {saved,left:0,error:null};
}
