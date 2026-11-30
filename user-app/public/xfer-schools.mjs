// V24D 지원 대학 자료(통제탑 지시서 V24D_UNI_BOARD · 읽기 자료 V24_TRANSFER_FACTS 2·3절). 공개 정보만 — 소유자 개인 값(학점·점수)은 이 파일에 0.
// 해마다 이 파일 하나만 갈아 끼운다(앱 배포로 모든 기기가 같은 자료를 본다). 소유자 값(숨김·메모·자격 체크)은 학교 id로만 이어지므로 id는 해가 바뀌어도 그대로 둔다.
// 순수 자료 모듈 — 어떤 모듈도 불러오지 않는다. 모양 검사 = uni-board.mjs validateSchoolData(시험이 이 파일을 그 검사기에 넣는다).
// 값 규칙:
//  · seats = 2026 인원(정수) · 모르거나 뽑지 않으면 null + seatsText(화면 글).
//  · method · writtenText · eng.text 의 '미정' = 아직 요강에 없음. tbd:true인 학교는 보드 "내 준비"에 "요강 나오면 확인" 하나만 보인다.
//  · writtenSubjects = 앱 과목 id(편입 길 기본 과목: bio 생물 · x-chem 화학 · x-bioc 생화학 · x-math 수학 · x-eng 편입영어). 필기 진도를 이 과목의 공부 범위 진도에서 읽는다.
//  · eng.mode: SCORE(공인영어 점수) · WRITTEN(필기로 평가) · TBD(요강 확인). tests = 인정 시험(TOEIC · TEPS · IBT = TOEFL iBT), testsAll = 이 목록 밖 시험은 받지 않음이 확인됨.
//    floor = 그 점수 미만 0점(하한) · top = 만점 구간 시작 점수.
//  · elig: gpaMin {v: 평점×100, of: 만점×100} · pctileMin 백분위 · prereq = 선수과목 묶음(묶음마다 하나 이상 이수, 키 = PREREQ_TEXT).
// V25D (지시서 V25D_XFER_SCHEDULE · V25_FACTS 3절, 조사 2026-11-30): schedule = 2027학년도 학교별 일정(달력 · 연간 계획 · 대학 보드에 겹쳐 보이기만, 금고 쓰기 0). 모양 검사 = xfer-schedule.mjs validateSchedule.
//  · 항목 {kind: APPLY 원서 · DOCS 서류 마감 · WRITTEN 필기 · STAGE1 1단계 발표 · INTERVIEW 면접 · RESULT 최종 발표 · REGISTER 등록, from, to?(끝 날), time?(시작 시각), status '최종'|'안', precision DAY|MONTH, text?(짧은 덧글)}.
//  · precision MONTH = 'YYYY-MM'("12월 중"처럼 날짜가 없는 것 = 달 줄로만). 표에 값이 없는 칸(-, 미정, 없음)은 항목을 만들지 않는다(추측 0). status = 그 학교 2027 요강 상태(최종 = 최종 요강, 안 = 기본계획(안)).
//  · seatsText = "26 인원 → 27 인원"(27 미정이면 미정). schedNote = 2027 값이 없을 때만 참고 글(지난해 일정).
// 일정 항목 만들기: 'YYYY-MM' = 달 정밀도(MONTH). 빈 칸은 만들지 않는다.
const ev=(status,kind,from,o={})=>Object.freeze({kind,from,...(o.to?{to:o.to}:{}),...(o.time?{time:o.time}:{}),status,precision:from.length===7?'MONTH':'DAY',...(o.text?{text:o.text}:{})});
export const XFER_DATA=Object.freeze({
  version:1,
  asOf:'2026-11-30',
  basis:'2027학년도(최종 2 · 안 9)',
  source:'메디컬즈 「의대 편입 2027학년도 모집요강」 정리(2026학년도 최종 요강 + 2027 기본계획안을 옮긴 2차 자료) · 언론 보도',
  canonical:'각 대학 입학처 모집요강(2027 최종 요강은 2026-12 초 발표)',
  common:Object.freeze({
    qualify:'4년제 2학년(4학기) 이상 수료 + 학점(학교별 60 · 65 · 70 · 80학점 이상) 또는 학점은행제 학사과정 70~80학점',
    creditsMin:60,creditsMax:80,
    engValid:'공인영어 성적 유효기간은 보통 원서 마감 기준 2년',
    schedule:Object.freeze([
      Object.freeze({key:'guide',label:'요강',when:'12월 초'}),
      Object.freeze({key:'apply',label:'원서',when:'12월 1~15일 사이'}),
      Object.freeze({key:'written',label:'필기',when:'1월 초~중순'}),
      Object.freeze({key:'intv',label:'면접',when:'1월'}),
      Object.freeze({key:'result',label:'발표',when:'1월 중순~2월 초'}),
    ]),
  }),
  schools:Object.freeze([
    Object.freeze({id:'hallym',name:'한림대',region:'춘천',seats:6,seatsText:'26 6명 → 27 미정',tbd:false,
      method:'1단계 GPA 30 + 서류 40 + 영어 30(10배수) → 면접 20(MMI)',writtenText:'없음',writtenSubjects:Object.freeze([]),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TOEIC']),testsAll:false,floor:Object.freeze({TOEIC:800}),top:Object.freeze({}),text:'TOEIC (점수/990)×30 · 800 미만 0점 · 2025-03-01 이후 취득'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])}),
      schedule:Object.freeze([ev('안','APPLY','2026-12-01',{to:'2026-12-06',time:'09:00',text:'마감 17:00'}),ev('안','DOCS','2026-12-07',{time:'17:00'}),ev('안','STAGE1','2027-01-05'),
        ev('안','INTERVIEW','2027-01-08'),ev('안','RESULT','2027-01-15'),ev('안','REGISTER','2027-02-04',{to:'2027-02-06'})])}),
    Object.freeze({id:'konkuk-glocal',name:'건국대 글로컬',region:'충주',seats:null,seatsText:'26 미선발 → 27 미정(계획 있음)',tbd:false,
      method:'1단계 전적대 30 + 영어 30 + 서류 40(5배수) → 면접 40',writtenText:'없음',writtenSubjects:Object.freeze([]),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TEPS','IBT']),testsAll:true,floor:Object.freeze({}),top:Object.freeze({}),text:'New TEPS · TOEFL iBT만(1단계 30%)'}),
      elig:Object.freeze({gpaMin:null,pctileMin:90,prereq:Object.freeze([Object.freeze(['chem']),Object.freeze(['bio'])])}),
      schedule:Object.freeze([ev('안','APPLY','2026-12-09',{to:'2026-12-15',time:'10:00',text:'마감 18:00'}),ev('안','DOCS','2026-12-17',{time:'17:00'}),ev('안','STAGE1','2027-01-14',{time:'14:00'}),
        ev('안','INTERVIEW','2027-01-21'),ev('안','RESULT','2027-02-02',{time:'14:00'}),ev('안','REGISTER','2027-02-03',{to:'2027-02-05'})])}),
    Object.freeze({id:'ajou',name:'아주대',region:'수원',seats:2,seatsText:'26 2명 → 27 미정',tbd:false,
      method:'1단계 수강능력시험 30 + 서류 30 + 전적대 20 + 영어 20 → 면접 40%',writtenText:'수강능력시험(자연) 영어 25 + 수학 25',writtenSubjects:Object.freeze(['x-eng','x-math']),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TEPS','IBT']),testsAll:true,floor:Object.freeze({TEPS:320,IBT:94}),top:Object.freeze({}),text:'New TEPS 320 또는 TOEFL iBT 94 이상'}),
      elig:Object.freeze({gpaMin:Object.freeze({v:350,of:450}),pctileMin:null,prereq:Object.freeze([Object.freeze(['chem']),Object.freeze(['bio'])])}),
      schedule:Object.freeze([ev('안','APPLY','2026-12-09',{text:'끝 날 미기재'}),ev('안','WRITTEN','2027-01-11',{text:'면접 = 1단계 발표 때 공지'})])}),
    Object.freeze({id:'inha',name:'인하대',region:'인천',seats:4,seatsText:'26 4명 → 27 미정',tbd:false,
      method:'영어 · 수학 통합 필기(3배수) → 면접',writtenText:'영어 · 수학 통합 120분',writtenSubjects:Object.freeze(['x-math','x-eng']),
      eng:Object.freeze({mode:'WRITTEN',tests:Object.freeze([]),testsAll:false,floor:Object.freeze({}),top:Object.freeze({}),text:'필기로 평가'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])}),
      schedule:Object.freeze([ev('안','WRITTEN','2027-01-08',{time:'15:00'})])}),
    Object.freeze({id:'inje',name:'인제대',region:'김해',seats:4,seatsText:'26 4명 → 27 미정',tbd:false,
      method:'1단계 서류 10 + 필기 40(5배수) → 면접 40(MMI 6실)',writtenText:'수학(주관식 10) + 생화학 · 과목당 40점 90분',writtenSubjects:Object.freeze(['x-bioc','x-math']),
      eng:Object.freeze({mode:'TBD',tests:Object.freeze([]),testsAll:false,floor:Object.freeze({}),top:Object.freeze({}),text:'영어 배점 없음(서류 자료) · 요강 확인'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])}),
      schedule:Object.freeze([ev('안','APPLY','2026-12'),ev('안','DOCS','2026-12'),ev('안','WRITTEN','2027-01'),ev('안','STAGE1','2027-01'),ev('안','INTERVIEW','2027-01'),ev('안','RESULT','2027-02',{text:'2월 초'})])}),
    Object.freeze({id:'donga',name:'동아대',region:'부산',seats:4,seatsText:'26 4명 → 27 미정',tbd:false,
      method:'1단계 필기 70% + 영어 30% → 면접',writtenText:'26 기준 화학 25 + 생물 25문항 80분(27 미정)',writtenSubjects:Object.freeze(['bio','x-chem']),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TOEIC']),testsAll:false,floor:Object.freeze({TOEIC:800}),top:Object.freeze({}),text:'26 기준 TOEIC 800 미만 0점(27 미정)'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])}),
      schedule:Object.freeze([ev('안','APPLY','2026-12',{text:'12월 중'}),ev('안','WRITTEN','2027-01',{text:'1월 중'}),ev('안','STAGE1','2027-01',{text:'1월 중'}),ev('안','INTERVIEW','2027-01',{text:'1월 중'})])}),
    Object.freeze({id:'wonkwang',name:'원광대',region:'익산',seats:9,seatsText:'26 9명 → 27 미정',tbd:false,
      method:'1단계 공인영어(25배수) → 필기',writtenText:'26 기준 생물 40 + 화학 40문항 각 50분(27 미정)',writtenSubjects:Object.freeze(['bio','x-chem']),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TOEIC','TEPS','IBT']),testsAll:false,floor:Object.freeze({TOEIC:700,TEPS:264,IBT:80}),top:Object.freeze({}),text:'하한 TOEIC 700 · iBT 80 · TEPS 264 · 만점 TOEIC 990 · 인정 2025-01-01 ~ 2026-12-11(TOEIC 2026-11-29 응시분까지)'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])}),
      schedule:Object.freeze([ev('안','APPLY','2026-12-07',{to:'2026-12-11',time:'09:00',text:'마감 17:00'}),ev('안','DOCS','2026-12-15'),ev('안','WRITTEN','2027-01-14',{text:'면접 · 발표 미정'})])}),
    Object.freeze({id:'dcu',name:'대구가톨릭대',region:'대구',seats:null,seatsText:'26 미선발 → 27 일반 6명(최종)',tbd:false,
      method:'1단계 공인영어 40 + 필기 60 → 2단계 1단계 70 + 면접 30',writtenText:'일반화학 + 유기화학 20문항 + 생물학 20문항(단답 주관식 5 포함)',writtenSubjects:Object.freeze(['bio','x-chem']),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TOEIC','TEPS','IBT']),testsAll:false,floor:Object.freeze({}),top:Object.freeze({TOEIC:980,TEPS:559,IBT:117}),text:'만점 구간 TOEIC 980 · New TEPS 559 · iBT 117 · 응시분 2024-12-12 ~ 2026-12-11'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])}),
      schedule:Object.freeze([ev('최종','APPLY','2026-12-08',{to:'2026-12-11',text:'마감 18:00'}),ev('최종','DOCS','2026-12-16',{time:'17:00'}),ev('최종','WRITTEN','2027-01-05',{time:'09:30',text:'09:30~11:30'}),
        ev('최종','STAGE1','2027-01-13',{text:'이 날까지'}),ev('최종','INTERVIEW','2027-01-23'),ev('최종','RESULT','2027-02-05',{text:'이 날까지'}),ev('최종','REGISTER','2027-02-10',{to:'2027-02-12',text:'충원 02-13~02-19'})])}),
    Object.freeze({id:'konyang',name:'건양대',region:'대전',seats:7,seatsText:'26 7명 → 27 미정',tbd:true,
      method:'미정',writtenText:'미정',writtenSubjects:Object.freeze([]),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TEPS','IBT']),testsAll:true,floor:Object.freeze({TEPS:446,IBT:113}),top:Object.freeze({}),text:'TEPS 446 또는 TOEFL iBT 113 이상(최저)'}),
      elig:Object.freeze({gpaMin:Object.freeze({v:300,of:450}),pctileMin:null,prereq:Object.freeze([Object.freeze(['chem']),Object.freeze(['bio']),Object.freeze(['phys','math'])])}),
      schedule:Object.freeze([])}),
    Object.freeze({id:'khu',name:'경희대',region:'서울',seats:6,seatsText:'26 6명 → 27 미정',tbd:true,
      method:'미정',writtenText:'미정',writtenSubjects:Object.freeze([]),
      eng:Object.freeze({mode:'TBD',tests:Object.freeze([]),testsAll:false,floor:Object.freeze({}),top:Object.freeze({}),text:'미정'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])}),
      schedule:Object.freeze([]),schedNote:'27 일정 미정 · 참고: 26 원서 12-08 ~ 12-10'}),
    Object.freeze({id:'yonsei-mirae',name:'연세대 미래',region:'원주',seats:12,seatsText:'26 12명 → 27 5명(최종)',tbd:false,
      method:'필기 → 1단계 발표 → 면접(배점 요강 확인)',writtenText:'생물 50(세포생물학 · 인체발생학) + 화학 50(일반화학 · 유기화학) 각 60분',writtenSubjects:Object.freeze(['bio','x-chem']),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TOEIC','TEPS','IBT']),testsAll:false,floor:Object.freeze({TOEIC:800,TEPS:310,IBT:91}),top:Object.freeze({}),text:'지원자격 TOEIC 800 · iBT 91 · New TEPS 310 · OPIc IH · IELTS 6.5 중 1(원서 마감 기준 2년)'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])}),
      schedule:Object.freeze([ev('최종','APPLY','2026-12-08',{to:'2026-12-13',time:'10:00',text:'마감 23:00'}),ev('최종','DOCS','2026-12-14',{time:'17:00'}),ev('최종','WRITTEN','2027-01-09',{time:'13:00',text:'13:00~15:20'}),
        ev('최종','STAGE1','2027-01-18',{time:'17:00'}),ev('최종','INTERVIEW','2027-01-22',{time:'13:00'}),ev('최종','RESULT','2027-01-29',{time:'17:00'}),ev('최종','REGISTER','2027-02-02',{to:'2027-02-04',text:'충원 02-10'})])}),
  ]),
});
// 선수과목 키 → 화면 글(소유자 체크 칸 이름). 체크는 모든 학교에 같이 쓰인다(이수한 과목은 학교마다 같으므로).
export const PREREQ_TEXT=Object.freeze({chem:'화학 계열 3학점',bio:'생물 계열 3학점',phys:'물리 3학점',math:'수학 3학점'});
