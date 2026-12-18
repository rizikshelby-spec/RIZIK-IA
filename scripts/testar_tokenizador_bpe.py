import json
import random
import shutil
import subprocess
import tempfile
import unittest
from collections import Counter
from pathlib import Path

from tokenizador_bpe import ByteBPETokenizer

ROOT = Path(__file__).resolve().parents[1]


def legacy_train(texts, vocab_size=1024, min_frequency=2):
    sequences = [list(str(text).encode("utf-8")) for text in texts if str(text)]
    tokens = [bytes([i]) for i in range(256)]
    merges = []
    while len(tokens) < vocab_size:
        counts = Counter()
        for sequence in sequences:
            counts.update(zip(sequence, sequence[1:]))
        if not counts:
            break
        pair, frequency = min(counts.items(), key=lambda item: (-item[1], item[0]))
        if frequency < min_frequency:
            break
        new_id = len(tokens)
        tokens.append(tokens[pair[0]] + tokens[pair[1]])
        merges.append(pair)
        updated = []
        for sequence in sequences:
            out, i = [], 0
            while i < len(sequence):
                if i + 1 < len(sequence) and (sequence[i], sequence[i + 1]) == pair:
                    out.append(new_id)
                    i += 2
                else:
                    out.append(sequence[i])
                    i += 1
            updated.append(out)
        sequences = updated
    return tokens, merges


def legacy_encode(text, merges):
    ranks = {tuple(pair): rank for rank, pair in enumerate(merges)}
    ids = list(str(text).encode("utf-8"))
    while len(ids) > 1:
        candidates = [(pair, ranks[pair]) for pair in zip(ids, ids[1:]) if pair in ranks]
        if not candidates:
            break
        pair, rank = min(candidates, key=lambda item: item[1])
        out, i, new_id = [], 0, 256 + rank
        while i < len(ids):
            if i + 1 < len(ids) and (ids[i], ids[i + 1]) == pair:
                out.append(new_id)
                i += 2
            else:
                out.append(ids[i])
                i += 1
        ids = out
    return ids


class ByteBPETokenizerTests(unittest.TestCase):
    def test_incremental_training_preserves_exact_legacy_merges(self):
        rng = random.Random(4127)
        for alphabet in ("aaabbbccc", "ação coração informação", "banana abacaxi", "xyzxyzxyz"):
            texts = ["".join(rng.choice(alphabet) for _ in range(130)) for _ in range(5)]
            texts += ["ação e coração 😎", "banana banana banana", "abababababab"]
            expected_tokens, expected_merges = legacy_train(texts, 420, 2)
            actual = ByteBPETokenizer.train(texts, 420, 2)
            self.assertEqual(actual.tokens, expected_tokens)
            self.assertEqual(actual.merges, expected_merges)

    def test_heap_encoder_preserves_legacy_ids(self):
        texts = ["ação coração informação banana abacaxi " * 30,
                 "BACH é uma IA própria. Café, açúcar, português! 😎🚀\n" * 25]
        tokenizer = ByteBPETokenizer.train(texts, 520, 2)
        rng = random.Random(91)
        alphabet = "açãoçãéíóúâêôü ABCxyz0123😎🚀"
        samples = ["".join(rng.choice(alphabet) for _ in range(180)) for _ in range(40)]
        samples += ["", "a", "aa", "aaa", "aaaa", "é", "ação", "👨‍👩‍👧‍👦"]
        for sample in samples:
            self.assertEqual(tokenizer.encode(sample), legacy_encode(sample, tokenizer.merges))

    def test_utf8_roundtrip_portuguese_emoji_combining_and_bom(self):
        samples = [
            "Ação, coração, informação, linguiça, avó, você, português brasileiro.",
            "Cafe\u0301, piñata, São João, R$ 1.234,56. 😎🚀☕👨‍👩‍👧‍👦",
            "\ufeffBACH — IA própria\nQuebra de linha\ttabulação",
        ]
        tokenizer = ByteBPETokenizer.train(samples * 10, vocab_size=700, min_frequency=2)
        for sample in samples:
            ids = tokenizer.encode(sample)
            self.assertEqual(tokenizer.decode_bytes(ids).decode("utf-8"), sample)
            self.assertEqual(tokenizer.decode(ids), sample)

    def test_base_byte_coverage_and_empty_corpus(self):
        tokenizer = ByteBPETokenizer.train([], vocab_size=256)
        raw = bytes(range(256))
        self.assertEqual(tokenizer.decode_bytes(list(raw)), raw)
        self.assertEqual(tokenizer.vocab_size, 256)

    def test_training_is_deterministic_and_artifact_roundtrip(self):
        texts = ["banana abacaxi ação coração " * 80, "português brasileiro " * 60]
        first = ByteBPETokenizer.train(texts, 600)
        second = ByteBPETokenizer.train(texts, 600)
        self.assertEqual(first.merges, second.merges)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "tokenizer.json"
            first.save(path)
            stored = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual(stored["type"], "byte-bpe-v1")
            loaded = ByteBPETokenizer.load(path)
            self.assertEqual(loaded.encode(texts[0]), first.encode(texts[0]))

    def test_existing_base_tokenizer_artifact_remains_compatible(self):
        artifact = ROOT / "artifacts" / "bach-core" / "tokenizer.json"
        if not artifact.is_file():
            self.skipTest("Artefato-base histórico não está no checkout.")
        tokenizer = ByteBPETokenizer.load(artifact)
        sample = "Português brasileiro: ação, coração, informação, café e açúcar. 😎"
        ids = tokenizer.encode(sample)
        self.assertEqual(tokenizer.decode(ids), sample)
        self.assertEqual(tokenizer.vocab_size, 1024)

    @unittest.skipUnless(shutil.which("node"), "Node.js não está disponível")
    def test_python_javascript_ids_and_utf8_are_identical(self):
        samples = [
            "BACH: ação, coração, informação — café ☕😎 中文",
            "São João, linguiça, avó, você, português brasileiro.",
            "Cafe\u0301, piñata, R$ 1.234,56; tab\tlinha\n",
            "👨‍👩‍👧‍👦 🚀🌎 こんにちは", "\ufeffação", "\x00NUL", "", "aaa",
        ]
        tokenizer = ByteBPETokenizer.train([" ".join(samples) * 12], 700, 2)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "tokenizer.json"
            tokenizer.save(path)
            cases = json.dumps({
                "samples": samples,
                "expected": [tokenizer.encode(sample) for sample in samples],
            }, ensure_ascii=False)
            script = r"""
import fs from 'node:fs';
import { createByteBPETokenizer } from './tokenizador_bpe.js';
const model = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
const cases = JSON.parse(process.argv[2]);
const tokenizer = createByteBPETokenizer(model);
for (let i = 0; i < cases.samples.length; i++) {
  const text = cases.samples[i];
  const ids = tokenizer.encode(text);
  if (JSON.stringify(ids) !== JSON.stringify(cases.expected[i])) throw new Error('IDs divergentes no caso ' + i);
  if (tokenizer.decode(ids) !== text) throw new Error('UTF-8 divergente no caso ' + i);
}
console.log('Python/JavaScript: ' + cases.samples.length + ' casos aprovados');
"""
            result = subprocess.run(
                ["node", "--input-type=module", "-e", script, str(path), cases],
                cwd=ROOT, capture_output=True, text=True, check=False,
            )
            self.assertEqual(result.returncode, 0, result.stdout + "\n" + result.stderr)
            self.assertIn("8 casos", result.stdout)


if __name__ == "__main__":
    unittest.main(verbosity=2)
