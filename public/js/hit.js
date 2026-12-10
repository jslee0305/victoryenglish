/* 방문자 통계: 이 페이지를 열었다고 서버(/api/hit)에 알려 줍니다. 개인정보는 보내지 않아요. */
(function () {
  try {
    var ref = document.referrer || '';
    var body = JSON.stringify({ p: location.pathname, r: ref });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/hit', new Blob([body], { type: 'application/json' }));
    else fetch('/api/hit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, keepalive: true });
  } catch (e) {}
})();
