import { afterEach, expect, test } from "bun:test";
import { cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const projectDir = join(import.meta.dir, "..");
const fixtureDirs = [];

afterEach(async () => {
  await Promise.all(fixtureDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function fixture(files) {
  const dir = await mkdtemp(join(tmpdir(), "page-compiler-"));
  fixtureDirs.push(dir);
  await Promise.all(Object.entries(files).map(async ([name, content]) => {
    const filePath = join(dir, name);
    await mkdir(dirname(filePath), { recursive: true });
    await Bun.write(filePath, content);
  }));
  return dir;
}

function runCompile(dir) {
  const result = Bun.spawnSync([process.execPath, join(projectDir, "compile.js")], {
    cwd: dir,
    stdout: "pipe",
    stderr: "pipe",
  });
  return { exitCode: result.exitCode, error: result.stderr.toString() };
}

async function readOutput(dir, name) {
  const html = await Bun.file(join(dir, "public", name)).text();
  const compressed = await Bun.file(join(dir, "public/compressed", name)).arrayBuffer();
  expect(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(compressed)))).toBe(html);
  return html;
}

test("static pages retain their filenames, includes, and gzip copies", async () => {
  const dir = await fixture({
    "pages/nested/static.html": '<!doctype html>\r\n<include="../../includes/title.html" />\r\n<include="includes/style.css" />\r\n<include="includes/main.js" />\r\n{{literal}}',
    "includes/title.html": "<h1>Static page</h1>",
    "includes/style.css": "body { color: red; }",
    "includes/main.js": "window.ready = true;",
  });

  expect(runCompile(dir)).toEqual({ exitCode: 0, error: "" });
  expect(await readOutput(dir, "nested/static.html")).toBe('<!doctype html>\r\n<h1>Static page</h1>\r\n<style>body { color: red; }</style>\r\n<script>window.ready = true;</script>\r\n{{literal}}');
});

test("array records render inline directives, repeated fields, nested values, and HTML escaping", async () => {
  const dir = await fixture({
    "pages/item.html": '<main><data = \'./items.json\' /><h1 title="{{ name }}">{{name}}</h1><p>{{details.price}}|{{available}}|{{note}}</p></main>',
    "pages/items.json": JSON.stringify([
      { name: 'A & <B> "C" \'D\' $&', details: { price: 0 }, available: false, note: null },
      { name: "Second", details: { price: 12 }, available: true, note: "{{literal}}" },
    ]),
  });

  expect(runCompile(dir)).toEqual({ exitCode: 0, error: "" });
  expect(await readOutput(dir, "item.html")).toBe('<main><h1 title="A &amp; &lt;B&gt; &quot;C&quot; &#39;D&#39; $&amp;">A &amp; &lt;B&gt; &quot;C&quot; &#39;D&#39; $&amp;</h1><p>0|false|</p></main>');
  expect(await readOutput(dir, "item-1.html")).toBe('<main><h1 title="Second">Second</h1><p>12|true|{{literal}}</p></main>');
  expect(await Bun.file(join(dir, "public/item-0.html")).exists()).toBe(false);
  expect(await Bun.file(join(dir, "public/compressed/item-0.html")).exists()).toBe(false);
});

test("version placeholders share a numeric version across pages and includes and refresh on compile", async () => {
  const dir = await fixture({
    "pages/static.html": '<include="includes/styles.html" />\n{version}|{version}|{{version}}',
    "pages/item.html": '<data="./items.json" />\n<include="includes/styles.html" />\n{{name}}',
    "pages/items.json": JSON.stringify([{ name: "First" }, { name: "Second" }]),
    "includes/styles.html": '<link rel="stylesheet" href="/css/main.css?v={version}">',
  });

  expect(runCompile(dir)).toEqual({ exitCode: 0, error: "" });
  const html = await readOutput(dir, "static.html");
  const version = html.match(/\?v=(\d+)/)[1];
  expect(html).toBe(`<link rel="stylesheet" href="/css/main.css?v=${version}">\n${version}|${version}|{{version}}`);
  for (const name of ["item.html", "item-1.html"]) {
    expect(await readOutput(dir, name)).toContain(`?v=${version}`);
  }

  expect(runCompile(dir)).toEqual({ exitCode: 0, error: "" });
  const nextVersion = (await readOutput(dir, "static.html")).match(/\?v=(\d+)/)[1];
  expect(Number(nextVersion)).toBeGreaterThan(Number(version));
});

test("wrapped collections substitute included fragments without leaking data between pages", async () => {
  const dir = await fixture({
    "pages/catalog/item.html": '<data="../../includes/products.json" />\n<include="includes/title.html" />\n',
    "pages/other.html": '<data="includes/other.json" />\n<include="includes/title.html" />\n',
    "includes/title.html": "<h1>{{name}}</h1>",
    "includes/products.json": JSON.stringify({ products: [{ name: "First" }, { name: "Second" }] }),
    "includes/other.json": JSON.stringify({ items: [{ name: "Other" }] }),
  });

  expect(runCompile(dir)).toEqual({ exitCode: 0, error: "" });
  expect(await readOutput(dir, "catalog/item.html")).toBe("<h1>First</h1>\n");
  expect(await readOutput(dir, "catalog/item-1.html")).toBe("<h1>Second</h1>\n");
  expect(await readOutput(dir, "other.html")).toBe("<h1>Other</h1>\n");
});

test("an empty collection produces no pages", async () => {
  const dir = await fixture({
    "pages/item.html": '<data="./items.json" />\n{{name}}',
    "pages/items.json": "[]",
  });

  expect(runCompile(dir)).toEqual({ exitCode: 0, error: "" });
  expect(await Bun.file(join(dir, "public/item-0.html")).exists()).toBe(false);
  expect(await Bun.file(join(dir, "public/item.html")).exists()).toBe(false);
});

test.each([
  ["missing file", undefined],
  ["invalid JSON", "{ invalid"],
])("reports %s with the source page and JSON path", async (_label, contents) => {
  const files = { "pages/item.html": '<data="./items.json" />\n{{name}}' };
  if (contents !== undefined) files["pages/items.json"] = contents;
  const result = runCompile(await fixture(files));

  expect(result.exitCode).not.toBe(0);
  expect(result.error).toContain("pages/item.html: unable to load JSON data from pages/items.json.");
});

test.each(["null", "{}", '[null]', '[1]', '[[]]', '{"one":[],"two":[]}'])("rejects invalid or ambiguous data: %s", async (contents) => {
  const dir = await fixture({
    "pages/item.html": '<data="./items.json" />\n{{name}}',
    "pages/items.json": contents,
  });
  const result = runCompile(dir);

  expect(result.exitCode).not.toBe(0);
  expect(result.error).toContain("pages/items.json: expected an array of objects");
});

test("missing fields fail before writing any variants of the page", async () => {
  const dir = await fixture({
    "pages/item.html": '<data="./items.json" />\n{{name}}',
    "pages/items.json": JSON.stringify([{ name: "Valid" }, {}]),
  });
  const result = runCompile(dir);

  expect(result.exitCode).not.toBe(0);
  expect(result.error).toContain('pages/item.html, record 1: missing data field "name".');
  expect(await Bun.file(join(dir, "public/item.html")).exists()).toBe(false);
});

test("multiple data directives fail with an actionable error", async () => {
  const dir = await fixture({
    "pages/item.html": '<data="./one.json" /><data="./two.json" />',
  });
  const result = runCompile(dir);

  expect(result.exitCode).not.toBe(0);
  expect(result.error).toContain("only one <data= /> element is supported per page");
});

test("the project templates compile with the PDP data in an isolated directory", async () => {
  const dir = await fixture({});
  await Promise.all(["pages", "includes"].map((name) =>
    cp(join(projectDir, name), join(dir, name), { recursive: true }),
  ));
  const { products } = await Bun.file(join(dir, "includes/products.json")).json();

  expect(runCompile(dir)).toEqual({ exitCode: 0, error: "" });
  const outputFiles = await readdir(join(dir, "public"));
  expect(outputFiles.filter((name) => /^pdp(?:-\d+)?\.html$/.test(name))).toHaveLength(products.length);
  expect(outputFiles).toContain("pdp.html");
  expect(outputFiles).not.toContain("pdp-0.html");

  for (const [index, product] of products.entries()) {
    const html = await readOutput(dir, index === 0 ? "pdp.html" : `pdp-${index}.html`);
    expect(html).toContain(`<h1>${product.name}</h1>`);
    expect(html).toContain(`src="${product.image}" alt="${product.name}"`);
    expect(html).toContain(`srcset="${product.image}"`);
    expect(html).toContain(`style="--vt:p-${product.index};"`);
    expect(html).not.toMatch(/<data\s*=|<include\s*=|\{\{\s*[\w.-]+\s*\}\}/);
  }

  expect(await readOutput(dir, "homepage.html")).toContain("<!DOCTYPE html>");
});
