import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const meta = JSON.parse(fs.readFileSync(path.join(root, 'reader.json'), 'utf8'));
const version = process.env.GITHUB_REF_NAME || meta.version || 'v1';
const skip = new Set(['.git', 'node_modules', '.github', 'scripts', 'manifest.json']);
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full); continue; }
    const buf = fs.readFileSync(full);
    if (buf.byteLength > 25 * 1024 * 1024) throw new Error(`Too large: ${full}`);
    files.push({
      path: path.relative(root, full).replaceAll('\\', '/'),
      bytes: buf.byteLength,
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    });
  }
}
walk(root);
files.sort((a, b) => a.path.localeCompare(b.path));
fs.writeFileSync(
  path.join(root, 'manifest.json'),
  JSON.stringify({ schema: 1, slug: meta.slug, version, gitCommit: process.env.GITHUB_SHA ?? null, generatedAt: new Date().toISOString(), files }, null, 2) + '\n'
);
console.log(`manifest.json: ${files.length} files, version ${version}`);
