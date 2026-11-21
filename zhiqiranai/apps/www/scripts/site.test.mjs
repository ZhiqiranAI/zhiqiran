import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'node:test';

const dist = new URL('../dist/', import.meta.url);

function readPage(file) {
  return readFile(new URL(file, dist), 'utf8');
}

test('官网、文档库、学习路径、课堂及 404 分别生成静态页面', async () => {
  const pages = [
    ['index.html', '把为什么捏成看得见的东西'],
    ['learn/index.html', '文档库'],
    ['paths/index.html', '学习路径'],
    ['classroom/index.html', '课堂模式'],
    ['404.html', '页面走丢了'],
  ];

  for (const [file, title] of pages) {
    const html = await readPage(file);
    assert.ok(html.match(/<title>([^<]+)<\/title>/u)?.[1].includes(title), file);
  }
});

test('所有学科、K12 单元及学科体系生成可直达的页面', async () => {
  const sections = ['math', 'physics', 'computer', 'biology'];
  for (const section of sections) {
    const html = await readPage(`learn/section/${section}/index.html`);
    assert.match(html, /data-kb-panel="k12"/u);
    assert.match(html, /data-kb-panel="system"/u);
  }

  const k12 = await readPage('learn/section/math/k12/g9a/g9a-u2/index.html');
  assert.match(k12, /<title>[^<]*二次函数/u);
  const system = await readPage('learn/section/math/system/geometry/san-jiao/index.html');
  assert.match(system, /<title>三角形/u);
  assert.match(system, /href="\/learn\/triangle-angle-sum"/u);
});

test('MDX 课程保留阅读进度和嵌入式交互组件', async () => {
  const courses = [
    'birthday-problem',
    'four-seasons',
    'negative-times-negative',
    'sorting-algorithms',
    'triangle-angle-sum',
    'why-sky-is-blue',
  ];

  for (const slug of courses) {
    const html = await readPage(`learn/${slug}/index.html`);
    assert.ok(html.includes(`data-slug="${slug}"`), slug);
    assert.match(html, /data-complete/u);
  }

  const html = await readPage('learn/triangle-angle-sum/index.html');
  assert.match(html, /data-angle-demo/u);
});

test('静态输出包含 React 岛屿、样式和品牌资源', async () => {
  const home = await readPage('index.html');
  assert.match(home, /<astro-island\b/u);
  assert.match(home, /component-url="\/_astro\/FloatingNav[^" ]*\.js"/u);

  const assets = new Set(home.match(/\/_astro\/[^"\s]+?\.(?:css|js)\b/gu));
  assert.ok([...assets].some((asset) => asset.endsWith('.css')));
  for (const asset of [...assets, '/favicon.png', '/apple-touch-icon.png', '/brand/logo.png']) {
    await access(new URL(asset.slice(1), dist));
  }
});
