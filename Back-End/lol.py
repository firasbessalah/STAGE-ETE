from flask import Flask, request, jsonify
from pymongo import MongoClient
from sentence_transformers import SentenceTransformer
import faiss
import warnings
import re
import requests
import json
import random
import os
from dotenv import load_dotenv  # Add this import

# Load environment variables from .env file
load_dotenv()
warnings.filterwarnings("ignore")
HUGGINGFACE_API_TOKEN = os.getenv('HUGGINGFACE_API_TOKEN')
# ------------------- Initialisation -------------------
print("⚙️ Initialisation du système de mobilité internationale...")

# Flask app
app = Flask(__name__)

# ------------------- MongoDB Connection -------------------
try:
    client = MongoClient(
        "mongodb+srv://firasbessalah:ScqHAsmx4LA2Cv6V@cluster0.eizupev.mongodb.net/",
        connectTimeoutMS=30000,
        socketTimeoutMS=None
    )
    db = client['test']
    collection = db['programs']
    print("🔗 Connexion à MongoDB établie avec succès")
except Exception as e:
    print(f"❌ Erreur de connexion à MongoDB: {e}")
    exit()

# ------------------- Load Data -------------------
print("📂 Chargement des programmes...")
try:
    data = list(collection.find({}))
    if not data:
        print("⚠️ Aucun programme trouvé dans la base de données")
        exit()
        
    programmes = []
    for doc in data:
        programme = {
            'nom': doc.get('Programme', 'Programme inconnu'),
            'conditions': doc.get('Conditions', 'Non spécifiées'),
            'pays': doc.get('Pays', 'Multiple')
        }
        programmes.append(programme)
        
    print(f"✅ {len(programmes)} programmes chargés")
except Exception as e:
    print(f"❌ Erreur lors du chargement des données: {e}")
    exit()

# ------------------- FAISS Search Engine -------------------
print("🔍 Configuration du moteur de recherche...")
try:
    embedder = SentenceTransformer('all-MiniLM-L6-v2')
    
    # Create embeddings
    text_to_embed = [
        f"{p['nom']} {p['conditions']} {p['pays']}" 
        for p in programmes
    ]
    embeddings = embedder.encode(text_to_embed)
    
    # FAISS index
    index = faiss.IndexFlatL2(embeddings.shape[1])
    index.add(embeddings)
    print("✅ Moteur de recherche prêt")
except Exception as e:
    print(f"❌ Erreur lors de la configuration du moteur: {e}")
    exit()

# ------------------- Helpers -------------------
def is_greeting(text):
    """Check if the text is a greeting"""
    greetings = ["hello", "hi", "hey", "bonjour", "salut", "coucou", "yo", "hola", "greetings"]
    text_lower = text.lower()
    return any(greet in text_lower for greet in greetings)

def is_thanks(text):
    """Check if the text is an expression of thanks"""
    thanks = ["thank", "merci", "thanks", "appreciate", "grateful", "thanks a lot", "thank you"]
    text_lower = text.lower()
    return any(t in text_lower for t in thanks)

def is_program_question(text):
    """Check if this question is about programs (not general)"""
    program_keywords = [
        "program", "programme", "mobility", "study", "work", "internship", 
        "exchange", "pays", "country", "international", "abroad", "opportunity",
        "bourse", "scholarship", "application", "apply", "étude", "travail",
        "opportunité", "stage", "étude à l'étranger", "work abroad", "study abroad",
        "exchange program", "study program", "internship program", "mobility program"
    ]
    
    country_names = [
        "france", "spain", "germany", "italy", "usa", "canada", "uk", "england",
        "japan", "china", "australia", "argentina", "brazil", "mexico", "tunisia",
        "morocco", "algeria", "egypt", "turkey", "india", "senegal", "belgium",
        "switzerland", "netherlands", "sweden", "norway", "denmark"
    ]
    
    text_lower = text.lower()
    
    # Check for program-related keywords
    has_program_keywords = any(keyword in text_lower for keyword in program_keywords)
    
    # Check for country names
    has_country_names = any(country in text_lower for country in country_names)
    
    # It's a program question if it has program keywords or country names
    return has_program_keywords or has_country_names

def generate_greeting_response():
    """Generate a friendly greeting response"""
    greetings = [
        "👋 Hello! I'm here to help you find international mobility programs. How can I assist you today?",
        "😊 Hi there! I specialize in information about international study and work programs. What would you like to know?",
        "🌍 Welcome! I can help you discover mobility programs around the world. What are you looking for?",
        "🎓 Greetings! I'm your assistant for international mobility opportunities. How can I help?"
    ]
    return random.choice(greetings)

def generate_thanks_response():
    """Generate a response to thanks"""
    thanks_responses = [
        "You're welcome! 😊 Let me know if you need more information about mobility programs.",
        "Happy to help! 🌍 Feel free to ask if you have more questions about international opportunities.",
        "Anytime! 🎓 Don't hesitate to reach out if you need further assistance with programs."
    ]
    return random.choice(thanks_responses)

def ask_huggingface(question):
    """
    Sends the user's question to a Hugging Face model for a general response.
    """
    # Hugging Face API endpoint - using a free model
    API_URL = "https://api-inference.huggingface.co/models/google/flan-t5-large"
    headers = {"Authorization": f"Bearer {HUGGINGFACE_API_TOKEN}"}
    
    # Prepare the prompt to guide the AI
    prompt = f"""Answer the following question helpfully and concisely:

    Question: {question}
    
    Answer:"""
    
    payload = {
        "inputs": prompt,
        "parameters": {
            "max_length": 200,
            "temperature": 0.7,
            "do_sample": True
        }
    }
    
    try:
        # Make the request to Hugging Face API
        response = requests.post(API_URL, headers=headers, json=payload, timeout=10)
        
        if response.status_code == 200:
            result = response.json()
            print(f"Hugging Face API response: {result}")
            
            if isinstance(result, list) and len(result) > 0:
                if 'generated_text' in result[0]:
                    generated_text = result[0]['generated_text'].strip()
                    
                    # Extract just the answer part (remove the prompt if it's included)
                    if "Answer:" in generated_text:
                        generated_text = generated_text.split("Answer:")[-1].strip()
                    
                    if generated_text and len(generated_text) > 10:  # Ensure we have a meaningful response
                        return generated_text
            
            # If we get here, the API response wasn't as expected
            return get_fallback_general_response(question)
                
        else:
            print(f"Hugging Face API error: {response.status_code} - {response.text}")
            return get_fallback_general_response(question)
    
    except requests.exceptions.Timeout:
        print("Hugging Face API timeout")
        return get_fallback_general_response(question)
    except requests.exceptions.RequestException as e:
        print(f"Error calling Hugging Face API: {e}")
        return get_fallback_general_response(question)

def get_fallback_general_response(question):
    """Provide a helpful fallback response for general questions"""
    question_lower = question.lower()
    
    # Specialized responses for common general questions
    if any(word in question_lower for word in ["weather", "temperature", "forecast"]):
        return "I don't have access to current weather information, but I can help you find programs in different climates and countries!"
    
    elif any(word in question_lower for word in ["time", "hour", "clock", "date"]):
        return "I don't have real-time clock access, but I can help you plan your international program timeline!"
    
    elif any(word in question_lower for word in ["space", "universe", "planet", "astronomy"]):
        return "Space is fascinating! While I specialize in international programs on Earth, I can tell you that many universities offer astronomy and astrophysics programs abroad."
    
    elif any(word in question_lower for word in ["sport", "sports", "football", "soccer", "basketball"]):
        return "Sports are great! Many international programs include sports activities or even sports-focused study programs."
    
    elif any(word in question_lower for word in ["movie", "film", "music", "art", "culture"]):
        return "Cultural activities are an important part of international experiences! I can help you find programs with cultural immersion components."
    
    # Default fallback
    return f"I'm primarily designed to help with international mobility programs. While I can't answer '{question}' in detail, I'd be happy to help you find study abroad programs, work exchanges, or international internships!"

def rechercher_programmes(question, k=5):
    """Recherche les programmes pertinents avec FAISS"""
    try:
        question_embedding = embedder.encode([question])
        distances, indices = index.search(question_embedding, k)
        
        results = []
        for idx in indices[0]:
            if 0 <= idx < len(programmes):
                results.append(programmes[idx])
        return results
    except Exception as e:
        print(f"⚠️ Erreur lors de la recherche: {e}")
        return []

def extract_country(question):
    """Extrait un pays mentionné dans la question"""
    question_lower = question.lower()
    for prog in programmes:
        if prog['pays'] and prog['pays'].lower() in question_lower:
            return prog['pays'].lower()
    return None

def extract_programme(question):
    """Extrait un programme mentionné dans la question"""
    question_lower = question.lower()
    for prog in programmes:
        if prog['nom'] and prog['nom'].lower() in question_lower:
            return prog['nom'].lower()
    return None

# ------------------- Flask Routes -------------------
@app.route("/search", methods=["POST"])
def search():
    try:
        data = request.get_json()
        question = data.get("question", "").strip()
        
        if not question:
            return jsonify({"error": "La question est vide"}), 400

        print(f"Question reçue: '{question}'")  # Debug log

        # Handle greetings
        if is_greeting(question):
            print("Détecté comme salutation")  # Debug log
            return jsonify({
                "message": generate_greeting_response(),
                "programs": []
            })
            
        # Handle thanks
        if is_thanks(question):
            print("Détecté comme remerciement")  # Debug log
            return jsonify({
                "message": generate_thanks_response(),
                "programs": []
            })

        # Check if this is a program question
        if is_program_question(question):
            print("Détecté comme question sur les programmes")  # Debug log
            
            # Detect entities
            country = extract_country(question)
            prog_name = extract_programme(question)

            # Run semantic search
            resultats = rechercher_programmes(question)

            # Filter if country detected
            if country:
                resultats = [p for p in resultats if p['pays'] and country in p['pays'].lower()]

            # Filter if programme detected
            if prog_name:
                resultats = [p for p in resultats if p['nom'] and prog_name in p['nom'].lower()]

            if not resultats:
                return jsonify({
                    "message": "😔 Je n'ai trouvé aucun programme correspondant à ta demande. Essaye de poser la question différemment ou demande-moi des programmes dans un pays spécifique.",
                    "programs": []
                })

            # Friendly answer
            if country and prog_name:
                message = f"🎓 Pour le programme {prog_name.capitalize()} en {country.capitalize()}, voici ce que j'ai trouvé :"
            elif country:
                message = f"🌍 En {country.capitalize()}, j'ai trouvé {len(resultats)} programme(s) intéressant(s) :"
            elif prog_name:
                message = f"📘 Pour le programme {prog_name.capitalize()}, voici les informations disponibles :"
            else:
                message = "📚 Voici les programmes qui semblent correspondre à ta recherche :"

            return jsonify({
                "message": message,
                "programs": [
                    {
                        "name": prog['nom'],
                        "conditions": prog['conditions'],
                        "country": prog['pays']
                    }
                    for prog in resultats
                ]
            })
        else:
            # This is a general question - use Hugging Face
            print("Détecté comme question générale")  # Debug log
            general_answer = ask_huggingface(question)
            return jsonify({
                "message": general_answer,
                "programs": []
            })

    except Exception as e:
        print(f"Erreur dans la route /search: {e}")  # Debug log
        return jsonify({"error": str(e)}), 500

@app.route("/health", methods=["GET"])
def health_check():
    return jsonify({"status": "healthy", "programs_loaded": len(programmes)})

# ------------------- Run Flask -------------------
if __name__ == "__main__":
    app.run(port=5001, debug=True)