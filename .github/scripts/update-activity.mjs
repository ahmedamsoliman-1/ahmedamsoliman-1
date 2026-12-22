import { readFile, writeFile } from 'node:fs/promises';

const OWNER = 'ahmedamsoliman-1';
const README = 'README.md';
const START = '<!-- RECENT:START -->';
const END = '<!-- RECENT:END -->';
const EXCLUDE = new Set(['ahmedamsoliman-1', 'aamsdn-playground']);
const MAX_DAYS = 45;
const MAX_ITEMS = 6;

const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('GITHUB_TOKEN is required');

const res = await fetch(
  `https://api.github.com/users/${OWNER}/repos?per_page=100&sort=pushed`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'profile-readme-updater',
    },
  },
);

if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
const repos = await res.json();

const cutoff = Date.now() - MAX_DAYS * 86400_000;

const rows = repos
  .filter((r) => !r.fork && !r.archived && !EXCLUDE.has(r.name))
  .filter((r) => r.description && r.description.trim().length > 0)
  .filter((r) => r.pushed_at && new Date(r.pushed_at).getTime() >= cutoff)
  .slice(0, MAX_ITEMS)
  .map((r) => {
    const when = r.pushed_at.slice(0, 10);
    const lang = r.language ? ` \`${r.language}\`` : '';
    const desc = r.description ? ` — ${r.description}` : '';
    return `- **[${r.name}](${r.html_url})**${desc}${lang} · ${when}`;
  });

const block = rows.length ? rows.join('\n') : '_Nothing pushed in the last 45 days._';

const md = await readFile(README, 'utf8');
const start = md.indexOf(START);
const end = md.indexOf(END);
if (start === -1 || end === -1 || end < start) {
  throw new Error(`Markers missing or out of order in ${README}`);
}

const next = `${md.slice(0, start + START.length)}\n${block}\n${md.slice(end)}`;
if (next === md) {
  console.log('No change.');
  process.exit(0);
}

await writeFile(README, next);
console.log(`Updated recent activity with ${rows.length} entries.`);
