'use strict';

// Small guard for the search-engine setup: titles, descriptions, canonical
// links, link preview tags, structured data, robots.txt and the sitemap.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const BASE = 'https://tibe-d2010.github.io/dev-toolbox/';

const read = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');
const indexHtml = read('index.html');
const guideHtml = read('guide.html');

const PAGES = [
  { name: 'index.html', html: indexHtml, url: BASE },
  { name: 'guide.html', html: guideHtml, url: BASE + 'guide.html' }
];

function metaContent(html, attribute, key) {
  const pattern = new RegExp(
    '<meta\\s+' + attribute + '="' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"\\s+content="([^"]*)"'
  );
  const match = html.match(pattern);
  return match ? match[1] : null;
}

test('seo: every page has a clear title and a description', () => {
  for (const page of PAGES) {
    const title = page.html.match(/<title>([^<]+)<\/title>/);
    assert.ok(title, page.name + ' has a title');
    assert.ok(title[1].length >= 20 && title[1].length <= 90, page.name + ' title length is sensible');
    assert.match(title[1], /Dev Toolbox/);

    const descriptions = page.html.match(/<meta\s+name="description"/g) || [];
    assert.equal(descriptions.length, 1, page.name + ' has exactly one meta description');
    const description = metaContent(page.html, 'name', 'description');
    assert.ok(description, page.name + ' has a meta description');
    assert.ok(description.length >= 70 && description.length <= 180, page.name + ' description length is sensible');
  }
  assert.match(metaContent(indexHtml, 'name', 'description'), /offline/i);
  assert.match(metaContent(indexHtml, 'name', 'description'), /nothing is uploaded/i);
  assert.match(metaContent(indexHtml, 'name', 'description'), /free/i);
});

test('seo: canonical URL, Open Graph and Twitter tags point at the live page', () => {
  for (const page of PAGES) {
    const canonical = page.html.match(/<link rel="canonical" href="([^"]+)">/);
    assert.ok(canonical, page.name + ' has a canonical link');
    assert.equal(canonical[1], page.url);

    for (const property of ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:url', 'og:image']) {
      assert.ok(metaContent(page.html, 'property', property), page.name + ' has ' + property);
    }
    assert.equal(metaContent(page.html, 'property', 'og:type'), 'website');
    assert.equal(metaContent(page.html, 'property', 'og:url'), page.url);
    assert.equal(metaContent(page.html, 'property', 'og:image'), BASE + 'og-image.png');

    for (const name of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) {
      assert.ok(metaContent(page.html, 'name', name), page.name + ' has ' + name);
    }
    assert.equal(metaContent(page.html, 'name', 'twitter:card'), 'summary_large_image');
  }
});

test('seo: index.html has the Google Search Console verification tag', () => {
  const tag = '<meta name="google-site-verification" content="v09MYdcqZugyQCBhcBme5ED-O65pTVNGt-fRJvz2t2c" />';
  assert.ok(indexHtml.includes(tag), 'index.html has the verification meta tag');
  assert.equal((guideHtml.match(/google-site-verification/g) || []).length, 0, 'guide.html has no verification tag');
  assert.equal((indexHtml.match(/<script/g) || []).length, 3, 'only the JSON-LD data block and the two local scripts are present');
});

test('seo: the Open Graph image exists and is a real PNG', () => {
  const image = fs.readFileSync(path.join(ROOT, 'og-image.png'));
  assert.ok(image.length > 500, 'og-image.png is not empty');
  assert.deepEqual([...image.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  // PNG width and height are big-endian 32-bit numbers at offsets 16 and 20.
  assert.equal(image.readUInt32BE(16), 1200);
  assert.equal(image.readUInt32BE(20), 630);
});

test('seo: index.html has valid JSON-LD for a free WebApplication with 7 features', () => {
  const match = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'index.html has a JSON-LD block');
  const data = JSON.parse(match[1]);
  assert.equal(data['@context'], 'https://schema.org');
  assert.equal(data['@type'], 'WebApplication');
  assert.equal(data.url, BASE);
  assert.equal(data.isAccessibleForFree, true);
  assert.equal(data.offers.price, '0');
  assert.equal(data.featureList.length, 7);
  assert.equal(data.sameAs[0], 'https://github.com/Tibe-d2010/dev-toolbox');
});

test('seo: the tools page lists all 7 tools as static headings and descriptions', () => {
  const section = indexHtml.match(/<section id="tools-list"[\s\S]*?<\/section>/);
  assert.ok(section, 'index.html has a static tool list section');
  const headings = [...section[0].matchAll(/<h3><a href="#panel-([a-z0-9-]+)" data-tool="([a-z0-9-]+)">([^<]+)<\/a><\/h3>/g)];
  assert.equal(headings.length, 7);
  for (const heading of headings) {
    assert.equal(heading[1], heading[2], 'link target and data-tool match');
  }
  const descriptions = [...section[0].matchAll(/<\/h3>\s*<p>([^<]+)<\/p>/g)];
  assert.equal(descriptions.length, 7);
  for (const item of descriptions) {
    assert.ok(item[1].length >= 60, 'each tool description is a real sentence');
  }
  const ids = headings.map((h) => h[2]).sort();
  assert.deepEqual(ids, ['base64', 'csv-to-json', 'json-format', 'json-to-csv', 'jwt', 'timestamp', 'url']);
});

test('seo: robots.txt allows crawling and points to the sitemap', () => {
  const robots = read('robots.txt');
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, /^Sitemap: https:\/\/tibe-d2010\.github\.io\/dev-toolbox\/sitemap\.xml$/m);
});

test('seo: sitemap.xml lists both live URLs with lastmod dates', () => {
  const sitemap = read('sitemap.xml');
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(urls, [BASE, BASE + 'guide.html']);
  const dates = [...sitemap.matchAll(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)].map((m) => m[1]);
  assert.equal(dates.length, 2);
  assert.equal(dates[0], dates[1]);
});
