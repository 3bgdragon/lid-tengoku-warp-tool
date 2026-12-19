'use strict';
const { createHash } = require('node:crypto');
const { unpack, pack } = require('./compat/m2g/package-patch');
const profiles = require('./assets/map-languages.json');
const sha = bytes => createHash('sha1').update(bytes).digest('hex').toUpperCase();
const labels = [
  ['51층부터 시작', 'From 51F'],
  ['100층 구간 건너뛰기 (101층)', 'Start at 101F'],
  ['200층 구간 건너뛰기 (201층)', 'Start at 201F'],
  ['300층 구간 건너뛰기 (301층)', 'Start at 301F'],
];
// Fixed-width UTF-16 replacements retain FString lengths, export offsets and
// every Kismet route/control-flow byte. Only modified chunks are recompressed.
function translate(source, expectedSourceHash, compact, reverse) {
  if (sha(source) !== expectedSourceHash) throw Error('Map language source hash mismatch');
  const chunks = source.readUInt32LE(0x71);
  if (source.readUInt32LE() !== 0x9e2a83c1 || source.readUInt32LE(0x6d) !== 2 || chunks < 1 || chunks > 10000 || 0x75 + chunks * 16 > source.length) throw Error('Unsupported translated-map layout');
  // Old installations appended translated chunks and kept the original data
  // for rollback. UPK Explorer rejects the resulting gaps. For new profiles,
  // rebuild the chunk stream in order and reverse the translation on restore.
  const start = compact ? source.readUInt32LE(0x75 + 8) : source.length;
  if (start < 0x75 + chunks * 16 || start > source.length) throw Error('Invalid map header extent');
  const output = Buffer.from(source.subarray(0, start)), append = [], restore = [], counts = labels.map(() => 0);
  let physical = start, cursor = start;
  for (let i = 0; i < chunks; i++) {
    const slot = 0x75 + i * 16, entry = Array.from({ length: 4 }, (_, j) => source.readUInt32LE(slot + j * 4));
    if (compact && entry[2] !== cursor) throw Error('Non-contiguous map source');
    const raw = unpack(source, entry); let changed = false;
    for (let n = 0; n < labels.length; n++) {
      const [ko, en] = labels[n];
      if (en.length > ko.length) throw Error('Map translation exceeds fixed-width slot');
      const translated = en.padEnd(ko.length);
      const needle = Buffer.from((reverse ? translated : ko) + '\0', 'utf16le');
      const replacement = Buffer.from((reverse ? ko : translated) + '\0', 'utf16le');
      let at = 0;
      while ((at = raw.indexOf(needle, at)) !== -1) {
        if (at < 4 || raw.readInt32LE(at - 4) !== -(ko.length + 1)) throw Error('Map FString header mismatch');
        replacement.copy(raw, at); changed = true; counts[n]++; at += needle.length;
      }
    }
    if (compact || changed) {
      const encoded = changed ? pack(raw) : source.subarray(entry[2], entry[2] + entry[3]);
      if (!compact) restore.push({ offset: slot + 8, bytes: source.subarray(slot + 8, slot + 16).toString('hex') });
      output.writeUInt32LE(physical, slot + 8); output.writeUInt32LE(encoded.length, slot + 12);
      append.push(encoded); physical += encoded.length;
    }
    if (compact) cursor += entry[3];
  }
  if (compact && cursor !== source.length) throw Error('Unexpected trailing map bytes');
  // Each label occurs twice in the reviewed map.
  if (counts.some(n => n !== 2)) throw Error('Map translation signature count mismatch');
  return { bytes: Buffer.concat([output, ...append]), restore };
}
function buildEnglish(source, expectedSourceHash, compact = profiles.find(p => p.koreanSha1 === expectedSourceHash)?.compact) {
  return translate(source, expectedSourceHash, compact, false);
}
function identify(hash, koreanHash) {
  return profiles.find(p => p.englishSha1 === hash && p.koreanSha1 === koreanHash);
}
function toKorean(source, koreanHash) {
  if (sha(source) === koreanHash) return source;
  const profile = identify(sha(source), koreanHash);
  if (!profile || source.length !== profile.englishSize) throw Error('Unsupported English map');
  const result = profile.compact
    ? translate(source, profile.englishSha1, true, true).bytes
    : Buffer.from(source.subarray(0, profile.koreanSize));
  if (!profile.compact) for (const entry of profile.restore) Buffer.from(entry.bytes, 'hex').copy(result, entry.offset);
  if (result.length !== profile.koreanSize || sha(result) !== koreanHash) throw Error('English map normalization verification failed');
  return result;
}
function toEnglish(source, koreanHash) {
  const profile = profiles.find(p => p.koreanSha1 === koreanHash);
  if (!profile) throw Error('No English map profile for this build');
  const result = buildEnglish(source, koreanHash).bytes;
  if (sha(result) !== profile.englishSha1) throw Error('English map verification failed');
  return result;
}
module.exports = { buildEnglish, toEnglish, toKorean, identify, sha, labels };
