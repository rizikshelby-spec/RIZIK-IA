import hashlib, json, tempfile, unittest
from pathlib import Path
from argparse import Namespace
from treinar_embeddings import train

class NeuralEmbeddingTests(unittest.TestCase):
    def test_trains_from_authorized_documents_and_exports_vectors(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); corpus=root/"corpus"; corpus.mkdir()
            texts=[
                ("a.txt","A fotossintese transforma luz solar em energia. Plantas absorvem agua e produzem alimento. "*45),
                ("b.txt","A energia solar ilumina as plantas. A fotossintese usa luz e agua. "*45),
                ("c.txt","Plantas produzem alimento usando energia da luz solar. "*45),
            ]
            docs=[]
            for i,(name,body) in enumerate(texts):
                (corpus/name).write_text(body,encoding="utf-8")
                docs.append({"path":name,"source_id":"s"+str(i),"sha256":hashlib.sha256(body.encode("utf-8")).hexdigest()})
            sources=[]
            for i in range(3):
                sources.append({"id":"s"+str(i),"title":"Texto de teste "+str(i),"author":"Autor original",
                    "license":"Original-Author","review_note":"Texto criado para teste automatizado.",
                    "training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True,
                    "permission_reference":"Conteúdo sintético escrito no próprio teste."})
            manifest={"schema_version":1,"sources":sources,"documents":docs}
            mp=corpus/"fontes.json";mp.write_text(json.dumps(manifest),encoding="utf-8")
            out=root/"embeddings.json"
            args=Namespace(data=str(corpus),manifest=str(mp),out=str(out),seed=7,dim=12,window=2,
                min_count=1,max_vocab=100, max_pairs=3000,epochs=1,batch=64,negatives=2,lr=.01)
            result=train(args)
            self.assertEqual(result["algorithm"],"bach-skipgram-negative-sampling-v1")
            self.assertEqual(len(result["vectors"]),len(result["vocabulary"]))
            self.assertEqual(len(result["vectors"][0]),12)
            self.assertTrue(out.is_file())
            self.assertEqual(result["trained_from_scratch"],True)
            self.assertEqual(result["train_documents"]+result["validation_documents"]+result["test_documents"],3)

    def test_document_split_rejects_too_few_documents(self):
        from treinar_embeddings import split_documents
        with self.assertRaises(ValueError):
            split_documents([("one",["a"]),("two",["b"])])

if __name__=="__main__": unittest.main()
