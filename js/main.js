import { submitReport } from './public-reports-api.js';

const form = document.querySelector('#report-form');
const message = document.querySelector('#form-message');
const submitButton = form.querySelector('button[type="submit"]');
const buttonLabel = submitButton.querySelector('.button-label');
const buttonSpinner = submitButton.querySelector('.button-spinner');
let isSubmitting = false;

function showMessage(text, type) {
  message.textContent = text;
  message.className = `message message-${type}`;
  message.setAttribute('role', type === 'error' ? 'alert' : 'status');
  message.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
  message.hidden = false;
}

function setSubmitting(isSubmitting) {
  submitButton.disabled = isSubmitting;
  form.setAttribute('aria-busy', String(isSubmitting));
  buttonSpinner.hidden = !isSubmitting;
  buttonLabel.textContent = isSubmitting ? 'กำลังส่งรายงาน...' : 'ส่งรายงาน';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (isSubmitting) return;
  message.hidden = true;

  if (!form.reportValidity()) return;

  const values = new FormData(form);
  const mapUrl = String(values.get('map_url') ?? '').trim();
  if (mapUrl) {
    try {
      const parsed = new URL(mapUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Invalid map URL');
    } catch {
      document.querySelector('#map-url').setCustomValidity('กรุณาใส่ลิงก์แผนที่ที่ขึ้นต้นด้วย http:// หรือ https://');
      document.querySelector('#map-url').reportValidity();
      document.querySelector('#map-url').addEventListener('input', (e) => e.currentTarget.setCustomValidity(''), { once: true });
      return;
    }
  }

  const report = {
    first_name: String(values.get('first_name') ?? '').trim(),
    last_name: String(values.get('last_name') ?? '').trim(),
    phone: String(values.get('phone') ?? '').trim(),
    location: String(values.get('location') ?? '').trim(),
    map_url: mapUrl || null,
    description: String(values.get('description') ?? '').trim() || null,
  };

  if (!report.first_name || !report.last_name || !report.phone || !report.location) {
    showMessage('กรุณากรอกข้อมูลในช่องที่จำเป็นให้ครบถ้วน', 'error');
    return;
  }

  isSubmitting = true;
  setSubmitting(true);
  try {
    await submitReport(report);
    form.reset();
    showMessage('ส่งรายงานเรียบร้อยแล้ว ขอบคุณที่ช่วยแจ้งข้อมูล', 'success');
  } catch {
    showMessage('ยังส่งรายงานไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง', 'error');
  } finally {
    isSubmitting = false;
    setSubmitting(false);
  }
});
