import { onAuthStateChange, signInAdmin, signOutAdmin, verifyAdmin } from './admin-auth.js';
import { deleteReport, fetchReports, updateReportStatus } from './admin-reports-api.js';
import { supabase } from './supabase.js';

const loginPanel = document.querySelector('#login-panel');
const loginForm = document.querySelector('#login-form');
const loginMessage = document.querySelector('#login-message');
const loginButton = loginForm.querySelector('button[type="submit"]');
const loginButtonLabel = loginButton.querySelector('.button-label');
const loginSpinner = loginButton.querySelector('.button-spinner');
const loadingPanel = document.querySelector('#admin-loading');
const dashboard = document.querySelector('#dashboard');
const dashboardMessage = document.querySelector('#dashboard-message');
const reportsBody = document.querySelector('#reports-body');
const logoutButton = document.querySelector('#logout-button');
const refreshButton = document.querySelector('#refresh-button');
const searchInput = document.querySelector('#report-search');
const statusFilter = document.querySelector('#status-filter');
const dialog = document.querySelector('#report-dialog');
const detailList = document.querySelector('#detail-list');

const STATUSES = [
  ['pending', 'รอดำเนินการ'],
  ['in_progress', 'กำลังดำเนินการ'],
  ['completed', 'เสร็จสิ้น'],
];

let reports = [];
let authorizationRun = 0;

function showMessage(element, text, type = 'error') {
  element.textContent = text;
  element.className = `message message-${type}`;
  element.setAttribute('role', type === 'error' ? 'alert' : 'status');
  element.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
  element.hidden = false;
}

function showLogin(message = '') {
  loginPanel.hidden = false;
  loadingPanel.hidden = true;
  dashboard.hidden = true;
  logoutButton.hidden = true;
  if (message) showMessage(loginMessage, message);
}

function showLoading() {
  loginPanel.hidden = true;
  dashboard.hidden = true;
  logoutButton.hidden = true;
  loadingPanel.hidden = false;
}

function clearPrivateData() {
  reports = [];
  reportsBody.replaceChildren();
  updateStatistics();
  detailList.replaceChildren();
  if (dialog.open) dialog.close();
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? 'ไม่ทราบ' : new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function updateStatistics() {
  const counts = {
    pending: reports.filter((report) => report.status === 'pending').length,
    in_progress: reports.filter((report) => report.status === 'in_progress').length,
    completed: reports.filter((report) => report.status === 'completed').length,
  };
  const total = reports.length;
  document.querySelector('#total-count').textContent = String(total);
  document.querySelector('#pending-count').textContent = String(counts.pending);
  document.querySelector('#progress-count').textContent = String(counts.in_progress);
  document.querySelector('#completed-count').textContent = String(counts.completed);
  document.querySelector('#chart-total').textContent = String(total);
  document.querySelector('#chart-pending-count').textContent = String(counts.pending);
  document.querySelector('#chart-progress-count').textContent = String(counts.in_progress);
  document.querySelector('#chart-completed-count').textContent = String(counts.completed);

  const pendingShare = total ? counts.pending / total * 100 : 0;
  const progressShare = total ? counts.in_progress / total * 100 : 0;
  const completedShare = total ? counts.completed / total * 100 : 0;
  const chart = document.querySelector('#status-chart');
  chart.style.setProperty('--pending-share', `${pendingShare}%`);
  chart.style.setProperty('--progress-share', `${progressShare}%`);
  chart.style.setProperty('--completed-share', `${completedShare}%`);
  chart.setAttribute('aria-label', `รายงานทั้งหมด ${total} รายการ: ยังไม่ดำเนินการ ${counts.pending} รายการ, กำลังดำเนินการ ${counts.in_progress} รายการ, ดำเนินการไปแล้ว ${counts.completed} รายการ`);
}

function createStatusSelect(report) {
  const select = document.createElement('select');
  select.className = 'status-select';
  select.dataset.action = 'status';
  select.dataset.reportId = report.id;
  select.setAttribute('aria-label', `สถานะของรายงานจาก ${report.first_name} ${report.last_name}`);

  for (const [value, label] of STATUSES) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    option.selected = report.status === value;
    select.append(option);
  }
  return select;
}

function createCell(text) {
  const cell = document.createElement('td');
  cell.textContent = text || '-';
  return cell;
}

function renderReports() {
  reportsBody.replaceChildren();
  if (!reports.length) {
    const row = document.createElement('tr');
    const cell = createCell('ยังไม่มีรายงาน');
    cell.colSpan = 5;
    row.append(cell);
    reportsBody.append(row);
    updateStatistics();
    return;
  }

  const query = searchInput.value.trim().toLocaleLowerCase();
  const selectedStatus = statusFilter.value;
  const visibleReports = reports.filter((report) => {
    const matchesStatus = selectedStatus === 'all' || report.status === selectedStatus;
    const haystack = [report.first_name, report.last_name, report.phone, report.location, report.map_url, report.description]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();
    return matchesStatus && (!query || haystack.includes(query));
  });

  if (!visibleReports.length) {
    const row = document.createElement('tr');
    const cell = createCell('ไม่พบรายงานที่ตรงกับตัวกรอง');
    cell.colSpan = 5;
    row.append(cell);
    reportsBody.append(row);
    updateStatistics();
    return;
  }

  for (const report of visibleReports) {
    const row = document.createElement('tr');
    row.append(createCell(`${report.first_name} ${report.last_name}`));
    row.append(createCell(report.location));
    row.append(createCell(formatDate(report.created_at)));

    const statusCell = document.createElement('td');
    statusCell.append(createStatusSelect(report));
    row.append(statusCell);

    const actions = document.createElement('td');
    actions.className = 'row-actions';
    const detailsButton = document.createElement('button');
    detailsButton.type = 'button';
    detailsButton.className = 'text-button';
    detailsButton.dataset.action = 'details';
    detailsButton.dataset.reportId = report.id;
    detailsButton.textContent = 'ดูรายละเอียด';
    actions.append(detailsButton);

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'text-button text-button-danger';
    deleteButton.dataset.action = 'delete';
    deleteButton.dataset.reportId = report.id;
    deleteButton.textContent = 'ลบ';
    actions.append(deleteButton);
    row.append(actions);
    reportsBody.append(row);
  }
  updateStatistics();
}

async function loadReports() {
  refreshButton.disabled = true;
  showMessage(dashboardMessage, 'กำลังโหลดรายงาน...', 'info');
  try {
    reports = await fetchReports();
    renderReports();
    dashboardMessage.hidden = true;
  } catch {
    reports = [];
    reportsBody.replaceChildren();
    updateStatistics();
    showMessage(dashboardMessage, 'โหลดรายงานไม่สำเร็จ ระบบยังคงปิดข้อมูลไว้ กรุณาลองโหลดอีกครั้ง');
  } finally {
    refreshButton.disabled = false;
  }
}

async function authorizeAndShowDashboard() {
  const thisRun = ++authorizationRun;
  showLoading();
  loginMessage.hidden = true;
  dashboardMessage.hidden = true;

  try {
    const authorized = await verifyAdmin();
    if (thisRun !== authorizationRun) return;
    if (!authorized) {
      await signOutAdmin();
      showLogin('บัญชีนี้ไม่ได้รับอนุญาตให้เข้าถึงแดชบอร์ดผู้ดูแลระบบ');
      return;
    }

    dashboard.hidden = false;
    loadingPanel.hidden = true;
    logoutButton.hidden = false;
    await loadReports();
  } catch {
    if (thisRun !== authorizationRun) return;
    try { await signOutAdmin(); } catch { /* Keep the dashboard closed if sign-out cannot reach the server. */ }
    showLogin('ตรวจสอบสิทธิ์ผู้ดูแลระบบไม่สำเร็จ กรุณาเข้าสู่ระบบอีกครั้ง');
  }
}

function addDetail(label, value) {
  const term = document.createElement('dt');
  term.textContent = label;
  const description = document.createElement('dd');

  if (label === 'ลิงก์ Google Maps' && value) {
    try {
      const url = new URL(value);
      if (['http:', 'https:'].includes(url.protocol)) {
        const link = document.createElement('a');
        link.href = url.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = value;
        description.append(link);
      } else {
        description.textContent = value;
      }
    } catch {
      description.textContent = value;
    }
  } else {
    description.textContent = value || '-';
  }

  detailList.append(term, description);
}

async function showDetails(report) {
  detailList.replaceChildren();
  addDetail('ชื่อ', report.first_name);
  addDetail('นามสกุล', report.last_name);
  addDetail('เบอร์โทรศัพท์', report.phone);
  addDetail('สถานที่', report.location);
  addDetail('ลิงก์ Google Maps', report.map_url);
  addDetail('รายละเอียดเพิ่มเติม', report.description);
  if (report.photo_path) {
    const term = document.createElement('dt');
    term.textContent = 'รูปภาพ';
    const description = document.createElement('dd');
    description.textContent = 'กำลังโหลดรูปภาพ...';
    detailList.append(term, description);
    try {
      const { data, error } = await supabase.storage.from('report-images').createSignedUrl(report.photo_path, 300);
      if (error) throw error;
      const image = document.createElement('img');
      image.className = 'report-photo';
      image.src = data.signedUrl;
      image.alt = 'รูปที่แนบมากับรายงาน';
      description.replaceChildren(image);
    } catch {
      description.textContent = 'เปิดรูปภาพไม่สำเร็จ';
    }
  }
  addDetail('สถานะ', STATUSES.find(([value]) => value === report.status)?.[1] ?? report.status);
  addDetail('วันที่แจ้ง', formatDate(report.created_at));
  addDetail('แก้ไขล่าสุด', formatDate(report.updated_at));
  dialog.showModal();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  loginMessage.hidden = true;
  if (!loginForm.reportValidity()) return;

  loginButton.disabled = true;
  loginButtonLabel.textContent = 'กำลังเข้าสู่ระบบ...';
  loginSpinner.hidden = false;
  const formData = new FormData(loginForm);

  try {
    await signInAdmin(String(formData.get('email')).trim(), String(formData.get('password')));
    await authorizeAndShowDashboard();
  } catch {
    showLogin('เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบอีเมลและรหัสผ่าน');
  } finally {
    loginButton.disabled = false;
    loginButtonLabel.textContent = 'เข้าสู่ระบบ';
    loginSpinner.hidden = true;
  }
});

logoutButton.addEventListener('click', async () => {
  logoutButton.disabled = true;
  authorizationRun += 1;
  clearPrivateData();
  showLogin('กำลังออกจากระบบ...');
  try {
    const confirmed = await signOutAdmin();
    showLogin(confirmed ? 'ออกจากระบบแล้ว' : 'ออกจากระบบบนอุปกรณ์นี้แล้ว แต่ยังยืนยันกับเซิร์ฟเวอร์ไม่ได้');
  } catch {
    showLogin('ล้างเซสชันไม่สำเร็จ กรุณาปิดหน้านี้แล้วลองออกจากระบบอีกครั้ง');
  } finally {
    logoutButton.disabled = false;
  }
});

refreshButton.addEventListener('click', loadReports);

reportsBody.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const report = reports.find((item) => item.id === button.dataset.reportId);
  if (!report) return;

  if (button.dataset.action === 'details') {
    showDetails(report);
    return;
  }

  if (button.dataset.action === 'delete') {
    if (!window.confirm('ต้องการลบรายงานนี้หรือไม่ การลบไม่สามารถย้อนกลับได้')) return;
    button.disabled = true;
    try {
      await deleteReport(report.id);
      showMessage(dashboardMessage, 'ลบรายงานแล้ว', 'success');
      await loadReports();
    } catch {
      showMessage(dashboardMessage, 'ลบรายงานไม่สำเร็จ กรุณาตรวจสอบสิทธิ์แล้วลองอีกครั้ง');
    } finally {
      button.disabled = false;
    }
  }
});

reportsBody.addEventListener('change', async (event) => {
  const select = event.target.closest('select[data-action="status"]');
  if (!select) return;
  const report = reports.find((item) => item.id === select.dataset.reportId);
  if (!report) return;

  const previousStatus = report.status;
  const nextStatus = select.value;
  select.disabled = true;
  try {
    const updatedAt = await updateReportStatus(report.id, nextStatus);
    report.status = nextStatus;
    report.updated_at = updatedAt;
    renderReports();
    showMessage(dashboardMessage, 'อัปเดตสถานะรายงานแล้ว', 'success');
  } catch {
    select.value = previousStatus;
    showMessage(dashboardMessage, 'อัปเดตสถานะไม่สำเร็จ กรุณาตรวจสอบสิทธิ์แล้วลองอีกครั้ง');
  } finally {
    select.disabled = false;
  }
});

searchInput.addEventListener('input', renderReports);
statusFilter.addEventListener('change', renderReports);
document.querySelector('#clear-filters').addEventListener('click', () => {
  searchInput.value = '';
  statusFilter.value = 'all';
  renderReports();
  searchInput.focus();
});

document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT' || !session) {
    authorizationRun += 1;
    clearPrivateData();
    showLogin();
  } else if (event === 'TOKEN_REFRESHED') {
    window.setTimeout(() => void authorizeAndShowDashboard(), 0);
  }
});

const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
if (sessionError) {
  showLogin('ตรวจสอบเซสชันไม่สำเร็จ กรุณาลองอีกครั้ง');
} else if (sessionData.session) {
  await authorizeAndShowDashboard();
} else {
  showLogin();
}
