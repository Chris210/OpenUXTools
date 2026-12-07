// SPDX-License-Identifier: GPL-3.0-or-later
import '@openuxtools/common/base.css';
import './styles.css';
import { initThemePicker, initTool } from '@openuxtools/common';

initTool();
const themeSelect = document.querySelector<HTMLSelectElement>('#theme');
if (themeSelect) initThemePicker(themeSelect);
