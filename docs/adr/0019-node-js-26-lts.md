# 0019. Node.js 26 LTS everywhere

- **Date:** 2026-12-12
- **Status:** Accepted

The project pins Node.js 26 in `.nvmrc`, in `package.json` `engines` (`26.x`), in CI and in the Orca dev container. On 2026-12-12, 26 is the newest LTS line ("Lithium") and Vercel's default runtime.

**Owner's reason:** the same version in CI, in the container and on Vercel avoids a test passing in one place and failing in another, and the newest LTS gives the longest support.

## Considered Options
- Node.js 24 (accepted everywhere, but its support ends sooner), Node.js 22 (leaves support in 2027).
