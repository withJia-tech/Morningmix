# Deployment

## Rules

- Deploy a static HTTPS build.
- Never deploy API keys or secrets.
- Never overwrite an existing production project without explicit approval.
- Use a separate preview URL for sensor testing.
- Record the deployed commit, build identifier and test result.

## Release gate

Before promoting a build to production:

1. `npm run check` passes.
2. `npm test` passes.
3. Real-phone motion walkthrough passes.
4. Rotation interruption behaves correctly.
5. History reset behaviour is intentional and labelled.
6. No direct-add button is present.
7. No remote calls or API keys are introduced.

All seven must hold for the exact build being promoted. Explicit approval is still required afterwards.

## Preview

Every push to `main` runs the checks, builds `dist/` and deploys it to [GitHub Pages](https://withjia-tech.github.io/Morningmix/). Commits marked `[skip ci]` do not deploy. The build needs no secrets, environment variables or package install. It leaves out tests and documentation. Do not relax the page's content security policy.

To roll back, revert the change on `main`. There is no stored user data to restore.

The preview is separate from the owner's private ChatGPT Sites test project and from the original Morning Mix production project. Neither is deployed from this repository, and no build here has been approved for production.

## Build identifier

The identifier is the version plus the first 12 characters of a runtime SHA-256. The hash covers a UTF-8 manifest of `index.html` and every file in `src/` and `assets/`, sorted by path, one `<file SHA-256><two spaces><path><newline>` line each.

## GitHub Pages releases

| Version | Date | Commit | Actions run | Runtime SHA-256 | Change |
| --- | --- | --- | --- | --- | --- |
| test.11 | 24 Dec 2026 | `29fad65` | 51550976141 | `71e2a89a693a` | Swerve guard tuning |
| test.10 | 24 Dec 2026 | `c513814` | 51548552031 | not recorded | Calibrated motion, milk swirl sound, amber retry |
| test.8 | 8 Nov 2026 | `3ac4eb4` | 42467611671 | `95b8dd5ea5f0` | Diagnostics panel, yolk swirl |
| test.6 | 4 Nov 2026 | `d78cac6` | 41780096581 | `506ce2b098c5` | Milk sound for large pours |
| test.5 | 4 Nov 2026 | squashed | 41772673669 | `1572b67b0542` | Clear recipe navigation |

History before `d78cac6` was squashed at the owner's request to remove personal identifiers. Phone results are in [TESTING.md](TESTING.md#current-evidence).

The [web ZIP](downloads/morning-mixer-web.zip) matches test.11. Its SHA-256 is `9f5ffcda92d3dbd240d16f1fa7c57b0f6a1e92ab12d43a4d94916fdde43fc8a2`.
