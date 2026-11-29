import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';

import { resolveStaticPath } from '../scripts/serve.js';

const ROOT = path.resolve('test-root');

test('resolveStaticPath maps normal URLs inside the root', () => {
  assert.equal(resolveStaticPath('/', ROOT), ROOT);
  assert.equal(resolveStaticPath('/index.html', ROOT), path.join(ROOT, 'index.html'));
  assert.equal(resolveStaticPath('/css/style.css', ROOT), path.join(ROOT, 'css/style.css'));
  assert.equal(
    resolveStaticPath('/js/main.js?cache=1', ROOT),
    path.join(ROOT, 'js/main.js'),
  );
});

test('resolveStaticPath decodes spaces and unicode', () => {
  assert.equal(
    resolveStaticPath('/docs/%E4%B8%AA%E4%BA%BA%E4%B8%BB%E9%A1%B5.html', ROOT),
    path.join(ROOT, 'docs', '个人主页.html'),
  );
});

test('resolveStaticPath blocks directory traversal', () => {
  assert.equal(resolveStaticPath('/%2e%2e%2fetc%2fpasswd', ROOT), null);
  assert.equal(resolveStaticPath('/..%2f..%2fsecret.txt', ROOT), null);
  assert.equal(resolveStaticPath('/%00index.html', ROOT), null);
  assert.equal(resolveStaticPath('http://[', ROOT), null);
  assert.equal(resolveStaticPath('', ROOT), null);
});

test('resolveStaticPath keeps plain dot segments inside the root', () => {
  const resolved = resolveStaticPath('/../index.html', ROOT);
  assert.equal(resolved, path.join(ROOT, 'index.html'));
});
