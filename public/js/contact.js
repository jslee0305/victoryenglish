// 연락처 바로가기 (모든 페이지)
// - PC: 로고 영역 오른쪽 위 전화번호 / 첫 화면 '내 수업 찾기' 메뉴 아래 전화·카카오 버튼
// - 휴대폰: 화면 맨 아래 고정 버튼줄(전화 · 카카오 상담 · 레벨테스트 신청)
(function () {
  var TEL = '02-588-0579', TEL_HREF = 'tel:025880579';
  var KAKAO = 'http://pf.kakao.com/_HzUBG';
  var FORM = 'https://forms.gle/khnWUiebouB6LyhHA';

  function add() {
    var head = document.querySelector('header > div');
    if (head && !document.querySelector('.ct-head')) {
      head.style.position = 'relative';
      head.insertAdjacentHTML('beforeend',
        '<a class="ct-head" href="' + TEL_HREF + '" aria-label="학원 전화 ' + TEL + '"><span aria-hidden="true">☎</span> ' + TEL + '</a>');
    }
    var menu = document.getElementById('tt-menu');
    if (menu && !menu.querySelector('.ct-side')) {
      menu.insertAdjacentHTML('beforeend',
        '<div class="ct-side"><p>상담 문의</p>' +
        '<a class="ct-side-tel" href="' + TEL_HREF + '"><span aria-hidden="true">☎</span> ' + TEL + '</a>' +
        '<a class="ct-side-kakao" href="' + KAKAO + '" target="_blank" rel="noopener"><span aria-hidden="true">💬</span> 카카오톡 상담</a></div>');
    }
    if (!document.querySelector('.ct-bar')) {
      document.body.insertAdjacentHTML('beforeend',
        '<nav class="ct-bar" aria-label="빠른 연락">' +
        '<a href="' + TEL_HREF + '"><span aria-hidden="true">📞</span>전화 상담</a>' +
        '<a href="' + KAKAO + '" target="_blank" rel="noopener"><span aria-hidden="true">💬</span>카카오 상담</a>' +
        '<a class="ct-bar-go" href="' + FORM + '" target="_blank" rel="noopener">레벨테스트 신청</a></nav>');
      document.body.classList.add('has-ct-bar');
    }
  }
  // 시간표 메뉴가 채워진 다음에 붙도록 load 후 실행
  if (document.readyState === 'complete') add(); else window.addEventListener('load', add);
})();
