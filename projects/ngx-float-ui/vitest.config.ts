import {defineConfig} from "vitest/config";

export default defineConfig({
    test: {
        browser: {
            // Avoid the default port (63315), which can be unavailable on Windows.
            api: {port: 4321}
        }
    }
});
