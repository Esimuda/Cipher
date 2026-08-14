# @cipher/typescript-config

Shared TypeScript configuration presets for Cipher packages and apps.

## Presets

| File | Use for |
|------|---------|
| `base.json` | Common strict defaults |
| `node.json` | Node.js libraries and services |
| `nextjs.json` | Next.js apps |
| `react-library.json` | Shared React packages |

## Responsibility

Centralizes compiler options so every package inherits the same strictness (`strict`, `noUncheckedIndexedAccess`, etc.) without duplication.
