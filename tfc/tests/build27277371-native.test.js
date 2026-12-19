'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const recovery = require('../runtime/updated-state');
const native = require('../runtime/kernel/src/native-preconditions');
const profile = require('../runtime/kernel/src/native-preconditions-27277371.json');
const root = process.env.LID_27277371_FIXTURE;
const read = () => fs.readFileSync(path.join(root, recovery.STOCK[0][0]));

test('27277371 keeps recovery and the previous build separate', () => {
  assert.equal(profile.stock.size, 44858368);
  assert.equal(profile.warp.size, 44862464);
  assert.equal(profile.expected.length, 8);
  assert.equal(profile.vending.bootstrap.dailyRva, profile.expected[2].rva);
  const current = recovery.PROFILES.find(p => p.build === 27277371);
  const previous = recovery.PROFILES.find(p => p.build === 27024553);
  assert.equal(current.stock.length, 6);
  assert.deepEqual(current.stock.map(([file]) => file), previous.stock.map(([file]) => file));
  current.stock.forEach(([, sha], i) => assert.notEqual(sha, previous.stock[i][1]));
});

test('27277371 accepts independent edits and rejects every altered native dependency', {skip: !root}, () => {
  const b = read();
  assert.equal(recovery.matchingProfile(root).build, 27277371);
  assert.equal(native.profileFor(b).profile.build, 27277371);
  b[0x100000] ^= 1;
  assert.equal(native.validate(b), 'stock');
  for (const site of profile.expected) {
    const section = profile.stock.layout.sections.find(s => site.rva >= s.rva && site.rva + site.size <= s.rva + s.rawSize);
    const offset = section.raw + site.rva - section.rva;
    b[offset] ^= 1;
    assert.throws(() => native.validate(b), /Conflicting native/);
    b[offset] ^= 1;
  }
  assert.throws(() => native.validate(Buffer.concat([b, Buffer.of(1)])), /Unsupported/);
});

test('TFC 27277371 verifies the ten templates and the stock map records', () => {
  const registry = require('../runtime/build27277371/registry.json');
  const {sha} = require('../runtime/owned-functions');
  assert.equal(new Set(registry.map(entry => entry.oldSha256)).size, 10);
  for (const entry of registry) {
    const bytes = fs.readFileSync(path.join(__dirname, '../runtime/build27277371', entry.file));
    assert.equal(sha(bytes), entry.sha256);
  }
  assert.equal(require('../runtime/build27277371/map-unowned.json').length, 207);
});

test('TFC 27277371 restores native combinations while keeping external edits', {skip: !root}, () => {
  const companion = require('../runtime/tfc-companion');
  const source = read();
  source[0x100000] ^= 1;
  for (const config of [{warp:true, vending:false}, {warp:false, vending:true}, {warp:true, vending:true}]) {
    const applied = companion.compose(source, config);
    assert.equal(applied[0x100000], source[0x100000]);
    assert.ok(companion.reconcile(source, applied, applied).equals(source));
    const corrupt = Buffer.from(applied);
    corrupt[corrupt.length - 1] ^= 1;
    assert.throws(() => companion.reconcile(source, applied, corrupt), /Owned native/);
  }
});
