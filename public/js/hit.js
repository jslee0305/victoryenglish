/* 방문자 통계: 이 페이지를 열었다고 서버(/api/hit)에 알려 줍니다. 개인정보는 보내지 않아요.
   주소 끝에 ?from=qr 같은 꼬리표가 있으면 유입경로로 함께 보내고, 주소창에서는 지워 줍니다. */
(function () {
  try {
    var q = new URLSearchParams(location.search);
    var tag = q.get('from') || q.get('utm_source') || '';
    if (tag && history.replaceState) {
      q.delete('from'); q.delete('utm_source'); q.delete('utm_medium'); q.delete('utm_campaign');
      var rest = q.toString();
      history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    }
    var body = JSON.stringify({ p: location.pathname, r: document.referrer || '', t: tag });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/hit', new Blob([body], { type: 'application/json' }));
    else fetch('/api/hit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, keepalive: true });
  } catch (e) {}
})();
