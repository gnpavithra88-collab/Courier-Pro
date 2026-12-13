const $ = s => document.querySelector(s);
const STATUS = ['Pending', 'In Transit', 'Out for Delivery', 'Delivered', 'Cancelled'];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const badge = s => `<span class="badge ${s.toLowerCase().replace(/ /g, '-')}">${s}</span>`;
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');

/* ---------- Data ---------- */
const seed = {
  users: [{name: 'Admin', email: 'admin@courier.com', password: 'admin123'}],
  bookings: [
    {id: 'CP1001', customer: 'Arun Kumar', from: 'Chennai', to: 'Madurai', weight: '2', amount: '250', agent: 'Ravi', status: 'In Transit', payment: 'Unpaid', date: '2026-12-10'},
    {id: 'CP1002', customer: 'Divya S', from: 'Coimbatore', to: 'Chennai', weight: '1', amount: '180', agent: 'Suresh', status: 'Delivered', payment: 'Paid', date: '2026-12-11'}
  ],
  personnel: [
    {id: 'D1', name: 'Ravi', phone: '9876500001', vehicle: 'Bike'},
    {id: 'D2', name: 'Suresh', phone: '9876500002', vehicle: 'Van'}
  ],
  routes: [{id: 'R1', from: 'Chennai', to: 'Madurai', stops: 'Villupuram, Trichy', distance: '460', agent: 'Ravi'}],
  customers: [{id: 'C1', name: 'Arun Kumar', phone: '9876511111', address: 'Adyar, Chennai', preference: 'Evening delivery'}]
};
let db = structuredClone(seed);
try { db = JSON.parse(localStorage.getItem('courierpro')) || db; } catch (e) {}
const save = () => { try { localStorage.setItem('courierpro', JSON.stringify(db)); } catch (e) {} };

/* ---------- Form & table setup: [key, label, type or options] ---------- */
const agents = () => db.personnel.map(p => p.name);
const schema = {
  bookings: {prefix: 'CP', fields: [['customer','Customer'], ['from','From city'], ['to','To city'], ['weight','Weight (kg)','number'], ['amount','Amount (₹)','number'], ['agent','Delivery person', agents], ['status','Status', () => STATUS], ['payment','Payment', () => ['Unpaid','Paid']], ['date','Date','date']]},
  personnel: {prefix: 'D', fields: [['name','Name'], ['phone','Phone','tel'], ['vehicle','Vehicle', () => ['Bike','Van','Truck']]]},
  routes: {prefix: 'R', fields: [['from','Start'], ['to','Destination'], ['stops','Stops'], ['distance','Distance (km)','number'], ['agent','Delivery person', agents]]},
  customers: {prefix: 'C', fields: [['name','Name'], ['phone','Phone','tel'], ['address','Address'], ['preference','Delivery preference']]}
};

const table = (heads, rows) => `<div class="table"><table><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr>${
  rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${heads.length}">No records yet. Add one to get started.</td></tr>`
}</table></div>`;

function crud(type) {
  const fields = schema[type].fields;
  const heads = ['ID', ...fields.map(f => f[1]), ...(type === 'customers' ? ['Orders'] : []), 'Actions'];
  const draw = () => {
    const q = $('#search').value.toLowerCase(), s = $('#filter')?.value;
    const list = db[type].filter(x => Object.values(x).join(' ').toLowerCase().includes(q) && (!s || x.status === s));
    $('#list').innerHTML = table(heads, list.map(x => [
      esc(x.id),
      ...fields.map(([k]) => k === 'status' ? badge(x[k]) : esc(x[k])),
      ...(type === 'customers' ? [db.bookings.filter(b => b.customer === x.name).length] : []),
      `<button class="btn small" data-edit="${x.id}">Edit</button><button class="btn ghost small" data-del="${x.id}">Delete</button>`
    ]));
  };
  $('#view').innerHTML = `<div class="toolbar"><input id="search" placeholder="Search">
    ${type === 'bookings' ? `<select id="filter"><option value="">All statuses</option>${STATUS.map(s => `<option>${s}</option>`).join('')}</select>` : ''}
    <button class="btn" id="add">+ Add</button></div><div id="list"></div>`;
  $('#search').oninput = draw;
  if ($('#filter')) $('#filter').onchange = draw;
  $('#add').onclick = () => openForm(type);
  $('#list').onclick = e => {
    const {edit, del} = e.target.dataset;
    if (edit) openForm(type, db[type].find(x => x.id === edit));
    if (del && confirm('Delete ' + del + '?')) { db[type] = db[type].filter(x => x.id !== del); save(); draw(); }
  };
  draw();
}

function openForm(type, item) {
  const {prefix, fields} = schema[type];
  $('#modal').innerHTML = `<form><h3>${item ? 'Edit ' + item.id : 'Add new'}</h3>${fields.map(([k, label, t]) => {
    const val = esc(item?.[k]);
    return `<label>${label}${typeof t === 'function'
      ? `<select name="${k}">${t().map(o => `<option ${item?.[k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
      : `<input name="${k}" type="${t || 'text'}" value="${val}" ${t === 'number' ? 'min="0" step="any"' : ''} required>`}</label>`;
  }).join('')}<button class="btn">Save</button><button type="button" class="btn ghost" id="close">Cancel</button></form>`;
  $('#close').onclick = () => $('#modal').close();
  $('#modal form').onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (item) Object.assign(item, data);
    else {
      const next = Math.max(prefix === 'CP' ? 1000 : 0, ...db[type].map(x => +x.id.slice(prefix.length))) + 1;
      db[type].push({id: prefix + next, ...data});
    }
    save(); $('#modal').close(); render();
  };
  $('#modal').showModal();
}

/* ---------- Other pages ---------- */
const revenue = () => db.bookings.filter(b => b.payment === 'Paid' && b.status !== 'Cancelled').reduce((t, b) => t + +b.amount, 0);
const statusBars = () => STATUS.map(s => {
  const n = db.bookings.filter(b => b.status === s).length;
  return `<div class="bar"><span>${s}</span><div><i style="width:${n / (db.bookings.length || 1) * 100}%"></i></div><b>${n}</b></div>`;
}).join('');

const pages = {
  dashboard() {
    const stats = [['Total shipments', db.bookings.length], ['Delivered', db.bookings.filter(b => b.status === 'Delivered').length], ['Delivery staff', db.personnel.length], ['Revenue', money(revenue())]];
    $('#view').innerHTML = `<div class="stats">${stats.map(([l, v]) => `<div class="card">${l}<b>${v}</b></div>`).join('')}</div>
      <div class="card"><h3>Shipment volume</h3>${statusBars()}</div><h3>Recent bookings</h3>` +
      table(['Tracking no.', 'Customer', 'Destination', 'Status'], db.bookings.slice(-5).reverse().map(b => [b.id, esc(b.customer), esc(b.to), badge(b.status)]));
  },
  tracking() {
    $('#view').innerHTML = `<form class="toolbar" id="trackForm"><input id="track" placeholder="Tracking number, e.g. CP1001" required><button class="btn">Track</button></form><div id="result"></div>`;
    $('#trackForm').onsubmit = e => {
      e.preventDefault();
      const b = db.bookings.find(x => x.id === $('#track').value.trim().toUpperCase());
      if (!b) return $('#result').innerHTML = '<div class="card">Tracking number not found. Check it and try again.</div>';
      const step = STATUS.indexOf(b.status);
      $('#result').innerHTML = `<div class="card"><h3>${b.id}: ${esc(b.from)} to ${esc(b.to)}</h3><p>${badge(b.status)} Delivery person: ${esc(b.agent)}</p>
        ${b.status === 'Cancelled' ? '' : `<div class="route">${STATUS.slice(0, 4).map((s, i) => `<div class="${i <= step ? 'done' : ''}">${s}</div>`).join('')}</div>`}</div>`;
    };
  },
  billing() {
    $('#view').innerHTML = table(['Invoice', 'Customer', 'Amount', 'Payment', 'Actions'], db.bookings.filter(b => b.status !== 'Cancelled').map(b => [
      'INV-' + b.id, esc(b.customer), money(b.amount), badge(b.payment),
      `<button class="btn small" data-print="${b.id}">Print</button>${b.payment === 'Unpaid' ? `<button class="btn ghost small" data-pay="${b.id}">Mark paid</button>` : ''}`
    ]));
    $('#view').onclick = e => {
      const {pay, print} = e.target.dataset;
      const b = db.bookings.find(x => x.id === (pay || print));
      if (!b) return;
      if (pay) { b.payment = 'Paid'; save(); pages.billing(); return; }
      const w = window.open('', '_blank');
      w.document.write(`<h1>CourierPro Invoice INV-${b.id}</h1><p>Date: ${esc(b.date)}</p><p>Customer: ${esc(b.customer)}</p><p>Route: ${esc(b.from)} to ${esc(b.to)}</p><p>Weight: ${esc(b.weight)} kg</p><h2>Total: ${money(b.amount)} (${b.payment})</h2>`);
      w.document.close(); w.print();
    };
  },
  reports() {
    $('#view').innerHTML = `<div class="card"><h3>Revenue collected: ${money(revenue())}</h3>${statusBars()}</div>
      <h3>Delivery performance</h3>${table(['Delivery person', 'Assigned', 'Delivered'], agents().map(a => {
        const mine = db.bookings.filter(b => b.agent === a);
        return [esc(a), mine.length, mine.filter(b => b.status === 'Delivered').length];
      }))}<div><button class="btn" id="csv">Export CSV</button></div>`;
    $('#csv').onclick = () => {
      const keys = ['id', ...schema.bookings.fields.map(f => f[0])];
      const csv = [keys, ...db.bookings.map(b => keys.map(k => b[k]))].map(r => r.map(v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
      a.download = 'courier-report.csv';
      a.click();
    };
  }
};

/* ---------- Navigation ---------- */
function render() {
  const page = location.hash.slice(1) || 'dashboard';
  const link = $(`#sidebar a[href="#${page}"]`);
  if (!link) return location.hash = 'dashboard';
  document.querySelectorAll('#sidebar a').forEach(a => a.classList.toggle('active', a === link));
  $('#title').textContent = link.textContent.slice(link.textContent.indexOf(' ') + 1);
  $('#view').onclick = null;
  $('#sidebar').classList.remove('open');
  schema[page] ? crud(page) : pages[page]();
}
window.onhashchange = render;
$('#menu').onclick = () => $('#sidebar').classList.toggle('open');
$('#theme').onclick = () => document.body.classList.toggle('dark');

/* ---------- Login / Register (demo only, not secure) ---------- */
let registering = false;
function start(user) {
  $('#auth').hidden = true;
  $('#app').hidden = false;
  $('#user').textContent = '👤 ' + user.name;
  render();
}
$('#toggleAuth').onclick = () => {
  registering = !registering;
  $('#name').hidden = !registering;
  $('#name').required = registering;
  $('#authBtn').textContent = registering ? 'Create account' : 'Log in';
  $('#toggleAuth').textContent = registering ? 'Already registered? Log in' : 'New here? Create an account';
};
$('#authForm').onsubmit = e => {
  e.preventDefault();
  const email = $('#email').value.trim().toLowerCase(), password = $('#password').value;
  let user = db.users.find(u => u.email === email);
  if (registering) {
    if (user) return alert('This email is already registered. Log in instead.');
    user = {name: $('#name').value.trim(), email, password};
    db.users.push(user); save();
  } else if (!user || user.password !== password) return alert('Email or password is incorrect.');
  try { sessionStorage.setItem('cpUser', email); } catch (err) {}
  start(user);
};
$('#logout').onclick = () => {
  try { sessionStorage.removeItem('cpUser'); } catch (e) {}
  location.reload();
};
try {
  const current = db.users.find(u => u.email === sessionStorage.getItem('cpUser'));
  if (current) start(current);
} catch (e) {}
