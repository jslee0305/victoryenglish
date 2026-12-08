# 빅토리영어학원 홈페이지 (victoryenglish.kr)

빌드 도구 없는 순수 HTML 사이트입니다. Cloudflare Pages가 이 저장소를 그대로 배포합니다.
(빌드 명령: 없음 / 출력 폴더: `/`)

## 자주 고치는 곳
| 바꿀 내용 | 파일 |
|---|---|
| 시간표·반·개강일·상세보기·공지 팝업 | `js/timetable-data.js` |
| 중등부 페이지 | `middle/index.html` |
| 고등부 페이지 | `high/index.html` |
| 학원소개·오시는 길 | `about/index.html` |
| 수강후기 / 교습비 안내 | `reviews/index.html`, `fees/index.html` |
| 색·모바일 화면 규칙 | `css/site.css` |

상단 메뉴와 맨 아래 학원 정보는 각 페이지에 같은 내용이 들어 있으니, 바꿀 때는 모든 `index.html`을 함께 고칩니다.

## 구조
- `index.html` 첫 화면(시간표). 시간표 표는 `js/timetable.js`가 `timetable-data.js`를 읽어 그립니다.
- `assets/` 로고, 파비콘, 공유 미리보기 이미지(og.png)
- `404.html`, `robots.txt`, `sitemap.xml`
