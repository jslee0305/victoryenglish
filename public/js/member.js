/* 회원가입·로그인·수강신청 화면 (서버: src/worker.js) */
(function () {
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function data(form) { var o = {}; new FormData(form).forEach(function (v, k) { o[k] = v; }); return o; }
  function api(path, body) {
    return fetch('/api/' + path, body === undefined ? { credentials: 'same-origin' } : {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) { return r.json().catch(function () { return { error: '서버에 연결하지 못했어요.' }; }); })
      .catch(function () { return { error: '인터넷 연결을 확인해 주세요.' }; });
  }
  function bind(form, fn) {
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('.mb-msg', form), btn = $('button[type=submit]', form);
      msg.textContent = ''; msg.className = 'mb-msg';
      var d = data(form), check = fn.check && fn.check(d, form);
      if (check) { msg.textContent = check; return; }
      btn.disabled = true;
      api(fn.path, fn.body ? fn.body(d) : d).then(function (r) {
        btn.disabled = false;
        if (r.error) { msg.textContent = r.error; return; }
        fn.done(r, form, msg);
      });
    });
  }
  function next() { var n = new URLSearchParams(location.search).get('next'); return n && n.charAt(0) === '/' && n.charAt(1) !== '/' ? n : '/apply/'; }
  function fmtPhone(p) { return String(p).replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3'); }

  bind($('#join-form'), {
    path: 'signup',
    check: function (d, f) {
      if (!d.parent_name || !d.phone || !d.password || !d.child_name || !d.school || !d.grade) return '빈 칸을 모두 채워 주세요.';
      if (d.password !== d.password2) return '비밀번호 확인이 다르게 입력됐어요.';
      if (!$('[name=agree]', f).checked) return '개인정보 수집·이용에 동의해 주세요.';
    },
    body: function (d) { d.agree = true; delete d.password2; return d; },
    done: function () { location.href = '/apply/'; }
  });
  bind($('#login-form'), { path: 'login', done: function () { location.href = next(); } });

  /* ----- 수강신청 페이지 ----- */
  var box = $('#apply-member');
  if (!box) return;
  var sel = $('#class-select');
  (window.TT_GROUPS || []).forEach(function (g) {
    var og = document.createElement('optgroup');
    og.label = g.school === '중등부' ? '중등부 ' + g.grade : g.school + ' ' + g.grade;
    g.classes.forEach(function (c) {
      if (c.tag === '정원마감') return;
      var o = document.createElement('option');
      o.value = g.id;
      o.textContent = og.label + ' ' + c.name + ' · ' + c.days + ' ' + c.time + ' · ' + c.teacher;
      og.appendChild(o);
    });
    if (og.children.length) sel.appendChild(og);
  });

  function load() {
    api('me').then(function (r) {
      $('#apply-loading').hidden = true;
      if (!r.member) { $('#apply-guest').hidden = false; box.hidden = true; return; }
      box.hidden = false; $('#apply-guest').hidden = true;
      var m = r.member, f = $('#apply-form');
      $('#hello-name').textContent = m.parent_name + ' 학부모님 (' + fmtPhone(m.phone) + ')';
      if (!f.student_name.value) { f.student_name.value = m.child_name; f.school.value = m.school; f.grade.value = m.grade; }
      var apps = r.applications || [];
      $('#my-apps').innerHTML = apps.length ? apps.map(function (a) {
        return '<div class="mb-app"><div><b>' + esc(a.class_label) + '</b><span class="mb-small"> · ' + esc(a.student_name) + ' (' + esc(a.school) + ' ' + esc(a.grade) + ') · ' + esc(a.created_at.slice(0, 10)) + '</span></div>' +
          '<div><span class="mb-st mb-st-' + esc(a.status) + '">' + esc(a.status) + '</span>' +
          (a.status === '신청' ? ' <button type="button" class="mb-link" data-cancel="' + a.id + '">취소</button>' : '') + '</div></div>';
      }).join('') : '<p class="mb-small">아직 신청 내역이 없어요.</p>';
    });
  }
  bind($('#apply-form'), {
    path: 'apply',
    check: function (d) { if (!d.student_name || !d.school || !d.grade) return '학생 정보를 채워 주세요.'; if (!d.class) return '신청할 반을 골라 주세요.'; },
    body: function (d) { return { student_name: d.student_name, school: d.school, grade: d.grade, group_id: d.class, class_label: sel.options[sel.selectedIndex].textContent, memo: d.memo }; },
    done: function (r, f, msg) { msg.className = 'mb-msg ok'; msg.textContent = '신청됐어요. 확인 후 학원에서 연락드릴게요.'; sel.value = ''; f.memo.value = ''; load(); }
  });
  $('#my-apps').addEventListener('click', function (e) {
    var id = e.target.getAttribute('data-cancel');
    if (!id || !confirm('이 신청을 취소할까요?')) return;
    api('apply/cancel', { id: Number(id) }).then(function (r) { if (r.error) alert(r.error); load(); });
  });
  $('#logout').addEventListener('click', function () { api('logout', {}).then(function () { location.href = '/'; }); });
  bind($('#withdraw-form'), {
    path: 'withdraw',
    check: function () { if (!confirm('정말 탈퇴할까요? 신청 내역도 모두 지워져요.')) return '탈퇴를 취소했어요.'; },
    done: function () { alert('탈퇴됐어요. 그동안 이용해 주셔서 감사합니다.'); location.href = '/'; }
  });
  load();
})();
