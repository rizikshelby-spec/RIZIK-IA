import hashlib,json,tempfile,unittest
from pathlib import Path
from validar_corpus import audit_conversation_corpus, validate_text_corpus, validate_conversation_corpus

def src():
    return {
        "id":"S1","title":"Texto original","author":"Equipe","license":"Original-Author",
        "training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True,
        "review_note":"Autoria, licença e permissão revisadas por pessoa responsável.",
        "permission_reference":"Autorização interna documentada."
    }

def family(i):
    return {"origin":f"origin-{i}","authorship":f"author-{i}","task":f"task-{i}","structure":f"structure-{i}"}

class Tests(unittest.TestCase):
    def test_text_manifest_and_coverage(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            for n in "abc":
                (root/f"{n}.txt").write_text("X"*600,encoding="utf-8")
            m={"schema_version":1,"sources":[src()],"documents":[
                {"path":f"{n}.txt","source_id":"S1","sha256":hashlib.sha256(("X"*600).encode()).hexdigest()}
                for n in "abc"
            ]}
            p=root/"fontes.json";p.write_text(json.dumps(m),encoding="utf-8")
            self.assertEqual(validate_text_corpus(root,p)["documents"],3)
            (root/"d.txt").write_text("Y"*600,encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"sem origem"):
                validate_text_corpus(root,p)

    def test_rejects_changed_document_hash(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);body="A"*600;(root/"a.txt").write_text(body,encoding="utf-8")
            m={"schema_version":1,"sources":[src()],"documents":[
                {"path":"a.txt","source_id":"S1","sha256":hashlib.sha256(body.encode()).hexdigest()}
            ]}
            p=root/"fontes.json";p.write_text(json.dumps(m),encoding="utf-8")
            (root/"a.txt").write_text("B"*600,encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"SHA-256 não corresponde"):
                validate_text_corpus(root,p)

    def test_rejects_noncommercial_license(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);s=src();s["license"]="CC-BY-NC-4.0";p=root/"fontes.json"
            p.write_text(json.dumps({"schema_version":1,"sources":[s],"documents":[]}),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"não permitida"):
                validate_text_corpus(root,p)

    def test_brazil_reviewed_public_domain_registry_is_accepted_without_claiming_independent_review(self):
        from validar_corpus import read_manifest
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            record={
                "filename":"gutenberg-55752",
                "work_title":"Dom Casmurro",
                "author":"Machado de Assis",
                "translator":"",
                "publication_year":"1899",
                "source_url":"https://www.gutenberg.org/ebooks/55752",
                "work_rights_status":"verified_public_domain",
                "translation_rights_status":"not_applicable",
                "license":"Public-Domain",
                "license_evidence_url":"https://www.planalto.gov.br/ccivil_03/leis/l9610.htm",
                "training_permission":"yes",
                "commercial_use_permission":"yes",
                "checkpoint_distribution_permission":"yes",
                "attribution_obligations":"Preservar autor e título nos metadados.",
                "decision":"approve",
                "reviewed_at":"2026-12-15",
                "reviewer":"project_owner_confirmed",
                "rights_note":"Revisão item a item conforme a legislação brasileira. Texto original em português, sem tradutor, sem marca ou wrapper da plataforma. "+"x"*100,
            }
            source={
                "id":"gutenberg-55752","title":"Dom Casmurro","author":"Machado de Assis",
                "url":record["source_url"],"license":"Public-Domain-Reviewed-Brazil",
                "access_date":"2026-12-21","training_permission":True,
                "commercial_use_allowed":True,"legal_reviewed":True,
                "review_note":record["rights_note"],"permission_reference":"user-authorization:chat-2026-12-15-gutenberg-batch",
                "authorization_evidence":"user-authorization:chat-2026-12-15-gutenberg-batch",
                "license_evidence_url":record["license_evidence_url"],
                "attribution_obligations":record["attribution_obligations"],
                "review_status":"owner_confirmed_item_level_rights_review",
                "rights_registry_record":record,
                "review_scope_note":"Revisão item a item pelo responsável; sem alegação de revisão jurídica externa independente.",
            }
            path=root/"fontes.json"
            path.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            manifest,_=read_manifest(path)
            self.assertEqual(manifest["sources"][0]["license"],"Public-Domain-Reviewed-Brazil")

    def test_brazil_reviewed_public_domain_rejects_missing_checkpoint_permission(self):
        from validar_corpus import read_manifest
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            record={
                "filename":"gutenberg-55752","work_title":"Dom Casmurro","author":"Machado de Assis",
                "translator":"","publication_year":"1899","source_url":"https://www.gutenberg.org/ebooks/55752",
                "work_rights_status":"verified_public_domain","translation_rights_status":"not_applicable",
                "license":"Public-Domain","license_evidence_url":"https://www.planalto.gov.br/ccivil_03/leis/l9610.htm",
                "training_permission":"yes","commercial_use_permission":"yes","checkpoint_distribution_permission":"no",
                "attribution_obligations":"Preservar autor e título.","decision":"approve","reviewed_at":"2026-12-15",
                "reviewer":"project_owner_confirmed","rights_note":"Revisão item a item conforme a legislação brasileira. "+"x"*120,
            }
            source={
                "id":"gutenberg-55752","title":"Dom Casmurro","author":"Machado de Assis",
                "url":record["source_url"],"license":"Public-Domain-Reviewed-Brazil",
                "training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True,
                "review_note":record["rights_note"],"authorization_evidence":"user-authorization:chat-2026-12-15-gutenberg-batch",
                "license_evidence_url":record["license_evidence_url"],"attribution_obligations":record["attribution_obligations"],
                "review_status":"owner_confirmed_item_level_rights_review","rights_registry_record":record,
            }
            path=root/"fontes.json"
            path.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"checkpoint_distribution_permission"):
                read_manifest(path)

    def test_public_domain_verified_requires_independent_item_level_reviews(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            source=src()
            source.update({
                "license":"Public-Domain-Verified",
                "verification_note":"Autor faleceu antes do prazo legal; triagem preliminar.",
            })
            manifest=root/"fontes.json"
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            from validar_corpus import read_manifest
            with self.assertRaisesRegex(ValueError,"rights_review, content_review e commercial_use_review estruturados"):
                read_manifest(manifest)

    def test_public_domain_verified_rejects_same_reviewer_for_three_reviews(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            source=src()
            digest="a"*64
            source.update({
                "license":"Public-Domain-Verified",
                "verification_note":"Revisão individual com fundamento e evidências por obra.",
                "permission_reference":"PARECER-PUBLIC-DOMAIN-001",
                "url":"https://gutenberg.org/ebooks/1",
                "sha256":digest,
                "source_document_sha256":digest,
                "author_death_year":1900,
                "original_publication":1880,
                "review_status":"item_level_content_and_independent_rights_reviewed",
                "rights_review":{
                    "jurisdiction":"Brasil",
                    "basis":"Direitos patrimoniais examinados individualmente conforme a legislação brasileira aplicável e os dados bibliográficos da obra.",
                    "evidence_url":"https://www.planalto.gov.br/ccivil_03/leis/l9610.htm",
                    "reviewer":"Revisor A",
                    "review_date":"2026-12-20",
                    "reference":"PARECER-PUBLIC-DOMAIN-001",
                    "edition_review_status":"clear",
                    "personal_data_status":"clear",
                    "third_party_status":"clear",
                    "third_party_review_note":"Prefácios, tradução, edição, imagens e demais materiais de terceiros foram examinados e liberados."
                },
                "content_review":{
                    "reviewer":"Revisor A",
                    "review_date":"2026-12-20",
                    "notes":"Conteúdo e correspondência entre o arquivo e a obra foram revisados individualmente."
                },
                "commercial_use_review":{
                    "status":"approved",
                    "reviewer":"Revisor C",
                    "review_date":"2026-12-20",
                    "reference":"REVISAO-COMERCIAL-001"
                }
            })
            manifest=root/"fontes.json"
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            from validar_corpus import read_manifest
            with self.assertRaisesRegex(ValueError,"precisam ser independentes"):
                read_manifest(manifest)

    def test_public_domain_verified_accepts_complete_independent_item_review(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            source=src()
            digest="b"*64
            source.update({
                "license":"Public-Domain-Verified",
                "verification_note":"Revisão individual com fundamento e evidências por obra.",
                "permission_reference":"PARECER-PUBLIC-DOMAIN-002",
                "url":"https://gutenberg.org/ebooks/2",
                "sha256":digest,
                "source_document_sha256":digest,
                "author_death_year":1900,
                "original_publication":1880,
                "review_status":"item_level_content_and_independent_rights_reviewed",
                "rights_review":{
                    "jurisdiction":"Brasil",
                    "basis":"Direitos patrimoniais examinados individualmente conforme a legislação brasileira aplicável e os dados bibliográficos da obra.",
                    "evidence_url":"https://www.planalto.gov.br/ccivil_03/leis/l9610.htm",
                    "reviewer":"Revisor B",
                    "review_date":"2026-12-20",
                    "reference":"PARECER-PUBLIC-DOMAIN-002",
                    "edition_review_status":"clear",
                    "personal_data_status":"clear",
                    "third_party_status":"clear",
                    "third_party_review_note":"Prefácios, tradução, edição, imagens e demais materiais de terceiros foram examinados e liberados."
                },
                "content_review":{
                    "reviewer":"Revisor A",
                    "review_date":"2026-12-20",
                    "notes":"Conteúdo e correspondência entre o arquivo e a obra foram revisados individualmente."
                },
                "commercial_use_review":{
                    "status":"approved",
                    "reviewer":"Revisor C",
                    "review_date":"2026-12-20",
                    "reference":"REVISAO-COMERCIAL-002"
                }
            })
            manifest=root/"fontes.json"
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            from validar_corpus import read_manifest
            self.assertIn("S1",read_manifest(manifest)[1])
    def test_cc_by_requires_exact_license_url(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);s=src();s["license"]="CC-BY-4.0"
            p=root/"fontes.json";p.write_text(json.dumps({"schema_version":1,"sources":[s],"documents":[]}),encoding="utf-8")
            from validar_corpus import read_manifest
            with self.assertRaisesRegex(ValueError,"license_url"):
                read_manifest(p)
            s["license_url"]="https://creativecommons.org/licenses/by/4.0/"
            p.write_text(json.dumps({"schema_version":1,"sources":[s],"documents":[]}),encoding="utf-8")
            self.assertIn("S1",read_manifest(p)[1])

    def test_cc_by_sa_30_requires_exact_license_url(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);source=src();source["license"]="CC-BY-SA-3.0"
            source["sharealike_obligations_reviewed"]=True
            source["sharealike_review_note"]="Revisão documentada de atribuição, distribuição e obrigações ShareAlike do modelo."
            manifest=root/"fontes.json"
            from validar_corpus import read_manifest
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"license_url"):
                read_manifest(manifest)
            source["license_url"]="https://creativecommons.org/licenses/by-sa/3.0/"
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            self.assertIn("S1",read_manifest(manifest)[1])

    def test_cc_by_sa_requires_explicit_sharealike_review(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);source=src()
            source["license"]="CC-BY-SA-3.0"
            source["license_url"]="https://creativecommons.org/licenses/by-sa/3.0/"
            manifest=root/"fontes.json"
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            from validar_corpus import read_manifest
            with self.assertRaisesRegex(ValueError,"ShareAlike"):
                read_manifest(manifest)
            source["sharealike_obligations_reviewed"]=True
            source["sharealike_review_note"]="Revisão documentada de atribuição, distribuição e obrigações ShareAlike do modelo."
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            self.assertIn("S1",read_manifest(manifest)[1])

    def test_apache_20_requires_exact_license_url(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);source=src();source["license"]="Apache-2.0"
            manifest=root/"fontes.json"
            from validar_corpus import read_manifest
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"license_url"):
                read_manifest(manifest)
            source["license_url"]="https://www.apache.org/licenses/LICENSE-2.0"
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            self.assertIn("S1",read_manifest(manifest)[1])

    def test_conversation_source_id_and_family_metadata(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);d=root/"conversas.jsonl";m=root/"fontes.json"
            rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"S1","category":"geral" if i%2==0 else "programacao","families":family(i)} for i in range(10)]
            d.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
            m.write_text(json.dumps({"schema_version":1,"sources":[src()]}),encoding="utf-8")
            self.assertEqual(validate_conversation_corpus(d,m)["conversations"],10)
            rows[0].pop("source_id")
            d.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"source_id"):
                validate_conversation_corpus(d,m)

    def test_rejects_duplicate_transcript_even_when_source_and_families_differ(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);data=root/"conversas.jsonl";manifest=root/"fontes.json"
            rows=[
                {"user":f"Pergunta {i}","assistant":f"Resposta {i}","source_id":"S1",
                 "category":"geral" if i%2==0 else "programacao","families":family(i)}
                for i in range(10)
            ]
            rows[1]["user"]=rows[0]["user"].upper()
            rows[1]["assistant"]=rows[0]["assistant"]
            rows[1]["source_id"]="S2"
            rows[1]["families"]=family(999)
            manifest_sources=[src(),{**src(),"id":"S2","title":"Outra origem"}]
            data.write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in rows),encoding="utf-8")
            manifest.write_text(json.dumps({"schema_version":1,"sources":manifest_sources}),encoding="utf-8")
            audit=audit_conversation_corpus(data,manifest)
            self.assertFalse(audit["training_authorized"])
            self.assertEqual(audit["duplicate_conversations"],1)
            self.assertEqual(audit["duplicate_conversation_lines"],[{"first_line":1,"duplicate_line":2}])
            self.assertTrue(any("conversas completas duplicadas" in item for item in audit["training_blockers"]))
            with self.assertRaisesRegex(ValueError,"conversa duplicada após normalização"):
                validate_conversation_corpus(data,manifest)

    def test_missing_family_metadata_blocks_strict_training(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);d=root/"conversas.jsonl";m=root/"fontes.json"
            rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"S1","category":"geral"} for i in range(10)]
            d.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
            m.write_text(json.dumps({"schema_version":1,"sources":[src()]}),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"families"):
                validate_conversation_corpus(d,m)

    def test_synthetic_source_flag_cannot_be_relabelled_as_human_authored(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);s=src();s["synthetic"]=True
            p=root/"fontes.json"
            p.write_text(json.dumps({"schema_version":1,"sources":[s]}),encoding="utf-8")
            from validar_corpus import read_manifest
            with self.assertRaisesRegex(ValueError,"conteúdo gerado/sintético"):
                read_manifest(p)

    def test_model_generated_conversation_flag_blocks_training_and_audit(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);d=root/"conversas.jsonl";m=root/"fontes.json"
            rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"S1",
                   "category":"geral" if i%2==0 else "programacao","families":family(i)}
                  for i in range(10)]
            rows[0]["generated_by_model"]=True
            d.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
            m.write_text(json.dumps({"schema_version":1,"sources":[src()]}),encoding="utf-8")
            audit=audit_conversation_corpus(d,m)
            self.assertFalse(audit["training_authorized"])
            self.assertTrue(any("generated_by_model" in item for item in audit["training_blockers"]))
            with self.assertRaisesRegex(ValueError,"generated_by_model"):
                validate_conversation_corpus(d,m)

    def test_synthetic_response_origin_description_blocks_source_manifest(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            source=src()
            source["assistant_response_origin"]="synthetic modelo externo-generated responses"
            manifest=root/"fontes.json"
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            from validar_corpus import read_manifest
            with self.assertRaisesRegex(ValueError,"respostas sintéticas/geradas por modelo"):
                read_manifest(manifest)

    def test_portuguese_synthetic_response_origin_is_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            source=src()
            source["assistant_response_origin"]="respostas sintéticas"
            manifest=root/"fontes.json"
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            from validar_corpus import read_manifest
            with self.assertRaisesRegex(ValueError,"respostas sintéticas/geradas por modelo"):
                read_manifest(manifest)

    def test_synthetic_response_origin_description_blocks_audit_and_training(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);data=root/"conversas.jsonl";manifest=root/"fontes.json"
            source=src()
            source["assistant_response_origin"]="synthetic modelo externo-generated responses"
            rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"S1",
                   "category":"geral" if i%2==0 else "programacao","families":family(i)}
                  for i in range(10)]
            data.write_text("\n".join(json.dumps(row) for row in rows),encoding="utf-8")
            manifest.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            audit=audit_conversation_corpus(data,manifest)
            self.assertFalse(audit["training_authorized"])
            self.assertTrue(any("assistant_response_origin" in item for item in audit["training_blockers"]))
            with self.assertRaisesRegex(ValueError,"respostas sintéticas/geradas por modelo"):
                validate_conversation_corpus(data,manifest)

    def test_record_descriptive_synthetic_origin_blocks_training_and_audit(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);data=root/"conversas.jsonl";manifest=root/"fontes.json"
            rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"S1",
                   "category":"geral" if i%2==0 else "programacao","families":family(i)}
                  for i in range(10)]
            rows[0]["assistant_origin"]="respostas sintéticas geradas por modelo"
            data.write_text("\n".join(json.dumps(row) for row in rows),encoding="utf-8")
            manifest.write_text(json.dumps({"schema_version":1,"sources":[src()]}),encoding="utf-8")
            audit=audit_conversation_corpus(data,manifest)
            self.assertFalse(audit["training_authorized"])
            self.assertTrue(any("assistant_origin" in item for item in audit["training_blockers"]))
            with self.assertRaisesRegex(ValueError,"resposta sintética/gerada por modelo"):
                validate_conversation_corpus(data,manifest)

    def test_ai_generated_original_is_blocked_and_never_authorized(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);s=src()
            s.update({
                "license":"AI-Generated-Original","training_permission":False,
                "commercial_use_allowed":False,"legal_reviewed":False,
                "permission_reference":"Criado nesta sessão a pedido do proprietário."
            })
            d=root/"conversas.jsonl";m=root/"fontes.json"
            rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"S1"} for i in range(10)]
            d.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
            m.write_text(json.dumps({"schema_version":1,"sources":[s]}),encoding="utf-8")
            audit=audit_conversation_corpus(d,m)
            self.assertFalse(audit["training_authorized"])
            self.assertTrue(any("gerado por IA" in item for item in audit["training_blockers"]))
            with self.assertRaisesRegex(ValueError,"licença não permitida"):
                validate_conversation_corpus(d,m)

if __name__=="__main__":
    unittest.main()
