/* 학원소개 페이지의 네이버 지도.
   NAVER_MAP_KEY 에 네이버 클라우드 Maps 의 Client ID 를 넣으면 실제 지도가 나옵니다.
   키가 없거나 지도를 못 불러오면 원래의 그림 지도(누르면 네이버 지도로 이동)가 그대로 보입니다. */
(function () {
  'use strict';
  var NAVER_MAP_KEY = 'od2z4k94ox';                       // 예: 'abcd1234ef'
  var ADDRESS = '서울특별시 서초구 서초대로 30';
  var LABEL = '빅토리영어학원';
  var FALLBACK = { lat: 37.4859, lng: 126.9822 }; // 주소 검색이 안 될 때 쓰는 대략적 위치(이수역 부근)

  var box = document.getElementById('naver-map');
  if (!box || !NAVER_MAP_KEY) return;

  window.navermap_authFailure = function () { /* 인증 실패: 그림 지도를 그대로 둠 */ };

  var s = document.createElement('script');
  s.src = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=' + encodeURIComponent(NAVER_MAP_KEY) + '&submodules=geocoder';
  s.onload = function () {
    if (!window.naver || !naver.maps) return;
    // 링크(그림 지도)를 같은 모양의 상자로 바꾼 뒤 그 안에 지도를 그림
    var wrap = document.createElement('div');
    wrap.className = box.className;
    wrap.setAttribute('style', box.getAttribute('style'));
    wrap.style.background = '#F3ECE8';
    var holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;inset:0;';
    wrap.appendChild(holder);

    function draw(pos) {
      box.parentNode.replaceChild(wrap, box);
      var map = new naver.maps.Map(holder, { center: pos, zoom: 17, zoomControl: true, zoomControlOptions: { position: naver.maps.Position.TOP_RIGHT } });
      new naver.maps.Marker({
        position: pos, map: map,
        icon: {
          content: '<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">' +
            '<div style="background:#6E1A2B;color:#fff;font:900 14px \'Noto Sans KR\',sans-serif;padding:8px 14px;border-radius:10px;white-space:nowrap;box-shadow:0 6px 16px rgba(110,26,43,.35);">' + LABEL + '</div>' +
            '<div style="width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:10px solid #6E1A2B;"></div></div>'
        }
      });
      var link = document.createElement('a');
      link.href = box.href; link.target = '_blank'; link.rel = 'noopener';
      link.textContent = '네이버 지도에서 크게 보기';
      link.style.cssText = 'position:absolute;left:10px;bottom:10px;z-index:100;background:#03C75A;color:#fff;font-weight:700;font-size:13px;padding:8px 12px;border-radius:8px;text-decoration:none;';
      wrap.appendChild(link);
    }

    var fallback = new naver.maps.LatLng(FALLBACK.lat, FALLBACK.lng);
    if (naver.maps.Service && naver.maps.Service.geocode) {
      naver.maps.Service.geocode({ query: ADDRESS }, function (status, res) {
        var a = status === naver.maps.Service.Status.OK && res.v2 && res.v2.addresses && res.v2.addresses[0];
        draw(a ? new naver.maps.LatLng(+a.y, +a.x) : fallback);
      });
    } else {
      draw(fallback);
    }
  };
  document.body.appendChild(s);
})();
