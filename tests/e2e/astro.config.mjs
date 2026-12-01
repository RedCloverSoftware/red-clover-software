import base from '../../apps/site/astro.config.mjs';

// Keep test output separate from the deployable site artifact.
export default { ...base, outDir: new URL('../../apps/site/dist-test/', import.meta.url) };
