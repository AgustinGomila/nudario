/** Ninguna línea pasa del largo que pide .editorconfig. */
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {test} from 'node:test';

const ROOT = new URL('../', import.meta.url);
const FOLDERS = ['.claude/hooks', '.claude/skills', 'docs', 'en', 'src', 'styles', 'tests', 'tools'];
/** Lo que no se puede partir: una fila de una tabla y la descripción de una skill. */
const WHOLE = /^(\||description: )/;

test('ninguna línea es más larga que el máximo', () => {
    const limit = Number(/^max_line_length = (\d+)$/m.exec(readFileSync(new URL('.editorconfig', ROOT), 'utf8'))[1]);
    const paths = ['.', ...FOLDERS].flatMap((folder) => (
        readdirSync(new URL(`${folder}/`, ROOT), {recursive: folder !== '.'}).map((file) => `${folder}/${file}`)));
    const files = paths.filter((path) => /\.(m?js|css|html|md)$/.test(path));
    assert.ok(files.length > 100);
    const long = files.flatMap((file) => readFileSync(new URL(file.replaceAll('\\', '/'), ROOT), 'utf8').split('\n')
        .flatMap((line, k) => ([...line].length > limit && !WHOLE.test(line) ? [`${file}:${k + 1}`] : [])));
    assert.deepEqual(long, []);
});
