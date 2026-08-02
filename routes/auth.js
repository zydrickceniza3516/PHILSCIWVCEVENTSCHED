const express = require('express');
const crypto = require('crypto');
const supabase = require('../db/supabase');
const mailer = require('../services/mailer');
const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '').trim();

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required!' });
    }

    const { data: users, error } = await supabase
      .from('users')
      .select('user_id, username, email, phone_num, position, password')
      .eq('username', username)
      .limit(1);

    if (error) {
      throw new Error(error.message);
    }

    const user = users && users[0];
    if (user && password === user.password) {
      // Store user in session (JS equivalent of $_SESSION)
      req.session.user = {
        user_id: user.user_id,
        username: user.username,
        email: user.email || '',
        phone_num: user.phone_num || '',
        position: user.position
      };

      const redirectTo = user.position === 'admin' ? '/admin.html' : '/dashboard.html';
      return res.json({
        success: true,
        user: req.session.user,
        redirectTo
      });
    }

    return res.status(401).json({ error: 'Invalid username or password.' });
  } catch (err) {
    console.error('Login error:', err.message);
    return res.status(500).json({ error: 'Server error during login.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  req.session = null;
  res.clearCookie('session');
  res.json({ success: true });
});

// GET /api/auth/me
router.get('/me', (req, res) => {
  if (req.session && req.session.user) {
    return res.json({ user: req.session.user });
  }
  return res.status(401).json({ error: 'Not authenticated' });
});

// POST /api/auth/forgot-password
// Generates a secure reset token, stores its hash + 1h expiry on the user,
// and emails a one-time tokenized reset link. No password is emailed.
// Always returns the same generic response to avoid leaking which emails are registered.
router.post('/forgot-password', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const genericMsg = 'If that email exists, a password reset link has been sent to it.';

  if (!email) {
    return res.status(400).json({ error: 'Email is required.' });
  }

  try {
    const { data: users, error } = await supabase
      .from('users')
      .select('user_id, username, email')
      .eq('email', email)
      .limit(1);

    if (error) {
      throw new Error(error.message);
    }

    const user = users && users[0];

    // Always respond the same whether or not the user exists.
    if (!user) {
      return res.json({ success: true, message: genericMsg });
    }

    // Create a raw token and store only its SHA-256 hash + expiry.
    const rawToken = mailer.generateResetToken(32);
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    const { error: updateError } = await supabase
      .from('users')
      .update({ reset_token: tokenHash, reset_expires: expiresAt })
      .eq('user_id', user.user_id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    // Build the reset link (relative to this server, so it works locally & on Vercel).
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const resetLink = `${baseUrl}/reset-password.html?token=${rawToken}`;

    // Email the reset link (non-blocking; log if it fails).
    try {
      const sent = await mailer.sendPasswordResetEmail(user.email, user.username, resetLink);
      if (!sent) {
        console.error('Password reset link email not sent for user:', user.username);
      }
    } catch (mailErr) {
      console.error('Password reset mail error:', mailErr.message);
    }

    return res.json({ success: true, message: genericMsg });
  } catch (err) {
    console.error('Forgot password error:', err.message);
    return res.status(500).json({ error: 'Server error while processing password reset.' });
  }
});

// POST /api/auth/reset-password
// Validates the one-time reset token (hash + expiry), updates the password,
// and clears the token so it can only be used once.
router.post('/reset-password', async (req, res) => {
  const token = String(req.body.token || '').trim();
  const password = String(req.body.password || '');
  const confirmPassword = String(req.body.confirm_password || '');

  if (!token) {
    return res.status(400).json({ error: 'Reset token is required.' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const now = new Date().toISOString();

    const { data: users, error } = await supabase
      .from('users')
      .select('user_id, username, reset_token, reset_expires')
      .eq('reset_token', tokenHash)
      .limit(1);

    if (error) {
      throw new Error(error.message);
    }

    const user = users && users[0];
    if (!user) {
      return res.status(400).json({ error: 'Invalid or already-used reset link.' });
    }

    if (!user.reset_expires || new Date(user.reset_expires).getTime() < Date.now()) {
      // Clear the expired token so the link can't be reused.
      await supabase.from('users').update({ reset_token: null, reset_expires: null }).eq('user_id', user.user_id);
      return res.status(400).json({ error: 'This reset link has expired. Please request a new one.' });
    }

    const { error: updateError } = await supabase
      .from('users')
      .update({ password, reset_token: null, reset_expires: null })
      .eq('user_id', user.user_id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    return res.json({ success: true, message: 'Your password has been reset successfully. You can now log in.' });
  } catch (err) {
    console.error('Reset password error:', err.message);
    return res.status(500).json({ error: 'Server error while resetting your password.' });
  }
});

module.exports = router;

