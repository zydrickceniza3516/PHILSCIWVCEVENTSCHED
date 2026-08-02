const express = require('express');
const supabase = require('../db/supabase');
const { requireAdmin } = require('../middleware/auth');
const router = express.Router();

// GET /api/availability?date=YYYY-MM-DD  -> { availability: 'open'|'full' }
// JS equivalent of admin_date_availability.php + getDateAvailabilityAJAX
router.get('/', async (req, res) => {
  try {
    const date = String(req.query.date || '').slice(0, 10);
    if (!date) {
      return res.json({ availability: 'open' });
    }

    const { data, error } = await supabase
      .from('date_availability')
      .select('availability')
      .eq('availability_date', date)
      .limit(1);

    if (error) {
      throw new Error(error.message);
    }

    if (data && data.length > 0 && data[0].availability) {
      return res.json({ availability: data[0].availability });
    }
    return res.json({ availability: 'open' });
  } catch (err) {
    console.error('GET /api/availability error:', err.message);
    return res.json({ availability: 'open', error: err.message });
  }
});

// POST /api/availability  -> set date open/full
// JS equivalent of setDateAvailability
router.post('/', requireAdmin, async (req, res) => {
  try {
    let date = String(req.body.date || '').trim().slice(0, 10);
    let availability = String(req.body.availability || 'open').toLowerCase();

    if (availability !== 'open' && availability !== 'full') {
      availability = 'open';
    }
    if (!date) {
      return res.status(400).json({ error: 'Missing date' });
    }

    // Supabase upsert (replaces MySQL ON DUPLICATE KEY UPDATE)
    const { error } = await supabase
      .from('date_availability')
      .upsert(
        { availability_date: date, availability, updated_at: new Date().toISOString() },
        { onConflict: 'availability_date' }
      );

    if (error) {
      throw new Error(error.message);
    }

    return res.json({ success: true, message: 'Availability updated successfully!' });
  } catch (err) {
    console.error('POST /api/availability error:', err.message);
    return res.status(500).json({ error: 'Failed to update date_availability: ' + err.message });
  }
});

module.exports = router;

