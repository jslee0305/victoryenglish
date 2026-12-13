/* =============================================================
   빅토리영어학원 시간표 데이터
   - 학기가 바뀌거나 반이 바뀌면 이 파일만 고치면 됩니다.
   - 순서대로 화면에 나옵니다 (동덕여고 → 서문여고 → 중등부).
   ============================================================= */

// 시간표 묶음별 제목과 개강일 (월별로 바뀌면 여기만 고치면 됩니다)
//   first: 이 묶음이 시작되는 학교/구분 이름 (TT_GROUPS 의 school 값)
//   style: 'dark' = 버건디 박스, 'light' = 밝은색 박스
window.TT_SECTIONS = [
  { first: '동덕여고', title: '서문여고·동덕여고 Pre내신 시간표', open: '1/3(일) 순차 개강', style: 'dark' },
  { first: '중등부', title: '중등부 12월 시간표', open: '12/16(수) 순차 개강', style: 'light' }
];

// 첫 화면 팝업 (여러 개면 컴퓨터에선 나란히, 휴대폰에선 하나씩 차례로 떠요)
//   show: false 로 바꾸면 안 뜸 / until: 이 날짜(포함)까지만 뜸 / id: 내용 바꾸면 id도 바꾸기('오늘 하루 보지 않기' 초기화)
//   type 'open' = 사진 + 개강일 카드형 / 'seminar' = 버건디 설명회형 / 'seminar-light' = 크림색 설명회형(1차 마감·2차 표시)
window.TT_POPUPS = [
  { show: true, id: 'seminar-2026-12-19', until: '2026-12-19', type: 'seminar',
    title: '예비고1<br>학부모 설명회', sub: '서문여고·동덕여고 내신 1등급 로드맵',
    date: '12월 19일(토) 오후 1시', place: '빅토리영어학원 2층 고등관',
    points: [
      { head: '학교별 심층 분석' },
      { head: '학교별 1등급 전략 소개' },
      { head: '학원 시스템 안내' }
    ],
    button: { text: '설명회 신청하기', href: 'https://forms.gle/e4QUFKxFzqoNjYtc7' } },
  { show: true, id: 'seminar-m1-2026-12-19', until: '2026-12-19', type: 'seminar-light',
    schools: ['이수중', '서문여중', '동덕여중'], title: '예비중1', title2: '학부모 설명회',
    closed: '1차', badge: '2차 모집 중', date: '12월 19일(토) 오후 2시 30분',
    points: [ { head: '학교별 심층 분석' }, { head: '중1은 쉬워도, 중2에서 갈린다' }, { head: '학원 시스템 안내' } ],
    button: { text: '설명회 신청하기', href: 'https://forms.gle/2h5ZMS2tojoEAjf56' } },
  { show: true, id: '2027-winter-open', type: 'open',
    photo: '/assets/popup-classroom.jpg', kicker: 'WINTER CLASS', title: '겨울학기 개강 안내',
    items: [
      { small: '서문여고·동덕여고', head: '고등부 Pre내신반', date: '1/3(일)', note: '순차 개강' },
      { small: '예비중1·2·3', head: '중등부 정규반', date: '12/16(수)', note: '순차 개강' }
    ],
    button: { text: '레벨테스트 신청', href: 'https://forms.gle/khnWUiebouB6LyhHA' } }
];

// 선생님 이름 색
window.TT_TEACHER_COLOR = { '유진T': '#B23A48', '지수T': '#2F5BA8', '지현T': '#8A5A00', '강수정 원장님': '#6E1A2B', '효정T': '#2E7D5B' };

/* 반 목록
   고등부 반: name(클래스), days(요일), time(수업 시간), clinic(클리닉 시간), teacher, start(개강일), detail(상세보기 내용)
     - 시간에 요일이 붙으면 '5:00–9:30 (화)' 처럼 씁니다.
   중등부 반: name, days, time, teacher, level(수업수준), tag('정원마감' / '마감주의' / '마감임박' / 'New!' / '')
*/
window.TT_GROUPS = [
  {
    id: "dd1", school: "동덕여고", grade: "예비고1",
    note: "수업일마다 1시간, 원장 담임의 서술형 개별지도 포함",
    classes: [
      { name: "Seed반", days: "월수", time: "6:30–8:30", clinic: "5:00–6:30", teacher: "강수정 원장님", start: "1/4(월)",
        detail: [
          ["수업내용", "고1 수준의 필수 어휘/독해 + 동덕여고 '기본' 문법서술형"],
          ["수강대상", "고교 진학 전, 기초를 빠르게 채우고 싶은 학생"],
          ["특징", "중등과는 다른 고등 영어의 학습량과 습관을 체화시키는 반복 훈련을 진행"]
        ] },
      { name: "Core반", days: "화목", time: "5:00–9:30 (화)", clinic: "5:00–8:00 (목)", teacher: "강수정 원장님", start: "1/5(화)",
        detail: [
          ["수업내용", "고1–2 수준의 심화 어휘/독해 + 동덕여고 '필수' 문법서술형"],
          ["수강대상", "중상위권에서 최상위권 도약을 꿈꾸는 학생"],
          ["특징", "전 범위 실력 굳히기 및 약점(구멍) 메우기 수업, 탄탄한 기본기를 바탕으로 실전 고등 독해와 서술형까지 완벽하게 대비"]
        ] },
      { name: "Plus반", days: "화목", time: "5:00–9:30 (목)", clinic: "5:00–8:00 (화)", teacher: "강수정 원장님", start: "1/5(화)",
        detail: [
          ["수업내용", "고2–3 수준의 어휘/독해 + 강남/서초 주요 고교 '심화' 문법서술형"],
          ["특징", "1등급은 기본, 의치한약수 등 최상위권을 목표로 하는 정예반. 실력으로 경쟁하며 압도적인 실력 차이를 만듭니다."]
        ] }
    ]
  },
  {
    id: "dd2", school: "동덕여고", grade: "예비고2",
    classes: [
      { name: "고2 기출 독해반", days: "일", time: "5:00–6:30", clinic: "8:00–9:30", teacher: "강수정 원장님", start: "1/3(일)",
        detail: [
          ["수업내용", "고1–2 수준의 어휘/독해 수업"],
          ["수강대상", "고2 수준의 독해학습이 필요하고, 유형별 공략법을 적용하기 어려운 학생"]
        ] },
      { name: "고2 변형서술형반", tag: "마감임박", days: "일", time: "6:30–8:00", clinic: "8:00–9:30", teacher: "강수정 원장님", start: "1/3(일)",
        detail: [
          ["수업내용", "동덕여고2 변형서술형 완벽 대비. 동덕여고 2,3학년 최근 4개년 기출풀이"],
          ["수강대상", "동덕여고 예비고2 누구나"]
        ] },
      { name: "수능 1등급 Project반", days: "일", time: "8:00–9:30", clinic: "5:00–6:30", teacher: "강수정 원장님", start: "1/3(일)",
        detail: [
          ["수업내용", "고2–3 수준의 고난도 어휘 및 독해 수업 (고3 기출)"],
          ["수강대상", "고3 수준의 독해학습이 필요하고, 고난도 유형에 대한 공략을 확실히 하고자 하는 학생"]
        ] }
    ]
  },
  {
    id: "dd3", school: "동덕여고", grade: "예비고3",
    classes: [
      { name: "수능 1등급 Project반", days: "일", time: "8:00–9:30", clinic: "6:30–8:00", teacher: "강수정 원장님", start: "1/3(일)",
        detail: [
          ["수업내용", "고2–3 수준의 고난도 어휘 및 독해 수업 (고3 기출)"],
          ["수강대상", "고3 수준의 독해학습이 필요하고, 고난도 유형에 대한 공략을 확실히 하고자 하는 학생"]
        ] }
    ]
  },
  {
    id: "sm1", school: "서문여고", grade: "예비고1",
    note: "수업일마다 1시간, 박효정 서문여고 전임강사의 서답형 개별지도 포함",
    classes: [
      { name: "Seed반", days: "월금", time: "7:00–9:00", clinic: "5:30–7:00", teacher: "효정T", start: "1/4(월)",
        detail: [
          ["수업내용", "고1 수준의 필수 어휘/독해 + 서문여고 '기본' 문법서술형"],
          ["수강대상", "고교 진학 전, 기초를 빠르게 채우고 싶은 학생"],
          ["특징", "매주 어휘 누적 테스트와 어법 개념 반복으로 중등과는 다른 고등 영어의 학습량과 습관을 체화시키고, 짧은 조건 영작부터 철자까지 정확하게 쓰는 습관을 만듭니다."]
        ] },
      { name: "Core반", days: "화목", time: "5:00–9:30 (화)", clinic: "5:00–8:00 (목)", teacher: "효정T", start: "1/5(화)",
        detail: [
          ["수업내용", "고1–2 수준의 심화 어휘/독해 + 서문여고 '필수' 문법서술형"],
          ["수강대상", "중상위권에서 상위권 도약을 꿈꾸는 학생"],
          ["특징", "영영풀이와 유·반의어까지 익혀 서문여고 어휘 문제에 대비하고, 〈보기〉 배열과 어형 변화 조건이 붙은 서술형을 실제 기출로 연습합니다. 전 범위 실력 굳히기와 약점(구멍) 메우기로 실전 고등 독해와 서술형까지 완벽하게 대비합니다."]
        ] },
      { name: "Plus반", days: "화목", time: "5:00–9:30 (목)", clinic: "5:00–8:00 (화)", teacher: "효정T", start: "1/5(화)",
        detail: [
          ["수업내용", "고2–3 수준의 어휘/독해 + 서문여고·강남/서초 주요 고교 '심화' 문법서술형"],
          ["특징", "1등급은 기본, 의치한약수 등 최상위권을 목표로 하는 정예반. 고난도 어휘와 밑줄형 어법처럼 상위권을 가르는 문제까지 대비하고, 감점 없는 답안을 쓰는 훈련으로 압도적인 실력 차이를 만듭니다."]
        ] }
    ]
  },
  {
    id: "m3", school: "중등부", grade: "예비중3",
    note: "정원마감 클래스는 대기접수 가능",
    classes: [
      { name: "Seed", days: "월수", time: "월 6:30–9:30 / 수 5:00–8:00", teacher: "지현T", level: "중2–중3", tag: "" },
      { name: "Seed", days: "화목", time: "7:00–10:00", teacher: "지현T", level: "중2–중3", tag: "" },
      { name: "Core", days: "화목", time: "5:00–8:00", teacher: "지현T", level: "중3–고1", tag: "" },
      { name: "Core 1", days: "수금", time: "6:00–9:00", teacher: "지수T", level: "중3–고1", tag: "마감주의" },
      { name: "Core 2", days: "수금", time: "6:00–9:00", teacher: "지현T", level: "중3–고1", tag: "" },
      { name: "Plus", days: "월수", time: "5:00–8:00", teacher: "지수T", level: "고1–고2", tag: "마감주의" }
    ]
  },
  {
    id: "m2", school: "중등부", grade: "예비중2",
    note: "정원마감 클래스는 대기접수 가능",
    classes: [
      { name: "Seed 1", days: "월금", time: "4:30–7:00", teacher: "지수T", level: "중1–2", tag: "정원마감" },
      { name: "Seed 2", days: "월금", time: "5:00–7:30", teacher: "지현T", level: "중1–2", tag: "" },
      { name: "Seed", days: "화목", time: "7:00–9:30", teacher: "지수T", level: "중1–2", tag: "New!" },
      { name: "Core 1", days: "화목", time: "5:00–7:30", teacher: "지수T", level: "중2–3", tag: "정원마감" },
      { name: "Core 2", days: "화목", time: "4:30–7:00", teacher: "지현T", level: "중2–3", tag: "" },
      { name: "Core", days: "월금", time: "4:30–7:00", teacher: "지현T", level: "중2–3", tag: "" },
      { name: "Plus", days: "화목", time: "5:30–8:00", teacher: "지수T", level: "고1", tag: "마감주의" }
    ]
  },
  {
    id: "m1", school: "중등부", grade: "예비중1",
    note: "정원마감 클래스는 대기접수 가능",
    classes: [
      { name: "Seed", days: "화목", time: "3:30–6:00", teacher: "유진T", level: "초6–중1", tag: "마감주의" },
      { name: "Seed", days: "수금", time: "수 3:30–6:00 / 금 5:00–7:30", teacher: "유진T", level: "초6–중1", tag: "" },
      { name: "Core", days: "월수", time: "5:00–7:30", teacher: "유진T", level: "중2", tag: "" },
      { name: "Core", days: "화목", time: "5:00–7:30", teacher: "유진T", level: "중2", tag: "정원마감" },
      { name: "Plus", days: "월금", time: "3:30–6:00", teacher: "유진T", level: "중3", tag: "마감주의" },
      { name: "Plus", days: "화목", time: "6:30–9:00", teacher: "유진T", level: "중3–고1", tag: "" }
    ]
  }
];
