import vue from "@vitejs/plugin-vue";
import { resolve } from "path";
import { defineConfig } from "vite";

// Nova 5 provides Vue and its own helpers as globals (as in laravel/nova-devtool).
const globals = {
    vue: "Vue",
    "laravel-nova": "LaravelNova",
    "laravel-nova-ui": "LaravelNovaUi",
};

export default defineConfig({
    plugins: [vue()],

    define: {
        "process.env.NODE_ENV": JSON.stringify("production"),
    },

    resolve: {
        alias: {
            "@": resolve(import.meta.dirname, "resources/js"),
            // stepanenko3/nova-filemanager is a Composer dependency: run `composer install` first.
            "@vendor": resolve(import.meta.dirname, "vendor"),
        },
    },

    build: {
        outDir: resolve(import.meta.dirname, "dist"),
        emptyOutDir: true,
        target: "es2022",
        minify: true,
        cssCodeSplit: false,
        lib: {
            entry: resolve(import.meta.dirname, "resources/js/field.js"),
            name: "NovaMediaField",
            formats: ["umd"],
            fileName: () => "js/field.js",
            cssFileName: "css/field",
        },
        rolldownOptions: {
            external: Object.keys(globals),
            output: { globals },
        },
    },
});
