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
export const XFER_DATA=Object.freeze({
  version:1,
  asOf:'2026-11-30',
  basis:'2026 요강 · 2027 계획안',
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
    Object.freeze({id:'hallym',name:'한림대',region:'춘천',seats:6,seatsText:'6명',tbd:false,
      method:'1단계 GPA 30 + 서류 40 + 영어 30(10배수) → 면접 20(MMI)',writtenText:'없음',writtenSubjects:Object.freeze([]),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TOEIC']),testsAll:false,floor:Object.freeze({TOEIC:800}),top:Object.freeze({}),text:'TOEIC 인정 · 800 미만 0점'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])})}),
    Object.freeze({id:'konkuk-glocal',name:'건국대 글로컬',region:'충주',seats:null,seatsText:'2026 미선발 · 2027 계획 있음',tbd:false,
      method:'1단계 전적대 30 + 영어 30 + 서류 40(5배수) → 면접 40',writtenText:'없음',writtenSubjects:Object.freeze([]),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TEPS','IBT']),testsAll:true,floor:Object.freeze({}),top:Object.freeze({}),text:'TEPS · TOEFL만'}),
      elig:Object.freeze({gpaMin:null,pctileMin:90,prereq:Object.freeze([Object.freeze(['chem']),Object.freeze(['bio'])])})}),
    Object.freeze({id:'ajou',name:'아주대',region:'수원',seats:2,seatsText:'2명',tbd:false,
      method:'1단계 수강능력시험 30 + 서류 30 + 전적대 20 + 영어 20 → 면접 40%',writtenText:'영어 · 수학(대학 1·2학년 수준)',writtenSubjects:Object.freeze(['x-eng','x-math']),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TEPS','IBT']),testsAll:true,floor:Object.freeze({}),top:Object.freeze({}),text:'TEPS · TOEFL만'}),
      elig:Object.freeze({gpaMin:Object.freeze({v:350,of:450}),pctileMin:null,prereq:Object.freeze([Object.freeze(['chem']),Object.freeze(['bio'])])})}),
    Object.freeze({id:'inha',name:'인하대',region:'인천',seats:4,seatsText:'4명',tbd:false,
      method:'영어 · 수학 통합 필기(3배수) → 면접',writtenText:'영어 · 수학 통합 120분',writtenSubjects:Object.freeze(['x-math','x-eng']),
      eng:Object.freeze({mode:'WRITTEN',tests:Object.freeze([]),testsAll:false,floor:Object.freeze({}),top:Object.freeze({}),text:'필기로 평가'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])})}),
    Object.freeze({id:'inje',name:'인제대',region:'김해',seats:4,seatsText:'4명',tbd:false,
      method:'1단계 서류 10 + 필기 40(5배수) → 면접 40(MMI 6실)',writtenText:'수학 + 생화학 90분',writtenSubjects:Object.freeze(['x-bioc','x-math']),
      eng:Object.freeze({mode:'TBD',tests:Object.freeze([]),testsAll:false,floor:Object.freeze({}),top:Object.freeze({}),text:'요강 확인'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])})}),
    Object.freeze({id:'donga',name:'동아대',region:'부산',seats:4,seatsText:'4명',tbd:false,
      method:'1단계 필기 70% + 영어 30% → 면접',writtenText:'화학 25 + 생물 25문항 80분',writtenSubjects:Object.freeze(['bio','x-chem']),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TOEIC']),testsAll:false,floor:Object.freeze({TOEIC:800}),top:Object.freeze({}),text:'TOEIC 인정 · 800 미만 0점'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])})}),
    Object.freeze({id:'wonkwang',name:'원광대',region:'익산',seats:9,seatsText:'9명',tbd:false,
      method:'1단계 공인영어(25배수) → 필기',writtenText:'생물 40 + 화학 40문항 각 50분',writtenSubjects:Object.freeze(['bio','x-chem']),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TOEIC']),testsAll:false,floor:Object.freeze({TOEIC:700}),top:Object.freeze({}),text:'TOEIC 인정 · 700 미만 0점'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])})}),
    Object.freeze({id:'dcu',name:'대구가톨릭대',region:'대구',seats:null,seatsText:'2027 일반 6명(확정)',tbd:false,
      method:'1단계 영어 40 + 필기 60(5배수) → 면접 30',writtenText:'필답(화학 · 생물) 120분',writtenSubjects:Object.freeze(['bio','x-chem']),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TOEIC','TEPS','IBT']),testsAll:false,floor:Object.freeze({}),top:Object.freeze({TOEIC:980,TEPS:559,IBT:117}),text:'TOEIC 인정 · 만점 구간 TOEIC 980 · New TEPS 559 · iBT 117'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])})}),
    Object.freeze({id:'konyang',name:'건양대',region:'대전',seats:7,seatsText:'7명',tbd:true,
      method:'미정',writtenText:'미정',writtenSubjects:Object.freeze([]),
      eng:Object.freeze({mode:'SCORE',tests:Object.freeze(['TEPS','IBT']),testsAll:true,floor:Object.freeze({}),top:Object.freeze({}),text:'TEPS · TOEFL만'}),
      elig:Object.freeze({gpaMin:Object.freeze({v:300,of:450}),pctileMin:null,prereq:Object.freeze([Object.freeze(['chem']),Object.freeze(['bio']),Object.freeze(['phys','math'])])})}),
    Object.freeze({id:'khu',name:'경희대',region:'서울',seats:6,seatsText:'6명',tbd:true,
      method:'미정',writtenText:'미정',writtenSubjects:Object.freeze([]),
      eng:Object.freeze({mode:'TBD',tests:Object.freeze([]),testsAll:false,floor:Object.freeze({}),top:Object.freeze({}),text:'미정'}),
      elig:Object.freeze({gpaMin:null,pctileMin:null,prereq:Object.freeze([])})}),
  ]),
});
// 선수과목 키 → 화면 글(소유자 체크 칸 이름). 체크는 모든 학교에 같이 쓰인다(이수한 과목은 학교마다 같으므로).
export const PREREQ_TEXT=Object.freeze({chem:'화학 계열 3학점',bio:'생물 계열 3학점',phys:'물리 3학점',math:'수학 3학점'});
