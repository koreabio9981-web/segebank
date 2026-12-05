// 소개뱅크 법정의무교육 기본 목록
// 상시근로자 20명, 통신판매업·방문판매업·IT 플랫폼 개발/운영, 퇴직연금 가입 기준.
// 교육 시간·과태료·적용 범위는 법 개정으로 바뀔 수 있으므로 매년 확인 후 수정할 것.
//
// cycle: 'yearly' = 연 1회, 'half' = 반기(상·하반기) 1회
// targets: 'all' = 전 직원, 또는 직무 배열 ['dev', 'sales', 'office']
// status:  'required' = 필수, 'check' = 업종 확인 후 결정(기본 비활성)

const COURSES = [
  {
    id: 'sexual-harassment',
    name: '직장 내 성희롱 예방교육',
    law: '남녀고용평등법 제13조',
    cycle: 'yearly',
    targets: 'all',
    includeExecutives: true, // 대표(사업주)도 반드시 수료
    status: 'required',
    active: true,
    note: '10인 이상 사업장이므로 자료 배포만으로는 인정되지 않음. 집합·온라인·영상 교육 필요.',
  },
  {
    id: 'disability-awareness',
    name: '직장 내 장애인 인식개선 교육',
    law: '장애인고용촉진법 제5조의2',
    cycle: 'yearly',
    targets: 'all',
    includeExecutives: true,
    status: 'required',
    active: true,
    note: '50인 미만은 자료 배포·게시로 대신할 수 있음. 배포 증빙(메일 기록 등) 보관.',
  },
  {
    id: 'privacy',
    name: '개인정보보호 교육',
    law: '개인정보보호법 제28조',
    cycle: 'yearly',
    targets: 'all',
    includeExecutives: true,
    status: 'required',
    active: true,
    note: '개발자(DB·운영 접근권한자)와 고객응대 직원은 반드시 포함.',
  },
  {
    id: 'retirement-pension',
    name: '퇴직연금 가입자 교육',
    law: '근로자퇴직급여보장법 제32조',
    cycle: 'yearly',
    targets: 'all',
    includeExecutives: false,
    status: 'required',
    active: true,
    note: '가입한 퇴직연금 금융기관에 위탁 가능(보통 무료). 확인서 보관.',
  },
  {
    id: 'safety-health',
    name: '산업안전보건 정기교육',
    law: '산업안전보건법 제29조',
    cycle: 'half',
    targets: 'all',
    includeExecutives: false,
    status: 'check',
    active: false, // 주된 업종 확인 후 의무로 판정되면 true로 변경
    note: '주된 업종이 소프트웨어 개발 등이면 면제 가능성. 산재보험 업종코드 확인 후 활성화.',
  },
];

module.exports = { COURSES };
