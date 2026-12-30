import { execFileSync } from "node:child_process";

// Inspect the index so unstaged edits cannot hide a file about to be committed.
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 12 * 1024 * 1024 });
const problems = [];
const files = git("ls-files", "--cached", "-z").split("\0").filter(Boolean);
const restricted =
  /(^|\/)(data|runs|uploads|backups|checks|node_modules|\.git|\.next|\.venv|\.ssh|\.aws|test-results|playwright-report|coverage|logs|artifacts)(\/|$)|(^|\/)(\.env[^/]*|\.npmrc|id_(rsa|ed25519).*|(?:credentials|secrets).*\.json)$|\.(sqlite3?|db)(-.+)?$|\.(log|pem|key|pfx|p12|har|zip|rar|7z|gz|tar|pt|pth|safetensors|ckpt|onnx|gguf|mp4|mov|webm|dump|bak|session)$/i;
const example = /^public\/structures\/(1URN|1M8Y|1B7F)\.pdb$/;
for (const file of files) {
  if (
    restricted.test(file) ||
    (/\.(pdb|cif|mmcif|ent)$/i.test(file) && !example.test(file))
  ) {
    problems.push("不应提交此文件 " + file);
  }
}
const sizes = execFileSync("git", ["cat-file", "--batch-check=%(objectsize)"], {
  input: files.map((file) => ":" + file + "\n").join(""),
  encoding: "utf8",
})
  .trim()
  .split("\n");
for (const [i, bytes] of sizes.entries()) {
  if (!/^\d+$/.test(bytes) || Number(bytes) > 5 * 1024 * 1024)
    problems.push("请将大文件作为独立资产管理，或检查文件名 " + files[i]);
}

// Print only paths, never matched lines or credentials.
const patterns = [
  "-----BEGIN ([A-Z0-9 ]+ )?PRIVATE KEY-----",
  "(gh[pousr]_[[:alnum:]]{30,}|github_pat_[[:alnum:]_]{40,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9_-]{32,})",
  "https?://[^/[:space:]@]+:[^/[:space:]@]+@",
];
try {
  const matches = git(
    "grep",
    "--cached",
    "-I",
    "-l",
    "-E",
    ...patterns.flatMap((regex) => ["-e", regex]),
    "--",
  );
  if (matches.trim())
    problems.push("请核查疑似凭据所在文件\n" + matches.trim());
} catch (error) {
  if (error.status !== 1) throw error;
}

const manifest = JSON.parse(git("show", ":package.json"));
const lock = JSON.parse(git("show", ":package-lock.json"));
const version = manifest.version;
if (
  !manifest.private ||
  version !== lock.version ||
  version !== lock.packages[""].version
)
  problems.push("检查私有包标志和锁文件版本");
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))
  problems.push("请使用 MAJOR.MINOR.PATCH 版本号");
if (
  process.env.GITHUB_REF_TYPE === "tag" &&
  process.env.GITHUB_REF_NAME !== "v" + version
)
  problems.push("标签与项目版本不一致");
const title = process.env.RIBOTRUST_PR_TITLE;
if (
  title &&
  !/^(feat|fix|docs|test|refactor|perf|ci|chore|build|style|revert)(\([a-zA-Z0-9._/-]+\))?!?: \S/.test(
    title,
  )
)
  problems.push("PR 标题应符合 Conventional Commits");
if (problems.length) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
} else console.log("已检查 " + files.length + " 个索引文件，版本 v" + version);
