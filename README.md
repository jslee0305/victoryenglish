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

## 회원가입·수강신청 (2026-12 추가)
| 무엇 | 어디 |
|---|---|
| 서버(가입·로그인·신청·관리자) | `src/worker.js` |
| 화면 | `public/join/` 회원가입, `public/login/` 로그인, `public/apply/` 수강신청, `public/admin/` 관리자, `public/privacy/` 개인정보처리방침 |
| 화면 동작 | `public/js/member.js`, `public/js/admin.js` |
| 신청 가능한 반 목록 | 시간표 데이터(`public/js/timetable-data.js`)를 그대로 씀. '정원마감' 반은 빠짐 |
| 데이터베이스 | Cloudflare D1 `victory-db` (표는 서버가 처음 요청 때 자동 생성) |
| 관리자 비밀번호 | Cloudflare Worker 설정 → 변수 및 비밀 → `ADMIN_PASSWORD` (비밀) |

로컬 확인: `.dev.vars`에 `ADMIN_PASSWORD=...` 넣고 `npx wrangler dev`.
