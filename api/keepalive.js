// Daily heartbeat so the free Supabase project never looks idle and gets paused.
// Vercel calls this once a day (see "crons" in vercel.json). It does one small write and one small read,
// and reports only which days have page views counted. No totals, nothing personal.
const { storeReady, db, day } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ ok: false });
  if (!storeReady()) return res.status(503).json({ ok: false, reason: 'not_configured' });
  try {
    // Write: a throwaway row in the throttle table that expires in a minute.
    await db('rpc/jc_limit', { p_key: 'keepalive', p_window: 60 });
    // Read: which of the last 14 days have page views recorded.
    const since = day(new Date(Date.now() - 13 * 86400000));
    const rows = await db('jc_counts?select=day&kind=eq.event&key=eq.view&day=gte.' + since + '&order=day.desc');
    const days = (rows || []).map((r) => r.day);
    return res.status(200).json({ ok: true, today: day(), latest_day_counted: days[0] || null, days_counted_last_14: days.length });
  } catch (err) {
    console.error('keepalive failed:', err.message);
    return res.status(502).json({ ok: false, reason: 'store' });
  }
};
