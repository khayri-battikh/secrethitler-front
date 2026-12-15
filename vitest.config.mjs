import {defineConfig} from 'vitest/config';

// Keep the Angular test suite in a single worker without launching Node forks.
export default defineConfig({test:{pool:'threads',maxWorkers:1}});
