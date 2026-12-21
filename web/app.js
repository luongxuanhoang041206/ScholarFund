const funds = [
  { id: 'F-001', name: 'Học bổng STEM 2026', budget: 500, cap: 10, awarded: 150, slots: 3, status: 'Đang mở', criteria: 'v1' },
  { id: 'F-002', name: 'Tiếp sức học đường', budget: 300, cap: 6, awarded: 50, slots: 1, status: 'Đang mở', criteria: 'v2' },
];
const applications = [
  { id: 'APP-1042', fund: 'F-001', date: '2026-12-18', status: 'Chờ xét' },
  { id: 'APP-1041', fund: 'F-002', date: '2026-12-17', status: 'Đang xét' },
  { id: 'APP-1040', fund: 'F-001', date: '2026-12-16', status: 'Đã duyệt' },
  { id: 'APP-1039', fund: 'F-001', date: '2026-12-15', status: 'Đã duyệt' },
  { id: 'APP-1038', fund: 'F-002', date: '2026-12-14', status: 'Không duyệt' },
];
const events = [
  { title: 'Tiếp nhận hồ sơ APP-1042', time: '18/12/2026' },
  { title: 'Bắt đầu xét hồ sơ APP-1041', time: '17/12/2026' },
  { title: 'Duyệt hồ sơ APP-1040', time: '16/12/2026' },
];
const pages = { overview: 'Tổng quan', applications: 'Hồ sơ', funds: 'Quỹ học bổng', activity: 'Hoạt động' };
const styles = { 'Chờ xét': 'pending', 'Đang xét': 'review', 'Đã duyệt': 'approved', 'Không duyệt': 'rejected', 'Đang mở': 'approved' };
let page = 'overview';
let query = '';
let filter = 'Tất cả';
const content = document.querySelector('#content');
const dialog = document.querySelector('#detail-dialog');
const money = value => new Intl.NumberFormat('vi-VN').format(value) + ' tr';
const date = value => value.split('-').reverse().join('/');
const fundName = id => funds.find(fund => fund.id === id)?.name ?? id;
const pill = status => `<span class="pill ${styles[status]}">${status}</span>`;
const heading = (title, description) => `<p class="eyebrow">SCHOLARFUND WORKSPACE</p><h1>${title}</h1><p class="subtitle">${description}</p>`;
const metric = (icon, label, value, note) => `<div class="card"><div class="metric-icon" aria-hidden="true">${icon}</div><div class="metric-label">${label}</div><div class="metric-value">${value}</div><div class="metric-note">${note}</div></div>`;
function table(items) {
  if (!items.length) return '<div class="empty">Không có hồ sơ phù hợp.</div>';
  return `<div class="table-wrap"><table><thead><tr><th>Mã hồ sơ</th><th>Quỹ</th><th>Ngày nộp</th><th>Trạng thái</th><th></th></tr></thead><tbody>${items.map(app => `<tr><td class="id">${app.id}</td><td>${fundName(app.fund)}</td><td class="muted">${date(app.date)}</td><td>${pill(app.status)}</td><td><button class="text-button" data-detail="${app.id}">Chi tiết</button></td></tr>`).join('')}</tbody></table></div>`;
}
function eventList(items) {
  return items.map(event => `<div class="activity-row"><strong>${event.title}</strong><small>${event.time}</small></div>`).join('');
}
function renderOverview() {
  const budget = funds.reduce((sum, f) => sum + f.budget, 0);
  const awarded = funds.reduce((sum, f) => sum + f.awarded, 0);
  const pending = applications.filter(a => ['Chờ xét', 'Đang xét'].includes(a.status)).length;
  const percent = Math.round(awarded / budget * 100);
  return heading('Tổng quan', 'Theo dõi quỹ, hồ sơ và tiến độ xét học bổng tại một nơi.') +
    `<section class="hero"><div><p class="eyebrow">QUY TRÌNH XÉT HỌC BỔNG</p><h2>Không gian điều phối</h2><p>Khám phá luồng tiếp nhận và xét duyệt bằng dữ liệu minh họa.</p></div><button class="button" data-go="applications">Xem hồ sơ →</button></section>
    <section class="metrics" aria-label="Chỉ số tổng quan">
    ${metric('◇', 'Quỹ đang mở', funds.length, 'Quỹ mẫu đang hoạt động')}
    ${metric('▤', 'Tổng hồ sơ', applications.length, 'Trong danh sách mẫu')}
    ${metric('◷', 'Đang chờ xử lý', pending, 'Chờ xét hoặc đang xét')}
    ${metric('₫', 'Đã cấp', money(awarded), 'Đơn vị minh họa')}</section>
    <section class="panel"><div class="section-head"><div><h2>Hồ sơ gần đây</h2><p>Các hồ sơ mới nhất trong không gian mẫu</p></div><button class="text-button" data-go="applications">Xem tất cả →</button></div>${table(applications.slice(0, 4))}</section>
    <div class="split"><section class="panel"><div class="section-head"><h2>Phân bổ ngân sách</h2><button class="text-button" data-go="funds">Xem quỹ →</button></div><strong>${money(awarded)} / ${money(budget)}</strong><div class="bar"><span style="width:${percent}%"></span></div><div class="notice">Đã cấp ${percent}% ngân sách mẫu</div></section>
    <section class="panel"><div class="section-head"><h2>Hoạt động mới</h2><button class="text-button" data-go="activity">Xem thêm →</button></div>${eventList(events.slice(0, 3))}</section></div>`;
}
function updateTable() {
  const items = applications.filter(a => (filter === 'Tất cả' || a.status === filter) &&
    `${a.id} ${fundName(a.fund)}`.toLowerCase().includes(query.toLowerCase()));
  document.querySelector('#results').innerHTML = table(items);
}
function renderApplications() {
  return heading('Hồ sơ học bổng', 'Tra cứu và xem tiến độ xử lý hồ sơ mẫu.') +
    `<section class="panel"><div class="filters"><input id="search" aria-label="Tìm hồ sơ" placeholder="Tìm mã hồ sơ hoặc quỹ" /><select id="status-filter" aria-label="Lọc trạng thái">${['Tất cả', ...Object.keys(styles).slice(0, 4)].map(s => `<option>${s}</option>`).join('')}</select></div><div id="results"></div></section>`;
}
function renderFunds() {
  return heading('Quỹ học bổng', 'Theo dõi ngân sách, số suất và phiên bản tiêu chí của từng quỹ mẫu.') +
    funds.map(f => `<section class="panel"><div class="section-head"><div><h2>${f.name}</h2><p>${f.id} · Tiêu chí ${f.criteria}</p></div>${pill(f.status)}</div><strong>${money(f.awarded)} / ${money(f.budget)}</strong><div class="bar"><span style="width:${f.awarded / f.budget * 100}%"></span></div><div class="notice">${f.slots} / ${f.cap} suất đã cấp · Đơn vị minh họa</div></section>`).join('');
}
function render() {
  document.querySelector('#crumb').textContent = pages[page];
  document.querySelectorAll('[data-page]').forEach(button => {
    button.classList.toggle('active', button.dataset.page === page);
    if (button.dataset.page === page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (page === 'overview') content.innerHTML = renderOverview();
  if (page === 'funds') content.innerHTML = renderFunds();
  if (page === 'activity') content.innerHTML = heading('Hoạt động', 'Lịch sử thao tác trong phiên demo.') + `<section class="panel">${eventList(events)}</section>`;
  if (page === 'applications') {
    content.innerHTML = renderApplications();
    document.querySelector('#search').value = query;
    document.querySelector('#status-filter').value = filter;
    updateTable();
  }
}
function showDetail(id) {
  const app = applications.find(a => a.id === id);
  if (!app) return;
  document.querySelector('#dialog-content').innerHTML = `<p class="eyebrow">HỒ SƠ MẪU</p><h2>${app.id}</h2><p>${fundName(app.fund)}</p><p>Ngày nộp · ${date(app.date)}</p>${pill(app.status)}
    ${app.status === 'Chờ xét' ? `<div class="actions"><button class="button" data-update="${id}" data-status="Đang xét">Bắt đầu xét</button></div>` : ''}
    ${app.status === 'Đang xét' ? `<div class="actions"><button class="button" data-update="${id}" data-status="Đã duyệt">Duyệt mẫu</button><button class="button secondary" data-update="${id}" data-status="Không duyệt">Từ chối mẫu</button></div>` : ''}
    <p class="notice">Thao tác chỉ thay đổi dữ liệu trong phiên trình duyệt.</p>`;
  dialog.showModal();
}
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.page || button.dataset.go) {
    page = button.dataset.page || button.dataset.go;
    query = ''; filter = 'Tất cả'; render();
  }
  if (button.dataset.detail) showDetail(button.dataset.detail);
  if (button.dataset.update) {
    const app = applications.find(a => a.id === button.dataset.update);
    const next = button.dataset.status;
    if (!app || !(app.status === 'Chờ xét' && next === 'Đang xét' || app.status === 'Đang xét' && ['Đã duyệt', 'Không duyệt'].includes(next))) return;
    app.status = next;
    events.unshift({ title: `${app.id} · ${next}`, time: new Date().toLocaleString('vi-VN') });
    dialog.close(); render();
  }
});
document.addEventListener('input', event => {
  if (event.target.id === 'search') { query = event.target.value; updateTable(); }
});
document.addEventListener('change', event => {
  if (event.target.id === 'status-filter') { filter = event.target.value; updateTable(); }
});
render();
