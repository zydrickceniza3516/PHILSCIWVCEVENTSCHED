const express = require('express');
const supabase = require('../db/supabase');
const mailer = require('../services/mailer');
const { requireAdmin } = require('../middleware/auth');
const { getEventColor } = require('./events');
const router = express.Router();

// All routes below require admin session
router.use(requireAdmin);

// ---------- Users ----------

// GET /api/admin/users  -> list users (JS equivalent of UserControl.php query)
router.get('/users', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('user_id, username, email, phone_num, position, create_time')
      .order('create_time', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }
    return res.json(data || []);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/users/search?q=...
router.get('/users/search', async (req, res) => {
  try {
    const q = String(req.query.q || '');
    if (!q) {
      const { data } = await supabase
        .from('users')
        .select('user_id, username, email, phone_num, position, create_time')
        .order('create_time', { ascending: false });
      return res.json(data || []);
    }
    const like = '%' + q + '%';
    const { data, error } = await supabase
      .from('users')
      .select('user_id, username, email, phone_num, position, create_time')
      .or(`username.ilike.${like},email.ilike.${like},phone_num.ilike.${like}`)
      .order('create_time', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }
    return res.json(data || []);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/users  -> add user (JS equivalent of add_user action)
router.post('/users', async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim();
    const password = String(req.body.password || '').trim();
    const phone_num = String(req.body.phone_num || '').trim();
    const position = String(req.body.position || 'none');

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const { data: inserted, error } = await supabase
      .from('users')
      .insert({ username, email, password, phone_num, position })
      .select('user_id');

    if (error) {
      throw new Error(error.message);
    }

    if (email) {
      mailer.sendWelcomeEmail(email, username, password);
    }

    return res.status(201).json({
      success: true,
      message: 'User added successfully!',
      user_id: inserted && inserted[0] && inserted[0].user_id
    });
  } catch (err) {
    return res.status(500).json({ error: 'Error adding user: ' + err.message });
  }
});

// PUT /api/admin/users/:id  -> edit user (JS equivalent of edit_user action)
router.put('/users/:id', async (req, res) => {
  try {
    const user_id = parseInt(req.params.id, 10);
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim();
    const phone_num = String(req.body.phone_num || '').trim();
    const position = String(req.body.position || 'none');
    const password = String(req.body.password || '').trim();

    let updates = { username, email, phone_num, position };
    if (password) {
      updates.password = password;
    }

    const { error } = await supabase
      .from('users')
      .update(updates)
      .eq('user_id', user_id);

    if (error) {
      throw new Error(error.message);
    }

    return res.json({ success: true, message: 'User updated successfully!' });
  } catch (err) {
    return res.status(500).json({ error: 'Error updating user: ' + err.message });
  }
});

// DELETE /api/admin/users/:id  -> delete user (JS equivalent of deleteUserAJAX)
router.delete('/users/:id', async (req, res) => {
  try {
    const user_id = parseInt(req.params.id, 10);
    const { error } = await supabase.from('users').delete().eq('user_id', user_id);
    if (error) {
      throw new Error(error.message);
    }
    return res.json({ success: true, message: 'User deleted successfully!' });
  } catch (err) {
    return res.status(500).json({ error: 'Error deleting user: ' + err.message });
  }
});

// POST /api/admin/users/:id/verification  -> update verification status
router.post('/users/:id/verification', async (req, res) => {
  try {
    const user_id = parseInt(req.params.id, 10);
    const verification_status = String(req.body.verification_status || '');
    const { error } = await supabase
      .from('users')
      .update({ verification_status })
      .eq('user_id', user_id);
    if (error) {
      throw new Error(error.message);
    }
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------- Events ----------

// GET /api/admin/events -> all events (with venues) - reuses /api/events?admin=1
router.get('/events', async (req, res) => {
  try {
    const { data: rows, error } = await supabase
      .from('events')
      .select('event_id, event_name, event_date, event_start_time, event_end_time, status, privacy, gmail, fullname, event_venues(venue_id, venues(location))')
      .order('event_date', { ascending: false })
      .order('event_start_time', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    // Auto-update statuses (JS equivalent of updateEventStatuses in Event.php)
    const today = new Date().toISOString().slice(0, 10);
    await supabase
      .from('events')
      .update({ status: 'rejected' })
      .lt('event_date', today)
      .eq('status', 'pending');
    await supabase
      .from('events')
      .update({ status: 'completed' })
      .lt('event_date', today)
      .eq('status', 'approved');

    const listEvents = (rows || []).map((event) => {
      const venue = (event.event_venues || [])
        .map((ev) => ev.venues && ev.venues.location)
        .filter(Boolean)
        .join(', ');
      const venue_ids = (event.event_venues || [])
        .map((ev) => ev.venue_id)
        .filter((v) => v != null)
        .join(',');
      return {
        event_id: event.event_id,
        event_name: event.event_name,
        event_date: String(event.event_date).slice(0, 10),
        event_start_time: event.event_start_time,
        event_end_time: event.event_end_time,
        status: event.status,
        privacy: event.privacy,
        gmail: event.gmail,
        fullname: event.fullname,
        venue: venue || '',
        venue_ids
      };
    });

    const calendarEvents = listEvents.map((event) => {
      const startTime = event.event_start_time ? String(event.event_start_time).slice(0, 5) : '00:00';
      const endTime = event.event_end_time ? String(event.event_end_time).slice(0, 5) : startTime;
      return {
        id: event.event_id,
        title: event.event_name || ('Event #' + event.event_id),
        start: event.event_date + 'T' + startTime,
        end: event.event_date + 'T' + endTime,
        backgroundColor: getEventColor(event.status),
        borderColor: getEventColor(event.status),
        extendedProps: {
          status: event.status,
          venue: event.venue || 'Not specified',
          venue_id: event.venue_ids || '',
          event_start_time: event.event_start_time,
          event_end_time: event.event_end_time,
          privacy: event.privacy || 'public',
          gmail: event.gmail || '',
          fullname: event.fullname || ''
        }
      };
    });

    return res.json({ events: listEvents, calendarEvents });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/events/:id  -> update event (JS equivalent of update_event action)
router.put('/events/:id', async (req, res) => {
  try {
    const event_id = parseInt(req.params.id, 10);
    const eventName = String(req.body.event_name || '').trim();
    const eventDate = String(req.body.event_date || '').trim();
    const eventStartTime = String(req.body.event_start_time || '').trim();
    const eventEndTime = String(req.body.event_end_time || '').trim();
    const status = String(req.body.status || 'pending');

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

    const { error } = await supabase
      .from('events')
      .update({
        event_name: eventName,
        event_date: eventDate,
        event_start_time: eventStartTime || null,
        event_end_time: eventEndTime || null,
        status
      })
      .eq('event_id', event_id);

    if (error) {
      throw new Error(error.message);
    }

    // Replace bridge rows
    await supabase.from('event_venues').delete().eq('event_id', event_id);
    for (const vid of venueIds) {
      const parsedVid = parseInt(vid, 10) || 0;
      if (parsedVid === 0) continue;
      await supabase.from('event_venues').insert({ event_id, venue_id: parsedVid });
    }

    return res.json({ success: true, message: 'Event updated successfully!' });
  } catch (err) {
    return res.status(500).json({ error: 'Error updating event: ' + err.message });
  }
});

// DELETE /api/admin/events/:id  -> delete event (JS equivalent of delete_event action)
router.delete('/events/:id', async (req, res) => {
  try {
    const event_id = parseInt(req.params.id, 10);
    const { error } = await supabase.from('events').delete().eq('event_id', event_id);
    if (error) {
      throw new Error(error.message);
    }
    return res.json({ success: true, message: 'Event deleted successfully!' });
  } catch (err) {
    return res.status(500).json({ error: 'Error deleting event: ' + err.message });
  }
});

// ---------- Venues (Data Management) ----------

// GET /api/admin/venues
router.get('/venues', async (req, res) => {
  try {
    const { data, error } = await supabase.from('venues').select('venue_id, location').order('location', { ascending: true });
    if (error) {
      throw new Error(error.message);
    }
    return res.json(data || []);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/venues
router.post('/venues', async (req, res) => {
  try {
    const location = String(req.body.location || '').trim();
    if (!location) {
      return res.status(400).json({ error: 'Location is required.' });
    }
    const { data: inserted, error } = await supabase
      .from('venues')
      .insert({ location })
      .select('venue_id');
    if (error) {
      throw new Error(error.message);
    }
    return res.status(201).json({
      success: true,
      message: 'Venue added successfully!',
      venue_id: inserted && inserted[0] && inserted[0].venue_id
    });
  } catch (err) {
    return res.status(500).json({ error: 'Error adding venue: ' + err.message });
  }
});

// PUT /api/admin/venues/:id
router.put('/venues/:id', async (req, res) => {
  try {
    const venue_id = parseInt(req.params.id, 10);
    const location = String(req.body.location || '').trim();
    if (!location) {
      return res.status(400).json({ error: 'Location is required.' });
    }
    const { error } = await supabase.from('venues').update({ location }).eq('venue_id', venue_id);
    if (error) {
      throw new Error(error.message);
    }
    return res.json({ success: true, message: 'Venue updated successfully!' });
  } catch (err) {
    return res.status(500).json({ error: 'Error updating venue: ' + err.message });
  }
});

// DELETE /api/admin/venues/:id
router.delete('/venues/:id', async (req, res) => {
  try {
    const venue_id = parseInt(req.params.id, 10);
    const { error } = await supabase.from('venues').delete().eq('venue_id', venue_id);
    if (error) {
      throw new Error(error.message);
    }
    return res.json({ success: true, message: 'Venue deleted successfully!' });
  } catch (err) {
    return res.status(500).json({ error: 'Error deleting venue: ' + err.message });
  }
});

module.exports = router;

