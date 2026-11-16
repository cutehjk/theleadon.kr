/* 소식 관리 로그인: 아이디·비밀번호를 로그인 서버(Cloudflare Worker, admin-config.js의 TLO_ADMIN_API)에 확인하고,
   받은 로그인 표시(12시간)를 이 브라우저에 저장한 뒤 관리자 화면(admin.html)으로 보냅니다.
   비밀번호는 저장하지 않습니다. 저장 이름은 admin.js·news.js와 같습니다(tlo-admin-token). */
(function () {
  var API = window.TLO_ADMIN_API || '';
  var KEY = 'tlo-admin-token';
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search);
  // 로그인 뒤 돌아갈 곳: 관리자 화면 안의 주소만 (다른 사이트로 보내지 않음)
  var next = /^admin\.html(\?[^#]*)?$/.test(q.get('next') || '') ? q.get('next') : 'admin.html';

  function msg(text, kind) { var m = $('msg'); m.hidden = !text; m.textContent = text || ''; m.className = 'adm-msg' + (kind ? ' ' + kind : ''); }
  function store(t, remember) {
    try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); if (t) (remember ? localStorage : sessionStorage).setItem(KEY, t); } catch (e) {}
  }
  function stored() { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function call(path, body) {
    return fetch(API + path, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'server' }; }).then(function (j) { j.status = r.status; return j; }); });
  }

  var REASON = {
    logout: ['로그아웃했습니다.', 'ok'],
    expired: ['로그인 시간이 끝났습니다. 다시 로그인해 주세요.', 'err'],
    '401': ['로그인 시간이 끝났거나 계정이 바뀌었습니다. 다시 로그인해 주세요.', 'err'],
    '403': ['저장 권한에 문제가 있습니다. 대표 관리자에게 알려 주세요.', 'err'],
    '404': ['저장소를 찾지 못했습니다. 대표 관리자에게 알려 주세요.', 'err']
  };
  var r = REASON[q.get('reason')];
  msg(r ? r[0] : '', r ? r[1] : '');
  if (!API) { msg('로그인 서버 주소가 아직 설정되지 않았습니다. (admin-config.js)', 'err'); $('btn-login').disabled = true; return; }

  // 이미 로그인되어 있으면 알려 줌
  if (stored() && !r) $('saved').hidden = false;
  $('go-admin').href = next;
  $('forget').addEventListener('click', function () { store(''); $('saved').hidden = true; msg('로그아웃했습니다.', 'ok'); $('uid').focus(); });

  // 계정이 하나도 없으면 첫 대표 관리자 만들기
  call('/status').then(function (j) { if (j.ok && !j.ready) { $('login').hidden = true; $('setup').hidden = false; } }).catch(function () {});

  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var id = $('uid').value.trim().toLowerCase(), pw = $('upw').value;
    if (!id || !pw) return;
    var b = $('btn-login'); b.disabled = true; msg('확인하는 중…');
    call('/login', { id: id, pw: pw }).then(function (j) {
      b.disabled = false;
      if (!j.ok) {
        $('upw').value = ''; $('upw').focus();
        return msg(j.error === 'locked' ? '비밀번호를 여러 번 틀려 ' + (j.minutes || 15) + '분 동안 로그인할 수 없습니다. 잠시 뒤 다시 시도해 주세요.'
          : j.error === 'wrong' ? '아이디 또는 비밀번호가 맞지 않습니다.' : '로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.', 'err');
      }
      store(j.token, $('remember').checked);
      $('upw').value = '';
      msg(j.name + '님, 로그인했습니다. 관리자 화면으로 이동합니다…', 'ok');
      location.replace(next);
    }).catch(function () { b.disabled = false; msg('로그인 서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.', 'err'); });
  });

  $('setup-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if ($('s-pw').value !== $('s-pw2').value) return msg('비밀번호 확인이 맞지 않습니다.', 'err');
    var b = $('btn-setup'); b.disabled = true;
    call('/setup', { code: $('s-code').value, id: $('s-id').value.trim().toLowerCase(), name: $('s-name').value.trim(), pw: $('s-pw').value }).then(function (j) {
      b.disabled = false;
      if (!j.ok) return msg(j.error === 'bad_code' ? '확인 코드가 맞지 않습니다.' : j.error === 'bad_id' ? '아이디는 영문 소문자·숫자·점·밑줄·빼기로 3~30자로 정해 주세요.'
        : j.error === 'weak_pw' ? j.message : j.error === 'already_setup' ? '이미 관리자 계정이 있습니다. 로그인해 주세요.' : '만들지 못했습니다.', 'err');
      $('setup').hidden = true; $('login').hidden = false; $('uid').value = $('s-id').value.trim().toLowerCase(); $('upw').focus();
      $('setup-form').reset();
      msg('대표 관리자 계정을 만들었습니다. 이제 로그인해 주세요.', 'ok');
    }).catch(function () { b.disabled = false; msg('로그인 서버에 연결하지 못했습니다.', 'err'); });
  });
})();
