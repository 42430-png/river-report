import { supabase } from './supabase.js';

// Only the public form fields are sent. Database defaults set id, status, and timestamps.
export async function submitReport(report) {
  let photoPath = null;
  if (report.photo) {
    const extension = report.photo.type === 'image/jpeg' ? 'jpg' : report.photo.type.split('/')[1];
    photoPath = `reports/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from('report-images')
      .upload(photoPath, report.photo, { contentType: report.photo.type, upsert: false });
    if (uploadError) throw uploadError;
  }

  const { error } = await supabase.from('reports').insert({
    first_name: report.first_name,
    last_name: report.last_name,
    phone: report.phone,
    location: report.location,
    map_url: report.map_url,
    description: report.description,
    photo_path: photoPath,
  });

  if (error) {
    if (photoPath) await supabase.storage.from('report-images').remove([photoPath]);
    throw error;
  }
}
