/** idea.mjs — Dónde está IntelliJ IDEA. */

import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

/** El ejecutable de la más nueva, en las rutas habituales de Windows, o el de IDEA_PATH. */
export function findIdea() {
    if (process.env.IDEA_PATH) return process.env.IDEA_PATH;
    const {LOCALAPPDATA, PROGRAMFILES} = process.env;
    const folders = [LOCALAPPDATA && join(LOCALAPPDATA, 'Programs'), PROGRAMFILES && join(PROGRAMFILES, 'JetBrains')];
    const found = folders
        .filter((folder) => folder && existsSync(folder))
        .flatMap((folder) => readdirSync(folder).filter((n) => n.startsWith('IntelliJ')).map((n) => join(folder, n)))
        .filter((ide) => existsSync(join(ide, 'bin/idea64.exe')) && existsSync(join(ide, 'product-info.json')))
        .map((ide) => ({ide, version: JSON.parse(readFileSync(join(ide, 'product-info.json'), 'utf8')).version}))
        .sort((a, b) => b.version.localeCompare(a.version, 'en', {numeric: true}));
    if (!found.length) throw new Error('No encontré IntelliJ IDEA: indicá su ejecutable en IDEA_PATH');
    return join(found[0].ide, 'bin/idea64.exe');
}
