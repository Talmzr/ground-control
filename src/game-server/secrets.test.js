// Fails if a secret-looking string or a never-commit file is in the repo (fix plan A2). Scans what git tracks or
// has staged, not ignored files, so a local terraform.tfvars or up.log is fine. No git (a container build): skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const SECRETS = [
  ["storage account key", /AccountKey=[A-Za-z0-9+/]{20,}/],
  ["SAS token", /SharedAccessSignature=[a-z]{2}=[0-9]|[?&]sig=[A-Za-z0-9%+/]{20,}/],
  ["connection string", /DefaultEndpointsProtocol=https?;AccountName=\w+;AccountKey=/],
  ["App Insights key", /InstrumentationKey=[0-9a-f]{8}-[0-9a-f]{4}-/i],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["GitHub token", /\b(ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{20,}/],
  ["API key", /\bsk-(ant-)?[A-Za-z0-9_-]{24,}/],
  ["AWS key", /\bAKIA[0-9A-Z]{16}\b/],
  ["password or key value", /\b(password|passwd|host_key|HOST_KEY|client_secret)\s*[:=]\s*["'][^"'<>\s]{8,}["']/],
];
const FILES = /(^|\/)(\.env[^/]*|[^/]*\.tfvars(\.json)?|[^/]*\.tfstate[^/]*|up\.log|functions\.zip|local\.settings\.json|[^/]*\.pem)$/;

let root = null;
try {
  root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
} catch {}

test("no secrets and no never-commit files are tracked", { skip: !root && "not a git checkout" }, () => {
  const files = execFileSync("git", ["ls-files", "--cached", "-z"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
  const found = [];
  for (const f of files) {
    if (FILES.test(f) && !f.endsWith(".example")) found.push(`${f}: never-commit file`);
    if (/package-lock\.json$|\.(png|jpg|jpeg|gif|ico|mp3|mp4|wav|ogg|woff2?|zip|pdf|pptx)$/i.test(f)) continue;
    let text;
    try { text = readFileSync(`${root}/${f}`, "utf8"); } catch { continue; } // deleted but still staged
    for (const [kind, re] of SECRETS) if (re.test(text)) found.push(`${f}: ${kind}`); // the kind only, never the value
  }
  assert.deepEqual(found, [], "rotate the secret, take it out, and keep it in the deployer's environment");
});

test("the secret patterns catch what they should", () => {
  const fake = ["AccountKey=" + "A".repeat(40), "x?sv=2024&sig=" + "b".repeat(30), "HOST_KEY = \"" + "c".repeat(12) + "\""];
  for (const s of fake) assert.ok(SECRETS.some(([, re]) => re.test(s)), s.slice(0, 12));
  assert.ok(FILES.test("infra/terraform.tfvars") && FILES.test("infra/up.log") && FILES.test(".env.local") && !FILES.test("infra/main.tf"));
});
