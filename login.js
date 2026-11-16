/* 소식 관리 로그인: GitHub 접근 키(토큰)를 확인해 이 브라우저에 저장하고 관리자 화면(admin.html)으로 보냅니다.
   키는 저장소 쓰기 권한(Contents: Read and write)이 있어야 합니다. 저장 위치·이름은 admin.js와 같습니다. */
(function () {
  var REPO = 'cutehjk/theleadon.kr';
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

  var REASON = {
    logout: ['연결을 해제했습니다. 다시 쓰려면 접근 키로 로그인해 주세요.', 'ok'],
    '401': ['저장된 접근 키가 만료되었거나 폐기되었습니다. 새 키로 로그인해 주세요.', 'err'],
    '403': ['저장된 접근 키에 쓰기 권한이 없습니다. Contents를 "Read and write"로 만든 키로 로그인해 주세요.', 'err'],
    '404': ['저장된 접근 키로 저장소를 찾지 못했습니다. cutehjk/theleadon.kr 저장소를 고른 키로 로그인해 주세요.', 'err']
  };
  var r = REASON[q.get('reason')];
  msg(r ? r[0] : '', r ? r[1] : '');

  // 이미 키가 저장되어 있으면 알려 주고, 바로 관리자 화면으로 가거나 새 키로 바꿀 수 있게 함
  if (stored() && !r) $('saved').hidden = false;
  $('go-admin').href = next;
  $('forget').addEventListener('click', function () { store(''); $('saved').hidden = true; msg('이 브라우저에 저장된 키를 지웠습니다.', 'ok'); $('token').focus(); });

  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var t = $('token').value.trim();
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(t)) { msg('github_pat_로 시작하는 접근 키를 붙여 넣어 주세요.', 'err'); $('token').focus(); return; }
    var b = $('btn-login'); b.disabled = true; msg('확인하는 중…');
    fetch('https://api.github.com/repos/' + REPO, { cache: 'no-store', headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } })
      .then(function (res) {
        if (res.status === 401) throw new Error('401');
        if (res.status === 404) throw new Error('404');
        if (!res.ok) throw new Error('net');
        return res.json();
      })
      .then(function (repo) {
        if (repo.permissions && !repo.permissions.push) throw new Error('403');
        store(t, $('remember').checked);
        $('token').value = '';
        msg('로그인했습니다. 관리자 화면으로 이동합니다…', 'ok');
        location.replace(next);
      })
      .catch(function (err) {
        b.disabled = false;
        var m = err.message;
        msg(m === '401' ? '접근 키가 올바르지 않거나 만료되었습니다. 키를 다시 확인해 주세요.'
          : m === '403' ? '이 키에는 쓰기 권한이 없습니다. Contents를 "Read and write"로 바꾼 키를 써 주세요.'
          : m === '404' ? '저장소를 찾을 수 없습니다. 키를 만들 때 cutehjk/theleadon.kr 저장소를 골랐는지 확인해 주세요.'
          : 'GitHub에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.', 'err');
      });
  });
})();
