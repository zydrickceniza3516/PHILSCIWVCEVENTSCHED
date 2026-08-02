# TODO - Tokenized Password Reset Link Flow

- [x] Plan approved
- [ ] 1. supabase-schema.sql: add `reset_token` + `reset_expires` columns (CREATE + ALTER)
- [ ] 2. services/mailer.js: replace `sendPasswordResetEmail` to email a reset link (no plaintext password)
- [ ] 3. routes/auth.js: rewrite `POST /forgot-password` (store token hash + expiry, email link) and add `POST /reset-password` (validate token/expiry, update password)
- [ ] 4. public/index.html: update modal text to "send a reset link"
- [ ] 5. public/js/login.js: update success message text
- [ ] 6. New public/reset-password.html: New Password + Confirm Password page (reads `?token=`)
- [ ] 7. New public/js/reset-password.js: reads token, submits to /api/auth/reset-password
- [ ] 8. public/css/index.css: minor additions for reset page (if needed)
- [ ] 9. Apply ALTER TABLE in Supabase SQL Editor (user action)
- [ ] 10. Restart server and test the full flow

