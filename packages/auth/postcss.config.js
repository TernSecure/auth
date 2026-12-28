import tailwindcss from '@tailwindcss/postcss';

import isolate from './postcss.isolate.mjs';

export default {
  plugins: [tailwindcss(), isolate()],
};
