import { supabase } from './supabase.js';

const STATUSES = new Set(['pending', 'in_progress', 'completed']);
const REPORT_FIELDS = 'id,first_name,last_name,phone,location,map_url,description,photo_path,status,created_at,updated_at';

export async function fetchReports() {
  const pageSize = 500;
  const reports = [];
  let totalCount = null;

  for (let offset = 0; ; ) {
    const { data, error, count } = await supabase
      .from('reports')
      .select(REPORT_FIELDS, { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;
    if (totalCount === null && count !== null) totalCount = count;
    if (!data?.length) break;
    reports.push(...data);
    offset += data.length;
    if (totalCount !== null && reports.length >= totalCount) break;
    if (totalCount === null && data.length < pageSize) break;
  }

  return reports;
}

export async function updateReportStatus(id, status) {
  if (!STATUSES.has(status)) throw new Error('Invalid report status.');
  const updatedAt = new Date().toISOString();

  const { data, error } = await supabase
    .from('reports')
    .update({ status, updated_at: updatedAt })
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Report was not updated.');
  return updatedAt;
}

export async function deleteReport(id) {
  const { data, error } = await supabase
    .from('reports')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Report was not deleted.');
}
