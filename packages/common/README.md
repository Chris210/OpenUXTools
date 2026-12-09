# @openuxtools/common

Shared foundation for every Open UX Tool.

| File | What it provides |
| --- | --- |
| `src/tokens.css` | Design tokens: colours (light and dark), type, spacing, focus and motion. |
| `src/base.css` | Base styles, the dyslexia-friendly typeface, and shared components (`.oux-button`, `.oux-card`, skip link, theme picker). |
| `src/index.ts` | Runtime helpers: `initTool()`, `initThemePicker()`, `announce()` for screen readers, `isDesktopApp()`. |
| `vite/index.ts` | `defineToolConfig()`: shared build settings, web app manifest and offline service worker. |
| `icons/` | The Open UX Tools icon. |

## Using it in a tool

```ts
// src/main.ts
import '@openuxtools/common/base.css';
import { initTool } from '@openuxtools/common';

initTool();
```

```ts
// vite.config.ts
import { defineConfig } from 'vite';
import { defineToolConfig } from '@openuxtools/common/vite';

export default defineConfig(
  defineToolConfig({ id: 'card-sort', name: 'Card Sort', description: '…' }),
);
```

## Licence

Code (`src/index.ts`, `vite/`): [GPL 3.0 or later](LICENSE). Design tokens, styles and icons: [CC BY 4.0](../../LICENSE-DOCS).
