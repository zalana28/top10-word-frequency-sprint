// Top-10 word frequency sprint — make.fun entry program (Node 22, stdlib only).
//
// For each case file in the input directory (/input/<id>.in in the grader,
// MAKEFUN_INPUT_DIR elsewhere) this writes the ten most frequent lowercase
// words to <output>/<id>.out, one "word count" line each, ordered by count
// descending and then by word ascending in byte order. Fewer than ten
// distinct words writes all of them; a text with no words writes nothing.
//
// Speed notes: the file is read once as a Buffer and scanned byte by byte.
// A word is a maximal run of bytes in [a-z]; every other byte separates.
// While scanning a word we fold its bytes into an FNV-1a hash, then probe a
// small open-addressing table keyed by that hash. The table stores, per
// distinct word, the offset and length of its first occurrence in the
// buffer plus its count, in parallel Int32Arrays — no string is allocated
// per occurrence, and the only strings built are the (at most ten) answer
// lines. A hash hit is always confirmed by comparing the full word bytes,
// so two different words that collide under the hash are still counted
// separately. Selection walks the list of occupied slots once and keeps a
// sorted top ten, rejecting most words on the count alone.
//
// With no case file to read (outside the grader), it falls back to reading
// standard input and writing standard output, so the brief's sample check
// `node main.mjs < sample.txt` works too. Output is deterministic: the same
// input bytes always produce the same output bytes.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Count the words in `buf` and return the answer text.
function topTen(buf) {
  const n = buf.length;

  // Table capacity: a power of two near n/16 slots. Typical texts here hold
  // far fewer distinct words than that; denser ones grow the table (below).
  let cap = 1024;
  while (cap < n / 16 && cap < 1 << 19) cap <<= 1;
  let mask = cap - 1;
  let limit = (cap * 0.7) | 0; // grow past 70% load to keep probes short
  let offs = new Int32Array(cap).fill(-1); // first-occurrence offset, -1 = empty
  let lens = new Int32Array(cap);
  let counts = new Int32Array(cap);
  let hashes = new Int32Array(cap);
  let usedSlots = []; // occupied slot indexes, for the selection pass
  let used = 0;

  let i = 0;
  while (i < n) {
    // Skip separators (anything that is not a lowercase letter).
    while (i < n && (buf[i] - 97) >>> 0 >= 26) i++;
    if (i >= n) break;

    // Scan one word, hashing its bytes as we go.
    const start = i;
    let h = 0x811c9dc5 | 0; // FNV offset basis
    while (i < n) {
      const b = buf[i];
      if ((b - 97) >>> 0 >= 26) break;
      h = Math.imul(h ^ b, 0x01000193); // FNV-1a step
      i++;
    }
    const len = i - start;

    // Final mix: fold in the length and avalanche the bits, so the low
    // bits used for the slot index are well spread even for short words.
    let hh = Math.imul(h ^ len, 0x5bd1e995);
    hh ^= hh >>> 15;

    // Probe for this word: empty slot means first sighting, a hash+length
    // match still needs the bytes compared before it counts as the same word.
    let s = hh & mask;
    for (;;) {
      const o = offs[s];
      if (o < 0) {
        offs[s] = start;
        lens[s] = len;
        counts[s] = 1;
        hashes[s] = hh;
        usedSlots.push(s);
        if (++used > limit) {
          // Double the table and rehash from the stored hashes.
          const oldOffs = offs, oldLens = lens, oldCounts = counts, oldHashes = hashes;
          cap <<= 1;
          mask = cap - 1;
          limit = (cap * 0.7) | 0;
          offs = new Int32Array(cap).fill(-1);
          lens = new Int32Array(cap);
          counts = new Int32Array(cap);
          hashes = new Int32Array(cap);
          usedSlots = [];
          for (let q = 0; q < oldOffs.length; q++) {
            if (oldOffs[q] < 0) continue;
            let t = oldHashes[q] & mask;
            while (offs[t] >= 0) t = (t + 1) & mask;
            offs[t] = oldOffs[q];
            lens[t] = oldLens[q];
            counts[t] = oldCounts[q];
            hashes[t] = oldHashes[q];
            usedSlots.push(t);
          }
        }
        break;
      }
      if (hashes[s] === hh && lens[s] === len) {
        let same = true;
        for (let j = 0; j < len; j++) {
          if (buf[o + j] !== buf[start + j]) { same = false; break; }
        }
        if (same) {
          counts[s]++;
          break;
        }
      }
      s = (s + 1) & mask;
    }
  }

  // Keep the best ten: count descending, then word ascending byte by byte
  // (a word that is a prefix of another comes first). `top` stays sorted;
  // most distinct words are rejected by the count check against 10th place.
  const top = []; // entries are [offset, length, count]
  for (let k = 0; k < usedSlots.length; k++) {
    const s = usedSlots[k];
    const o = offs[s], c = counts[s], l = lens[s];
    if (top.length === 10) {
      const last = top[9];
      if (c < last[2]) continue;
      if (c === last[2] && compareWords(buf, o, l, last[0], last[1]) >= 0) continue;
    }
    let at = top.length;
    while (at > 0) {
      const p = top[at - 1];
      if (p[2] > c) break;
      if (p[2] === c && compareWords(buf, p[0], p[1], o, l) < 0) break;
      at--;
    }
    top.splice(at, 0, [o, l, c]);
    if (top.length > 10) top.pop();
  }

  let out = '';
  for (const [o, l, c] of top) {
    out += buf.toString('latin1', o, o + l) + ' ' + c + '\n';
  }
  return out;
}

// Byte-order comparison of two words inside the buffer: negative when the
// first word sorts before the second, positive when after, 0 when equal.
function compareWords(buf, o1, l1, o2, l2) {
  const m = l1 < l2 ? l1 : l2;
  for (let j = 0; j < m; j++) {
    const d = buf[o1 + j] - buf[o2 + j];
    if (d !== 0) return d;
  }
  return l1 - l2;
}

// Grader mode: one case file per run in INPUT_DIR, answer in OUTPUT_DIR.
let caseFiles = [];
try {
  caseFiles = readdirSync(INPUT_DIR).filter((name) => name.endsWith('.in')).sort();
} catch {
  caseFiles = []; // no input directory: fall through to stdin mode
}

if (caseFiles.length > 0) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const name of caseFiles) {
    const answer = topTen(readFileSync(join(INPUT_DIR, name)));
    writeFileSync(join(OUTPUT_DIR, name.slice(0, -3) + '.out'), answer);
  }
} else if (!process.stdin.isTTY) {
  // Sample-check mode: text on stdin, answer on stdout. Read it as a stream
  // of chunks — a synchronous read of fd 0 fails with EAGAIN on a large pipe.
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  process.stdout.write(topTen(Buffer.concat(chunks)));
} else {
  process.stderr.write('usage: put a case file in ' + INPUT_DIR + ', or pipe text on stdin\n');
  process.exitCode = 1;
}
