require('dotenv').config();
const nodemailer = require('nodemailer');
const crypto = require('crypto');

// Nodemailer wrapper - JS equivalent of lib/Mailer.php
class Mailer {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || 'zydrick.ceniza@gmail.com',
        pass: process.env.SMTP_PASS || 'ssitmuateahdabri'
      }
    });

    this.fromEmail = process.env.SMTP_USER || 'zydrick.ceniza@gmail.com';
    this.fromName = process.env.SMTP_FROM_NAME || 'EventSched';
  }

  /**
   * Send an email.
   * @param {string|string[]} to
   * @param {string} subject
   * @param {string} html
   * @param {string} [text]
   */
  async send(to, subject, html, text = '') {
    try {
      const recipients = Array.isArray(to) ? to : [to];
      const info = await this.transporter.sendMail({
        from: `"${this.fromName}" <${this.fromEmail}>`,
        to: recipients.join(', '),
        subject,
        html,
        text: text || ''
      });
      return info.messageId ? true : false;
    } catch (err) {
      console.error('Mail sending error:', err.message);
      return false;
    }
  }

  /**
   * Welcome email for a new user (JS equivalent of sendWelcomeEmail).
   */
  async sendWelcomeEmail(email, username, password) {
    const subject = 'Welcome to EventSched - Your Account Details';
    const html = `
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f9f9f9; }
            .credentials { background: #fff; padding: 15px; border-radius: 5px; margin: 15px 0; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='header'><h1>Welcome to EventSched!</h1></div>
            <div class='content'>
                <p>Hello <strong>${username}</strong>,</p>
                <p>Your account has been created successfully. Here are your login credentials:</p>
                <div class='credentials'>
                    <p><strong>Username:</strong> ${username}</p>
                    <p><strong>Password:</strong> ${password}</p>
                </div>
                <p>Please login and change your password after your first login.</p>
                <p>Login URL: <a href='http://localhost:3000/'>http://localhost:3000/</a></p>
            </div>
            <div class='footer'><p>This is an automated message from EventSched. Please do not reply to this email.</p></div>
        </div>
    </body>
    </html>`;
    const text = 'Welcome to EventSched!\n\nHello ' + username + ',\n\nYour account has been created. Your login credentials are:\n\nUsername: ' + username + '\nPassword: ' + password + '\n\nPlease login at http://localhost:3000/ and change your password after your first login.';
    return this.send(email, subject, html, text);
  }

  /**
   * Event request notification to admin (JS equivalent of sendEventNotification).
   */
  async sendEventNotification(adminEmail, eventName, eventDate, eventStartTime, eventEndTime, venue = 'Not specified') {
    const subject = 'New Event Request Submitted - ' + eventName;
    const html = `
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f9f9f9; }
            .event-details { background: #fff; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #667eea; }
            .event-details p { margin: 10px 0; }
            .event-details strong { color: #667eea; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
            .status { display: inline-block; padding: 5px 10px; background: #ffc107; color: #333; border-radius: 3px; font-weight: bold; }
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='header'><h1>New Event Request</h1><p>A new event has been submitted and is pending approval</p></div>
            <div class='content'>
                <div class='event-details'>
                    <p><strong>Event Name:</strong> ${eventName}</p>
                    <p><strong>Date:</strong> ${eventDate}</p>
                    <p><strong>Time:</strong> ${eventStartTime} - ${eventEndTime}</p>
                    <p><strong>Venue:</strong> ${venue}</p>
                    <p><strong>Status:</strong> <span class='status'>Pending Approval</span></p>
                </div>
                <p>Please login to the admin dashboard to review and approve this event request.</p>
                <p>Login URL: <a href='http://localhost:3000/admin.html'>http://localhost:3000/admin.html</a></p>
            </div>
            <div class='footer'><p>This is an automated message from EventSched. Please do not reply to this email.</p></div>
        </div>
    </body>
    </html>`;
    const text = 'New Event Request Submitted\n\nEvent Name: ' + eventName + '\nDate: ' + eventDate + '\nTime: ' + eventStartTime + ' - ' + eventEndTime + '\nVenue: ' + venue + '\nStatus: Pending Approval\n\nPlease login to the admin dashboard to review this event request.';
    return this.send(adminEmail, subject, html, text);
  }

  /**
   * Generate a secure, URL-safe random token (for password reset links).
   */
  generateResetToken(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Password reset email - sends a one-time tokenized reset link to the user.
   * No password is included in the email.
   */
  async sendPasswordResetEmail(email, username, resetLink) {
    const subject = 'Reset Your EventSched Password';
    const html = `
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #e94560 0%, #0f3460 100%); color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background: #f9f9f9; }
            .btn { display: inline-block; background: linear-gradient(135deg, #e94560 0%, #0f3460 100%); color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 20px 0; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='header'><h1>Password Reset</h1></div>
            <div class='content'>
                <p>Hello <strong>${username}</strong>,</p>
                <p>We received a request to reset your password. Click the button below to choose a new password:</p>
                <p style='text-align:center;'><a class='btn' href='${resetLink}'>Reset My Password</a></p>
                <p>If the button doesn't work, copy and paste this link into your browser:</p>
                <p style='word-break: break-all; font-size: 13px; color: #444;'>${resetLink}</p>
                <p><small>This link is valid for 1 hour and can only be used once.</small></p>
            </div>
            <div class='footer'><p>If you did not request this, you can safely ignore this email.</p></div>
        </div>
    </body>
    </html>`;
    const text = 'Reset Your EventSched Password\n\nHello ' + username + ',\n\nWe received a request to reset your password. Open the link below to choose a new password:\n\n' + resetLink + '\n\nThis link is valid for 1 hour and can only be used once.\n\nIf you did not request this, you can safely ignore this email.';
    return this.send(email, subject, html, text);
  }
}

module.exports = new Mailer();

