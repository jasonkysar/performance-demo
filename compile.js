import { mkdir } from "node:fs/promises";
import { dirname, extname, join, relative } from "node:path";

function gzipResponse(data){
  const encoder = new TextEncoder();
  const bytes = encoder.encode(data);
  return Bun.gzipSync(bytes);
}

const pagesDir = "pages";
const publicDir = "public";
const publicZippedDir = "public/compressed";
const includePattern = /^[^\S\r\n]*<include\s*=\s*(["'])(.+?)\1\s*\/>[^\S\r\n]*(?:\r?\n)?/gm;
const dataPattern = /<data\s*=\s*(["'])([^"'\r\n]+)\1\s*\/>[^\S\r\n]*(?:\r?\n)?/g;
const fieldPattern = /\{\{\s*([\w.-]+)\s*\}\}/g;

export async function compile() {
  const version = String(Date.now());
  const includeCache = new Map();
  const glob = new Bun.Glob(`${pagesDir}/**/*.html`);
  const pagePaths = await Array.fromAsync(glob.scan({ cwd: ".", onlyFiles: true }));

  return await Promise.all(
    pagePaths.map(async (pagePath) => {
      const source = await Bun.file(pagePath).text();
      const matches = Array.from(source.matchAll(includePattern));
      const replacements = new Map(
        await Promise.all(
          matches.map(async (match) => [
            match.index,
            await readInclude(match[2], pagePath, includeCache),
          ]),
        ),
      );
      const html = source.replace(includePattern, (match, _quote, _includePath, offset) =>
        keepLineEnding(match, replacements.get(offset)),
      ).replace(/(?<!\{)\{version\}(?!\})/g, version);
      const outputName = relative(pagesDir, pagePath);
      const dataMatches = Array.from(html.matchAll(dataPattern));

      if (!dataMatches.length) {
        return writePage(outputName, html);
      }

      if (dataMatches.length > 1) {
        throw new Error(`${pagePath}: only one <data= /> element is supported per page.`);
      }

      const records = await readData(dataMatches[0][2], pagePath);
      const template = html.replace(dataPattern, "");
      const extension = extname(outputName);
      const pageName = outputName.slice(0, -extension.length);
      const variants = records.map((record, index) => ({
        name: index === 0 ? outputName : `${pageName}-${index}${extension}`,
        html: substituteData(template, record, `${pagePath}, record ${index}`),
      }));

      return Promise.all(variants.map(({ name, html }) => writePage(name, html)));
    }),
  );
}

async function writePage(outputName, html) {
  const outputPath = join(publicDir, outputName);
  const zippedOutput = join(publicZippedDir, outputName);

  await mkdir(dirname(outputPath), { recursive: true });
  await Bun.write(outputPath, html);

  await mkdir(dirname(zippedOutput), { recursive: true });
  await Bun.write(zippedOutput, gzipResponse(html));
  console.log(zippedOutput);
}

function resolveTemplatePath(filePath, pagePath) {
  return filePath.startsWith(".") ? join(dirname(pagePath), filePath) : filePath;
}

async function readData(dataPath, pagePath) {
  const filePath = resolveTemplatePath(dataPath, pagePath);
  let data;

  try {
    data = await Bun.file(filePath).json();
  } catch (error) {
    throw new Error(`${pagePath}: unable to load JSON data from ${filePath}.`, { cause: error });
  }

  const collections = data && typeof data === "object"
    ? Object.values(data).filter(Array.isArray)
    : [];
  const records = Array.isArray(data) ? data : collections.length === 1 ? collections[0] : null;

  if (!records || records.some((record) => !record || typeof record !== "object" || Array.isArray(record))) {
    throw new Error(`${filePath}: expected an array of objects or an object containing one array of objects.`);
  }

  return records;
}

function substituteData(template, record, context) {
  return template.replace(fieldPattern, (_match, field) => {
    let value = record;

    for (const key of field.split(".")) {
      if (value === null || typeof value !== "object" || !Object.hasOwn(value, key)) {
        throw new Error(`${context}: missing data field "${field}".`);
      }
      value = value[key];
    }

    if (value !== null && typeof value === "object") {
      throw new Error(`${context}: data field "${field}" must be a string, number, boolean, or null.`);
    }

    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  });
}

function readInclude(includePath, pagePath, includeCache) {
  const filePath = resolveTemplatePath(includePath, pagePath);

  if (!includeCache.has(filePath)) {
    includeCache.set(filePath, Bun.file(filePath).text().then((content) => wrapInclude(content, filePath)));
  }

  return includeCache.get(filePath);
}

function wrapInclude(content, filePath) {
  if (filePath.endsWith(".css")) {
    return `<style>${content}</style>`;
  }

  if (filePath.endsWith(".js")) {
    return `<script>${content}</script>`;
  }

  return content;
}

function keepLineEnding(match, html) {
  const lineEnding = match.endsWith("\r\n") ? "\r\n" : match.endsWith("\n") ? "\n" : "";

  if (!lineEnding || html.endsWith("\n")) {
    return html;
  }

  return html + lineEnding;
}

if (import.meta.main) {
  await compile();
}
