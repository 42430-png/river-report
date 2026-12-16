import { submitReport } from './public-reports-api.js';

const form = document.querySelector('#report-form');
const message = document.querySelector('#form-message');
const submitButton = form.querySelector('button[type="submit"]');
const buttonLabel = submitButton.querySelector('.button-label');
const buttonSpinner = submitButton.querySelector('.button-spinner');
const photoInput = document.querySelector('#photo');
const photoPreview = document.querySelector('#photo-preview');
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
let isSubmitting = false;
let photoPreviewUrl = null;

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

  const photo = photoInput.files?.[0] ?? null;
  if (photo && (!ALLOWED_PHOTO_TYPES.has(photo.type) || photo.size > MAX_PHOTO_SIZE)) {
    showMessage('กรุณาเลือกรูป JPG, PNG หรือ WebP ที่มีขนาดไม่เกิน 5 MB', 'error');
    return;
  }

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
    photo,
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
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    photoPreviewUrl = null;
    photoPreview.hidden = true;
    photoPreview.removeAttribute('src');
    showMessage('ส่งรายงานเรียบร้อยแล้ว ขอบคุณที่ช่วยแจ้งข้อมูล', 'success');
  } catch (error) {
    if (error?.stage === 'photo-upload') {
      console.error('Report photo upload failed:', error.cause);
      showMessage('อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่ หรือลองส่งรายงานโดยไม่แนบรูป', 'error');
    } else if (error?.stage === 'report-save') {
      console.error('Report database insert failed:', error.cause);
      showMessage('บันทึกรายงานไม่สำเร็จ กรุณาลองอีกครั้ง หากยังไม่ได้ให้แจ้งผู้ดูแลระบบ', 'error');
    } else {
      console.error('Report submission failed:', error);
      showMessage('ยังส่งรายงานไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง', 'error');
    }
  } finally {
    isSubmitting = false;
    setSubmitting(false);
  }
});

photoInput.addEventListener('change', () => {
  if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
  photoPreviewUrl = null;
  const photo = photoInput.files?.[0];
  if (!photo) {
    photoPreview.hidden = true;
    photoPreview.removeAttribute('src');
    return;
  }
  if (!ALLOWED_PHOTO_TYPES.has(photo.type) || photo.size > MAX_PHOTO_SIZE) {
    photoPreview.hidden = true;
    photoPreview.removeAttribute('src');
    showMessage('กรุณาเลือกรูป JPG, PNG หรือ WebP ที่มีขนาดไม่เกิน 5 MB', 'error');
    photoInput.value = '';
    return;
  }
  photoPreviewUrl = URL.createObjectURL(photo);
  photoPreview.src = photoPreviewUrl;
  photoPreview.hidden = false;
});
