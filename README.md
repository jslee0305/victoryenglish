# 빅토리영어학원 홈페이지 (victoryenglish.kr)

빌드 도구 없는 순수 HTML 사이트입니다. 사이트 파일은 모두 `public/` 폴더에 있고, Cloudflare Workers(정적 파일)가 `main` 브랜치를 자동 배포합니다(설정: `wrangler.jsonc`).
(빌드 명령: 없음 / 배포 명령: `npx wrangler deploy`)

## 자주 고치는 곳
| 바꿀 내용 | 파일 |
|---|---|
| 시간표·반·개강일·상세보기·공지 팝업 | `public/js/timetable-data.js` |
| 중등부 페이지 | `public/middle/index.html` |
| 고등부 페이지 | `public/high/index.html` |
| 학원소개·오시는 길 | `public/about/index.html` |
| 수강후기 | `public/reviews/index.html` |
| 교습비등 게시표 (맨 아래 링크, 팝업 창) | 새 PDF를 `public/fees/tuition.pdf`로 바꾸고, 150dpi 그림으로 변환해 `public/fees/tuition.jpg` 교체 |
| 색·모바일 화면 규칙 | `public/css/site.css` |

상단 메뉴와 맨 아래 학원 정보는 각 페이지에 같은 내용이 들어 있으니, 바꿀 때는 모든 `index.html`을 함께 고칩니다.

## 구조
- `index.html` 첫 화면(시간표). 시간표 표는 `js/timetable.js`가 `timetable-data.js`를 읽어 그립니다.
- `assets/` 로고, 파비콘, 공유 미리보기 이미지(og.png)
- `404.html`, `robots.txt`, `sitemap.xml`

## 방문자 통계·관리자 (2026-12-10 추가)
| 무엇 | 어디 |
|---|---|
| 서버 | `src/worker.js` (`/api/hit` 방문 기록, `/api/admin/*` 관리자) |
| 방문 알림 스크립트 | `public/js/hit.js` (새 페이지를 만들면 `</body>` 앞에 넣기) |
| 관리자 화면 | `public/admin/` (`public/js/admin.js`), 검색 제외(robots.txt, noindex) |
| 데이터베이스 | Cloudflare D1 `victory-db` (첫 배포 때 자동 생성, 표는 첫 요청 때 자동 생성) |
| 관리자 비밀번호 | Cloudflare Worker 설정 → Variables and Secrets → `ADMIN_PASSWORD` (Secret) |

방문 시각(2026-12-27): `stat_visits` 표에 방문 한 번을 한 줄로 기록(한국 시각, 30분 안에 이어 보면 같은 방문, 90일 보관). 관리자 화면의 '시간대별 방문'·'최근 방문 기록'이 이 표를 씁니다.

로컬 확인: `.dev.vars`에 `ADMIN_PASSWORD=...` 넣고 `npx wrangler dev`.

## 첫 화면 팝업 (2026-12-11)
`public/js/timetable-data.js`의 `TT_POPUPS`에서 내용·기간(until)·켜기/끄기(show)를 고침. 개강 안내는 사진+카드형(open), 설명회는 버건디형(seminar). 사진은 `public/assets/popup-classroom.jpg`.

## 연락처 바로가기
`public/js/contact.js` (모든 페이지). PC는 로고 오른쪽 전화번호 + 첫 화면 '내 수업 찾기' 아래 전화·문자 버튼, 휴대폰은 화면 맨 아래 고정 버튼줄(전화·문자·레벨테스트). 번호·주소는 파일 맨 위에서 바꿉니다. 새 페이지를 만들면 `<script src="/js/contact.js" defer></script>`를 넣어 주세요.
