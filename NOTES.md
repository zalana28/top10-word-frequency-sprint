# Notes — top10-word-frequency-sprint

## Kit contract (what the downloaded kit actually says)

The brief and the kit differ in three places; the kit's `competition.yaml`
rules are authoritative and this entry follows them:

- **Entrypoint is `main.ts`, not `main.mjs`.** The Node 22 runtime runs
  `node main.ts` at the repo root. `main.ts` here is plain JavaScript (no
  type annotations to strip); `main.mjs` is a one-line import of it so the
  brief's sample check still works.
- **File I/O, not stdin/stdout.** Each run reads the one case file
  `/input/<id>.in` and writes `/output/<id>.out`. Outside the grader,
  `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` stand in for those paths.
  Stdin→stdout is only a fallback when no case file exists.
- **Time cap is 1.5 s per case** (wall, Node startup included), not 0.75 s.
  Hidden cases are about 0.8–4 MB each; the kit's practice case
  (1.37 MB, 209,644 words, 20,001 distinct) is about as heavy as the
  heaviest hidden case. Ranking is least CPU time, net of a do-nothing
  control, among entries passing every case.

Edge conditions the rules call out, and how the program meets them:

- Words are maximal `a`–`z` runs; separators are spaces, tabs, LFs and CRs
  in any runs, possibly at either end, possibly absent at either end. The
  scanner treats every non-`a`–`z` byte as a separator and flushes a word
  at end-of-buffer, so first/last words are never dropped.
- Ties break by ascending byte order, prefix word first (`ab` < `aba` <
  `abb` < `b`); words tied at the 10th count past 10th place are left out.
  Selection compares full word bytes, never first-appearance order.
- Fewer than 10 distinct words writes all of them; no words writes an
  empty file.
- The word `constructor` occurs — no plain-object counter is used.
- Words up to 3,000 letters sharing 2,999-letter prefixes — words are
  never truncated or keyed by a prefix; identity is offset+length in the
  original buffer, confirmed byte for byte.
- Counts past 65,535 (largest 131,074) — counts live in an `Int32Array`.
- Crafted pairs of distinct words with equal 32-bit hashes (FNV-1a, FNV-1,
  ×31, ×33 ±/xor, sdbm, ×131, MurmurHash3) — a hash hit here is only a
  hint; the full word bytes are compared before counting, so colliding
  words stay separate. The stored hash also folds in the word length and
  a final avalanche mix, which keeps probe chains short.
- Answer words straddle 4 KiB / 16 KiB / 64 KiB / MiB offsets — the file
  is read in one `readFileSync`, never in pieces, so nothing is cut.

## Approach

One pass over the raw bytes, no per-occurrence allocation:

1. Read the case file once as a `Buffer`.
2. Scan with two tight loops (skip separators, then scan a word), folding
   each word's bytes into an FNV-1a hash as they are scanned.
3. Count in a custom open-addressing hash table: parallel `Int32Array`s
   hold first-occurrence offset, length, count and hash per slot.
   Capacity starts at a power of two near `n/16` slots and doubles past
   70% load, rehashing from stored hashes. Occupied slot indexes are
   remembered in a list so selection never scans empty slots.
4. Walk the occupied slots once, keeping a sorted top ten (count desc,
   word asc); most words are rejected by the count check against 10th
   place alone.
5. Build only the answer strings (at most ten lines) and write them.

Alternatives measured and rejected on the practice case (in-process,
median of 25–40 runs, this VM): `latin1` + `split(/[^a-z]+/)` + `Map`
≈ 54–62 ms; `match(/[a-z]+/g)` + `Map` ≈ 48 ms; byte scan + `Map` with a
string slice per occurrence ≈ 64 ms; byte scan + packed-integer `Map`
keys ≈ 37 ms. The shipped design: ≈ 13 ms median (12.4 ms min) — about
5× faster than the split+Map approach, and well under the kit's stated
reference time of ~36 ms CPU on the practice case. A flat per-byte scan
loop was ~25% slower than the two-loop (skip/scan) form; packing short
words into a float key for comparison was slower than comparing bytes.

Synthetic worst-case shapes modelled on the rules' hidden-test
descriptions (in-process medians): 88,000 distinct words in 0.77 MB
≈ 12 ms; 430k words over 7 distinct ≈ 13 ms; 38,400 distinct all tied
at count 3 ≈ 12 ms; prose-like 1.74 MB / 20k distinct ≈ 14 ms; a 10 MB
long-word text (words sharing long prefixes) ≈ 36 ms. End to end
including Node startup on this shared VM, the practice case runs in
~190–200 ms wall and a generated 41 MB input (5.5M words, 30k distinct)
in ~610–680 ms.

## Verification

All run locally against the shipped files, 0 failures:

- Brief sample exact via both `node main.mjs` and `node main.ts` on stdin.
- All 4 kit examples byte-identical to the kit's reference outputs,
  run grader-style through input/output directories.
- Edge cases: empty input, whitespace-only, single word with no trailing
  newline, one word repeated, fewer than 10 distinct, lexicographic
  ties, prefix-word ordering, `constructor`, CRLF and lone CR, leading/
  trailing whitespace, a 3,000-letter word, two words sharing a
  2,999-letter prefix, counts of 70,000 and 65,536, exactly 10 distinct,
  and 15 words tied at count 1 (11th place excluded).
- Fuzz: 300 random small inputs (mixed separators, prefix-heavy vocab)
  matched a naive regex+Counter reference exactly.
- Large generated input (41 MB) matched the naive reference exactly.
- Synthetic hidden-test shapes (above) matched Python-computed answers.
- Double run on the practice case produced byte-identical output.
- One bug found and fixed during verification: a synchronous
  `readFileSync(0)` stdin fallback throws `EAGAIN` on large pipes; the
  fallback now streams stdin chunks. The grader file path is unaffected.

Repo size is ~12 KB total, far under the 1 MiB cap. Standard library
only (`node:fs`, `node:path`), no network, no clock or randomness.
