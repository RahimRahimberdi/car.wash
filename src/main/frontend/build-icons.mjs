/**
 * Iconsax bundler.
 *
 * The `iconsax` npm package ships 1211 icons split into 34 category files
 * (~11 MB) that its web component lazily `fetch()`es at runtime. Shipping that
 * into `static/` would mean megabytes of JSON downloaded just to draw a dozen
 * icons, plus a visible flash before they resolve.
 *
 * So instead we scan the Thymeleaf templates for `<iconsax-icon>` usages and
 * bake only those icons into a single small script, rendered synchronously.
 * Same element API as upstream: <iconsax-icon name type size color>.
 *
 * Re-run after adding a new icon to a template:  npm run build:icons
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs"
import { join, dirname, relative } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..")
const ICONSAX = join(ROOT, "node_modules/iconsax/dist")
const TEMPLATES = join(ROOT, "src/main/resources/templates")
const OUTPUT = join(ROOT, "src/main/resources/static/js/iconsax.js")

/** Icons referenced from JS instead of markup, so the scan can't see them. */
const EXTRA = [
  { name: "eye", type: "bold" },
  { name: "eye-slash", type: "bold" },
  // /js/notification.js — one per toast status.
  { name: "tick-circle", type: "bold" },
  { name: "close-circle", type: "bold" },
  { name: "warning-2", type: "bold" },
  { name: "info-circle", type: "bold" },
  // /js/login.js swaps this in while the form is submitting.
  { name: "refresh-arrow-01", type: "linear" },
]

const manifest = JSON.parse(readFileSync(join(ICONSAX, "manifest.json"), "utf8"))
const categories = new Map()

function loadCategory(category) {
  if (!categories.has(category)) {
    categories.set(category, JSON.parse(readFileSync(join(ICONSAX, "data", `${category}.json`), "utf8")))
  }
  return categories.get(category)
}

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return htmlFiles(path)
    return path.endsWith(".html") ? [path] : []
  })
}

/** Collects every `<iconsax-icon name="..." type="...">` in the templates. */
function scanUsages() {
  const usages = new Map()
  const add = ({ name, type }) => usages.set(`${name}:${type}`, { name, type })

  for (const file of htmlFiles(TEMPLATES)) {
    const html = readFileSync(file, "utf8")
    for (const [, attrs] of html.matchAll(/<iconsax-icon\s([^>]*)>/g)) {
      // Anchored on whitespace so `th:name="${icon}"` is not read as an icon name.
      const name = attrs.match(/(?:^|\s)name="([^"]+)"/)?.[1]
      if (!name) continue
      add({ name, type: attrs.match(/(?:^|\s)type="([^"]+)"/)?.[1] || "linear" })
    }
    // An icon passed through `th:name` has no literal name= to find, so a template
    // declares it in a comment:  <!-- iconsax: category:bold, home-2:linear -->
    for (const [, list] of html.matchAll(/\biconsax:[ \t]*([a-z0-9:,\- \t]+)/gi)) {
      for (const token of list.split(",")) {
        const [name, type = "linear"] = token.trim().split(":")
        if (name) add({ name, type })
      }
    }
  }
  EXTRA.forEach(add)
  return [...usages.values()]
}

/**
 * Bakes `currentColor` in so the runtime never has to rewrite paint attributes,
 * and namespaces internal ids — several icons reuse `clip0_4418_8317`-style ids
 * and would otherwise clip each other once inlined on the same page.
 */
function normalize(svg, key) {
  const scope = key.replace(/[^a-z0-9]+/gi, "-")
  return svg
    .replace(/\sid="([^"]+)"/g, (_, id) => ` id="${scope}-${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${scope}-${id})`)
    .replace(/(fill|stroke)="(?!none)[^"]*"/g, '$1="currentColor"')
    .replace(/<svg([^>]*)>/, (_, attrs) => `<svg${attrs.replace(/\s(width|height|style)="[^"]*"/g, "")}>`)
    .replace(/\s+/g, " ")
    .trim()
}

const icons = {}
const missing = []

for (const { name, type } of scanUsages()) {
  const entry = manifest[name]
  if (!entry) {
    missing.push(`${name} (unknown icon)`)
    continue
  }
  const style = entry.styles.includes(type) ? type : entry.styles[0]
  const svg = loadCategory(entry.category)[name]?.[style]
  if (!svg) {
    missing.push(`${name}:${type} (no data)`)
    continue
  }
  icons[`${name}:${type}`] = normalize(svg, `${name}-${type}`)
}

const runtime = `/**
 * GENERATED FILE — do not edit. Run \`npm run build:icons\` to regenerate.
 *
 * Iconsax icons used by the templates, inlined from the \`iconsax\` npm package.
 * Usage: <iconsax-icon name="lock" type="bold" size="20"></iconsax-icon>
 */
(function () {
  var ICONS = ${JSON.stringify(icons, null, 2)};

  function resolve(name, type) {
    return ICONS[name + ":" + type] || ICONS[name + ":linear"] || null;
  }

  class IconsaxIcon extends HTMLElement {
    static get observedAttributes() {
      return ["name", "type", "size", "color"];
    }

    connectedCallback() {
      this.reserve();
      this.render();
    }

    attributeChangedCallback(attribute) {
      if (attribute === "size") this.reserve();
      if (this.isConnected) this.render();
    }

    /**
     * Claims the box from the \`size\` attribute before the glyph is resolved.
     * Without this the element is a zero-width inline box on first paint and
     * every button and nav row it sits in visibly shifts a frame later.
     */
    reserve() {
      var size = this.getAttribute("size") || "24";
      this.style.width = size + "px";
      this.style.height = size + "px";
    }

    render() {
      var name = this.getAttribute("name");
      if (!name) return (this.innerHTML = "");

      var type = this.getAttribute("type") || "linear";
      var svg = resolve(name, type);
      if (!svg) {
        console.warn('[iconsax] "' + name + ':' + type + '" is not bundled. Run "npm run build:icons".');
        return (this.innerHTML = "");
      }

      var size = this.getAttribute("size") || "24";
      var color = this.getAttribute("color") || "currentColor";
      this.innerHTML = svg.replace(
        "<svg",
        '<svg width="' + size + '" height="' + size + '" style="color:' + color + '"'
      );
    }
  }

  if (!customElements.get("iconsax-icon")) customElements.define("iconsax-icon", IconsaxIcon);
})();
`

mkdirSync(dirname(OUTPUT), { recursive: true })
writeFileSync(OUTPUT, runtime, "utf8")

const kb = (Buffer.byteLength(runtime) / 1024).toFixed(1)
console.log(`iconsax: bundled ${Object.keys(icons).length} icons -> ${relative(ROOT, OUTPUT)} (${kb} KB)`)
if (missing.length) console.warn(`iconsax: could not resolve ${missing.join(", ")}`)
