// JS equivalent of view/user/EventCalendar.php + view/user/form.php
let eventsData = [];
let venuesList = [];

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

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = String(str == null ? '' : str);
  return div.innerHTML;
}

function showMessage(el, message, type) {
  el.innerHTML = '<div class="message ' + (type || 'success') + '">' + escapeHtml(message) + '</div>';
}

function showView(viewName) {
  document.querySelectorAll('.view-container').forEach(function (el) {
    el.classList.remove('active');
  });
  document.querySelectorAll('.view-btn').forEach(function (btn) {
    btn.classList.remove('active');
  });
  document.getElementById(viewName + '-view').classList.add('active');
}

// ---------- Fetch public events ----------
function fetchEvents() {
  return fetch('/api/events', { credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      eventsData = Array.isArray(data) ? data : [];
      renderCalendar();
      renderListView();
    })
    .catch(function (err) {
      console.error('Failed to fetch events:', err);
    });
}

function renderListView() {
  const container = document.getElementById('eventsListBody');
  if (!container) return;

  if (eventsData.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No upcoming events found.</p></div>';
    return;
  }

  let html = '<table class="event-table"><thead><tr>' +
    '<th>Event Name</th><th>Date</th><th>Time</th><th>Venue</th><th>Status</th>' +
    '</tr></thead><tbody>';

  eventsData.forEach(function (event) {
    const startDate = String(event.start || '').split('T')[0];
    const startTime = event.extendedProps.event_start_time ? String(event.extendedProps.event_start_time).slice(0, 5) : '-';
    const endTime = event.extendedProps.event_end_time ? String(event.extendedProps.event_end_time).slice(0, 5) : '';
    const timeRange = startTime + (endTime ? ' - ' + endTime : '');
    const status = event.extendedProps.status || '';
    const statusColor = getEventColor(status);

    html += '<tr onclick="showEventDetailsById(' + event.id + ')" style="cursor: pointer;">';
    html += '<td>' + escapeHtml(event.title) + '</td>';
    html += '<td>' + escapeHtml(startDate) + '</td>';
    html += '<td>' + escapeHtml(timeRange) + '</td>';
    html += '<td>' + escapeHtml(event.extendedProps.venue || 'Not specified') + '</td>';
    html += '<td><span style="display:inline-block; padding:4px 12px; border-radius:20px; font-size:12px; font-weight:500; background-color:' +
      statusColor + '; color:#fff;">' + escapeHtml(ucfirst(status)) + '</span></td>';
    html += '</tr>';
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

function ucfirst(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

let calendar = null;

function renderCalendar() {
  const calendarEl = document.getElementById('calendar');
  if (!calendarEl) return;

  if (calendar) {
    calendar.destroy();
    calendar = null;
  }

  calendar = new FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay'
    },
    events: eventsData,
    eventClick: function (info) {
      showEventModal(info.event);
    },
    dayCellDidMount: function (info) {
      try {
        const dateStr = info.date ? info.date.toISOString().slice(0, 10) : (info.dateStr || '');
        if (!dateStr) return;

        fetch('/api/availability?date=' + encodeURIComponent(dateStr), { credentials: 'include' })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            const avail = data && data.availability ? String(data.availability).toLowerCase() : 'open';
            if (avail === 'full') {
              info.el.style.backgroundColor = '#e9e9e9';
              info.el.style.color = '#999';
            }
          })
          .catch(function () { /* ignore */ });
      } catch (e) { /* ignore */ }
    },
    height: 'auto',
    slotMinTime: '06:00:00',
    slotMaxTime: '23:00:00',
    allDaySlot: true,
    slotDuration: '00:30:00',
    eventTimeFormat: { hour: '2-digit', minute: '2-digit', meridiem: 'short' }
  });

  calendar.render();
}

function showEventModal(event) {
  const startTime = event.extendedProps.event_start_time || '';
  const endTime = event.extendedProps.event_end_time || '';
  let timeRange = startTime;
  if (endTime) timeRange += ' - ' + endTime;

  let details = '<p><strong>Event:</strong> ' + escapeHtml(event.title) + '</p>';
  details += '<p><strong>Date:</strong> ' + escapeHtml(String(event.startStr || '').split('T')[0]) + '</p>';
  details += '<p><strong>Time:</strong> ' + escapeHtml(timeRange) + '</p>';
  details += '<p><strong>Status:</strong> ' + escapeHtml(event.extendedProps.status || '') + '</p>';
  details += '<p><strong>Venue:</strong> ' + escapeHtml(event.extendedProps.venue || '') + '</p>';

  document.getElementById('eventDetails').innerHTML = details;
  document.getElementById('eventModal').classList.add('active');
}

function showEventDetailsById(eventId) {
  const event = eventsData.find(function (e) { return String(e.id) === String(eventId); });
  if (event) {
    showEventModal(event);
  }
}

function closeModal() {
  document.getElementById('eventModal').classList.remove('active');
}

// ---------- Venue loading ----------
function fetchVenues() {
  return fetch('/api/events/venues', { credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      venuesList = Array.isArray(data) ? data : [];
      renderVenueChoices();
    })
    .catch(function () {
      venuesList = [];
      renderVenueChoices();
    });
}

function renderVenueChoices() {
  const container = document.getElementById('venueChoices');
  if (!container) return;

  let html = '<small style="color:#666; margin-top:-6px; display:block; text-align:center;">Check one venue (saved to database).</small>';
  html += '<label class="venue-checkbox">' +
    '<input type="checkbox" class="venue-choice-checkbox" data-venue-id="" checked>' +
    '<span>No venue</span></label>';

  venuesList.forEach(function (venue) {
    html += '<label class="venue-checkbox">' +
      '<input type="checkbox" class="venue-choice-checkbox" data-venue-id="' + venue.venue_id + '">' +
      '<span>' + escapeHtml(venue.location) + '</span></label>';
  });

  container.innerHTML = html;

  // Single-venue selection logic (JS equivalent of the venue checkbox UI)
  const hidden = document.getElementById('eventVenue');
  hidden.value = '0';

  container.querySelectorAll('.venue-choice-checkbox').forEach(function (cb) {
    cb.addEventListener('change', function () {
      const isNoVenue = cb.getAttribute('data-venue-id') === '';
      if (isNoVenue) {
        container.querySelectorAll('.venue-choice-checkbox').forEach(function (other) {
          if (other !== cb) other.checked = false;
        });
        hidden.value = '0';
        return;
      }
      // Single selection: uncheck others
      container.querySelectorAll('.venue-choice-checkbox').forEach(function (other) {
        if (other !== cb) other.checked = false;
      });
      hidden.value = cb.getAttribute('data-venue-id') || '';
    });
  });
}

// ---------- Submit event request ----------
document.addEventListener('DOMContentLoaded', function () {
  // Ensure user is logged in
  fetch('/api/auth/me', { credentials: 'include' })
    .then(function (res) {
      if (!res.ok) {
        window.location.href = '/';
        throw new Error('Not logged in');
      }
      return res.json();
    })
    .then(function (data) {
      if (data.user && data.user.position === 'admin') {
        window.location.href = '/admin.html';
      }
    })
    .catch(function (err) { /* already redirected */ });

  fetchVenues();
  fetchEvents();

  const logoutLink = document.getElementById('logoutLink');
  if (logoutLink) {
    logoutLink.addEventListener('click', function (e) {
      e.preventDefault();
      fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
        .then(function () { window.location.href = '/'; })
        .catch(function () { window.location.href = '/'; });
    });
  }

  const form = document.getElementById('eventRequestForm');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const msgBox = document.getElementById('formMessage');

      const payload = {
        event_name: document.getElementById('eventName').value.trim(),
        event_date: document.getElementById('eventDate').value,
        event_start_time: document.getElementById('eventStartTime').value,
        event_end_time: document.getElementById('eventEndTime').value,
        fullname: document.getElementById('fullName').value.trim(),
        privacy: document.getElementById('privacy').value,
        venue: document.getElementById('eventVenue').value
      };

      fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          return res.json().then(function (data) {
            if (!res.ok) {
              const err = new Error(data.error || 'Failed to submit event request.');
              err.message = data.error || 'Failed to submit event request.';
              throw err;
            }
            return data;
          });
        })
        .then(function (data) {
          showMessage(msgBox, data.message || 'Event request submitted successfully!', 'success');
          form.reset();
          document.getElementById('eventVenue').value = '0';
          // Recheck "No venue"
          const noVenue = document.querySelector('#venueChoices .venue-choice-checkbox[data-venue-id=""]');
          if (noVenue) noVenue.checked = true;
          document.querySelectorAll('#venueChoices .venue-choice-checkbox:not([data-venue-id=""])').forEach(function (cb) {
            cb.checked = false;
          });
          fetchEvents();
        })
        .catch(function (err) {
          showMessage(msgBox, err.message || 'Failed to submit event request.', 'error');
        });
    });
  }
});

// Close modal when clicking outside
window.onclick = function (event) {
  const modal = document.getElementById('eventModal');
  if (event.target === modal) {
    modal.classList.remove('active');
  }
};

