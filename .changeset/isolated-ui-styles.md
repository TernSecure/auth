---
'@tern-secure/auth': minor
---

feat: your app's global CSS no longer changes the sign-in, sign-up and user button UI. Rules such as `button { … }`, `input[type='email'] { … }` or `* { padding: 0 }` used to override the package styles. The package stylesheet also no longer defines global animation names (`spin`, `enter`, `caret-blink`) or `--tw-*` properties that could clash with yours.

**If you restyle these components with global CSS, those overrides stop working.** The `--tern-*` colour and radius variables are unchanged. Rules with `!important`, very specific selectors and a changed root font size can still affect the UI.
