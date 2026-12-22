/* Tách từ index.html (CSP không cho script viết thẳng trong trang). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var api = window.electronAPI && window.electronAPI.bandComm && window.electronAPI.bandComm.operatorAuth;
  var modal = $('bandGateModal');
  if (!api || !modal) { window.__bandGateCheck = function (onPass) { if (onPass) onPass(); }; return; }

  var pendingOnPass = null;

  function setStatus(id, text, kind) {
    var el = $(id);
    if (!el) return;
    el.textContent = text || '';
    el.className = 'opgate-status' + (kind ? ' ' + kind : '');
  }
  function showResetStep() {
    $('opgateLoginStep').classList.add('opgate-hidden');
    $('opgateResetStep').classList.remove('opgate-hidden');
    $('opgateResetCode').value = ''; $('opgateResetPassword').value = '';
    $('opgateResetCode').focus();
  }
  function resetSteps() {
    $('opgateResetStep').classList.add('opgate-hidden');
    setStatus('opgateResetStatus', '');
    $('opgateNewPasswordStep').classList.add('opgate-hidden');
    $('opgateLoginStep').classList.remove('opgate-hidden');
    setStatus('opgateLoginStatus', ''); setStatus('opgateNewPasswordStatus', '');
  }
  function openModal() { modal.classList.add('open'); resetSteps(); }
  function closeModal() { modal.classList.remove('open'); pendingOnPass = null; }

  $('opgateClose').addEventListener('click', closeModal);
  $('opgateBackdrop').addEventListener('click', closeModal);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
  });

  // "Chưa có tài khoản?" — mở website đăng ký tài khoản
  var REGISTER_URL = 'https://worship-official.link/#get-account';
  var regBtn = $('opgateRegisterBtn');
  if (regBtn) {
    regBtn.addEventListener('click', function () {
      if (window.electronAPI && window.electronAPI.openExternal) {
        window.electronAPI.openExternal(REGISTER_URL);
      } else {
        window.open(REGISTER_URL, '_blank');
      }
    });
  }

  function finishSuccess() {
    closeModal();
    var cb = pendingOnPass; pendingOnPass = null;
    if (cb) cb();
  }

  function doLogin() {
    var email = $('opgateLoginEmail').value.trim();
    var password = $('opgateLoginPassword').value;
    if (!email || !password) { setStatus('opgateLoginStatus', 'Nhập email và mật khẩu.', 'err'); return; }
    var btn = $('opgateLoginBtn');
    btn.disabled = true; setStatus('opgateLoginStatus', '');
    api.login({ email: email, password: password }).then(function (r) {
      btn.disabled = false;
      if (r && r.error) { setStatus('opgateLoginStatus', r.error, 'err'); return; }
      if (r && r.needsNewPassword) {
        $('opgateLoginStep').classList.add('opgate-hidden');
        $('opgateNewPasswordStep').classList.remove('opgate-hidden');
        $('opgateNewPassword').focus();
        return;
      }
      finishSuccess();
    }).catch(function () {
      btn.disabled = false;
      setStatus('opgateLoginStatus', 'Không kết nối được máy chủ đăng nhập.', 'err');
    });
  }
  $('opgateLoginBtn').addEventListener('click', doLogin);
  $('opgateLoginPassword').addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });

  // "Quên mật khẩu?" — cùng nguyên tắc không lộ email tồn tại hay không
  // như opgateReqBtn ở trên (xem /forgot-password).
  $('opgateForgotBtn').addEventListener('click', function () {
    var email = $('opgateLoginEmail').value.trim();
    if (!email) { setStatus('opgateLoginStatus', 'Nhập email trước đã.', 'err'); return; }
    var btn = $('opgateForgotBtn');
    btn.disabled = true; setStatus('opgateLoginStatus', '');
    api.forgotPassword({ email: email }).then(function (r) {
      btn.disabled = false;
      if (r && r.error) { setStatus('opgateLoginStatus', r.error, 'err'); return; }
      if (r && r.codeSent) { showResetStep(); setStatus('opgateResetStatus', 'Mã đã được gửi tới email (kiểm tra cả Spam), hiệu lực 15 phút.', 'ok'); return; }
      setStatus('opgateLoginStatus', 'Nếu email có tài khoản, mật khẩu tạm mới đã được gửi tới hộp thư (kiểm tra cả Spam).', 'ok');
    }).catch(function () {
      btn.disabled = false;
      setStatus('opgateLoginStatus', 'Không kết nối được, thử lại sau.', 'err');
    });
  });

  $('opgateHaveCodeBtn').addEventListener('click', function () {
    if (!$('opgateLoginEmail').value.trim()) { setStatus('opgateLoginStatus', 'Nhập email trước đã.', 'err'); return; }
    setStatus('opgateLoginStatus', '');
    showResetStep();
  });
  $('opgateResetBackBtn').addEventListener('click', resetSteps);
  function doReset() {
    var email = $('opgateLoginEmail').value.trim();
    var newPassword = $('opgateResetPassword').value;
    var btn = $('opgateResetBtn');
    btn.disabled = true; setStatus('opgateResetStatus', '');
    api.resetPassword({ email: email, code: $('opgateResetCode').value, newPassword: newPassword }).then(function (r) {
      btn.disabled = false;
      if (r && r.error) { setStatus('opgateResetStatus', r.error, 'err'); return; }
      resetSteps();
      $('opgateLoginPassword').value = newPassword;
      doLogin();
    }).catch(function () {
      btn.disabled = false;
      setStatus('opgateResetStatus', 'Không kết nối được máy chủ đăng nhập.', 'err');
    });
  }
  $('opgateResetBtn').addEventListener('click', doReset);
  $('opgateResetPassword').addEventListener('keydown', function (e) { if (e.key === 'Enter') doReset(); });

  function doNewPassword() {
    var newPassword = $('opgateNewPassword').value;
    var btn = $('opgateNewPasswordBtn');
    btn.disabled = true; setStatus('opgateNewPasswordStatus', '');
    api.setNewPassword({ newPassword: newPassword }).then(function (r) {
      btn.disabled = false;
      if (r && r.error) { setStatus('opgateNewPasswordStatus', r.error, 'err'); return; }
      finishSuccess();
    }).catch(function () {
      btn.disabled = false;
      setStatus('opgateNewPasswordStatus', 'Không kết nối được máy chủ đăng nhập.', 'err');
    });
  }
  $('opgateNewPasswordBtn').addEventListener('click', doNewPassword);
  $('opgateNewPassword').addEventListener('keydown', function (e) { if (e.key === 'Enter') doNewPassword(); });

  window.__bandGateCheck = function (onPass) {
    api.getStatus().then(function (st) {
      if (!st || !st.required || st.loggedIn) { onPass(); return; }
      pendingOnPass = onPass;
      openModal();
    }).catch(function () { onPass(); }); // fail-open: gate thật (server có chạy hay không) nằm ở main.js
  };
})();
