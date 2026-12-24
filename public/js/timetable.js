/* 첫 화면 시간표·공지 팝업을 그리는 코드.
   내용(반, 시간, 개강일, 공지)은 timetable-data.js 에서 고칩니다. 이 파일은 보통 고칠 일이 없습니다. */
(function () {
  'use strict';
  var G = window.TT_GROUPS || [];
  var TC = window.TT_TEACHER_COLOR || {};
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var XC = { '마감주의': '#C07A00', '마감임박': '#E0571B', '정원마감': '#E0201B', 'New!': '#1F6FD1' };
  var SUB = { '예비고1': '(현 중3)', '예비고2': '(현 고1)', '예비고3': '(현 고2)', '예비중1': '(현 초6)', '예비중2': '(현 중1)', '예비중3': '(현 중2)' };
  var SHORT = { '동덕여고': '동덕', '서문여고': '서문' };

  var B = 'font-size: 17px; font-weight: 900; color: #2A1A1C;';
  var N = 'font-size: 14px; color: #4A3A3C;';
  var T = 'font-size: 16px; font-weight: 700; color: #2A1A1C; white-space: pre-line;';
  var D = 'display: inline-block; border: 1.5px solid #6E1A2B; color: #6E1A2B; font-size: 14px; font-weight: 700; padding: 3px 12px; border-radius: 999px; white-space: nowrap;';

  // '5:00–9:30 (화)' → 시작·끝·요일
  function RG(str) {
    var m = String(str).match(/(\d+:\d\d)\s*[–-]\s*(\d+:\d\d)(?:\s*\((.+)\))?/);
    if (!m) return null;
    var toM = function (t) { var p = t.split(':').map(Number); return p[0] * 60 + p[1]; };
    return { a: m[1], b: m[2], A: toM(m[1]), B: toM(m[2]), day: m[3] || '' };
  }
  // 고등부 시간 칸: 위는 전체 시간, 아래는 (클리닉 …)
  function HT(time, cli) {
    var c = RG(time), k = RG(cli);
    // 요일마다 시간이 다르면 "월 5:30–9:00 / 금 5:00–8:30" 처럼 적으면 두 줄로 표시
    if (String(time).indexOf(' / ') >= 0) return { top: String(time).split(' / ').join('\n'), sub: cli ? '(' + cli + ')' : '' };
    if (!c) return { top: time, sub: cli ? '(클리닉 ' + cli + ')' : '' };
    // 클리닉 칸에 시간 대신 글자(예: "일요일 선택 클리닉")를 적으면 그대로 표시
    if (!k) return { top: c.a + ' – ' + c.b, sub: cli ? '(' + cli + ')' : '' };
    if (c.day) return { top: c.day + ' ' + c.a + ' – ' + c.b, sub: '(클리닉 ' + k.day + ' ' + k.a + ' – ' + k.b + ')' };
    var a = c.A <= k.A ? c.a : k.a, b = c.B >= k.B ? c.b : k.b;
    return { top: a + ' – ' + b, sub: '(클리닉 ' + k.a + ' – ' + k.b + ')' };
  }

  function cellHtml(label, text, style, extra) {
    return '<span role="cell" data-label="' + esc(label) + '" style="text-align: center;"><span style="' + style + '">' + esc(text) + '</span>' + (extra || '') + '</span>';
  }

  // ---------- 바로가기 메뉴 ----------
  function renderMenu() {
    var html = '', last = '';
    G.forEach(function (g) {
      if (g.school !== last) {
        html += '<p class="m-head" style="margin: 14px 8px 6px; padding: 0 4px 6px; font-size: 22px; font-weight: 900; color: #6E1A2B; border-bottom: 2px solid #E2C08A;">' + esc(g.school) + '</p>';
        last = g.school;
      }
      html += '<a href="#tt-' + esc(g.id) + '" style="display: flex; justify-content: space-between; align-items: center; min-height: 48px; padding: 0 14px; border-radius: 10px; font-size: 15px; font-weight: 700; text-decoration: none; color: #2A1A1C; background: #FFFFFF;">' +
        '<span><span class="m-sch" style="display: none;">' + esc(SHORT[g.school] ? SHORT[g.school] + ' ' : '') + '</span>' + esc(g.grade) + '</span><span aria-hidden="true" style="color: #C9A7AE;">›</span></a>';
    });
    return html;
  }

  // ---------- 시간표 ----------
  function renderTables() {
    var schools = [];
    G.forEach(function (g) {
      var sc = schools[schools.length - 1];
      if (!sc || sc.school !== g.school) { sc = { school: g.school, mid: g.school === '중등부', groups: [] }; schools.push(sc); }
      sc.groups.push(g);
    });

    return schools.map(function (sc) {
      var mid = sc.mid;
      var cols = mid ? '1.2fr 0.9fr 0.8fr 1.7fr 1fr' : '1.5fr 1.1fr 0.7fr 1.7fr 0.8fr 0.9fr';
      var base = 'display: grid; grid-template-columns: ' + cols + '; align-items: center; gap: 8px; padding: 14px 12px;';
      var heads = mid ? ['클래스', '선생님', '요일', '시간', '수업수준'] : ['클래스', '선생님', '요일', '시간', '개강일', ''];
      var kind = mid ? 'mid' : 'high';

      var sec = (window.TT_SECTIONS || []).filter(function (x) { return x.first === sc.school; })[0];
      var later = sec && (window.TT_SECTIONS || []).indexOf(sec) > 0;
      var h = '<div' + (later ? ' style="margin-top: 48px;"' : '') + '>' + (sec ? renderSection(sec) : '');
      // 중등부는 묶음 제목이 이미 "중등부 …"라서 학교 제목 생략 (고등부는 학교 제목 항상 표시)
      if (!(mid && sec && sec.title.indexOf(sc.school) === 0)) h += '<h2 class="m-gtitle" style="margin: 0 0 14px; font-size: 36px; font-weight: 900; color: #6E1A2B;">' + esc(sc.school) + '</h2>';
      h += '<div style="overflow-x: auto;"><div role="table" aria-label="' + esc(sc.school) + ' 시간표" class="m-table" style="min-width: 800px; border: 1px solid #E8D6D9; border-radius: 12px; overflow: hidden;">';
      h += '<div role="row" class="m-thead" style="display: flex; background: #6E1A2B; color: #FFFFFF; font-size: 15px; font-weight: 700;"><span role="columnheader" style="flex: 0 0 116px; display: flex; align-items: center; justify-content: center; border-right: 1px solid rgba(255,255,255,0.2);">학년</span>' +
        '<div class="m-hgrid" data-k="' + kind + '" style="' + base + ' flex: 1; min-width: 0;">' +
        heads.map(function (x) { return '<span role="columnheader" style="text-align: center;">' + esc(x) + '</span>'; }).join('') + '</div></div>';

      sc.groups.forEach(function (g) {
        h += '<div id="tt-' + esc(g.id) + '" class="m-sec m-gblk" style="display: flex; scroll-margin-top: 20px; border-top: 2px solid #E2C08A;">';
        h += '<div class="m-gcell" style="flex: 0 0 116px; background: #FBF3E3; border-right: 1px solid #EFE2C8; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 12px 6px; text-align: center;"><b style="font-size: 21px; font-weight: 900; color: #6E1A2B; line-height: 1.2;">' + esc(g.grade) + '</b><span style="font-size: 13px; font-weight: 700; color: #8A6A3C;">' + esc(SUB[g.grade] || '') + '</span></div>';
        h += '<div style="flex: 1; min-width: 0;">';

        // 시간 막대형(예: 동덕 예비고2)
        if (g.layout === 'timeline') {
          h += '<div class="tl">' + (g.info ? '<p class="tl-info">' + esc(g.info) + '<b>' + esc(g.infoStrong || '') + '</b></p>' : '') +
            '';
          (g.classes || []).forEach(function (r, i) {
            var detId = 'det-' + g.id + '-' + i;
            h += '<div class="tl-row"><div class="tl-nm">' + esc(r.name) + (r.tag ? '<small style="color:' + (XC[r.tag] || '#A3273B') + '">' + esc(r.tag) + '</small>' : '') + '</div>' +
              '<div class="tl-bars" style="grid-template-columns: repeat(' + (g.slots || 3) + ', 1fr);">' + (r.bars || []).map(function (b) {
                return '<div class="tl-bar' + (b.alt ? ' alt' : '') + '" style="grid-column: ' + (b.from + 1) + ' / ' + (b.to + 1) + ';">' + esc(b.text) + '</div>';
              }).join('') + '</div>' +
              (r.sub ? '<p class="tl-sub">' + esc(r.sub) + '</p>' : '') +
              '<button type="button" class="tt-toggle tl-btn" aria-expanded="false" aria-controls="' + detId + '">상세보기 ▼</button></div>';
            h += '<div id="' + esc(detId) + '" hidden style="background: #FBF6F4; border-top: 1px dashed #E2C08A; padding: 18px 20px 20px; flex-direction: column; gap: 14px;">' +
              (r.detail || []).map(function (b) {
                return '<div><p style="margin: 0 0 4px; font-size: 16px; font-weight: 900; color: #6E1A2B; border-left: 4px solid #6E1A2B; padding-left: 10px;">' + esc(b[0]) + '</p><p style="margin: 0; padding-left: 14px; font-size: 15px; line-height: 1.7; color: #2A1A1C;">' + (Array.isArray(b[1]) ? b[1].map(esc).join('<br>') : esc(b[1]).replace(/\n/g, '<br>')) + '</p></div>';
              }).join('') + '</div>';
          });
          h += (g.footer ? '<p class="tl-foot">※ ' + esc(g.footer) + '</p>' : '') + '</div></div></div>';
          return;
        }

        (g.classes || []).forEach(function (r, i) {
          var rowStyle = base + (i % 2 ? ' background: #FBF6F4;' : ' background: #FFFFFF;') + ' border-top: 1px solid #EFE8E4;';
          var cells;
          var top = r.tag ? '<span class="m-xtag" style="display: inline-block; width: 0; overflow: visible; vertical-align: top; transform-origin: left bottom; transform: translate(4px, -9px) rotate(-10deg); font-size: ' + (r.tag === '정원마감' ? '12px' : '11px') + '; font-weight: 900; letter-spacing: 0.5px; white-space: nowrap; color: ' + (XC[r.tag] || '#A3273B') + ';">' + esc(r.tag) + '</span>' : '';
          if (mid) {
            cells = cellHtml(heads[0], r.name, B, top) +
              cellHtml(heads[1], r.teacher, 'font-size: 15px; font-weight: 700; color: ' + (TC[r.teacher] || '#2A1A1C') + ';') +
              cellHtml(heads[2], r.days, D) +
              cellHtml(heads[3], String(r.time).split(' / ').join('\n'), T) +
              cellHtml(heads[4], r.level || '–', N);
          } else {
            var hs = HT(r.time, r.clinic);
            var sub = hs.sub ? '<span style="display: block; margin-top: 2px; font-size: 13px; font-weight: 700; color: #A3273B; white-space: nowrap;">' + esc(hs.sub) + '</span>' : '';
            cells = cellHtml(heads[0], r.name, B, (r.freq ? '<span class="tt-freq">(' + esc(r.freq) + ')</span>' : '') + top) +
              cellHtml(heads[1], r.teacher || '미정', 'font-size: 15px; white-space: nowrap; font-weight: 700; color: ' + (TC[r.teacher] || '#9A8A8C') + ';') +
              cellHtml(heads[2], r.days, D) +
              cellHtml(heads[3], hs.top, T, sub) +
              cellHtml(heads[4], r.start, 'font-size: 15px; font-weight: 700; color: #6E1A2B;');
            var detId = 'det-' + g.id + '-' + i;
            cells += '<span role="cell" class="m-btn" style="text-align: center;"><button type="button" class="tt-toggle" aria-expanded="false" aria-controls="' + detId + '">상세보기 ▼</button></span>';
          }
          h += '<div role="row" class="m-row" data-k="' + kind + '" style="' + rowStyle + '">' + cells + '</div>';

          if (!mid) {
            var blocks = (r.detail && r.detail.length ? r.detail : [['수업 안내', '자세한 내용은 학원으로 문의해 주세요.']]).slice();
            if (g.note) blocks.push(['개별지도', g.note]);
            h += '<div id="det-' + esc(g.id) + '-' + i + '" hidden style="background: #FBF6F4; border-top: 1px dashed #E2C08A; padding: 18px 20px 20px; flex-direction: column; gap: 14px;">' +
              blocks.map(function (b) {
                return '<div><p style="margin: 0 0 4px; font-size: 16px; font-weight: 900; color: #6E1A2B; border-left: 4px solid #6E1A2B; padding-left: 10px;">' + esc(b[0]) + '</p><p style="margin: 0; padding-left: 14px; font-size: 15px; line-height: 1.7; color: #2A1A1C;">' + (Array.isArray(b[1]) ? b[1].map(esc).join('<br>') : esc(b[1]).replace(/\n/g, '<br>')) + '</p></div>';
              }).join('') + '</div>';
          }
        });
        h += '</div></div>';
      });
      h += '</div></div>';

      // 중등부 아래 안내·등록 과정
      if (mid) {
        var seen = {};
        sc.groups.forEach(function (g) {
          if (g.note && !seen[g.note]) { seen[g.note] = 1; h += '<p style="margin: 10px 0 0; background: #FBF6F4; padding: 12px 14px; border-radius: 10px; font-size: 14px; color: #4A3A3C;">※ ' + esc(g.note) + '</p>'; }
        });
        var pill = 'display: inline-flex; align-items: center; min-height: 48px; padding: 0 22px; border-radius: 999px; background: #FFFFFF; color: #6E1A2B; font-size: 18px; font-weight: 700; white-space: nowrap;';
        var arrow = '<span aria-hidden="true" style="color: #F2C46D; font-size: 24px; font-weight: 900;">›</span>';
        h += '<div class="m-reg" style="margin: 14px 0 0; background: #6E1A2B; padding: 24px 16px; border-radius: 14px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center;"><b style="font-size: 22px; font-weight: 900; color: #F2C46D;">등록 과정</b><span style="display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px;">' +
          ['레벨테스트', '성적 상담', '등록'].map(function (t, i) {
            if (i === 0) return '<a class="m-reg-link" href="https://forms.gle/khnWUiebouB6LyhHA" target="_blank" rel="noopener" title="레벨테스트 신청서 열기" style="' + pill + ' background: #F2C46D; text-decoration: none; gap: 6px;">' + t + ' <span aria-hidden="true" style="font-size: 15px;">↗</span></a>';
            return arrow + '<span style="' + pill + '">' + t + '</span>';
          }).join('') + '</span></div>';
      }
      return h + '</div>';
    }).join('');
  }

  // 묶음 제목 박스: 위에 제목, 아래 개강일
  function renderSection(o) {
    var dark = o.style !== 'light';
    return '<div class="m-open" style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px 16px; margin: 0 0 28px; border-radius: 14px; text-align: center; ' +
      (dark ? 'background: #6E1A2B; color: #FFFFFF;' : 'background: #FBF3E3; color: #6E1A2B; border: 1.5px solid #D9B36A;') + '">' +
      '<h2 style="margin: 0; font-size: 39px; font-weight: 900; line-height: 1.3;">' + esc(o.title) + '</h2>' +
      '<span style="font-size: 18px; font-weight: 900; padding: 6px 18px; border-radius: 999px; ' + (dark ? 'background: #F2C46D; color: #4A1220;' : 'background: #6E1A2B; color: #FFFFFF;') + '">' + esc(o.open) + '</span></div>';
  }

  // ---------- 첫 화면 팝업 (데이터: TT_POPUPS) ----------
  function popupHTML(p, i) {
    var foot = '<div class="pp-foot"><button type="button" data-today="' + i + '">오늘 하루 보지 않기</button><button type="button" data-close="' + i + '">닫기 ✕</button></div>';
    var btn = p.button ? '<a class="pp-btn" href="' + esc(p.button.href) + '" target="_blank" rel="noopener">' + esc(p.button.text) + '</a>' : '';
    if (p.type === 'seminar-light') {
      return '<div class="pp pp-lt" role="dialog" aria-modal="true" data-i="' + i + '"><div class="pp-lt-top"><div class="pp-sch">' + (p.schools || []).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' +
        '<h2>' + esc(p.title) + '<br><em>' + esc(p.title2 || '') + '</em></h2></div>' +
        '<div class="pp-when">' + (p.closed ? '<div class="pp-r1">' + esc(p.closed) + '<b>마감</b></div>' : '') + '<div class="pp-r2">' + (p.badge ? '<small>' + esc(p.badge) + '</small>' : '') + '<b>' + esc(p.date) + '</b>' + (p.place ? '<span>' + esc(p.place) + '</span>' : '') + '</div></div>' +
        '<div class="pp-lpts">' + (p.points || []).map(function (x, k) { return '<div class="pp-lpt"><i>' + (k + 1) + '</i>' + esc(x.head) + '</div>'; }).join('') + '</div>' +
        '<div class="pp-btns">' + btn + '</div>' + foot + '</div>';
    }
    if (p.type === 'congrats') {
      return '<div class="pp pp-cg" role="dialog" aria-modal="true" data-i="' + i + '"><div class="pp-cg-in"><div class="pp-cg-w"><p>' + esc(p.kicker || '') + '</p><h2>' + esc(p.title) + '</h2><h3>' + esc(p.title2 || '') + '</h3></div>' +
        '<p class="pp-cg-who">' + esc(p.who || '').replace(/\*/g, '<i>*</i>') + '</p><p class="pp-cg-car">' + esc(p.career || '') + '</p>' +
        '<p class="pp-cg-msg">' + esc(p.message || '') + '</p></div>' + foot + '</div>';
    }
    if (p.type === 'change') {
      return '<div class="pp pp-sem pp-chg" role="dialog" aria-modal="true" data-i="' + i + '"><div class="pp-in"><p class="pp-sch1">' + esc(p.school || '') + '</p><h2>' + p.title + '</h2>' +
        '<p class="pp-what">' + esc(p.what || '') + '</p><div class="pp-shift"><s>' + esc(p.from) + '</s><i aria-hidden="true">→</i><b>' + esc(p.to) + '</b></div>' +
        '<div class="pp-rows">' + (p.rows || []).map(function (r) { return '<div class="pp-rw"><b>' + esc(r.name) + '</b><span><strong>' + esc(r.day) + '</strong> ' + esc(r.time) + '</span><em>' + esc(r.start || '') + '</em></div>'; }).join('') + '</div>' +
        (p.extra ? '<p class="pp-extra">' + esc(p.extra) + '</p>' : '') + '</div>' +
        '<div class="pp-btns">' + btn + '</div>' + foot + '</div>';
    }
    if (p.type === 'seminar') {
      return '<div class="pp pp-sem" role="dialog" aria-modal="true" data-i="' + i + '"><div class="pp-in"><h2>' + p.title + '</h2><p class="pp-sub">' + esc(p.sub || '') + '</p>' +
        '<div class="pp-date"><b>' + esc(p.date) + '</b><span>' + esc(p.place || '') + '</span></div>' +
        '<div class="pp-pts">' + (p.points || []).map(function (x, k) { return '<p class="pp-pt"><b>0' + (k + 1) + '</b>' + esc(x.head) + '</p>' + (x.text ? '<p class="pp-pd">' + esc(x.text) + '</p>' : ''); }).join('') + '</div></div>' +
        '<div class="pp-btns">' + btn + '</div>' + foot + '</div>';
    }
    return '<div class="pp pp-open" role="dialog" aria-modal="true" data-i="' + i + '"><div class="pp-hero" style="background-image:url(' + esc(p.photo) + ')"><div><p>' + esc(p.kicker || '') + '</p><h2>' + esc(p.title) + '</h2></div></div>' +
      '<div class="pp-cards">' + (p.items || []).map(function (x) { return '<div class="pp-c"><div><small>' + esc(x.small) + '</small><b>' + esc(x.head) + '</b></div><div class="pp-d">' + esc(x.date) + '<span>' + esc(x.note || '') + '</span></div></div>'; }).join('') + '</div>' +
      '<div class="pp-btns">' + btn + '</div>' + foot + '</div>';
  }
  function setupNotice() {
    var box = document.getElementById('popups');
    if (!box || !window.TT_POPUPS) return;
    var today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    var list = window.TT_POPUPS.filter(function (p) {
      if (!p.show || (p.until && today > p.until)) return false;
      try { return localStorage.getItem('popup-hide-' + p.id) !== today; } catch (e) { return true; }
    });
    if (!list.length) return;
    // 합격 축하형 제목 글꼴(명조): 실제로 쓰는 글자만 받아서 가볍게
    var cg = list.filter(function (p) { return p.type === 'congrats'; }).map(function (p) { return p.title + (p.title2 || '') + (p.who || ''); }).join('');
    if (cg) {
      var lk = document.createElement('link'); lk.rel = 'stylesheet';
      lk.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@600;700&display=swap&text=' + encodeURIComponent(cg);
      document.head.appendChild(lk);
    }
    box.innerHTML = '<div class="pp-row">' + list.map(popupHTML).join('') + '</div>';
    box.hidden = false;
    var left = list.length;
    function closeOne(i) {
      var el = box.querySelector('.pp[data-i="' + i + '"]'); if (!el || el.classList.contains('gone')) return;
      el.classList.add('gone'); left--;
      if (!left) box.hidden = true;
    }
    box.addEventListener('click', function (e) {
      var t = e.target, i;
      if ((i = t.getAttribute('data-close')) !== null) closeOne(i);
      else if ((i = t.getAttribute('data-today')) !== null) { try { localStorage.setItem('popup-hide-' + list[i].id, today); } catch (x) {} closeOne(i); }
      else if (t === box) { list.forEach(function (_, k) { closeOne(k); }); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') list.forEach(function (_, k) { closeOne(k); }); });
  }

  function init() {
    var m = document.getElementById('tt-menu'); if (m) m.insertAdjacentHTML('beforeend', renderMenu());
    var b = document.getElementById('tt-body'); if (b) b.innerHTML = renderTables();

    // 상세보기: 한 번에 하나만 열림
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.tt-toggle');
      if (!btn) return;
      var open = btn.getAttribute('aria-expanded') === 'true';
      document.querySelectorAll('.tt-toggle[aria-expanded="true"]').forEach(function (x) {
        x.setAttribute('aria-expanded', 'false'); x.textContent = '상세보기 ▼';
        document.getElementById(x.getAttribute('aria-controls')).hidden = true;
      });
      if (!open) {
        btn.setAttribute('aria-expanded', 'true'); btn.textContent = '닫기 ▲';
        document.getElementById(btn.getAttribute('aria-controls')).hidden = false;
      }
    });

    // 다른 페이지에서 #tt-… 로 들어온 경우, 그려진 뒤 위치로 이동
    if (location.hash) { var el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
    setupNotice();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
