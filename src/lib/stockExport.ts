/**
 * Download the stock CSV through fetch so it works in both the real app (cookie
 * auth, manager only) and the browser-only demo (where /api is intercepted and
 * there is no server to stream a file from). Uses the same endpoint in both.
 */
export async function downloadStockCsv(params: { status?: string; areaId?: string }) {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  if (params.areaId) search.set('areaId', params.areaId);
  const query = search.toString();
  const res = await fetch(`/api/stock/export.csv${query ? `?${query}` : ''}`);
  if (!res.ok) return;
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match ? match[1] : 'stock.csv';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
