import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const port = Number(process.env.PORT || 8767);
const page = new URL('index.html', import.meta.url);
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  if (pathname !== '/' && pathname !== '/index.html') {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const html = await readFile(page);
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    response.end(html);
  } catch (error) {
    console.error(error);
    response.writeHead(500).end('Run npm run build to generate index.html.');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Aquora is running at http://localhost:${port}`);
});
