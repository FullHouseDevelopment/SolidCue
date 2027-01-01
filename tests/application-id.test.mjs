import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import test from 'node:test';

const expected = 'dev.fullhouse.solidcue';
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Gradle declares the canonical application ID and namespace', () => {
  const gradle = read('android/app/build.gradle');
  for (const field of ['applicationId', 'namespace']) {
    const declarations = [...gradle.matchAll(new RegExp('^\\s*' + field + '\\s+["\\x27]([^"\\x27]+)["\\x27]', 'gm'))];
    assert.deepEqual(declarations.map(match => match[1]), [expected]);
  }
});

test('Capacitor metadata uses the canonical application ID', () => {
  assert.equal(JSON.parse(read('capacitor.config.json')).appId, expected);
});

test('native Java package declarations match their package paths', () => {
  const root = new URL('../android/app/src/main/java/', import.meta.url);
  const files = readdirSync(root, { recursive: true }).filter(path => path.endsWith('.java'));
  assert.ok(files.includes(join(...expected.split('.'), 'MainActivity.java')));
  assert.ok(files.includes(join(...expected.split('.'), 'ShowMode.java')));
  for (const file of files) {
    const declaration = read('android/app/src/main/java/' + file).match(/^package\s+([\w.]+);/m);
    assert.equal(declaration?.[1], expected, file);
    assert.ok(file.startsWith(join(...expected.split('.')) + sep), file);
  }
});
