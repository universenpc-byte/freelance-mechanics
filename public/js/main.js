const API = '/api';

async function apiFetch(url, options = {}) {
  const token = localStorage.getItem('adminToken');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = token;
  const res = await fetch(API + url, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error de conexión');
  return data;
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function renderStars(avg, count) {
  const full = Math.round(avg);
  let stars = '';
  for (let i = 1; i <= 5; i++) stars += i <= full ? '★' : '☆';
  return `<span class="stars">${stars}</span> <small>${avg || '-'} (${count || 0})</small>`;
}

document.addEventListener('DOMContentLoaded', async () => {
  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    loadCitySelect(document.getElementById('city'));
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = document.getElementById('registerMessage');
      const pw = document.getElementById('password').value;
      const cpw = document.getElementById('confirmPassword').value;
      if (pw !== cpw) return showMessage(msg, 'Las contraseñas no coinciden', 'error');
      try {
        const data = {
          name: document.getElementById('name').value,
          email: document.getElementById('email').value,
          phone: document.getElementById('phone').value,
          whatsapp: document.getElementById('whatsapp').value,
          city: document.getElementById('city').value,
          specialty: document.getElementById('specialty').value,
          bio: document.getElementById('bio').value,
          photo_url: document.getElementById('photo_url').value,
          password: pw
        };
        await apiFetch('/mechanics', { method: 'POST', body: JSON.stringify(data) });
        showMessage(msg, '¡Registro exitoso! Espera la aprobación del administrador.', 'success');
        registerForm.reset();
      } catch (err) {
        showMessage(msg, err.message, 'error');
      }
    });
  }

  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('loginError');
      try {
        const res = await apiFetch('/admin/login', {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('username').value,
            password: document.getElementById('password').value
          })
        });
        localStorage.setItem('adminToken', res.token);
        localStorage.setItem('adminUser', res.username);
        loadDashboard();
      } catch (e) {
        showMessage(err, e.message, 'error');
      }
    });
    if (localStorage.getItem('adminToken')) loadDashboard();
  }

  const mechanicsGrid = document.getElementById('mechanicsGrid');
  if (mechanicsGrid) {
    await loadCities();
    loadMechanics();
  }

  const mechanicDetail = document.getElementById('mechanicDetail');
  if (mechanicDetail) {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id) loadMechanicDetail(id);
    else mechanicDetail.innerHTML = '<div class="loading">Mecánico no especificado</div>';
  }
});

async function loadCities() {
  const select = document.getElementById('cityFilter');
  if (!select) return;
  try {
    const cities = await apiFetch('/cities');
    select.innerHTML = '<option value="todas">Todas las ciudades</option>' +
      cities.map(c => `<option value="${c}">${c}</option>`).join('');
    select.onchange = filterMechanics;
  } catch {}
}

async function loadCitySelect(select) {
  if (!select) return;
  try {
    const cities = await apiFetch('/cities');
    select.innerHTML = '<option value="">Selecciona tu ciudad</option>' +
      cities.map(c => `<option value="${c}">${c}</option>`).join('');
  } catch {}
}

async function loadMechanics() {
  const grid = document.getElementById('mechanicsGrid');
  try {
    const city = document.getElementById('cityFilter')?.value;
    const url = city && city !== 'todas' ? `/mechanics?city=${encodeURIComponent(city)}` : '/mechanics';
    const mechanics = await apiFetch(url);
    if (mechanics.length === 0) {
      grid.innerHTML = '<div class="loading">Aún no hay mecánicos registrados en esta ciudad. ¡Sé el primero!</div>';
      return;
    }
    grid.innerHTML = mechanics.map(m => createCard(m)).join('');
  } catch {
    grid.innerHTML = '<div class="loading">Error al cargar mecánicos</div>';
  }
}

function createCard(m) {
  const initial = m.name.charAt(0).toUpperCase();
  const avatar = m.photo_url
    ? `<img src="${m.photo_url}" alt="${m.name}" onerror="this.parentElement.innerHTML='${initial}'">`
    : initial;
  const wa = m.whatsapp ? m.whatsapp.replace(/[^0-9]/g, '') : m.phone.replace(/[^0-9]/g, '');
  return `
    <div class="mechanic-card">
      <div class="mechanic-card-header">
        <div class="mechanic-avatar">${avatar}</div>
        <div>
          <div class="mechanic-name">${m.name}</div>
          <span class="mechanic-specialty">${m.specialty}</span>
          ${m.city ? `<div class="mechanic-city">📍 ${m.city}</div>` : ''}
        </div>
      </div>
      <div class="mechanic-rating">${renderStars(m.rating_avg, m.rating_count)}</div>
      <div class="mechanic-bio">${m.bio || 'Mecánico profesional listo para ofrecer sus servicios.'}</div>
      <div class="mechanic-contact">
        <a href="mailto:${m.email}" title="Email">📧</a>
        <a href="https://wa.me/${wa}" target="_blank" title="WhatsApp" class="wa-link">💬 WhatsApp</a>
        <a href="/mechanic.html?id=${m.id}" class="btn-sm">Ver perfil</a>
        <a href="tel:${m.phone}" title="Llamar">📞</a>
      </div>
    </div>
  `;
}

function filterMechanics() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  document.querySelectorAll('.mechanic-card').forEach(card => {
    const text = card.textContent.toLowerCase();
    card.style.display = text.includes(q) ? '' : 'none';
  });
}

async function loadMechanicDetail(id) {
  const div = document.getElementById('mechanicDetail');
  try {
    const m = await apiFetch(`/mechanics/${id}`);
    const wa = m.whatsapp ? m.whatsapp.replace(/[^0-9]/g, '') : m.phone.replace(/[^0-9]/g, '');
    const initial = m.name.charAt(0).toUpperCase();
    const avatar = m.photo_url
      ? `<img src="${m.photo_url}" alt="${m.name}" onerror="this.parentElement.innerHTML='${initial}'">`
      : initial;

    let stars = '';
    for (let i = 1; i <= 5; i++) stars += i <= Math.round(m.rating_avg) ? '★' : '☆';

    div.innerHTML = `
      <div class="detail-card">
        <a href="/" class="back-link">&larr; Volver</a>
        <div class="detail-header">
          <div class="mechanic-avatar detail-avatar">${avatar}</div>
          <div>
            <h1>${m.name}</h1>
            <span class="mechanic-specialty">${m.specialty}</span>
            ${m.city ? `<div class="mechanic-city">📍 ${m.city}</div>` : ''}
          </div>
        </div>
        <div class="detail-rating">
          <div class="big-stars">${stars}</div>
          <div class="rating-info">${m.rating_avg || 'Sin calificaciones'} - ${m.rating_count} opiniones</div>
        </div>
        <div class="detail-bio">${m.bio || 'Sin descripción'}</div>
        <div class="detail-contact">
          <a href="mailto:${m.email}" class="btn-outline">📧 Email</a>
          <a href="https://wa.me/${wa}" target="_blank" class="btn-primary">💬 WhatsApp</a>
          <a href="tel:${m.phone}" class="btn-outline">📞 Llamar</a>
        </div>

        <div class="detail-section">
          <h3>Servicios</h3>
          ${m.services.length === 0 ? '<p class="text-muted">Aún no ha registrado servicios</p>' :
            m.services.map(s => `
              <div class="service-item">
                <div><strong>${s.name}</strong> ${s.description ? `<br><small>${s.description}</small>` : ''}</div>
                <div class="service-price">${s.price.toLocaleString('es-PY', {style:'currency', currency:'PYG', maximumFractionDigits:0}) || 'Gs. ' + s.price}</div>
              </div>
            `).join('')}
        </div>

        <div class="detail-section" id="ratingsSection">
          <h3>Calificaciones (${m.rating_count})</h3>
          <div class="ratings-list">
            ${m.ratings.length === 0 ? '<p class="text-muted">Aún no hay calificaciones. ¡Sé el primero!</p>' :
              m.ratings.map(r => {
                let rs = '';
                for (let i = 1; i <= 5; i++) rs += i <= r.rating ? '★' : '☆';
                return `<div class="rating-item">
                  <div class="rating-stars">${rs}</div>
                  <strong>${r.author_name}</strong>
                  <p>${r.comment || ''}</p>
                  <small>${new Date(r.created_at).toLocaleDateString()}</small>
                </div>`;
              }).join('')}
          </div>
        </div>

        <div class="detail-section">
          <h3>Califica a este mecánico</h3>
          <form id="ratingForm">
            <div class="star-input">
              <span class="star-option" data-value="1">☆</span>
              <span class="star-option" data-value="2">☆</span>
              <span class="star-option" data-value="3">☆</span>
              <span class="star-option" data-value="4">☆</span>
              <span class="star-option" data-value="5">☆</span>
              <input type="hidden" id="ratingValue" value="0">
            </div>
            <div class="form-group">
              <label for="authorName">Tu nombre</label>
              <input type="text" id="authorName" placeholder="Anónimo">
            </div>
            <div class="form-group">
              <label for="comment">Comentario</label>
              <textarea id="comment" rows="2" placeholder="Cuenta tu experiencia..."></textarea>
            </div>
            <button type="submit" class="btn-primary">Enviar calificación</button>
          </form>
          <div id="ratingMessage" class="message"></div>
        </div>
      </div>
    `;

    document.querySelectorAll('.star-option').forEach(el => {
      el.addEventListener('click', () => {
        const val = parseInt(el.dataset.value);
        document.getElementById('ratingValue').value = val;
        document.querySelectorAll('.star-option').forEach(s => {
          s.textContent = parseInt(s.dataset.value) <= val ? '★' : '☆';
          s.classList.toggle('active', parseInt(s.dataset.value) <= val);
        });
      });
    });

    document.getElementById('ratingForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = document.getElementById('ratingMessage');
      const rating = parseInt(document.getElementById('ratingValue').value);
      if (rating < 1) return showMessage(msg, 'Selecciona una calificación', 'error');
      try {
        await apiFetch('/ratings', {
          method: 'POST',
          body: JSON.stringify({
            mechanic_id: parseInt(id),
            rating,
            comment: document.getElementById('comment').value,
            author_name: document.getElementById('authorName').value || 'Anónimo'
          })
        });
        showMessage(msg, '¡Calificación registrada!', 'success');
        setTimeout(() => loadMechanicDetail(id), 1000);
      } catch (err) {
        showMessage(msg, err.message, 'error');
      }
    });

  } catch (e) {
    div.innerHTML = `<div class="loading">Error al cargar: ${e.message}</div>`;
  }
}

function loadDashboard() {
  const login = document.getElementById('loginScreen');
  const dashboard = document.getElementById('dashboardScreen');
  if (!dashboard) return;
  login.classList.add('hidden');
  dashboard.classList.remove('hidden');
  document.getElementById('adminUser').textContent = localStorage.getItem('adminUser');
  loadStats();
  loadMechanicsTable();
}

async function loadStats() {
  try {
    const stats = await apiFetch('/admin/stats');
    document.getElementById('statTotal').textContent = stats.total;
    document.getElementById('statPending').textContent = stats.pending;
    document.getElementById('statApproved').textContent = stats.approved;
    document.getElementById('statServices').textContent = stats.services;
    document.getElementById('statRatings').textContent = stats.ratings;
  } catch {}
}

let mechanicsList = [];

async function loadMechanicsTable() {
  const tbody = document.getElementById('mechanicsBody');
  try {
    mechanicsList = await apiFetch('/admin/mechanics');
    renderTable('all');
  } catch {
    tbody.innerHTML = '<tr><td colspan="8" class="loading">Error al cargar</td></tr>';
  }
}

function renderTable(filter) {
  const tbody = document.getElementById('mechanicsBody');
  let list = mechanicsList;
  if (filter === 'pending') list = mechanicsList.filter(m => !m.approved);
  else if (filter === 'approved') list = mechanicsList.filter(m => m.approved);
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="loading">No hay mecánicos</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(m => {
    const wa = m.whatsapp || m.phone;
    let stars = '';
    for (let i = 1; i <= 5; i++) stars += i <= Math.round(m.rating_avg || 0) ? '★' : '☆';
    return `<tr>
      <td><strong>${m.name}</strong></td>
      <td>${m.email}<br><small>💬 ${wa}</small></td>
      <td>${m.city || '-'}</td>
      <td>${m.specialty}</td>
      <td>${stars}<br><small>${m.rating_avg || '-'} (${m.rating_count || 0})</small></td>
      <td><span class="status-badge ${m.approved ? 'approved' : 'pending'}">${m.approved ? 'Aprobado' : 'Pendiente'}</span></td>
      <td>${new Date(m.created_at).toLocaleDateString()}</td>
      <td>
        <div class="actions" style="flex-wrap:wrap">
          ${m.approved
            ? `<button class="btn-warning" onclick="rejectMechanic(${m.id})">Rechazar</button>`
            : `<button class="btn-success" onclick="approveMechanic(${m.id})">Aprobar</button>`
          }
          <button class="btn-danger" onclick="deleteMechanic(${m.id})">Eliminar</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function filterTable(filter) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  event.target.classList.add('active');
  renderTable(filter);
}

async function approveMechanic(id) {
  try { await apiFetch(`/admin/mechanics/${id}/approve`, { method: 'PUT' }); loadMechanicsTable(); loadStats(); } catch (e) { alert(e.message); }
}

async function rejectMechanic(id) {
  try { await apiFetch(`/admin/mechanics/${id}/reject`, { method: 'PUT' }); loadMechanicsTable(); loadStats(); } catch (e) { alert(e.message); }
}

async function deleteMechanic(id) {
  if (!confirm('¿Eliminar este mecánico permanentemente?')) return;
  try { await apiFetch(`/admin/mechanics/${id}`, { method: 'DELETE' }); loadMechanicsTable(); loadStats(); } catch (e) { alert(e.message); }
}

function logout() {
  localStorage.removeItem('adminToken');
  localStorage.removeItem('adminUser');
  location.reload();
}
