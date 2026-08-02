const express = require('express');
const supabase = require('../db/supabase');
const mailer = require('../services/mailer');
const { requireLogin } = require('../middleware/auth');
const router = express.Router();

// JS equivalent of getEventColor() from the PHP views
function getEventColor(status) {
  const colors = {
    approved: '#28a745',
    pending: '#ffc107',
    rejected: '#dc3545',
    completed: '#17a2b8',
    cancelled: '#6c757d'
  };
  return colors[String(status || '').toLowerCase()] || '#0073b7';
}

// Compose a venue string for each event (replaces MySQL GROUP_CONCAT).
// `events` may already have `venues` array (from select with embedded relations).
function composeVenueString(event) {
  if (Array.isArray(event.venues)) {
    return event.venues.map((v) => v.location).filter(Boolean).join(', ');
  }
  return '';
}

// GET /api/events  -> public calendar events (approved/pending/rejected/cancelled/completed, public privacy)
// Also used by admin to get all events (admin passes ?admin=1)
router.get('/', async (req, res) => {
  try {
    const isAdmin = req.query.admin === '1' && req.session && req.session.user && req.session.user.position === 'admin';

    let query = supabase
      .from('events')
      .select('event_id, event_name, event_date, event_start_time, event_end_time, status, privacy, gmail, fullname, event_venues(venue_id, venues(location))');

    if (!isAdmin) {
      query = query
        .in('status', ['approved', 'pending', 'rejected', 'cancelled', 'completed'])
        .or('privacy.eq.public,privacy.is.null');
    }

    query = query.order('event_date', { ascending: true }).order('event_start_time', { ascending: true });

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    const rows = Array.isArray(data) ? data : [];

    const calendarEvents = rows.map((event) => {
      const startTime = event.event_start_time ? String(event.event_start_time).slice(0, 5) : '00:00';
      const endTime = event.event_end_time ? String(event.event_end_time).slice(0, 5) : startTime;

      // Normalize nested venue data from the join
      let venueStr = '';
      if (Array.isArray(event.event_venues)) {
        venueStr = event.event_venues
          .map((ev) => ev.venues && ev.venues.location)
          .filter(Boolean)
          .join(', ');
      }

      return {
        id: event.event_id,
        title: event.event_name || ('Event #' + event.event_id),
        start: String(event.event_date).slice(0, 10) + 'T' + startTime,
        end: String(event.event_date).slice(0, 10) + 'T' + endTime,
        backgroundColor: getEventColor(event.status),
        borderColor: getEventColor(event.status),
        extendedProps: {
          status: event.status,
          venue: venueStr || 'Not specified',
          venue_id: null,
          event_start_time: event.event_start_time,
          event_end_time: event.event_end_time,
          privacy: event.privacy || 'public',
          gmail: event.gmail || '',
          fullname: event.fullname || ''
        }
      };
    });

    return res.json(calendarEvents);
  } catch (err) {
    console.error('GET /api/events error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/events/venues  -> public venue list for the user event request form
router.get('/venues', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('venues')
      .select('venue_id, location')
      .order('location', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }
    return res.json(data || []);
  } catch (err) {
    console.error('GET /api/events/venues error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/events  -> submit event request (user form) OR add event (admin)
// JS equivalent of view/user/form.php + view/admin/Event.php add_event handling
router.post('/', requireLogin, async (req, res) => {
  try {
    const eventName = String(req.body.event_name || '').trim();
    const eventDate = String(req.body.event_date || '').trim();
    const eventStartTime = String(req.body.event_start_time || '').trim();
    const eventEndTime = String(req.body.event_end_time || '').trim();
    const status = String(req.body.status || 'pending');
    const privacy = req.body.privacy === 'private' ? 'private' : 'public';
    const fullname = String(req.body.fullname || '').trim();

    // venue can be a comma-separated list of ids, or '0' for "No venue"
    const venueRaw = req.body.venue;
    let venueIds = [];
    if (typeof venueRaw === 'string' && venueRaw.trim() !== '') {
      venueIds = venueRaw.split(',').map((v) => v.trim()).filter((v) => v !== '');
    }
    if (venueIds.length === 0) {
      venueIds = ['0'];
    }

    if (!eventName || !eventDate || !eventStartTime) {
      return res.status(400).json({ error: 'Please fill in all required fields' });
    }

    // Capture submitter email
    const submitterId = req.session.user.user_id;
    const { data: userRows, error: userError } = await supabase
      .from('users')
      .select('email')
      .eq('user_id', submitterId)
      .limit(1);

    if (userError) {
      throw new Error(userError.message);
    }
    const gmail = (userRows && userRows[0] && userRows[0].email) || '';

    const isAdminUser = req.session.user.position === 'admin';

    // Admin's own "Add Event" form uses admin-selected status; user requests are always 'pending'
    const effectiveStatus = isAdminUser && req.body.from_admin ? status : 'pending';
    const effectivePrivacy = isAdminUser && req.body.from_admin ? privacy : privacy;

    const { data: inserted, error: insertError } = await supabase
      .from('events')
      .insert({
        event_name: eventName,
        event_date: eventDate,
        event_start_time: eventStartTime || null,
        event_end_time: eventEndTime || null,
        status: effectiveStatus,
        fullname,
        privacy: effectivePrivacy,
        gmail
      })
      .select('event_id');

    if (insertError) {
      throw new Error(insertError.message);
    }

    const eventId = inserted && inserted[0] && inserted[0].event_id;

    // Insert venue bridge rows
    for (const vid of venueIds) {
      const parsedVid = parseInt(vid, 10) || 0;
      if (parsedVid === 0) continue; // '0' = "No venue", skip
      const { error: bridgeError } = await supabase
        .from('event_venues')
        .insert({ event_id: eventId, venue_id: parsedVid });
      if (bridgeError) {
        console.error('Error inserting venue bridge:', bridgeError.message);
      }
    }

    // Send admin notification email (non-blocking, log errors)
    sendAdminNotification(eventName, eventDate, eventStartTime, eventEndTime, venueIds);

    return res.status(201).json({
      success: true,
      message: 'Event request submitted successfully! Your event is now pending approval.',
      event_id: eventId
    });
  } catch (err) {
    console.error('POST /api/events error:', err.message);
    return res.status(500).json({ error: 'Error submitting event request: ' + err.message });
  }
});

async function sendAdminNotification(eventName, eventDate, eventStartTime, eventEndTime, venueIds) {
  try {
    const { data: adminRows } = await supabase
      .from('users')
      .select('email')
      .eq('position', 'admin')
      .limit(1);

    const adminEmail = (adminRows && adminRows[0] && adminRows[0].email) || process.env.SMTP_USER || 'zydrick.ceniza@gmail.com';

    let venueName = 'Not specified';
    if (venueIds.length === 1 && String(venueIds[0]) === '0') {
      venueName = 'No venue';
    } else if (venueIds.length > 0) {
      const parsed = venueIds.map((id) => parseInt(id, 10) || 0).filter((id) => id > 0);
      if (parsed.length > 0) {
        const { data: venueRows } = await supabase
          .from('venues')
          .select('location')
          .in('venue_id', parsed);
        venueName = (venueRows || []).map((r) => r.location).join(', ') || 'Not specified';
      }
    }

    await mailer.sendEventNotification(adminEmail, eventName, eventDate, eventStartTime, eventEndTime, venueName);
  } catch (err) {
    console.error('Failed to send admin notification:', err.message);
  }
}

module.exports = router;
module.exports.getEventColor = getEventColor;

