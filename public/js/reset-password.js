// reset-password.js - handles the tokenized password reset page.
document.addEventListener('DOMContentLoaded', function () {
  // Read the token from the URL (?token=...)
  var params = new URLSearchParams(window.location.search);
  var token = params.get('token') || '';

  var form = document.getElementById('resetPasswordForm');
  var messageBox = document.getElementById('message');

  function showMessage(msg, isSuccess) {
    if (!messageBox) return;
    messageBox.textContent = msg;
    messageBox.classList.toggle('success', !!isSuccess);
    messageBox.classList.toggle('error', !isSuccess);
    messageBox.style.display = 'block';
  }

  // If there's no token in the URL, show an error and disable the form.
  if (!token) {
    showMessage('Invalid or missing reset link. Please request a new one.', false);
    if (form) {
      form.querySelectorAll('input, button').forEach(function (el) { el.disabled = true; });
    }
  }

  if (!form) return;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!token) return;

    var password = document.getElementById('password').value;
    var confirmPassword = document.getElementById('confirmPassword').value;

    if (password.length < 6) {
      showMessage('Password must be at least 6 characters.', false);
      return;
    }
    if (password !== confirmPassword) {
      showMessage('Passwords do not match.', false);
      return;
    }

    // Disable the button while submitting.
    var submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        token: token,
        password: password,
        confirm_password: confirmPassword
      })
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) {
            var err = new Error(data.error || 'Unable to reset your password.');
            err.message = data.error || 'Unable to reset your password.';
            throw err;
          }
          return data;
        });
      })
      .then(function (data) {
        showMessage(data.message || 'Your password has been reset successfully. You can now log in.', true);
        form.reset();
        // After a successful reset, send the user to the login page.
        setTimeout(function () {
          window.location.href = '/';
        }, 2500);
      })
      .catch(function (err) {
        showMessage(err.message || 'Unable to reset your password.', false);
        if (submitBtn) submitBtn.disabled = false;
      });
  });
});

