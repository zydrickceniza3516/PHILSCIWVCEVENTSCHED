// JS equivalent of index.php login handling
document.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('loginForm');
  const errorBox = document.getElementById('error');

  // ----- Forgot password modal -----
  const forgotModal = document.getElementById('forgotModal');
  const forgotLink = document.getElementById('forgotPasswordLink');
  const forgotClose = document.getElementById('forgotModalClose');
  const forgotForm = document.getElementById('forgotPasswordForm');
  const forgotMessage = document.getElementById('forgotMessage');

  function openForgotModal() {
    if (!forgotModal) return;
    forgotModal.style.display = 'flex';
    if (forgotMessage) forgotMessage.style.display = 'none';
    const emailInput = document.getElementById('forgotEmail');
    if (emailInput) emailInput.focus();
  }

  function closeForgotModal() {
    if (forgotModal) forgotModal.style.display = 'none';
  }

  if (forgotLink) forgotLink.addEventListener('click', function (e) {
    e.preventDefault();
    openForgotModal();
  });

  if (forgotClose) forgotClose.addEventListener('click', closeForgotModal);

  window.addEventListener('click', function (e) {
    if (e.target === forgotModal) closeForgotModal();
  });

  if (forgotForm) {
    forgotForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (forgotMessage) forgotMessage.style.display = 'none';

      const email = document.getElementById('forgotEmail').value.trim();

      fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email })
      })
        .then(function (res) {
          return res.json().then(function (data) {
            if (!res.ok) {
              const err = new Error(data.error || 'Unable to reset password.');
              err.message = data.error || 'Unable to reset password.';
              throw err;
            }
            return data;
          });
        })
        .then(function (data) {
          if (forgotMessage) {
            forgotMessage.textContent = data.message || 'If that email exists, a password reset link has been sent to it.';
            forgotMessage.classList.add('success');
            forgotMessage.classList.remove('error');
            forgotMessage.style.display = 'block';
          }
          forgotForm.reset();
        })
        .catch(function (err) {
          if (forgotMessage) {
            forgotMessage.textContent = err.message || 'Unable to reset password.';
            forgotMessage.classList.remove('success');
            forgotMessage.classList.add('error');
            forgotMessage.style.display = 'block';
          }
        });
    });
  }

  // If already logged in, redirect to the right dashboard
  fetch('/api/auth/me', { credentials: 'include' })
    .then(function (res) {
      if (res.ok) return res.json();
      throw new Error('not logged in');
    })
    .then(function (data) {
      if (data.user) {
        window.location.href = data.user.position === 'admin' ? '/admin.html' : '/dashboard.html';
      }
    })
    .catch(function () { /* not logged in - show login */ });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errorBox.style.display = 'none';

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username: username, password: password })
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) {
            const err = new Error(data.error || 'Invalid username or password.');
            err.message = data.error || 'Invalid username or password.';
            throw err;
          }
          return data;
        });
      })
      .then(function (data) {
        if (data.success && data.redirectTo) {
          window.location.href = data.redirectTo;
        }
      })
      .catch(function (err) {
        errorBox.textContent = err.message || 'Invalid username or password.';
        errorBox.style.display = 'block';
      });
  });
});

