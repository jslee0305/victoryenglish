/* 관리자 화면: 방문자 통계 (서버: src/worker.js) */
(function () {
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(path, body) {
    return fetch('/api/admin/' + path, body === undefined ? { credentials: 'same-origin' } : {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) { return r.json(); }).catch(function () { return { error: '서버에 연결하지 못했어요.' }; });
  }
  function num(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  var days = 7;

  function bars(rows, key, label) {
    var max = Math.max.apply(null, rows.map(function (r) { return r[key]; }).concat([1]));
    return rows.length ? rows.map(function (r) {
      return '<div class="st-bar"><span class="st-bl">' + esc(r[label]) + '</span><span class="st-bt"><i style="width:' + Math.max(2, r[key] / max * 100) + '%"></i></span><span class="st-bn">' + num(r[key]) + '</span></div>';
    }).join('') : '<p class="mb-small">아직 기록이 없어요.</p>';
  }
  function render(d) {
    var v = 0, pv = 0, m = 0, pc = 0;
    d.daily.forEach(function (r) { v += r.visitors; pv += r.views; m += r.mobile; pc += r.pc; });
    $('#st-visitors').textContent = num(v) + '명';
    $('#st-views').textContent = num(pv) + '회';
    $('#st-device').textContent = (m + pc) ? Math.round(m / (m + pc) * 100) + '% / ' + Math.round(pc / (m + pc) * 100) + '%' : '-';
    // 날짜별 (빈 날짜도 0으로)
    var map = {}; d.daily.forEach(function (r) { map[r.day] = r; });
    var list = [], t = new Date(d.today + 'T00:00:00Z');
    for (var i = days - 1; i >= 0; i--) {
      var k = new Date(t.getTime() - i * 86400e3).toISOString().slice(0, 10);
      list.push({ day: k, visitors: map[k] ? map[k].visitors : 0, views: map[k] ? map[k].views : 0 });
    }
    var max = Math.max.apply(null, list.map(function (r) { return r.visitors; }).concat([1]));
    $('#st-chart').innerHTML = list.map(function (r) {
      var md = r.day.slice(5).replace('-', '/').replace(/^0/, '').replace('/0', '/');
      return '<div class="st-col" title="' + md + ' 방문자 ' + r.visitors + '명 · 조회 ' + r.views + '회"><span class="st-cn">' + (r.visitors || '') + '</span><i style="height:' + (r.visitors / max * 100) + '%"></i><span class="st-cd">' + md + '</span></div>';
    }).join('');
    $('#st-chart').className = 'st-chart' + (days > 31 ? ' dense' : '');
    $('#st-pages').innerHTML = bars(d.pages, 'views', 'name');
    $('#st-refs').innerHTML = bars(d.refs, 'visits', 'source');
    $('#st-note').textContent = d.total && d.total.since ? d.total.since + '부터 지금까지 방문자 ' + num(d.total.visitors) + '명, 조회 ' + num(d.total.views) + '회 · 실장님이 로그인한 브라우저의 방문은 세지 않아요.' : '';
  }
  function load() {
    api('stats?days=' + days).then(function (r) {
      if (r.error) { $('#admin-main').hidden = true; $('#ad-logout').hidden = true; $('#admin-login').hidden = false; return; }
      $('#admin-login').hidden = true; $('#admin-main').hidden = false; $('#ad-logout').hidden = false;
      render(r);
    });
  }
  document.querySelectorAll('.st-range button').forEach(function (b) {
    b.addEventListener('click', function () {
      days = Number(b.getAttribute('data-days'));
      document.querySelectorAll('.st-range button').forEach(function (x) { x.classList.toggle('on', x === b); });
      load();
    });
  });
  $('#admin-login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = this.querySelector('.mb-msg');
    api('login', { password: this.password.value }).then(function (r) { if (r.error) { msg.textContent = r.error; return; } load(); });
  });
  $('#ad-logout').addEventListener('click', function () { api('logout', {}).then(function () { location.reload(); }); });
  load();
})();
