const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://flameoshell.vercel.app';
const PAGES = ['index.html', '404.html'];
const REQUIRED_FILES = [
  'index.html',
  '404.html',
  'style.css',
  'script.js',
  'api/fonts.js',
  'favicon.ico',
  'apple-touch-icon.png',
  'site.webmanifest',
  'robots.txt',
  'sitemap.xml',
  'humans.txt',
  'llms.txt',
  'vercel.json',
  'package.json',
  '.well-known/security.txt',
  'images/icon-192.png',
  'images/icon-512.png',
  'images/og-image.png',
  'images/demo.gif',
];
const JSON_FILES = ['package.json', 'package-lock.json', 'site.webmanifest', 'vercel.json'];
const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'source', 'track', 'wbr',
]);
const RAW_TEXT_ELEMENTS = new Set(['script', 'style']);
const RUNTIME_PREFIXES = ['/_vercel/'];
const SECURITY_HEADERS = [
  'Content-Security-Policy',
  'X-Content-Type-Options',
  'Referrer-Policy',
  'X-Frame-Options',
  'Strict-Transport-Security',
  'Permissions-Policy',
  'Cross-Origin-Opener-Policy',
];
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readBytes = (rel) => fs.readFileSync(path.join(ROOT, rel));
const isFile = (rel) => {
  const full = path.join(ROOT, rel);
  return fs.existsSync(full) && fs.statSync(full).isFile();
};

function parseAttributes(source) {
  const attrs = new Map();
  const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(source)) !== null) {
    attrs.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

function parseHtml(html) {
  const tokens = [];
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-z][a-z0-9-]*)\s*>|<([a-z][a-z0-9-]*)((?:\s+[^\s"'<>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const line = html.slice(0, m.index).split('\n').length;
    const text = m[0].toLowerCase();
    if (text.startsWith('<!--')) continue;
    if (text.startsWith('<!doctype')) {
      tokens.push({ type: 'doctype', line });
      continue;
    }
    if (m[1]) {
      tokens.push({ type: 'close', name: m[1].toLowerCase(), line });
      continue;
    }
    const name = m[2].toLowerCase();
    const selfClosing = m[4] === '/';
    const open = { type: 'open', name, attrs: parseAttributes(m[3] || ''), selfClosing, line };
    tokens.push(open);
    if (RAW_TEXT_ELEMENTS.has(name) && !selfClosing) {
      const rest = html.slice(re.lastIndex);
      const closing = new RegExp(`</${name}\\s*>`, 'i').exec(rest);
      if (!closing) throw new Error(`unterminated <${name}> at line ${line}`);
      tokens.push({ type: 'raw', name, attrs: open.attrs, text: rest.slice(0, closing.index), line });
      re.lastIndex += closing.index + closing[0].length;
    }
  }
  return tokens;
}

function nestingErrors(tokens) {
  const stack = [];
  const errors = [];
  for (const t of tokens) {
    if (t.type === 'open' && !VOID_ELEMENTS.has(t.name) && !t.selfClosing && !RAW_TEXT_ELEMENTS.has(t.name)) {
      stack.push(t);
    } else if (t.type === 'close') {
      if (VOID_ELEMENTS.has(t.name)) {
        errors.push(`line ${t.line}: void element </${t.name}> must not be closed`);
        continue;
      }
      const top = stack.pop();
      if (!top || top.name !== t.name) {
        const expected = top ? `<${top.name}> opened at line ${top.line}` : 'nothing open';
        errors.push(`line ${t.line}: </${t.name}> does not match ${expected}`);
      }
    }
  }
  for (const open of stack) errors.push(`line ${open.line}: <${open.name}> is never closed`);
  return errors;
}

const htmlCache = new Map();
function pageTokens(rel) {
  if (!htmlCache.has(rel)) htmlCache.set(rel, parseHtml(readText(rel)));
  return htmlCache.get(rel);
}

function idsOf(rel) {
  const ids = new Map();
  for (const t of pageTokens(rel)) {
    if (t.type === 'open' && t.attrs.has('id')) {
      const id = t.attrs.get('id');
      ids.set(id, (ids.get(id) || 0) + 1);
    }
  }
  return ids;
}

function collectReferences(tokens) {
  const refs = [];
  for (const t of tokens) {
    if (t.type !== 'open') continue;
    const { name, attrs } = t;
    if (name === 'link' && attrs.has('href')) refs.push({ kind: 'link', url: attrs.get('href'), line: t.line });
    if (name === 'a' && attrs.has('href')) refs.push({ kind: 'a', url: attrs.get('href'), line: t.line });
    if ((name === 'script' || name === 'img') && attrs.has('src')) refs.push({ kind: name, url: attrs.get('src'), line: t.line });
    if (name === 'meta') {
      const key = attrs.get('property') || attrs.get('name') || '';
      if (/^(og|twitter):image$/.test(key)) refs.push({ kind: 'meta', url: attrs.get('content') || '', line: t.line });
    }
  }
  return refs;
}

function resolveUrl(fromRel, url) {
  const trimmed = url.trim();
  if (trimmed === '') return { error: 'empty URL' };
  if (/^(mailto|tel|data|javascript):/i.test(trimmed)) return null;
  let resolved;
  try {
    resolved = new URL(trimmed, `${SITE_ORIGIN}/${fromRel}`);
  } catch {
    return { error: 'malformed URL' };
  }
  if (resolved.origin !== SITE_ORIGIN) return null;
  const pathname = decodeURIComponent(resolved.pathname);
  if (RUNTIME_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;
  return { pathname, hash: decodeURIComponent(resolved.hash.slice(1)) };
}

function pathToFile(pathname) {
  let rel = pathname.replace(/^\//, '');
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  if (isFile(rel)) return rel;
  if (rel.startsWith('api/') && isFile(`${rel}.js`)) return `${rel}.js`;
  return rel;
}

function checkTarget(fromRel, url) {
  const target = resolveUrl(fromRel, url);
  if (target === null) return null;
  if (target.error) return target.error;
  const file = pathToFile(target.pathname);
  if (!isFile(file)) return `${file} does not exist`;
  if (target.hash && PAGES.includes(file) && !idsOf(file).has(target.hash)) {
    return `#${target.hash} is not an id in ${file}`;
  }
  return null;
}

function pngSize(buf) {
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('required files', () => {
  test('every file the site needs is present', () => {
    const missing = REQUIRED_FILES.filter((rel) => !isFile(rel));
    assert.deepEqual(missing, []);
  });

  test('JSON files parse', () => {
    const broken = [];
    for (const rel of JSON_FILES) {
      try {
        JSON.parse(readText(rel));
      } catch (err) {
        broken.push(`${rel}: ${err.message}`);
      }
    }
    assert.deepEqual(broken, []);
  });
});

describe('HTML structure', () => {
  for (const page of PAGES) {
    describe(page, () => {
      test('starts with a doctype and declares a language', () => {
        const tokens = pageTokens(page);
        assert.equal(tokens[0].type, 'doctype');
        const html = tokens.find((t) => t.type === 'open' && t.name === 'html');
        assert.ok(html, 'missing <html>');
        assert.ok(html.attrs.get('lang'), 'missing lang attribute on <html>');
      });

      test('has UTF-8 charset, viewport and a non-empty title', () => {
        const tokens = pageTokens(page);
        const opens = tokens.filter((t) => t.type === 'open');
        const charset = opens.find((t) => t.name === 'meta' && t.attrs.has('charset'));
        assert.equal(charset?.attrs.get('charset').toLowerCase(), 'utf-8');
        const viewport = opens.find((t) => t.name === 'meta' && t.attrs.get('name') === 'viewport');
        assert.ok(viewport, 'missing viewport meta');
        const title = tokens.findIndex((t) => t.type === 'open' && t.name === 'title');
        assert.ok(title >= 0, 'missing <title>');
        assert.notEqual(tokens[title + 1]?.text?.trim(), '');
      });

      test('elements are properly nested and closed', () => {
        assert.deepEqual(nestingErrors(pageTokens(page)), []);
      });

      test('ids are unique', () => {
        const dupes = [...idsOf(page)].filter(([, count]) => count > 1).map(([id]) => id);
        assert.deepEqual(dupes, []);
      });

      test('every image has alt text and every anchor has an href', () => {
        const problems = [];
        for (const t of pageTokens(page)) {
          if (t.type !== 'open') continue;
          if (t.name === 'img' && !t.attrs.has('alt')) problems.push(`line ${t.line}: <img> without alt`);
          if (t.name === 'a' && !(t.attrs.get('href') || '').trim()) problems.push(`line ${t.line}: <a> without href`);
        }
        assert.deepEqual(problems, []);
      });

      test('inline scripts compile', () => {
        const problems = [];
        pageTokens(page)
          .filter((t) => t.type === 'raw' && t.name === 'script' && !t.attrs.has('src'))
          .filter((t) => ['', 'text/javascript', 'application/javascript'].includes((t.attrs.get('type') || '').toLowerCase()))
          .forEach((t, index) => {
            try {
              new vm.Script(t.text, { filename: `${page}#inline-${index + 1}` });
            } catch (err) {
              problems.push(`inline script ${index + 1} (line ${t.line}): ${err.message}`);
            }
          });
        assert.deepEqual(problems, []);
      });
    });
  }
});

describe('links and asset paths', () => {
  for (const page of PAGES) {
    test(`${page}: every local reference resolves`, () => {
      const problems = [];
      for (const ref of collectReferences(pageTokens(page))) {
        const problem = checkTarget(page, ref.url);
        if (problem) problems.push(`line ${ref.line} ${ref.kind} "${ref.url}": ${problem}`);
      }
      assert.deepEqual(problems, []);
    });
  }

  test('style.css url() references resolve', () => {
    const problems = [];
    for (const m of readText('style.css').matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
      const raw = m[2].trim();
      if (/^data:/i.test(raw)) continue;
      const problem = checkTarget('style.css', raw);
      if (problem) problems.push(`"${raw}": ${problem}`);
    }
    assert.deepEqual(problems, []);
  });

  test('robots.txt points at a sitemap that exists and lists resolvable URLs', () => {
    const robots = readText('robots.txt');
    const sitemapLine = robots.split('\n').find((l) => /^sitemap:/i.test(l.trim()));
    assert.ok(sitemapLine, 'robots.txt has no Sitemap line');
    const sitemapUrl = sitemapLine.replace(/^sitemap:\s*/i, '').trim();
    assert.equal(checkTarget('robots.txt', sitemapUrl), null);
    const locs = [...readText('sitemap.xml').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
    assert.ok(locs.length > 0, 'sitemap.xml has no <loc> entries');
    const problems = locs.map((loc) => (loc.startsWith(SITE_ORIGIN) ? checkTarget('sitemap.xml', loc) : `${loc} is not on ${SITE_ORIGIN}`));
    assert.deepEqual(problems.filter(Boolean), []);
  });

  test('web manifest icons exist and match their declared sizes', () => {
    const manifest = JSON.parse(readText('site.webmanifest'));
    assert.equal(manifest.start_url, '/');
    const problems = [];
    for (const icon of manifest.icons) {
      const rel = icon.src.replace(/^\//, '');
      if (!isFile(rel)) {
        problems.push(`${icon.src} does not exist`);
        continue;
      }
      const size = pngSize(readBytes(rel));
      const [w, h] = icon.sizes.split('x').map(Number);
      if (!size || size.width !== w || size.height !== h) problems.push(`${icon.src} is not ${icon.sizes}`);
    }
    assert.deepEqual(problems, []);
  });
});

describe('binary assets', () => {
  test('PNG files have a PNG signature and a non-zero size', () => {
    const pngs = ['apple-touch-icon.png', 'images/icon-192.png', 'images/icon-512.png', 'images/og-image.png'];
    const bad = pngs.filter((rel) => {
      const size = pngSize(readBytes(rel));
      return !size || size.width === 0 || size.height === 0;
    });
    assert.deepEqual(bad, []);
  });

  test('og:image dimensions match the og-image.png file', () => {
    const tokens = pageTokens('index.html');
    const meta = (key) => tokens.find((t) => t.type === 'open' && t.name === 'meta' && t.attrs.get('property') === key)?.attrs.get('content');
    const size = pngSize(readBytes('images/og-image.png'));
    assert.equal(Number(meta('og:image:width')), size.width);
    assert.equal(Number(meta('og:image:height')), size.height);
  });

  test('favicon.ico has an ICO header with at least one image', () => {
    const buf = readBytes('favicon.ico');
    assert.deepEqual([...buf.subarray(0, 4)], [0, 0, 1, 0]);
    assert.ok(buf.readUInt16LE(4) > 0);
  });

  test('demo.gif has a GIF header', () => {
    const header = readBytes('images/demo.gif').subarray(0, 6).toString('ascii');
    assert.ok(header === 'GIF87a' || header === 'GIF89a', `unexpected header ${header}`);
  });
});

describe('deployment config', () => {
  test('vercel.json sends every security header on all routes', () => {
    const config = JSON.parse(readText('vercel.json'));
    const rule = config.headers.find((h) => h.source === '/(.*)');
    assert.ok(rule, 'no catch-all header rule');
    const keys = rule.headers.map((h) => h.key);
    assert.deepEqual(SECURITY_HEADERS.filter((k) => !keys.includes(k)), []);
    const csp = rule.headers.find((h) => h.key === 'Content-Security-Policy').value;
    for (const directive of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'"]) {
      assert.ok(csp.includes(directive), `CSP is missing ${directive}`);
    }
  });

  test('security.txt has a Contact and an Expires field', () => {
    const text = readText('.well-known/security.txt');
    assert.match(text, /^Contact:/m);
    assert.match(text, /^Expires:/m);
  });
});

describe('script.js', () => {
  test('compiles', () => {
    assert.doesNotThrow(() => new vm.Script(readText('script.js'), { filename: 'script.js' }));
  });

  test('looks up only element ids that index.html defines', () => {
    const ids = idsOf('index.html');
    const missing = [...readText('script.js').matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)]
      .map((m) => m[1])
      .filter((id) => !ids.has(id));
    assert.deepEqual(missing, []);
  });

  test('the data-command buttons it queries exist in index.html', () => {
    assert.ok(readText('script.js').includes('[data-command]'));
    const count = pageTokens('index.html').filter((t) => t.type === 'open' && t.attrs.has('data-command')).length;
    assert.ok(count > 0, 'no element with data-command in index.html');
  });
});

describe('api/fonts.js', () => {
  test('compiles', () => {
    assert.doesNotThrow(() => new vm.Script(readText('api/fonts.js'), { filename: 'api/fonts.js' }));
  });

  const handler = require(path.join(ROOT, 'api/fonts.js'));

  function fakeResponse() {
    return {
      headers: {},
      statusCode: 200,
      setHeader(key, value) {
        this.headers[key] = value;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      end() {
        return this;
      },
      send() {
        return this;
      },
    };
  }

  test('exports a request handler', () => {
    assert.equal(typeof handler, 'function');
  });

  test('rejects methods other than GET with 405 and an Allow header', async () => {
    const res = fakeResponse();
    await handler({ method: 'POST', url: '/api/fonts' }, res);
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers.Allow, 'GET');
  });

  test('rejects font paths that do not match the Google Fonts layout with 400, without fetching', async () => {
    const res = fakeResponse();
    await handler({ method: 'GET', url: '/api/fonts?f=' + encodeURIComponent('../../etc/passwd') }, res);
    assert.equal(res.statusCode, 400);
  });
});
