import os
import pandas as pd
from pymongo import MongoClient
from datetime import datetime
from tqdm import tqdm
import re
from urllib.parse import quote_plus

# Configuration MongoDB Atlas
USERNAME = "firasbessalah"
PASSWORD = "ScqHAsmx4LA2Cv6V"
CLUSTER = "cluster0.eizupev.mongodb.net"
DB_NAME = "test"
COLLECTION_NAME = "programmes"

# Encodage sécurisé du mot de passe
escaped_password = quote_plus(PASSWORD)
MONGO_URI = f"mongodb+srv://{USERNAME}:{escaped_password}@{CLUSTER}/?retryWrites=true&w=majority"

class DataCleaner:
    @staticmethod
    def clean_text(text):
        if pd.isna(text): return None
        return re.sub(r'\s+', ' ', str(text).strip())

    @staticmethod
    def standardize_duration(duration):
        if not duration or pd.isna(duration): return None
        duration = str(duration).lower()
        duration = duration.replace('semestre', 'semestre(s)')
        return duration

class ExcelProcessor:
    def __init__(self, data_folder):
        self.data_folder = data_folder
        self.required_columns = [
            'Programme', 'Partenaire', 'Destination', 'Pays',
            'Type de mobilité', 'Durée', 'Conditions',
            'Langue requise', 'Deadline candidature', 'Contact'
        ]

    def get_excel_files(self):
        return [f for f in os.listdir(self.data_folder) if f.startswith('mobilité') and f.endswith('.xlsx')]

    def process_file(self, file_path):
        try:
            df = pd.read_excel(file_path)
            ecole = self._extract_school_name(file_path)

            if not all(col in df.columns for col in self.required_columns):
                missing = set(self.required_columns) - set(df.columns)
                print(f"❗ Fichier {file_path} : colonnes manquantes : {missing}")
                return []

            records = []
            for _, row in df.iterrows():
                if pd.isna(row.get('Programme')): continue
                record = self._create_record(row, ecole)
                records.append(record)

            return records
        except Exception as e:
            print(f"❌ Erreur fichier {file_path} : {str(e)}")
            return []

    def _extract_school_name(self, file_path):
        return os.path.basename(file_path).replace('mobilité ', '').replace('.xlsx', '')

    def _create_record(self, row, ecole):
        return {
            'ecole': ecole,
            'programme': DataCleaner.clean_text(row.get('Programme')),
            'partenaire': DataCleaner.clean_text(row.get('Partenaire')),
            'destination': DataCleaner.clean_text(row.get('Destination')),
            'pays': DataCleaner.clean_text(row.get('Pays')),
            'type_mobilite': DataCleaner.clean_text(row.get('Type de mobilité')),
            'duree': DataCleaner.standardize_duration(row.get('Durée')),
            'conditions': DataCleaner.clean_text(row.get('Conditions')),
            'langue_requise': DataCleaner.clean_text(row.get('Langue requise')),
            'deadline': DataCleaner.clean_text(row.get('Deadline candidature')),
            'contact': DataCleaner.clean_text(row.get('Contact')),
            'date_import': datetime.utcnow(),
            'mots_cles': self._generate_keywords(row),
        }

    def _generate_keywords(self, row):
        keywords = []
        for field in ['Programme', 'Type de mobilité', 'Pays']:
            if field in row and not pd.isna(row[field]):
                keywords.extend(str(row[field]).lower().split())
        return list(set(keywords))

class MongoDBImporter:
    def __init__(self, uri, db_name, collection_name):
        self.client = MongoClient(uri)
        self.db = self.client[db_name]
        self.collection = self.db[collection_name]

    def test_connection(self):
        try:
            self.client.admin.command('ping')
            print("✅ Connexion MongoDB OK")
            return True
        except Exception as e:
            print(f"❌ Erreur de connexion MongoDB : {str(e)}")
            return False

    def import_data(self, data):
        if not data:
            print("⚠️ Aucune donnée à importer")
            return

        try:
            self.collection.delete_many({})
            for i in tqdm(range(0, len(data), 100), desc="Import MongoDB"):
                self.collection.insert_many(data[i:i + 100])
            self._create_indexes()
            print(f"✅ {len(data)} documents importés dans MongoDB")
        except Exception as e:
            print(f"❌ Erreur importation : {str(e)}")

    def _create_indexes(self):
        indexes = [
            [("programme", "text")],
            [("type_mobilite", "text")],
            [("pays", "text")],
            [("mots_cles", "text")],
            [("ecole", 1)],
            [("duree", 1)]
        ]
        for index in indexes:
            self.collection.create_index(index)
        print("✅ Index créés")

def main():
    DATA_FOLDER = "Data"  # vérifiez bien que le dossier s'appelle exactement comme ça

    print("📂 Chargement des fichiers...")
    processor = ExcelProcessor(DATA_FOLDER)
    files = processor.get_excel_files()

    if not files:
        print("❗ Aucun fichier trouvé")
        return

    all_data = []
    for file in tqdm(files, desc="Lecture fichiers"):
        path = os.path.join(DATA_FOLDER, file)
        all_data.extend(processor.process_file(path))

    print(f"📊 {len(all_data)} programmes extraits de {len(files)} fichiers")

    importer = MongoDBImporter(MONGO_URI, DB_NAME, COLLECTION_NAME)
    if importer.test_connection():
        importer.import_data(all_data)

if __name__ == "__main__":
    main()
