export function ApiDocs() {
  const example = JSON.stringify({text: 'Barack Obama visited Berlin. Contact demo@example.com', confidenceThreshold:0.5},null,2);
  return <section className="space-y-6">
    <h1 className="text-3xl font-bold">Local API</h1>
    <p>Base URL: <code>{window.location.origin}</code>. Use sample data only. This local API has no authentication and saves analyzed documents to SQLite.</p>
    <pre className="rounded-xl bg-zinc-900 p-5 overflow-auto text-indigo-200">POST /api/analyze{"\n"}Content-Type: application/json{"\n\n"}{example}</pre>
    <p>Each entity has a label, confidence, source and start/end offsets in the returned normalized text. The end offset is exclusive.</p>
    <dl className="space-y-4">{[
      ['GET /health','Model and database status'],
      ['POST /api/batch-extract','JSON with a texts array of up to 50 strings'],
      ['POST /api/upload','One multipart file named file (TXT, CSV, JSON or text PDF)'],
      ['GET /api/analytics','Document counts, entity frequencies and relationships'],
      ['POST /api/evaluate','Run four built-in samples with an empty JSON object']
    ].map(([route,details])=><div key={route}><dt className="font-mono text-indigo-300">{route}</dt><dd>{details}</dd></div>)}</dl>
  </section>;
}
