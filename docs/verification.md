# Verifying a portfolio change

Run `npm ci --legacy-peer-deps --ignore-scripts`, then `node .github/verify.mjs`, `node scripts/check-ui.mjs` and `npm run build` with Node 22.23.5. The generated route file may reorder its imports during a build. Review that diff before staging.

For a pull request, add or update a test in `verification/*.mjs` for each changed path, including configuration, deletions and assets. List the exact repository-relative paths in `covers`. Documentation in `docs/*.md` and the standard readme, license and changelog are exempt. To check coverage locally after committing, set `BASE_SHA` to the full merge-base SHA with main before running the verifier.

Use the real subject by default. If `process.env.MATH_VARIANT === "mutant"`, inject a plausible fault in isolation while keeping the inputs and independently derived expectations fixed. Write one JSON object to stdout with `covers` and `rows`. Each row needs a unique string `id`, an `expected` value and an observed `actual` value. Include boundary and counterexamples. See [the browser capability check](../.github/device-tier.mjs) for an example.

CI runs the correct case, the fault and the correct case again. The correct results must match the oracle twice. The fault must change at least one result. A test crash fails the check. Reviewers should confirm that the tests actually exercise each covered change. Passing these finite checks does not constitute a general correctness proof.
