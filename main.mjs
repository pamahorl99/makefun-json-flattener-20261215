import { readFileSync, readdirSync, openSync, writeSync, closeSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const file = readdirSync(inDir)[0];
const data = JSON.parse(readFileSync(inDir + '/' + file, 'utf8'));

const NEEDS_QUOTE = /[",\r\n]/;
const colByName = Object.create(null);
const names = [];
const rows = [];

function assignCol(node) {
  let col = colByName[node.name];
  if (col === undefined) {
    col = names.length;
    colByName[node.name] = col;
    names.push(node.name);
  }
  node.col = col;
  return col;
}

function esc(v) {
  return NEEDS_QUOTE.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v;
}

function walk(obj, node, row) {
  const kids = node.kids;
  for (const k in obj) {
    const v = obj[k];
    let child = kids[k];
    if (child === undefined) {
      child = {
        name: node.name ? node.name + '.' + k : k,
        col: -1,
        kids: Object.create(null),
      };
      kids[k] = child;
    }
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      walk(v, child, row);
    } else {
      const col = child.col < 0 ? assignCol(child) : child.col;
      row.push(
        col,
        v === null ? '' : typeof v === 'string' ? esc(v)
          : typeof v === 'object' ? esc(JSON.stringify(v)) : '' + v,
      );
    }
  }
}

const root = { name: '', col: -1, kids: Object.create(null) };
for (let i = 0; i < data.length; i++) {
  const row = [];
  walk(data[i], root, row);
  rows.push(row);
}

const ncol = names.length;
const sorted = names.slice().sort();
const pos = new Array(ncol);
for (let i = 0; i < ncol; i++) pos[colByName[sorted[i]]] = i;

const fd = openSync(outDir + '/' + file.replace(/\.in$/, '.out'), 'w');
let buf = [sorted.map(esc).join(',')];
const cells = new Array(ncol).fill('');
for (let r = 0; r < rows.length; r++) {
  const row = rows[r];
  for (let i = 0; i < row.length; i += 2) cells[pos[row[i]]] = row[i + 1];
  buf.push(cells.join(','));
  for (let i = 0; i < row.length; i += 2) cells[pos[row[i]]] = '';
  if (buf.length >= 256) {
    writeSync(fd, buf.join('\n') + '\n');
    buf = [];
  }
}
if (buf.length) writeSync(fd, buf.join('\n') + '\n');
closeSync(fd);
