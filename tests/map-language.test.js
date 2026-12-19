'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '..'), localization = require('../map-language');
const { pack, unpack } = require('../compat/m2g/package-patch');
const { configure } = require('../language');

test('English menu chunks stay contiguous and restore exactly, including legacy append profiles', () => {
  const labels = localization.labels.map(([ko]) => {
    const length = Buffer.alloc(4);
    length.writeInt32LE(-(ko.length + 1));
    return Buffer.concat([length, Buffer.from(ko + '\0', 'utf16le')]);
  });
  const chunks = [Buffer.from('unchanged header data'), Buffer.concat([...labels, ...labels]), Buffer.from('unchanged tail')];
  const header = Buffer.alloc(0x75 + 16 * chunks.length);
  header.writeUInt32LE(0x9e2a83c1); header.writeUInt32LE(2, 0x6d); header.writeUInt32LE(chunks.length, 0x71);
  let logical = 0x75, physical = header.length;
  const encoded = chunks.map((raw, i) => {
    const packed = pack(raw);
    [logical, raw.length, physical, packed.length].forEach((value, n) => header.writeUInt32LE(value, 0x75 + i * 16 + n * 4));
    physical += packed.length; logical += raw.length;
    return packed;
  });
  const source = Buffer.concat([header, ...encoded]), koreanSha1 = localization.sha(source);
  const profiles = require('../assets/map-languages.json');
  for (const compact of [true, false]) {
    const { bytes, restore } = localization.buildEnglish(source, koreanSha1, compact);
    profiles.push({ koreanSha1, englishSha1: localization.sha(bytes), koreanSize: source.length, englishSize: bytes.length, restore, ...(compact ? { compact } : {}) });
    try {
      const en = localization.toEnglish(source, koreanSha1);
      assert.deepEqual(localization.toKorean(en, koreanSha1), source);
      if (!compact) {
        assert.ok(en.length > source.length);
        continue;
      }
      let cursor = header.length;
      for (let i = 0; i < chunks.length; i++) {
        const entry = Array.from({ length: 4 }, (_, n) => en.readUInt32LE(0x75 + 16 * i + n * 4));
        assert.equal(entry[2], cursor, 'A stale compressed block would break UPK Explorer');
        cursor += entry[3];
        const raw = unpack(en, entry);
        if (i === 1) {
          for (const [ko, label] of localization.labels) assert.ok(raw.includes(Buffer.from(label.padEnd(ko.length) + '\0', 'utf16le')));
        } else assert.deepEqual(raw, chunks[i]);
      }
      assert.equal(cursor, en.length);
      const corrupt = Buffer.from(en); corrupt[corrupt.length - 1] ^= 1;
      assert.throws(() => localization.toKorean(corrupt, koreanSha1), /Unsupported/);
    } finally {
      profiles.pop();
    }
  }
});
const cases = [['manifest.json', '.integration-temp/Heaven_A01_ST_COL.v111.packed.upk'], ...['25136512', '25244463', '25386710', '27024553', '27277371'].map(build => [`manifest-${build}.json`, `.integration-temp/build${build}/Heaven_A01_ST_COL.patched.upk`])];
for (const [manifestFile, fixture] of cases) {
  test(`real-copy English map conversion and exact restore: ${manifestFile}`, { skip: !fs.existsSync(path.join(root, fixture)) }, () => {
    const manifest = require('../assets/' + manifestFile), ko = fs.readFileSync(path.join(root, fixture));
    const en = localization.toEnglish(ko, manifest.heavenEntry.patchedSha1);
    assert.deepEqual(localization.toKorean(en, manifest.heavenEntry.patchedSha1), ko);
    assert.equal(en.readUInt32LE(0x71), ko.readUInt32LE(0x71));
    for (let i = 0; i < ko.readUInt32LE(0x71); i++) {
      const raw = bytes => unpack(bytes, Array.from({ length: 4 }, (_, j) => bytes.readUInt32LE(0x75 + i * 16 + j * 4)));
      const before = raw(ko), expected = Buffer.from(before), after = raw(en);
      for (const [from, to] of localization.labels) {
        const needle = Buffer.from(from + '\0', 'utf16le'); let at = 0;
        while ((at = expected.indexOf(needle, at)) !== -1) {
          Buffer.from(to.padEnd(from.length) + '\0', 'utf16le').copy(expected, at); at += needle.length;
        }
      }
      assert.deepEqual(after, expected, 'Only menu string bytes may change');
    }
    const script = path.join(root, 'lid-tengoku-warp.js');
    const context = vm.createContext({ require: createRequire(script), __dirname: root, Buffer, process, console });
    vm.runInContext(fs.readFileSync(script, 'utf8').split('\nmain().catch')[0] + '\nglobalThis.api={makeHeavenTemp,identifyHeavenEntry,readPatch,selectBuild,getManifest:()=>manifest,setManifest:m=>manifest=m};', context);
    const api = context.api; api.setManifest(manifest);
    const patch = api.readPatch(manifest.heavenEntry.disablePatch), base = Buffer.alloc(patch.targetSize); ko.copy(base);
    for (const entry of patch.entries) entry.payload.copy(base, entry.offset);
    assert.equal(localization.sha(base), manifest.heavenEntry.baseSha1);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lid-map-language-')), source = path.join(dir, 'map.upk'), target = path.join(dir, 'output.upk');
    try {
      fs.writeFileSync(source, base); configure(['--lang', 'en'], root);
      api.makeHeavenTemp(source, manifest.heavenEntry.enablePatch, manifest.heavenEntry.patchedSha1, target, true);
      assert.deepEqual(fs.readFileSync(target), en);
      assert.equal(api.identifyHeavenEntry(target).language, 'en');
      const installedMap = path.join(dir, manifest.heavenEntry.relativePath);
      fs.mkdirSync(path.dirname(installedMap), { recursive: true });
      for (const bytes of [base, ko, en]) {
        fs.writeFileSync(installedMap, bytes);
        api.selectBuild(dir);
        assert.equal(api.getManifest().heavenEntry.baseSha1, manifest.heavenEntry.baseSha1, 'Stock, Korean and English maps must select the same build');
      }
      api.setManifest(manifest);
      fs.renameSync(target, source);
      configure(['--lang', 'ko'], root);
      api.makeHeavenTemp(source, null, manifest.heavenEntry.patchedSha1, target, true);
      assert.deepEqual(fs.readFileSync(target), ko);
      fs.unlinkSync(target);
      api.makeHeavenTemp(source, manifest.heavenEntry.disablePatch, manifest.heavenEntry.baseSha1, target, false);
      assert.deepEqual(fs.readFileSync(target), base);
      const corrupt = Buffer.from(en); corrupt[corrupt.length - 1] ^= 1;
      assert.throws(() => localization.toKorean(corrupt, manifest.heavenEntry.patchedSha1), /Unsupported/);
    } finally {
      configure(['--lang', 'ko'], root);
      assert.equal(path.dirname(dir), path.resolve(os.tmpdir()));
      assert.ok(path.basename(dir).startsWith('lid-map-language-'));
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}
