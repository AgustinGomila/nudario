/** serve.mjs — Servidor estático para desarrollo: `npm start [puerto]`. Solo escucha en esta máquina. */
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.argv[2] ?? 8080);
/** Lo que se muestra si no está lo pedido, como en GitHub Pages. */
const MISSING_PAGE = resolve(ROOT, '404.html');
const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json'
};

createServer(async (request, response) => {
    try {
        const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname).slice(1) || 'index.html';
        const file = resolve(ROOT, path);
        if (!file.startsWith(resolve(ROOT) + sep)) throw new Error('fuera de la carpeta');
        const body = await readFile(file);
        response.writeHead(200, {
            'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
            'Cache-Control': 'no-store'
        });
        response.end(body);
    } catch {
        response.writeHead(404, {'Content-Type': TYPES['.html']}).end(await readFile(MISSING_PAGE));
    }
}).listen(PORT, '127.0.0.1', () => console.log(`Nudario en http://localhost:${PORT}`));
