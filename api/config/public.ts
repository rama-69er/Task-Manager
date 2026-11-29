const MASTER_GOOGLE_DOC_ID =
  process.env.GOOGLE_DOCS_MASTER_ID || '1KHKbv7KbC7oJO90zfOoTkTdOKl1if0nfkIpcTV_o7l4';

export default function handler(req: any, res: any) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const suffix = MASTER_GOOGLE_DOC_ID.slice(-6);
  res.status(200).json({
    appName: "Team's Task Manager",
    masterDocConfigured: Boolean(MASTER_GOOGLE_DOC_ID),
    masterDocHint: `...${suffix}`,
  });
}
