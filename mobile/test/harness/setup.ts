import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The font files are native assets; nothing a test renders depends on them.
vi.mock('../../src/theme/fonts', () => ({ FONT_FILES: {} }));

afterEach(() => cleanup());
