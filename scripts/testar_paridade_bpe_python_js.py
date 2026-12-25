#!/usr/bin/env python3
"""Verify exact Byte-BPE v2 parity between the Python trainer and browser runtime."""
from __future__ import annotations

import json
import shutil
import subprocess
import unittest
from pathlib import Path

from tokenizador_bpe import ByteBPETokenizer

ROOT = Path(__file__).resolve().parents[1]
NODE_SCRIPT_TEMPLATE = r"""
import fs from "node:fs";
const { createByteBPETokenizer } = await import(__MODULE_URI__);
const payload = JSON.parse(fs.readFileSync(0, "utf8"));
const tokenizer = createByteBPETokenizer(payload.tokenizer);
const vectors = payload.texts.map((text) => {
  const ids = tokenizer.encode(text);
  return {
    ids,
    decoded: tokenizer.decode(ids),
    decodedWithEos: tokenizer.decode([...ids, tokenizer.eosTokenId]),
    eosTokenId: tokenizer.eosTokenId
  };
});
const segmentIds = payload.segments.map((segment) => tokenizer.encode(segment));
const segmentedIds = segmentIds.flat();
const joinedIds = tokenizer.encode(payload.segments.join(""));
const invalidChecks = {};
for (const [name, ids] of [
  ["negative", [-1]],
  ["outOfRange", [tokenizer.vocabSize]],
  ["fractional", [1.5]],
  ["invalidUtf8", [255]]
]) {
  try { tokenizer.decode(ids); invalidChecks[name] = "accepted"; }
  catch (error) { invalidChecks[name] = error.name; }
}
const afterEos = tokenizer.decode([tokenizer.eosTokenId, tokenizer.vocabSize + 10]);
const incompleteDecoder = new TextDecoder("utf-8", { fatal: true });
tokenizer.decodeToken(194, incompleteDecoder);
let incompleteFlush;
try { tokenizer.flush(incompleteDecoder); incompleteFlush = "accepted"; }
catch (error) { incompleteFlush = error.name; }
const invalidStreamDecoder = new TextDecoder("utf-8", { fatal: true });
let invalidStream;
try { tokenizer.decodeToken(255, invalidStreamDecoder); invalidStream = "accepted"; }
catch (error) { invalidStream = error.name; }
const legacyPayload = {
  ...payload.tokenizer,
  type: "byte-bpe-v1",
  vocab_size: payload.tokenizer.tokens.length
};
delete legacyPayload.eos_token_id;
const legacyTokenizer = createByteBPETokenizer(legacyPayload);
let legacyNullId;
try { legacyTokenizer.decodeToken(null, new TextDecoder("utf-8", { fatal: true })); legacyNullId = "accepted"; }
catch (error) { legacyNullId = error.name; }
process.stdout.write(JSON.stringify({
  vectors, segmentIds, segmentedIds, joinedIds, invalidChecks, afterEos,
  incompleteFlush, invalidStream, legacyNullId
}));
"""


class PythonJavaScriptBPEParityTests(unittest.TestCase):
    def test_bpe_learns_repeated_portuguese_words_and_symbols_without_losing_them(self):
        training_text = (
            "BACH aprende inteligência, programação e português brasileiro. "
            "Moeda R$ 1.234,56; matemática π ∑ √ → ∞; emoji 🧠🚀🇧🇷. "
        ) * 40
        tokenizer = ByteBPETokenizer.train([training_text], vocab_size=512, min_frequency=2)
        examples = [
            "inteligência e programação",
            "R$ 1.234,56; π ∑ √ → ∞",
            "🧠🚀🇧🇷",
            "é, café, ação e português",
        ]
        for sample in examples:
            with self.subTest(sample=sample):
                self.assertEqual(tokenizer.decode(tokenizer.encode(sample)), sample)
        self.assertLess(
            len(tokenizer.encode(training_text)),
            len(training_text.encode("utf-8")),
            "merges frequentes devem reduzir a fragmentação em relação ao fallback de bytes",
        )
        self.assertTrue(any(len(token) > 4 for token in tokenizer.tokens[256:]))

    def test_utf8_encoding_decoding_eos_and_segment_boundaries_match(self):
        if shutil.which("node") is None:
            self.skipTest("Node.js não está disponível neste ambiente.")

        # The first merge is deliberately newline + 'p'. It makes a joined
        # marker/body string tokenize differently from the SFT's separate segments.
        tokenizer = ByteBPETokenizer.train(["\np" * 40], vocab_size=300)
        self.assertIn((10, 112), tokenizer.merges)

        texts = [
            "ação, coração, inteligência e português brasileiro.",
            "não está; crianças; programação; informação.",
            "🙂 emoji, acentos e caracteres UTF-8.",
            "linha\tcom espaços  repetidos\ne tabulação.",
            "\x00byte nulo\x7f",
            "NFC: ação, café. NFD: ação, café.",
            "Emoji: 🧠🚀😎👩🏽‍💻👨‍👩‍👧‍👦🇧🇷1️⃣🏳️‍🌈",
            "Matemática: ∑ ∫ √ π ≈ 3,14159; ≤ ≥ ≠ ± × ÷ → ↔ ∞.",
            "Moedas: R$ 1.234,56; US$ 12.00; € £ ¥ ₹ ₿.",
            "Tipografia: “aspas”; ‘apóstrofo’; — – … • § ¶ №.",
            "Código: const x = { value: 'ação' }; return x?.value ?? null; a !== b && a >= 2;",
            "JSON: {\"cidade\":\"Nova Esperança\",\"emoji\":\"🧠\"}; HTML: <p title=\"R$ 2\">Olá &amp; bem-vinda!</p>",
            "Idiomas: Ελληνικά, Кириллица, العربية, हिन्दी, 日本語, 中文.",
            "Controles: tabulação\t, quebra\n, espaço  duplo e byte \u001f.",
        ]
        segments = ["Usuário:\n", "pergunta sobre programação\n", "BACH:\n"]

        tokenizer_payload = {
            "type": tokenizer.format_type,
            "vocab_size": tokenizer.vocab_size,
            "tokens": [list(token) for token in tokenizer.tokens],
            "merges": [list(pair) for pair in tokenizer.merges],
            "eos_token_id": tokenizer.eos_token_id,
        }
        payload = json.dumps(
            {"tokenizer": tokenizer_payload, "texts": texts, "segments": segments},
            ensure_ascii=False,
        )
        module_uri = json.dumps((ROOT / "tokenizador_bpe.js").as_uri())
        script = NODE_SCRIPT_TEMPLATE.replace("__MODULE_URI__", module_uri)

        completed = subprocess.run(
            [
                "node",
                # --input-type=module já trata o -e como ESM; a flag
                # --experimental-default-type foi removida no Node 23+.
                "--input-type=module",
                "-e",
                script,
            ],
            cwd=ROOT,
            input=payload,
            text=True,
            capture_output=True,
            check=True,
            timeout=30,
        )
        actual = json.loads(completed.stdout)

        self.assertEqual(len(actual["vectors"]), len(texts))
        for text, result in zip(texts, actual["vectors"]):
            python_ids = tokenizer.encode(text)
            self.assertEqual(result["ids"], python_ids, f"IDs BPE divergiram para {text!r}")
            self.assertEqual(result["decoded"], text)
            self.assertEqual(result["decodedWithEos"], text)
            self.assertEqual(result["decoded"], tokenizer.decode(python_ids))
            self.assertEqual(result["eosTokenId"], tokenizer.eos_token_id)

        expected_segment_ids = [tokenizer.encode(segment) for segment in segments]
        expected_segmented_ids = [token for part in expected_segment_ids for token in part]
        self.assertEqual(actual["segmentIds"], expected_segment_ids)
        self.assertEqual(actual["segmentedIds"], expected_segmented_ids)
        self.assertEqual(actual["joinedIds"], tokenizer.encode("".join(segments)))
        self.assertEqual(actual["afterEos"], "")
        self.assertEqual(
            actual["invalidChecks"],
            {
                "negative": "RangeError",
                "outOfRange": "RangeError",
                "fractional": "TypeError",
                "invalidUtf8": "TypeError",
            },
        )
        self.assertEqual(actual["incompleteFlush"], "TypeError")
        self.assertEqual(actual["invalidStream"], "TypeError")
        self.assertEqual(actual["legacyNullId"], "RangeError")
        self.assertNotEqual(
            actual["segmentedIds"],
            actual["joinedIds"],
            "o vetor precisa demonstrar o merge que atravessa a fronteira antiga",
        )


if __name__ == "__main__":
    unittest.main()
