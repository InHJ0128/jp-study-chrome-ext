import os
import re
import ctranslate2
import fugashi
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from jamdict import Jamdict
from pydantic import BaseModel
from transformers import AutoTokenizer

CT2_MODEL_DIR = "./my_jp_ko_ct2"
TOKENIZER_ID = "./my_jp_ko_model" if os.path.isdir("./my_jp_ko_model") else "facebook/nllb-200-distilled-600M"
SRC_JA = "jpn_Jpan"
SRC_EN = "eng_Latn"
TGT_KO = "kor_Hang"

translator = ctranslate2.Translator(CT2_MODEL_DIR, device="cpu", intra_threads=4, compute_type="int8")
tokenizer_ja = AutoTokenizer.from_pretrained(TOKENIZER_ID, src_lang=SRC_JA)
tokenizer_en = AutoTokenizer.from_pretrained(TOKENIZER_ID, src_lang=SRC_EN)
tagger = fugashi.Tagger()
jmd = Jamdict()

KANJI_RE = re.compile(r"[\u4e00-\u9fff々]")
EN_TOKEN_RE = re.compile(r"[A-Za-z]+(?:['’-][A-Za-z]+)*|[^A-Za-z]+")

POS_MAP = {
    "名詞": "명사",
    "動詞": "동사",
    "形容詞": "형용사",
    "形状詞": "형용동사",
    "副詞": "부사",
    "連体詞": "연체사",
    "感動詞": "감동사",
}

app = FastAPI(title="Lang Study CTranslate2 Server (JP & EN)")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

class TranslateRequest(BaseModel):
    text: str

def kata_to_hira(text: str) -> str:
    if not text:
        return ""
    return "".join(
        chr(ord(c) - 0x60) if "\u30a1" <= c <= "\u30f6" else c
        for c in text
    )

def analyze_ja_tokens(text: str):
    tokens = []
    for word in tagger(text):
        surface = word.surface
        pos1 = word.feature.pos1 if hasattr(word.feature, "pos1") else ""
        kana = getattr(word.feature, "kana", None) or ""
        lemma_raw = getattr(word.feature, "lemma", None) or surface
        lemma = lemma_raw.split("-")[0]

        reading = kata_to_hira(kana)
        has_kanji = bool(KANJI_RE.search(surface))
        pos_ko = POS_MAP.get(pos1, "")
        selectable = bool(pos_ko) and len(surface.strip()) > 0

        tokens.append({
            "surface": surface,
            "lemma": lemma,
            "reading": reading if reading != surface else "",
            "has_kanji": has_kanji,
            "pos": pos_ko,
            "selectable": selectable,
        })
    return tokens

def analyze_en_tokens(text: str):
    tokens = []
    for part in EN_TOKEN_RE.findall(text):
        is_word = bool(re.match(r"^[A-Za-z]", part)) and len(part) > 1
        tokens.append({
            "surface": part,
            "lemma": part.lower(),
            "selectable": is_word,
        })
    return tokens

def translate_batch(texts: list[str], src_tokenizer) -> list[str]:
    if not texts:
        return []
    sources = [
        src_tokenizer.convert_ids_to_tokens(src_tokenizer.encode(t, truncation=True, max_length=256))
        for t in texts
    ]
    results = translator.translate_batch(
        sources,
        target_prefix=[[TGT_KO]] * len(sources),
        beam_size=2,
        max_decoding_length=256,
    )
    decoded = []
    for res in results:
        target = res.hypotheses[0][1:]
        decoded.append(src_tokenizer.decode(src_tokenizer.convert_tokens_to_ids(target), skip_special_tokens=True))
    return decoded

@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": "NLLB-200 (CTranslate2 INT8 + JMdict)",
        "languages": ["ja->ko", "en->ko"],
        "device": "cpu",
        "is_custom_finetuned": os.path.isdir("./my_jp_ko_model"),
    }

# --- 일본어 엔드포인트 ---
@app.post("/translate")
def translate_ja(req: TranslateRequest):
    text = req.text.strip()
    tokens = analyze_ja_tokens(text)
    translation = translate_batch([text], tokenizer_ja)[0]
    return {"tokens": tokens, "translation": translation}

@app.post("/define")
def define_ja(req: TranslateRequest):
    word = req.text.strip()
    result = jmd.lookup(word)

    en_senses = []
    if result.entries:
        for sense in result.entries[0].senses[:4]:
            glosses = [g.text for g in sense.gloss[:2]]
            if glosses:
                en_senses.append(", ".join(glosses))

    if en_senses:
        ko_senses = translate_batch(en_senses, tokenizer_en)
        meanings = [f"{i+1}. {ko}" for i, ko in enumerate(ko_senses)]
        return {"meanings": meanings, "meaning": " / ".join(meanings)}

    fallback = translate_batch([word], tokenizer_ja)[0]
    return {"meanings": [fallback], "meaning": fallback}

# --- 영어 엔드포인트 ---
@app.post("/translate_en")
def translate_en(req: TranslateRequest):
    text = req.text.strip()
    tokens = analyze_en_tokens(text)
    translation = translate_batch([text], tokenizer_en)[0]
    return {"tokens": tokens, "translation": translation}

@app.post("/define_en")
def define_en(req: TranslateRequest):
    word = req.text.strip()
    meaning = translate_batch([word], tokenizer_en)[0]
    return {"meaning": meaning}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8001)