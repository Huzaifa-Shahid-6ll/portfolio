import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

function run(file, variant) {
  const output = execFileSync(process.execPath, [file], {
    encoding: "utf8",
    timeout: 60000,
    maxBuffer: 8_000_000,
    env: { ...process.env, MATH_VARIANT: variant },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const { covers, rows } = JSON.parse(output);
  assert(Array.isArray(covers) && covers.length && covers.every((f) => typeof f === "string"));
  assert(Array.isArray(rows) && rows.length >= 2, file + " needs distinct test cases");
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length, "Duplicate case ID");
  for (const row of rows) {
    assert(typeof row.id === "string" && row.id.trim());
    assert(Object.hasOwn(row, "actual") && Object.hasOwn(row, "expected"), "Missing observation");
  }
  return { covers, rows };
}

function check(file) {
  const first = run(file, "correct");
  const mutant = run(file, "mutant");
  const last = run(file, "correct");
  assert.deepEqual(first, last, file + " is not reproducible");
  assert.deepEqual(first.covers, mutant.covers);
  assert.equal(first.rows.length, mutant.rows.length);
  let detected = 0;
  first.rows.forEach(({ id, expected, actual }, i) => {
    assert.deepEqual(actual, expected, file + " failed at " + id);
    assert.equal(mutant.rows[i].id, id);
    assert.deepEqual(mutant.rows[i].expected, expected, "Oracle changed for mutant");
    if (!isDeepStrictEqual(mutant.rows[i].actual, expected)) detected++;
  });
  assert(detected > 0, file + " did not detect its negative control");
  console.log(file, first.rows.length, "cases,", detected, "detected the fault");
  return { ...first, detected };
}

const base = process.env.BASE_SHA;
if (process.env.GITHUB_EVENT_NAME === "pull_request") assert(base, "Missing PR base");
const changed = new Set();
if (base) {
  assert(/^[0-9a-f]{40}$/.test(base), "Invalid base SHA");
  const diff = execFileSync("git", ["diff", "--no-renames", "--name-only", "-z", base, "HEAD"], {
    encoding: "utf8",
  });
  for (const file of diff.split("\0").filter(Boolean)) changed.add(file);
}
const baseline = check(".github/device-tier.mjs");
assert.equal(baseline.rows.length, 144);
assert.equal(baseline.detected, 16);
const covered = new Set();
if (existsSync("verification")) {
  for (const name of readdirSync("verification").sort()) {
    if (!name.endsWith(".mjs")) continue;
    const file = "verification/" + name;
    const result = check(file);
    if (changed.has(file)) result.covers.forEach((path) => covered.add(path));
  }
}
for (const path of changed) {
  if (/^(?:README\.md|CHANGELOG\.md|LICENSE(?:\.txt)?|docs\/.*\.(?:md|rst))$/i.test(path)) continue;
  if (/^verification\/[^/]+\.mjs$/.test(path) && existsSync(path)) continue;
  assert(covered.has(path), "Add or update a verification/*.mjs property test covering " + path);
}
