// SPDX-License-Identifier: GPL-3.0-or-later
import { defineConfig } from 'vite';
import { defineToolConfig } from '@openuxtools/common/vite';

export default defineConfig(
  defineToolConfig({
    id: 'starter',
    name: 'Open UX Tools: Starter',
    shortName: 'Starter',
    description: 'A placeholder that proves the shared foundation builds.',
  }),
);
