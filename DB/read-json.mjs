export async function readJson(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') return null;
  let body = '';
  request.setEncoding('utf8');
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 4096) return null;
  }
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}
