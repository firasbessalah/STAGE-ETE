import numpy as np

def rechercher(question, df):
    q_emb = client.embeddings.create(
        model="text-embedding-3-small",
        input=question
    ).data[0].embedding
    
    # Calculer similarité cosinus
    df["similarite"] = df["embedding"].apply(lambda emb: 
        np.dot(emb, q_emb) / (np.linalg.norm(emb) * np.linalg.norm(q_emb))
    )
    
    return df.sort_values("similarite", ascending=False).head(3)

# Exemple
resultats = rechercher("Quels programmes pour l’Espagne ?", df)
print(resultats[["Programme", "Pays", "similarite"]])
