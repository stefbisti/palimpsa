Closes #

## What changed

## Why

## How it was tested

## Security checklist

Tick what you checked. Write "n/a" next to what this change doesn't touch. Details: design spec §9.3.

- [ ] **Content security policy:** no inline scripts, no `eval`, no new outside hosts
- [ ] **Other headers:** none removed or loosened
- [ ] **Input:** every body, query and parameter goes through a shared Zod schema; unknown fields are refused
- [ ] **Output:** user text never becomes raw HTML; links only `http`, `https` or `mailto`
- [ ] **Passwords:** handled only by Better Auth
- [ ] **Rate limits:** new or changed endpoints have one
- [ ] **Uploads:** type checked by content, size limited, re-encoded, no SVG
- [ ] **Access control:** only in the access module, with tests
- [ ] **Admin:** needs two-factor, and every action is logged
- [ ] **Errors:** reveal nothing internal; no secrets or personal data in logs
