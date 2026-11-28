import { supabase } from './supabase.js';

// Only the public form fields are sent. Database defaults set id, status, and timestamps.
export async function submitReport(report) {
  const { error } = await supabase.from('reports').insert({
    first_name: report.first_name,
    last_name: report.last_name,
    phone: report.phone,
    location: report.location,
    map_url: report.map_url,
    description: report.description,
  });

  if (error) throw error;
}
