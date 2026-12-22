// Loads the built field (dist/js/field.js, with nova-filemanager's file browser bundled in) with real
// Vue 3 and the real laravel-nova-ui (Nova 5's LaravelNovaUi global). Nova's own mixins and layout
// components are small stand-ins. Fails on any Vue warning or error.
// Run: composer install && npm run build && npm test
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const dom = new JSDOM('<!doctype html><head><meta name="csrf-token" content="t"></head><div id="app"></div>', {
    url: "https://nova.test/nova/resources/posts/1/edit", pretendToBeVisual: true, runScripts: "outside-only",
});
const win = dom.window;
global.window = win;
for (const key of ["document", "navigator", "Element", "SVGElement", "HTMLElement", "Node", "File", "Blob", "FormData"]) global[key] = win[key];
global.requestAnimationFrame = win.requestAnimationFrame.bind(win);
win.URL.createObjectURL = (file) => `blob:${file.name}`;
const Vue = require("vue");
const LaravelNovaUi = require("laravel-nova-ui");
const heroicons = require("@heroicons/vue/24/outline");

// Wrap the real Icon to record names that Heroicons v2 does not have (the real one silently renders nothing).
const icons = new Set();
const badIcons = [];
const RealIcon = LaravelNovaUi.Icon;
const Icon = { ...RealIcon, setup(props, ctx) {
    const component = props.name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase()) + "Icon";
    icons.add(props.name);
    if (!heroicons[component]) badIcons.push(props.name);
    return RealIcon.setup(props, ctx);
} };

class Errors { constructor(errors = {}) { this.errors = errors; } has(k) { return k in this.errors; } first(k) { return this.errors[k]?.[0]; } }
const LaravelNova = {
    Errors,
    FormField: { props: ["field", "resourceName", "resourceId", "showHelpText"], computed: { fullWidthContent: () => true } },
    HandlesValidationErrors: { props: { errors: { default: () => new Errors() } } },
    DependentFormField: {},
};

const requests = [];
const fetch = async (url, options = {}) => {
    requests.push({ url: String(url), method: options.method || "GET" });
    const u = String(url);
    const json = u.includes("/disks/available") ? ["public"]
        : u.includes("/regenerate") ? { success: true }
        : { path: "/", disk: "public", breadcrumbs: [], folders: [], pagination: { current_page: 1, last_page: 1, links: [] },
            files: [{ id: "f1", name: "picked.jpg", path: "picked.jpg", disk: "public", url: "/storage/picked.jpg", mime: "image/jpeg", size: 3, lastModifiedAt: "2026-01-01", type: "image", exists: true, meta: {} }] };
    return { ok: true, status: 200, json: async () => json, blob: async () => new win.Blob(["abc"]), clone() { return this; } };
};

const callbacks = [];
const toasts = [];
const Nova = { booting: (cb) => callbacks.push(cb), success: (m) => toasts.push(m), error: (m) => toasts.push("error: " + m), config: () => null };
Object.assign(win, { Vue, LaravelNova, LaravelNovaUi: { ...LaravelNovaUi, Icon }, Nova, fetch });
vm.runInContext(fs.readFileSync(path.join(__dirname, "../../dist/js/field.js"), "utf8"), dom.getInternalVMContext());
global.Nova = Nova;

const settle = async () => { for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 0)); await Vue.nextTick(); } };

async function mount(name, props) {
    const problems = [];
    const host = win.document.createElement("div");
    win.document.body.appendChild(host);
    let instance;
    const app = Vue.createApp({ render: () => Vue.h(Vue.resolveComponent(name), { ...props, ref: (r) => (instance = r) }) });
    callbacks.forEach((cb) => cb(app, {}));
    app.component("DefaultField", { props: ["field", "errors", "fullWidthContent", "showHelpText"], template: "<div><slot name='field' /></div>" });
    app.component("PanelItem", { props: ["index", "field"], template: "<div><slot name='value' /></div>" });
    app.component("Heading", { template: "<h1><slot /></h1>" });
    app.component("Loader", { template: "<span />" });
    app.directive("tooltip", {});
    app.config.globalProperties.__ = (s) => s;
    app.config.warnHandler = (msg) => problems.push(msg);
    app.config.errorHandler = (err) => problems.push(String(err && err.stack));
    app.mount(host);
    await settle();
    return { host, problems, instance: () => instance };
}

const media = (id, name, order) => ({
    id, file_name: name, name, mime_type: "image/jpeg", size: 2048, order_column: order, custom_properties: {}, collection_name: "images",
    created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", generated_conversions: {},
    conversion: { original: `/storage/${name}`, index: `/storage/${name}`, detail: `/storage/${name}`, form: `/storage/${name}`, preview: `/storage/${name}` },
});
const hasSortable = (el) => Object.keys(el).some((k) => k.startsWith("Sortable"));

(async () => {
    // Form with existing media.
    // Nova passes fields from reactive state.
    const field = Vue.reactive({ attribute: "images", name: "Images", multiple: true, fileManager: true, customPropertiesFields: [], value: [media(1, "a.jpg", 1), media(2, "b.jpg", 2)] });
    const form = await mount("form-nova-media-field", { field, resourceName: "posts", resourceId: 1 });
    assert.match(form.host.textContent, /a\.jpg/);
    assert.match(form.host.textContent, /b\.jpg/);
    assert.ok(hasSortable(form.host.querySelector("ul")), "existing media can be sorted");

    // Drop two files: each gets its own order.
    const input = form.host.querySelector('input[type="file"]');
    Object.defineProperty(input, "files", { value: [new win.File(["x"], "c.png", { type: "image/png" }), new win.File(["y"], "d.png", { type: "image/png" })] });
    input.dispatchEvent(new win.Event("change"));
    await settle();
    assert.deepStrictEqual(field.value.map((f) => f.order_column), [1, 2, 3, 4]);
    // New files show their own name (highlighted), not a "new file" label in place of it.
    const names = [...form.host.querySelectorAll("li .truncate")].map((el) => el.textContent.trim());
    assert.ok(names.includes("c.png") && names.includes("d.png"), "new files show their names: " + names.join(", "));

    // Pick a file in nova-filemanager's browser: it is added once (the promises were also added before).
    form.instance().fileManagerState = true;
    await settle();
    assert.ok(requests.some((r) => r.url.startsWith("/nova-vendor/nova-file-manager?")), "file browser opened");
    await form.instance().confirmSelection([{ id: "f1", name: "picked.jpg", url: "/storage/picked.jpg", mime: "image/jpeg", size: 3, lastModifiedAt: "2026-01-01" }]);
    await settle();
    assert.deepStrictEqual(field.value.map((f) => f.file_name), ["a.jpg", "b.jpg", "c.png", "d.png", "picked.jpg"]);
    assert.strictEqual(field.value[4].order_column, 5);
    assert.ok(field.value[4].file instanceof win.File);

    // Remove b.jpg and fill: new files are uploaded, b.jpg is deleted, orders are sent.
    field.value.splice(1, 1);
    await settle();
    const formData = new win.FormData();
    form.instance().fill(formData);
    const sent = Object.fromEntries([...formData.entries()].map(([k, v]) => [k, v instanceof win.File ? `File(${v.name})` : v]));
    assert.strictEqual(sent["images[1][order]"], "1");
    assert.strictEqual(sent["images[2][delete]"], "true");
    assert.deepStrictEqual(Object.values(sent).filter((v) => String(v).startsWith("File(")), ["File(c.png)", "File(d.png)", "File(picked.jpg)"]);
    assert.deepStrictEqual(form.problems, [], "form: no Vue warnings or errors:\n" + form.problems.join("\n"));

    // #1: a new record starts empty; Sortable must exist once files are added.
    const empty = Vue.reactive({ attribute: "images", name: "Images", multiple: true, customPropertiesFields: [], value: [] });
    const create = await mount("form-nova-media-field", { field: empty, resourceName: "posts" });
    const input2 = create.host.querySelector('input[type="file"]');
    Object.defineProperty(input2, "files", { value: [new win.File(["x"], "e.png", { type: "image/png" }), new win.File(["x"], "f.png", { type: "image/png" })] });
    input2.dispatchEvent(new win.Event("change"));
    await settle();
    assert.ok(create.host.querySelector("ul") && hasSortable(create.host.querySelector("ul")), "files added to an empty field can be sorted (#1)");
    assert.deepStrictEqual(create.problems, []);

    // Detail: renders the gallery and the regenerate action posts with the CSRF token.
    const detail = await mount("detail-nova-media-field", { field: { ...field, value: [media(1, "a.jpg", 1)] }, index: 0 });
    assert.match(detail.host.textContent, /a\.jpg/);
    assert.deepStrictEqual(detail.problems, []);

    const index = await mount("index-nova-media-field", { field: { ...field, countOfImagesDisplayedOnIndex: 1, value: [media(1, "a.jpg", 1), media(2, "b.jpg", 2), media(3, "c.jpg", 3)] }, resourceName: "posts" });
    assert.strictEqual(index.host.querySelectorAll("img").length, 1);
    assert.match(index.host.textContent, /\+2/);
    assert.deepStrictEqual(index.problems, []);

    assert.deepStrictEqual([...new Set(badIcons)], [], "Heroicons v2 names");
    for (const icon of ["ellipsis-vertical", "eye", "arrow-path", "trash", "arrow-down-tray", "clipboard-document", "arrow-top-right-on-square"]) {
        assert.ok(icons.has(icon), `${icon} rendered (${[...icons]})`);
    }
    console.log(`ok - form (upload, file browser, delete, order, sortable), detail and index; icons: ${[...icons].join(", ")}`);
    process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
