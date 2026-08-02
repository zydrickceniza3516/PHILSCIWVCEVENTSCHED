// JS equivalent of AdminController.php + view/admin/UserControl.php + view/admin/Event.php + view/admin/DataManagement.php
let usersData = [];
let eventsData = [];
let venuesList = [];
let adminCalendar = null;
let currentEventId = null;
let currentAvailabilityDate = null;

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

function ucfirst(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

function showMessage(el, message, type) {
  if (!el) return;
  el.innerHTML = '<div class="message ' + (type || 'success') + '">' + escapeHtml(message) + '</div>';
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}

function openModal(id) {
  document.getElementById(id).classList.add('active');
}

// ---------- Section navigation ----------
function showSection(name) {
  document.querySelectorAll('.section').forEach(function (el) {
    el.classList.remove('active');
  });
  document.getElementById('section-' + name).classList.add('active');

  if (name === 'users') loadUsers();
  if (name === 'events') { loadAdminEvents(); loadVenuesForEvents(); }
  if (name === 'venues') loadVenues();
}

// ===================== USERS =====================
function loadUsers() {
  fetch('/api/admin/users', { credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.error) throw new Error(data.error);
      usersData = Array.isArray(data) ? data : [];
      renderUsersTable(usersData);
    })
    .catch(function (err) {
      showMessage(document.getElementById('userMessage'), err.message, 'error');
    });
}

function renderUsersTable(users) {
  const container = document.getElementById('usersTable');
  if (!container) return;

  if (users.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No users found. Click "Add New User" to create one.</p></div>';
    return;
  }

  let html = '<table><thead><tr>' +
    '<th>Username</th><th>Email</th><th>Phone Number</th><th>Position</th><th>Created</th><th>Actions</th>' +
    '</tr></thead><tbody>';

  users.forEach(function (user) {
    const posClass = user.position === 'admin' ? 'status-admin' : (user.position === 'personnel' ? 'status-personnel' : 'status-none');
    const created = user.create_time ? new Date(user.create_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

    html += '<tr>';
    html += '<td>' + escapeHtml(user.username) + '</td>';
    html += '<td>' + escapeHtml(user.email || '') + '</td>';
    html += '<td>' + escapeHtml(user.phone_num || '') + '</td>';
    html += '<td><span class="status-badge ' + posClass + '">' + escapeHtml(ucfirst(user.position)) + '</span></td>';
    html += '<td>' + escapeHtml(created) + '</td>';
    html += '<td><div class="action-btns">' +
      '<button class="btn btn-primary" onclick="openEditUserModal(' + user.user_id + ')">Edit</button>' +
      '<button class="btn btn-danger" onclick="deleteUser(' + user.user_id + ')">Delete</button>' +
      '</div></td>';
    html += '</tr>';
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

function searchUsers() {
  const q = document.getElementById('searchInput').value.trim();
  fetch('/api/admin/users/search?q=' + encodeURIComponent(q), { credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      usersData = Array.isArray(data) ? data : [];
      renderUsersTable(usersData);
    })
    .catch(function (err) {
      showMessage(document.getElementById('userMessage'), err.message, 'error');
    });
}

function openAddUserModal() {
  document.getElementById('addUserForm').reset();
  openModal('addUserModal');
}

document.addEventListener('DOMContentLoaded', function () {
  // Guard: admin only
  fetch('/api/auth/me', { credentials: 'include' })
    .then(function (res) {
      if (!res.ok) {
        window.location.href = '/';
        throw new Error('Not logged in');
      }
      return res.json();
    })
    .then(function (data) {
      if (data.user && data.user.position !== 'admin') {
        window.location.href = '/dashboard.html';
      }
    })
    .catch(function (err) { /* already redirected */ });

  const logoutLink = document.getElementById('logoutLink');
  if (logoutLink) {
    logoutLink.addEventListener('click', function (e) {
      e.preventDefault();
      fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
        .then(function () { window.location.href = '/'; })
        .catch(function () { window.location.href = '/'; });
    });
  }

  // Search input
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', searchUsers);
  }
  const venueSearchInput = document.getElementById('venueSearchInput');
  if (venueSearchInput) {
    venueSearchInput.addEventListener('input', searchVenues);
  }

  // Add user form
  document.getElementById('addUserForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const payload = {
      username: document.getElementById('addUsername').value.trim(),
      email: document.getElementById('addEmail').value.trim(),
      password: document.getElementById('addPassword').value,
      phone_num: document.getElementById('addPhoneNum').value.trim(),
      position: document.getElementById('addPosition').value
    };
    fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) { const err = new Error(data.error || 'Failed to add user.'); err.message = data.error || 'Failed to add user.'; throw err; }
          return data;
        });
      })
      .then(function (data) {
        showMessage(document.getElementById('userMessage'), data.message, 'success');
        closeModal('addUserModal');
        loadUsers();
      })
      .catch(function (err) {
        showMessage(document.getElementById('userMessage'), err.message, 'error');
      });
  });

  // Edit user form
  document.getElementById('editUserForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const userId = document.getElementById('editUserId').value;
    const payload = {
      username: document.getElementById('editUsername').value.trim(),
      email: document.getElementById('editEmail').value.trim(),
      password: document.getElementById('editPassword').value,
      phone_num: document.getElementById('editPhoneNum').value.trim(),
      position: document.getElementById('editPosition').value
    };
    fetch('/api/admin/users/' + userId, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) { const err = new Error(data.error || 'Failed to update user.'); err.message = data.error || 'Failed to update user.'; throw err; }
          return data;
        });
      })
      .then(function (data) {
        showMessage(document.getElementById('userMessage'), data.message, 'success');
        closeModal('editUserModal');
        loadUsers();
      })
      .catch(function (err) {
        showMessage(document.getElementById('userMessage'), err.message, 'error');
      });
  });

  // Add event form
  document.getElementById('addEventForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const payload = {
      event_name: document.getElementById('addEventName').value.trim(),
      event_date: document.getElementById('addEventDate').value,
      event_start_time: document.getElementById('addEventStartTime').value,
      event_end_time: document.getElementById('addEventEndTime').value,
      privacy: document.getElementById('addEventPrivacy').value,
      status: document.getElementById('addEventStatus').value,
      venue: document.getElementById('addEventVenue').value,
      from_admin: true
    };
    fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) { const err = new Error(data.error || 'Failed to add event.'); err.message = data.error || 'Failed to add event.'; throw err; }
          return data;
        });
      })
      .then(function (data) {
        showMessage(document.getElementById('eventMessage'), data.message, 'success');
        document.getElementById('addEventForm').reset();
        document.getElementById('addEventVenue').value = '';
        loadAdminEvents();
      })
      .catch(function (err) {
        showMessage(document.getElementById('eventMessage'), err.message, 'error');
      });
  });

  // Edit event form
  document.getElementById('editEventForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const eventId = document.getElementById('editEventId').value;
    const payload = {
      event_name: document.getElementById('editEventName').value.trim(),
      event_date: document.getElementById('editEventDate').value,
      event_start_time: document.getElementById('editEventStartTime').value,
      event_end_time: document.getElementById('editEventEndTime').value,
      status: document.getElementById('editEventStatus').value,
      venue: document.getElementById('editEventVenue').value
    };
    fetch('/api/admin/events/' + eventId, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) { const err = new Error(data.error || 'Failed to update event.'); err.message = data.error || 'Failed to update event.'; throw err; }
          return data;
        });
      })
      .then(function (data) {
        showMessage(document.getElementById('eventMessage'), data.message, 'success');
        closeModal('editEventModal');
        loadAdminEvents();
      })
      .catch(function (err) {
        showMessage(document.getElementById('eventMessage'), err.message, 'error');
      });
  });

  // Venue forms
  document.getElementById('addVenueForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const payload = { location: document.getElementById('addVenueLocation').value.trim() };
    fetch('/api/admin/venues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) { const err = new Error(data.error || 'Failed to add venue.'); err.message = data.error || 'Failed to add venue.'; throw err; }
          return data;
        });
      })
      .then(function (data) {
        showMessage(document.getElementById('venueMessage'), data.message, 'success');
        closeModal('addVenueModal');
        loadVenues();
        loadVenuesForEvents();
      })
      .catch(function (err) {
        showMessage(document.getElementById('venueMessage'), err.message, 'error');
      });
  });

  document.getElementById('editVenueForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const venueId = document.getElementById('editVenueId').value;
    const payload = { location: document.getElementById('editVenueLocation').value.trim() };
    fetch('/api/admin/venues/' + venueId, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) { const err = new Error(data.error || 'Failed to update venue.'); err.message = data.error || 'Failed to update venue.'; throw err; }
          return data;
        });
      })
      .then(function (data) {
        showMessage(document.getElementById('venueMessage'), data.message, 'success');
        closeModal('editVenueModal');
        loadVenues();
        loadVenuesForEvents();
      })
      .catch(function (err) {
        showMessage(document.getElementById('venueMessage'), err.message, 'error');
      });
  });

  // Initial load
  loadUsers();
  loadVenuesForEvents();
});

function openEditUserModal(userId) {
  const user = usersData.find(function (u) { return String(u.user_id) === String(userId); });
  if (!user) return;
  document.getElementById('editUserId').value = user.user_id;
  document.getElementById('editUsername').value = user.username;
  document.getElementById('editEmail').value = user.email || '';
  document.getElementById('editPassword').value = '';
  document.getElementById('editPhoneNum').value = user.phone_num || '';
  document.getElementById('editPosition').value = user.position;
  openModal('editUserModal');
}

function deleteUser(userId) {
  if (!confirm('Are you sure you want to delete this user?')) return;
  fetch('/api/admin/users/' + userId, { method: 'DELETE', credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.error) throw new Error(data.error);
      showMessage(document.getElementById('userMessage'), data.message, 'success');
      loadUsers();
    })
    .catch(function (err) {
      showMessage(document.getElementById('userMessage'), err.message, 'error');
    });
}

// ===================== EVENTS =====================
function showEventView(viewName) {
  document.querySelectorAll('.view-container').forEach(function (el) {
    el.classList.remove('active');
  });
  document.querySelectorAll('.view-btn').forEach(function (btn) {
    btn.classList.remove('active');
  });
  document.getElementById('event-' + viewName + '-view').classList.add('active');
}

function loadAdminEvents() {
  fetch('/api/admin/events', { credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.error) throw new Error(data.error);
      eventsData = data.calendarEvents || [];
      renderAdminCalendar(eventsData);
      renderEventsTable(data.events || []);
    })
    .catch(function (err) {
      showMessage(document.getElementById('eventMessage'), err.message, 'error');
    });
}

function renderAdminCalendar(events) {
  const calendarEl = document.getElementById('adminCalendar');
  if (!calendarEl) return;

  if (adminCalendar) {
    adminCalendar.destroy();
    adminCalendar = null;
  }

  adminCalendar = new FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' },
    events: events,
    dayCellDidMount: function (info) {
      try {
        info.el.style.cursor = 'pointer';
        info.el.title = 'Click to edit this date';
        info.el.addEventListener('click', function () {
          const d = info.date;
          const clicked = d ? d.toISOString().slice(0, 10) : (info.dateStr || '');
          openDateEditModal(clicked);
        });

        const dateStr = info.date ? info.date.toISOString().slice(0, 10) : (info.dateStr || '');
        fetch('/api/availability?date=' + encodeURIComponent(dateStr), { credentials: 'same-origin' })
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
    eventClick: function (info) {
      currentEventId = info.event.id;
      const startTime = info.event.extendedProps.event_start_time || '';
      const endTime = info.event.extendedProps.event_end_time || '';
      let details = '<p><strong>Event:</strong> ' + escapeHtml(info.event.title) + '</p>';
      details += '<p><strong>Date:</strong> ' + escapeHtml(String(info.event.startStr || '').split('T')[0]) + '</p>';
      details += '<p><strong>Time:</strong> ' + escapeHtml(startTime + ' - ' + endTime) + '</p>';
      details += '<p><strong>Status:</strong> ' + escapeHtml(info.event.extendedProps.status || '') + '</p>';
      details += '<p><strong>Privacy:</strong> ' + escapeHtml(info.event.extendedProps.privacy === 'private' ? 'private' : 'public') + '</p>';
      details += '<p><strong>Submitted by (gmail):</strong> ' + escapeHtml(info.event.extendedProps.gmail || '') + '</p>';
      details += '<p><strong>Venue:</strong> ' + escapeHtml(info.event.extendedProps.venue || 'Not specified') + '</p>';
      document.getElementById('eventDetails').innerHTML = details;
      openModal('eventModal');
    },
    height: 'auto',
    slotMinTime: '06:00:00',
    slotMaxTime: '23:00:00',
    allDaySlot: true,
    slotDuration: '00:30:00',
    eventTimeFormat: { hour: '2-digit', minute: '2-digit', meridiem: 'short' }
  });

  adminCalendar.render();
}

function renderEventsTable(events) {
  const container = document.getElementById('eventsTable');
  if (!container) return;

  if (!events || events.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No events found. Add your first event using the form!</p></div>';
    return;
  }

  let html = '<table><thead><tr>' +
    '<th>Name</th><th>Date</th><th>Start Time</th><th>End Time</th><th>Venue</th><th>Status</th><th>Gmail</th>' +
    '</tr></thead><tbody>';

  events.forEach(function (event) {
    html += '<tr>';
    html += '<td>' + escapeHtml(event.event_name) + '</td>';
    html += '<td>' + escapeHtml(event.event_date) + '</td>';
    html += '<td>' + escapeHtml(event.event_start_time || '-') + '</td>';
    html += '<td>' + escapeHtml(event.event_end_time || '-') + '</td>';
    html += '<td>' + escapeHtml(event.venue || 'Not specified') + '</td>';
    html += '<td><span class="status-badge status-' + String(event.status || '').toLowerCase() + '">' + escapeHtml(ucfirst(event.status || '')) + '</span></td>';
    html += '<td>' + escapeHtml(event.gmail || '') + '</td>';
    html += '</tr>';
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

function editEvent() {
  const event = eventsData.find(function (e) { return String(e.id) === String(currentEventId); });
  if (!event) return;

  document.getElementById('editEventId').value = event.id;
  document.getElementById('editEventName').value = event.title;
  document.getElementById('editEventDate').value = String(event.start || '').split('T')[0];
  document.getElementById('editEventStartTime').value = event.extendedProps.event_start_time || '';
  document.getElementById('editEventEndTime').value = event.extendedProps.event_end_time || '';
  document.getElementById('editEventStatus').value = event.extendedProps.status || '';

  const venueId = event.extendedProps.venue_id || '';
  document.getElementById('editEventVenue').value = venueId;

  renderEditVenueChoices(venueId);

  closeModal('eventModal');
  openModal('editEventModal');
}

function deleteEvent() {
  if (!confirm('Are you sure you want to delete this event?')) return;
  fetch('/api/admin/events/' + currentEventId, { method: 'DELETE', credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.error) throw new Error(data.error);
      showMessage(document.getElementById('eventMessage'), data.message, 'success');
      closeModal('eventModal');
      loadAdminEvents();
    })
    .catch(function (err) {
      showMessage(document.getElementById('eventMessage'), err.message, 'error');
    });
}

// ---------- Date availability modal ----------
function openDateEditModal(clickedDate) {
  const modal = document.getElementById('dateEditModal');
  if (!modal) return;

  currentAvailabilityDate = String(clickedDate || '').slice(0, 10);
  document.getElementById('dateEditOriginalDate').value = currentAvailabilityDate;

  const availabilitySelect = document.getElementById('dateAvailability');
  availabilitySelect.value = 'open';
  availabilitySelect.style.backgroundColor = '';
  availabilitySelect.style.color = '';

  fetch('/api/availability?date=' + encodeURIComponent(currentAvailabilityDate), { credentials: 'include' })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      const avail = data && data.availability ? String(data.availability).toLowerCase() : 'open';
      if (avail === 'full') {
        availabilitySelect.value = 'full';
        availabilitySelect.style.backgroundColor = '#f0f0f0';
        availabilitySelect.style.color = '#999';
      }
      openModal('dateEditModal');
    })
    .catch(function () {
      openModal('dateEditModal');
    });
}

function saveAvailability() {
  const availability = document.getElementById('dateAvailability').value;
  fetch('/api/availability', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ date: currentAvailabilityDate, availability: availability })
  })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.error) throw new Error(data.error);
      showMessage(document.getElementById('eventMessage'), data.message, 'success');
      closeModal('dateEditModal');
      loadAdminEvents();
    })
    .catch(function (err) {
      showMessage(document.getElementById('eventMessage'), err.message, 'error');
    });
}

// ===================== VENUES =====================
function loadVenues() {
  fetch('/api/admin/venues', { credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      venuesList = Array.isArray(data) ? data : [];
      renderVenuesTable(venuesList);
    })
    .catch(function (err) {
      showMessage(document.getElementById('venueMessage'), err.message, 'error');
    });
}

function renderVenuesTable(venues) {
  const container = document.getElementById('venuesTable');
  if (!container) return;

  if (venues.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No data available in this table.</p></div>';
    return;
  }

  let html = '<table class="dm-table"><thead><tr><th>Venue ID</th><th>Location</th><th>Actions</th></tr></thead><tbody>';
  venues.forEach(function (venue) {
    html += '<tr>';
    html += '<td>' + escapeHtml(venue.venue_id) + '</td>';
    html += '<td>' + escapeHtml(venue.location) + '</td>';
    html += '<td>' +
      '<button class="dm-action-btn dm-edit-btn" onclick="openEditVenueModal(' + venue.venue_id + ')">Edit</button>' +
      '<button class="dm-action-btn dm-delete-btn" onclick="deleteVenue(' + venue.venue_id + ')">Delete</button>' +
      '</td>';
    html += '</tr>';
  });
  html += '</tbody></table>';
  container.innerHTML = html;
}

function searchVenues() {
  const q = String(document.getElementById('venueSearchInput').value || '').toLowerCase();
  const filtered = venuesList.filter(function (v) {
    return String(v.location || '').toLowerCase().includes(q) || String(v.venue_id).includes(q);
  });
  renderVenuesTable(filtered);
}

function openAddVenueModal() {
  document.getElementById('addVenueForm').reset();
  openModal('addVenueModal');
}

function openEditVenueModal(venueId) {
  const venue = venuesList.find(function (v) { return String(v.venue_id) === String(venueId); });
  if (!venue) return;
  document.getElementById('editVenueId').value = venue.venue_id;
  document.getElementById('editVenueLocation').value = venue.location;
  openModal('editVenueModal');
}

function deleteVenue(venueId) {
  if (!confirm('Are you sure you want to delete this venue?')) return;
  fetch('/api/admin/venues/' + venueId, { method: 'DELETE', credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.error) throw new Error(data.error);
      showMessage(document.getElementById('venueMessage'), data.message, 'success');
      loadVenues();
      loadVenuesForEvents();
    })
    .catch(function (err) {
      showMessage(document.getElementById('venueMessage'), err.message, 'error');
    });
}

// ===================== VENUE CHOICE UI (for events) =====================
function loadVenuesForEvents() {
  fetch('/api/admin/venues', { credentials: 'include' })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      venuesList = Array.isArray(data) ? data : [];
      renderAddVenueChoices();
    })
    .catch(function () {
      renderAddVenueChoices();
    });
}

function renderAddVenueChoices() {
  const container = document.getElementById('addVenueChoices');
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
  bindVenueChoices(container, 'addEventVenue');
}

function renderEditVenueChoices(selectedVenueId) {
  const container = document.getElementById('editVenueChoices');
  if (!container) return;

  let html = '<small style="color:#666; margin-top:-6px; display:block; text-align:center;">Check one venue (saved to database).</small>';
  html += '<label class="venue-checkbox">' +
    '<input type="checkbox" class="venue-choice-checkbox" data-venue-id=""' + (String(selectedVenueId || '') === '' ? ' checked' : '') + '>' +
    '<span>No venue</span></label>';

  venuesList.forEach(function (venue) {
    html += '<label class="venue-checkbox">' +
      '<input type="checkbox" class="venue-choice-checkbox" data-venue-id="' + venue.venue_id + '"' +
      (String(selectedVenueId) === String(venue.venue_id) ? ' checked' : '') + '>' +
      '<span>' + escapeHtml(venue.location) + '</span></label>';
  });

  container.innerHTML = html;
  bindVenueChoices(container, 'editEventVenue');
}

function bindVenueChoices(container, hiddenInputId) {
  const hidden = document.getElementById(hiddenInputId);
  if (!hidden) return;

  // Set initial value based on currently checked
  const checked = container.querySelector('.venue-choice-checkbox:checked');
  hidden.value = checked ? (checked.getAttribute('data-venue-id') || '') : '';

  container.querySelectorAll('.venue-choice-checkbox').forEach(function (cb) {
    cb.addEventListener('change', function () {
      const isNoVenue = cb.getAttribute('data-venue-id') === '';
      if (isNoVenue) {
        container.querySelectorAll('.venue-choice-checkbox').forEach(function (other) {
          if (other !== cb) other.checked = false;
        });
        hidden.value = '';
        return;
      }
      container.querySelectorAll('.venue-choice-checkbox').forEach(function (other) {
        if (other !== cb) other.checked = false;
      });
      hidden.value = cb.getAttribute('data-venue-id') || '';
    });
  });
}

// Close modals when clicking outside
window.onclick = function (event) {
  if (event.target.classList.contains('modal')) {
    event.target.classList.remove('active');
  }
};

