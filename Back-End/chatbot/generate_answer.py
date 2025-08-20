
def generer_reponse(question, resultats):
    context = "\n".join(resultats["description"].tolist())
    completion = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": "Tu es un assistant qui répond avec les données disponibles uniquement."},
            {"role": "user", "content": f"Question: {question}\n\nDonnées:\n{context}"}
        ]
    )
    return completion.choices[0].message.content

print(generer_reponse("Quels programmes pour l’Espagne ?", resultats))
