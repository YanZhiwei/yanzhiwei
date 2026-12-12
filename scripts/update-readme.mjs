// 更新 README 中「最近发布」区块，由 .github/workflows/update-readme.yml 每周运行。
// 数据来源：GitHub Releases API；只改 releases:start / releases:end 之间的内容。
import { readFile, writeFile } from "node:fs/promises";

const OWNER = "YanZhiwei";
const REPOS = ["speckit-delivery", "spawn-join"];
const START = "<!-- releases:start -->";
const END = "<!-- releases:end -->";
const TARGETS = [
  { file: "../README.md", prefix: "**最近发布：** ", separator: " ｜ " },
  { file: "../README.en.md", prefix: "**Latest releases:** ", separator: " | " },
];

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "profile-readme-updater",
};
if (process.env.GITHUB_TOKEN) {
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
}

async function latestRelease(repo) {
  const res = await fetch(
    `https://api.github.com/repos/${OWNER}/${repo}/releases/latest`,
    { headers },
  );
  if (!res.ok) {
    console.warn(`skip ${repo}: HTTP ${res.status}`);
    return null;
  }
  const release = await res.json();
  return {
    repo,
    tag: release.tag_name,
    url: release.html_url,
    date: release.published_at?.slice(0, 10) ?? "",
  };
}

const releases = (await Promise.all(REPOS.map(latestRelease))).filter(Boolean);
if (releases.length === 0) {
  console.log("no releases found, leaving README files unchanged");
  process.exit(0);
}

let changed = false;
let failed = false;

for (const target of TARGETS) {
  const path = new URL(target.file, import.meta.url);
  let readme;
  try {
    readme = await readFile(path, "utf8");
  } catch {
    console.warn(`skip missing ${target.file}`);
    continue;
  }

  const pattern = new RegExp(`${START}[\\s\\S]*?${END}`);
  if (!pattern.test(readme)) {
    console.error(`releases markers not found in ${target.file}`);
    failed = true;
    continue;
  }

  const line = releases
    .map((r) => `[${r.repo} ${r.tag}](${r.url}) · ${r.date}`)
    .join(target.separator);
  const next = readme.replace(pattern, `${START}\n${target.prefix}${line}\n${END}`);
  if (next === readme) continue;

  await writeFile(path, next);
  changed = true;
  console.log(`${target.file} updated`);
}

if (failed) process.exit(1);
console.log(changed ? "README files updated" : "README files already up to date");
