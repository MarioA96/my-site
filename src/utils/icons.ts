// Build-time SVG icon loader and sprite deduplicator (replaces astro-icon).
// Runs exclusively in Astro frontmatter/SSR — zero bytes shipped to the client.

export interface ParsedIcon {
    symbolId: string;
    viewBox: string;
    attrs: Record<string, string>;
    body: string;
    defs: string;
}

const rawIcons = import.meta.glob('/src/icons/**/*.svg', {
    query: '?raw',
    import: 'default',
    eager: true,
}) as Record<string, string>;

const PRESERVED_ATTRS = new Set([
    'fill',
    'stroke',
    'stroke-width',
    'stroke-linecap',
    'stroke-linejoin',
    'fill-rule',
    'preserveaspectratio',
]);

// Icons that adapt to CSS `color` (matching astro-icon/SVGO currentColor behavior)
const CURRENT_COLOR_ICONS = new Set([
    'logos/navbar/home',
    'logos/navbar/folder',
    'logos/navbar/cursor',
    'logos/github',
    'logos/linkedin',
    'logos/medium2',
    'logos/frontendmentor',
    'logos/email',
    'logos/skills/github',
    'logos/skills/pandacss',
    'logos/skills/reactnative',
]);

function parseAttrs(attrString: string): Record<string, string> {
    const attrs: Record<string, string> = {};
    const re = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(attrString)) !== null) {
        const key = m[1];
        const val = m[2] ?? m[3] ?? '';
        if (PRESERVED_ATTRS.has(key.toLowerCase())) {
            attrs[key] = val;
        }
    }
    return attrs;
}

function toCurrentColor(str: string): string {
    return str
        .replace(/(fill|stroke)\s*=\s*(["'])(?:#000000|#000|black)\2/gi, '$1="currentColor"')
        .replace(/(\b(?:fill|stroke)\s*:\s*)(?:#000000|#000|black)\b/gi, '$1currentColor');
}

function normalizeAndScope(name: string, raw: string): ParsedIcon {
    const symbolId = name.replace(/[^a-zA-Z0-9_-]/g, '-');
    const prefix = `svg-${symbolId}-`;
    const adaptColor = CURRENT_COLOR_ICONS.has(name);

    const cleaned = raw
        .replace(/<\?xml[\s\S]*?\?>/gi, '')
        .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .trim();

    const openMatch = cleaned.match(/<svg([^>]*)>/i);
    const openAttrs = openMatch?.[1] ?? '';
    const vbMatch = openAttrs.match(/viewBox\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const viewBox = vbMatch?.[1] ?? vbMatch?.[2] ?? '0 0 24 24';
    const attrs = parseAttrs(adaptColor ? toCurrentColor(openAttrs) : openAttrs);
    if (adaptColor && !attrs.fill) {
        attrs.fill = 'currentColor';
    }

    let inner = cleaned
        .replace(/^[\s\S]*?<svg[^>]*>/i, '')
        .replace(/<\/svg>\s*$/i, '')
        .replace(/<title[\s\S]*?<\/title>/gi, '')
        .replace(/<desc[\s\S]*?<\/desc>/gi, '');

    if (adaptColor) {
        inner = toCurrentColor(inner);
    }

    // Collect referenced IDs (url(#id) and href/xlink:href="#id") before stripping
    const referencedIds = new Set<string>();
    for (const m of inner.matchAll(/url\(#([^)]+)\)/g)) referencedIds.add(m[1]);
    for (const m of inner.matchAll(/(?:xlink:)?href\s*=\s*["']#([^"']+)["']/g)) {
        referencedIds.add(m[1]);
    }

    // Namespace referenced IDs; strip unreferenced IDs to satisfy a11y-duplicate-ids
    inner = inner.replace(/\sid\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (_, d, s) => {
        const id = d ?? s ?? '';
        return referencedIds.has(id) ? ` id="${prefix}${id}"` : '';
    });

    for (const id of referencedIds) {
        const esc = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        inner = inner
            .replace(new RegExp(`url\\(#${esc}\\)`, 'g'), `url(#${prefix}${id})`)
            .replace(
                new RegExp(`(?:xlink:)?href\\s*=\\s*["']#${esc}["']`, 'g'),
                `href="#${prefix}${id}"`
            );
    }

    // Namespace CSS classes inside <style> blocks (e.g. .cls-1, .fil0)
    const styleClasses = new Set<string>();
    for (const styleMatch of inner.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
        for (const clsMatch of styleMatch[1].matchAll(/\.([a-zA-Z_-][\w-]*)/g)) {
            styleClasses.add(clsMatch[1]);
        }
    }
    for (const cls of styleClasses) {
        const esc = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        inner = inner
            .replace(new RegExp(`\\.${esc}(?=[\\s,{:])`, 'g'), `.${prefix}${cls}`)
            .replace(
                new RegExp(`class\\s*=\\s*(["'])([^"']*)\\1`, 'g'),
                (_full, q, val: string) => {
                    const next = val
                        .split(/\s+/)
                        .map((c) => (c === cls ? `${prefix}${cls}` : c))
                        .join(' ');
                    return `class=${q}${next}${q}`;
                }
            );
    }

    // Hoist <defs> to sprite root so url(#...) resolves cleanly across <use>
    const defsParts: string[] = [];
    inner = inner.replace(/<defs>([\s\S]*?)<\/defs>/gi, (_, defsContent: string) => {
        const trimmed = defsContent.trim();
        if (trimmed) defsParts.push(trimmed);
        return '';
    });

    // Strip SVGRepo empty carrier groups and collapse whitespace
    inner = inner
        .replace(/<g\s+id=["']SVGRepo_(?:bgCarrier|tracerCarrier)["'][^>]*><\/g>/gi, '')
        .replace(/<g\s+id=["']SVGRepo_iconCarrier["'][^>]*>([\s\S]*?)<\/g>/gi, '$1')
        .replace(/>\s+</g, '><')
        .replace(/\s{2,}/g, ' ')
        .trim();

    return {
        symbolId,
        viewBox,
        attrs,
        body: inner,
        defs: defsParts.join('').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' '),
    };
}

const iconCache = new Map<string, ParsedIcon>();

for (const [fullPath, raw] of Object.entries(rawIcons)) {
    const name = fullPath.replace(/^\/src\/icons\//, '').replace(/\.svg$/i, '');
    iconCache.set(name, normalizeAndScope(name, raw));
}

export function getIcon(name: string): ParsedIcon {
    const icon = iconCache.get(name);
    if (!icon) {
        throw new Error(`Icon not found: "${name}" in src/icons/`);
    }
    return icon;
}

// Icons actually used on the landing page (skips unused icons like medium.svg)
const USED_ICON_NAMES = [
    'logos/navbar/home',
    'logos/navbar/folder',
    'logos/navbar/cursor',
    'logos/github',
    'logos/linkedin',
    'logos/medium2',
    'logos/frontendmentor',
    'logos/email',
    'logos/skills/javascript',
    'logos/skills/typescript',
    'logos/skills/reactjs',
    'logos/skills/astro',
    'logos/skills/github',
    'logos/skills/css',
    'logos/skills/html5',
    'logos/skills/csharp',
    'logos/skills/dotnet',
    'logos/skills/pandacss',
    'logos/skills/tailwindcss',
    'logos/skills/svelte',
    'logos/skills/reactnative',
    'logos/skills/expo',
    'logos/skills/postgresql',
    'logos/skills/firebase',
    'logos/skills/turso',
    'logos/skills/linux',
    'logos/skills/docker',
    'logos/skills/architecture',
    'logos/skills/clean',
    'utils/window',
    'utils/mobile',
    'utils/tent',
    'logos/skills/astro_gray',
    'logos/skills/pandacss_gray',
    'logos/skills/tailwindcss_gray',
    'logos/skills/github_gray',
];

export function getSpriteMarkup(): string {
    const defs: string[] = [];
    const symbols: string[] = [];

    for (const name of USED_ICON_NAMES) {
        const icon = getIcon(name);
        if (icon.defs) defs.push(icon.defs);
        symbols.push(
            `<symbol id="icon-${icon.symbolId}" viewBox="${icon.viewBox}">${icon.body}</symbol>`
        );
    }

    const defsBlock = defs.length > 0 ? `<defs>${defs.join('')}</defs>` : '';
    return `${defsBlock}${symbols.join('')}`;
}
