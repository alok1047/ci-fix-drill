# CI Pipeline Failure Diagnosis

This document records the failures observed in the GitHub Actions CI pipeline (initial failing run: [Run #47509523468](https://github.com/alok1047/ci-fix-drill/actions/runs/47509523468)) and local test/install verification before applying fixes.

---

## Failure 1 — Workflow Configuration & Job Sequencing Error (Type 3: Config)

- **Job / Step Name:** `test` → `Run tests` (`npm test`)
- **Exact Error Message from GitHub Actions Log:**
  ```text
  2026-12-05T10:28:20.0410616Z npm error code ENOENT
  2026-12-05T10:28:20.0411046Z npm error syscall open
  2026-12-05T10:28:20.0411413Z npm error path /home/runner/work/ci-fix-drill/ci-fix-drill/package.json
  2026-12-05T10:28:20.0411905Z npm error errno -2
  2026-12-05T10:28:20.0412458Z npm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open '/home/runner/work/ci-fix-drill/ci-fix-drill/package.json'
  2026-12-05T10:28:20.0538756Z ##[error]Process completed with exit code 254.
  ```
- **Root Cause Explanation:**
  In `.github/workflows/ci.yml`, the `test` job is missing `needs: install`, so it executes in parallel with `install` instead of waiting for it. More critically, each GitHub Actions job runs on a fresh, isolated runner VM — the `test` job did not run `actions/checkout@v4`, `actions/setup-node@v4`, or `npm ci`, so the workspace directory was completely empty (no `package.json` and no `node_modules`). Additionally, `push.branches: ['*']` does not match branch names containing `/` (such as `fix/ci-pipeline-recovery`), preventing push-triggered runs on slash-named branches; `['**']` is needed to match all branches.

---

## Failure 2 — Non-Reproducible Dependency Install & Lockfile Drift (Type 2: Dependency)

- **Job / Step Name:** `install` → `Install dependencies` (`.github/workflows/ci.yml`, line 18) and `npm ci` verification
- **Exact Error Message from `npm ci` Log:**
  ```text
  npm error code EUSAGE
  npm error `npm ci` can only install packages when your package.json and package-lock.json or npm-shrinkwrap.json are in sync. Please update your lock file with `npm install` before continuing.
  npm error Missing: lodash@4.18.1 from lock file
  ```
- **Root Cause Explanation:**
  The `install` job ran `npm install` instead of `npm ci`. Because `npm install` resolves semver ranges dynamically and does not enforce lockfile integrity, it silently masked the fact that `package-lock.json` was out of sync with `package.json` (`lodash@4.18.1` was missing from the lockfile) and produced non-reproducible installs in CI. Switching to `npm ci` and regenerating `package-lock.json` via `npm install` guarantees deterministic, lockfile-verified installations.

---

## Failure 3 — Unit Test Assertion Error: Wrong Expected Value (Type 1: Assertion)

- **Job / Step Name:** `test` → `Run tests` (`src/payments/calculateDiscount.test.js`, line 8)
- **Exact Error Message from Jest Log:**
  ```text
  FAIL src/payments/calculateDiscount.test.js
    ● applies 10 percent discount correctly

      expect(received).toBe(expected) // Object.is equality

      Expected: 100
      Received: 90

         7 | test('applies 10 percent discount correctly', () => {
      >  8 |   expect(calculateDiscount(100, 10)).toBe(100); // WRONG — should be 90, not 100
           |                                      ^
         9 | });

        at Object.toBe (src/payments/calculateDiscount.test.js:8:38)
  ```
- **Root Cause Explanation:**
  `calculateDiscount(100, 10)` in `src/payments/calculateDiscount.js` correctly calculates `100 - (100 * 10 / 100) = 90`. The bug is in the test assertion itself (`src/payments/calculateDiscount.test.js:8`), which incorrectly expects `100` instead of `90`.

---

## Failure 4 — Unit Test Assertion Error: Wrong Equality Matcher for Objects (Type 1: Assertion)

- **Job / Step Name:** `test` → `Run tests` (`src/utils/formatCurrency.test.js`, line 5)
- **Exact Error Message from Jest Log:**
  ```text
  FAIL src/utils/formatCurrency.test.js
    ● formats currency correctly

      expect(received).toBe(expected) // Object.is equality

      If it should pass with deep equality, replace "toBe" with "toStrictEqual"

      Expected: {"amount": 10.01, "currency": "USD"}
      Received: serializes to the same string

         3 | test('formats currency correctly', () => {
         4 |   // WRONG — toBe fails on objects, should use toEqual
      >  5 |   expect(formatCurrency(10.005, 'USD')).toBe({ amount: 10.01, currency: 'USD' });
           |                                         ^
         6 | });

        at Object.toBe (src/utils/formatCurrency.test.js:5:41)
  ```
- **Root Cause Explanation:**
  `formatCurrency(10.005, 'USD')` correctly returns `{ amount: 10.01, currency: 'USD' }`. However, the test uses Jest's `.toBe()` matcher, which performs strict reference equality (`Object.is`) and fails when comparing two distinct object references even if their contents are identical. Switching to `.toEqual()` performs deep value equality on the returned object.
