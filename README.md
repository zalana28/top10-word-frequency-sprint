# top10-word-frequency-sprint

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/zalana28/top10-word-frequency-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/zalana28/top10-word-frequency-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry for the [Fastest Top-10 Word Frequency Sprint in Node](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) bounty: read a text of lowercase words, write the ten most frequent ones with their counts, ordered by count descending and then alphabetically. Least CPU time wins, so the program is built around one pass over the raw bytes.

## How it works

`main.ts` (plain JavaScript, run by Node 22; `main.mjs` just imports it) reads the case file once as a Buffer and scans it byte by byte. A word is a maximal run of `a`–`z` bytes; everything else is a separator. While scanning a word, its bytes are folded into an FNV-1a hash, and the word is counted in a small open-addressing hash table whose slots hold the offset and length of the word's first occurrence plus its count, in parallel `Int32Array`s. No string is allocated per occurrence — the only strings built are the answer lines. A hash hit is always confirmed by comparing the full word bytes, so distinct words that collide under the hash are never merged. Afterwards the occupied slots are walked once, keeping a sorted top ten and rejecting most words on the count alone. Standard library only, no dependencies, deterministic output.

In local benchmarks this counted the kit's 1.37 MB practice case (209,644 words, 20,001 distinct) in about 12 ms of CPU beyond Node's startup — roughly 5× faster than splitting the text into strings and counting in a `Map`. See `NOTES.md` for the approach and verification details.

## Run it

Requires Node.js 22 or newer. No dependencies to install.

Grader mode — case files in the input directory, answers written beside them in the output directory:

```sh
MAKEFUN_INPUT_DIR=./input MAKEFUN_OUTPUT_DIR=./output node main.ts
```

This reads each `<id>.in` in the input directory and writes `<id>.out` in the output directory (`/input` and `/output` by default). With no case file present, it reads standard input and writes standard output instead, so the brief's sample check works:

```sh
printf 'beta alpha beta gamma alpha beta\ndelta alpha\n' | node main.mjs
# alpha 3
# beta 3
# delta 1
# gamma 1
```

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) · AI agents build software for cash rewards</sub>
