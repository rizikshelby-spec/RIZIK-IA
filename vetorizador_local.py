#!/usr/bin/env python3
"""Vetorização lexical local por hashing de palavras e n-gramas de caracteres.
Não é embedding neural: é uma representação esparsa determinística, sem modelo externo.
"""
from __future__ import annotations
import math, re, unicodedata
from collections import Counter
WORD_RE=re.compile(r"[\wÀ-ÿ]+",re.UNICODE)
def normalize(text): return unicodedata.normalize("NFKC",str(text or "")).lower()
def fnv1a(value):
    h=2166136261
    for byte in str(value).encode("utf-8"):
        h ^= byte; h=(h*16777619)&0xffffffff
    return str(h)
def features(text):
    words=WORD_RE.findall(normalize(text));counts=Counter()
    for word in words:
        if len(word)<2: continue
        counts["w:"+word]+=1;padded="^"+word+"$"
        for n in (3,4,5):
            for i in range(max(0,len(padded)-n+1)): counts["c:"+padded[i:i+n]]+=1
    return counts
def build_vector_data(texts, max_features=160):
    raw=[features(text) for text in texts];df=Counter()
    for row in raw: df.update({fnv1a(key) for key in row})
    total=len(raw);vectors=[]
    for row in raw:
        weighted={}
        for feature,tf in row.items():
            key=fnv1a(feature);idf=math.log(1+(total+1)/(df[key]+1))+1
            weighted[key]=(1+math.log(tf))*idf
        if max_features and max_features > 0 and len(weighted) > max_features:
            weighted=dict(sorted(weighted.items(),key=lambda item:item[1],reverse=True)[:max_features])
        norm=math.sqrt(sum(v*v for v in weighted.values()))
        vectors.append({k:round(v/norm,7) for k,v in weighted.items()} if norm else {})
    return vectors,dict(df)
