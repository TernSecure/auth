---
'@tern-secure/auth': patch
---

fix: the sign-in, sign-up and user button UI no longer depends on Tailwind classes from your app. Several components used class names that the package stylesheet does not contain, so spacing, the "Or continue with" separator, error text and the hover, focus and disabled styles of buttons were missing. You can remove any CSS or Tailwind setup you added only to make these components look right.
