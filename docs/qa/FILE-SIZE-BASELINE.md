# JB Expert QA file-size baseline

The `fileSizeBaseline` map in `jb-expert-qa.config.json` is a delta baseline, not a new size allowance.

- **Reference branch:** `main`
- **Reference commit:** `d8e0a8f85334f956b6c2be48422effa784e9a527`
- **Captured:** 2026-12-23
- **Rule:** `maxFileLines = 700` (unchanged)
- **PR gate:** `minimumScore = 80` (unchanged)

Each recorded value is the exact line count on that reference commit. Existing files already above 700 lines remain visible as inherited debt when the branch does not grow beyond the reference. Any new growth beyond the recorded count remains a medium finding; a new source file above 700 lines is also reported. This preserves the size limit and makes the PR score measure regressions against its actual base.

Refresh this map only when intentionally moving the reference point to a new, identified `main` commit. Never use it to hide growth introduced by the feature branch.
