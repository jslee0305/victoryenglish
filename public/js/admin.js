/* 관리자 화면: 수강신청 명단·상태 변경·엑셀(CSV) 받기 */
(function () {
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(path, body) {
    return fetch('/api/admin/' + path, body === undefined ? { credentials: 'same-origin' } : {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) { return r.json(); }).catch(function () { return { error: '서버에 연결하지 못했어요.' }; });
  }
  function phone(p) { return String(p).replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3'); }
  function day(t) { var d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  var D = null, tab = 'apps';

  function render() {
    var f = $('#ad-filter').value;
    var apps = D.applications.filter(function (a) { return !f || a.status === f; });
    $('#ad-apps').innerHTML = '<table class="ad-t"><thead><tr><th>신청일</th><th>학생</th><th>신청 반</th><th>학부모</th><th>요청사항</th><th>상태</th><th>메모</th></tr></thead><tbody>' +
      (apps.length ? apps.map(function (a) {
        return '<tr><td>' + day(a.created_at) + '</td><td><b>' + esc(a.student_name) + '</b><br><span class="mb-small">' + esc(a.school) + ' ' + esc(a.grade) + '</span></td>' +
          '<td>' + esc(a.class_label) + '</td><td>' + esc(a.parent_name) + '<br><a href="tel:' + esc(a.phone) + '">' + phone(a.phone) + '</a></td>' +
          '<td class="ad-memo">' + esc(a.memo) + '</td>' +
          '<td><select data-id="' + a.id + '" class="ad-st">' + D.statuses.map(function (s) { return '<option' + (s === a.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></td>' +
          '<td><input class="ad-note" data-id="' + a.id + '" value="' + esc(a.admin_note) + '" placeholder="예: 12/10 청구"></td></tr>';
      }).join('') : '<tr><td colspan="7" style="text-align:center;padding:24px">신청 내역이 없어요.</td></tr>') + '</tbody></table>';
    $('#ad-members').innerHTML = '<table class="ad-t"><thead><tr><th>가입일</th><th>학부모</th><th>휴대폰</th><th>학생</th><th>학교·학년</th></tr></thead><tbody>' +
      D.members.map(function (m) { return '<tr><td>' + day(m.created_at) + '</td><td>' + esc(m.parent_name) + '</td><td><a href="tel:' + esc(m.phone) + '">' + phone(m.phone) + '</a></td><td>' + esc(m.child_name) + '</td><td>' + esc(m.school) + ' ' + esc(m.grade) + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function load() {
    api('list').then(function (r) {
      if (r.error) { $('#admin-main').hidden = true; $('#admin-login').hidden = false; return; }
      D = r; $('#admin-login').hidden = true; $('#admin-main').hidden = false;
      var fs = $('#ad-filter');
      if (fs.options.length === 1) r.statuses.forEach(function (s) { var o = document.createElement('option'); o.textContent = s; fs.appendChild(o); });
      render();
    });
  }
  function save(id) {
    var st = document.querySelector('.ad-st[data-id="' + id + '"]'), note = document.querySelector('.ad-note[data-id="' + id + '"]');
    api('update', { id: Number(id), status: st.value, admin_note: note.value }).then(function (r) {
      if (r.error) { alert(r.error); return; }
      D.applications.forEach(function (a) { if (String(a.id) === String(id)) { a.status = st.value; a.admin_note = note.value; } });
      st.classList.add('saved'); setTimeout(function () { st.classList.remove('saved'); }, 800);
    });
  }
  document.addEventListener('change', function (e) {
    if (e.target.matches('.ad-st, .ad-note')) save(e.target.getAttribute('data-id'));
    if (e.target.id === 'ad-filter') render();
  });
  $('#admin-login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = this.querySelector('.mb-msg');
    api('login', { password: this.password.value }).then(function (r) { if (r.error) { msg.textContent = r.error; return; } load(); });
  });
  $('#ad-logout').addEventListener('click', function () { api('logout', {}).then(function () { location.reload(); }); });
  document.querySelectorAll('.ad-tab').forEach(function (b) {
    b.addEventListener('click', function () {
      tab = b.getAttribute('data-tab');
      document.querySelectorAll('.ad-tab').forEach(function (x) { x.classList.toggle('on', x === b); });
      $('#ad-apps').hidden = tab !== 'apps'; $('#ad-members').hidden = tab !== 'members';
    });
  });
  $('#ad-csv').addEventListener('click', function () {
    var rows, name;
    if (tab === 'apps') {
      var f = $('#ad-filter').value;
      rows = [['신청일', '학생', '학교', '학년', '신청 반', '학부모', '휴대폰', '요청사항', '상태', '메모']].concat(
        D.applications.filter(function (a) { return !f || a.status === f; }).map(function (a) { return [a.created_at.slice(0, 10), a.student_name, a.school, a.grade, a.class_label, a.parent_name, phone(a.phone), a.memo, a.status, a.admin_note]; }));
      name = '수강신청';
    } else {
      rows = [['가입일', '학부모', '휴대폰', '학생', '학교', '학년']].concat(D.members.map(function (m) { return [m.created_at.slice(0, 10), m.parent_name, phone(m.phone), m.child_name, m.school, m.grade]; }));
      name = '회원';
    }
    var csv = '﻿' + rows.map(function (r) { return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = name + '_' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
  });
  load();
})();
