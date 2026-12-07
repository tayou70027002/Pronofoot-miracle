import { getStore } from "@netlify/blobs";

export const handler = async (event, context) => {
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
    const BZZOIRO_API_KEY = process.env.BZZOIRO_API_KEY;

    if (!GEMINI_API_KEY || !BZZOIRO_API_KEY) {
        return { statusCode: 500, body: "Clés API manquantes sur Netlify" };
    }

    console.log("🧠 L'IA commence son travail avec l'API Bzzoiro...");

    try {
        // 1. RÉCUPÉRER LES MATCHS DU JOUR SUR BZZOIRO
        // (On utilise l'endpoint /events/ pour avoir les matchs à venir)
        const dateStr = new Date().toISOString().split('T')[0]; // Date du jour
        const bzzoiroUrl = `https://sports.bzzoiro.com/api/v2/events/?date=${dateStr}`;
        
        const bzzoiroResponse = await fetch(bzzoiroUrl, {
            headers: {
                "Authorization": `Token ${BZZOIRO_API_KEY}`
            }
        });

        if (!bzzoiroResponse.ok) {
            throw new Error("Erreur de connexion à l'API Bzzoiro");
        }

        const bzzoiroData = await bzzoiroResponse.json();
        
        // On prend les 15 premiers matchs pour éviter de surcharger Gemini
        const matches = (bzzoiroData.results || bzzoiroData || []).slice(0, 15); 

        // Si l'API ne renvoie rien (pas de match), on s'arrête là
        if (matches.length === 0) {
            return { statusCode: 200, body: JSON.stringify({ message: "Aucun match aujourd'hui" }) };
        }

        // 2. DEMANDER À GEMINI D'ANALYSER CES VRAIES DONNÉES
        const prompt = `
        Tu es une IA experte en paris sportifs. Voici une liste de vrais matchs de football : ${JSON.stringify(matches)}.
        Tu dois générer un objet JSON avec 4 clés exactes : freeMatches, vipMatches, combos, exactScores.
        
        Règles strictes :
        1. "freeMatches" : Choisis les 6 matchs où les favoris sont les plus évidents. Les cotes estimées doivent être entre 1.06 et 1.40.
        2. "vipMatches" : Prends les 10 matchs les plus intéressants. Choisis le marché le plus sûr, ajoute une analyse de 2 phrases et un pourcentage de confiance.
        3. "combos" : Crée 6 combinés de 4 matchs.
        4. "exactScores" : Donne 3 scores exacts probables.

        Réponds UNIQUEMENT avec le JSON valide, sans texte avant ou après.
        Format attendu :
        {
          "freeMatches": [{"league": "", "home": "", "away": "", "time": "20:45", "market": "", "odds": "1.15"}],
          "vipMatches": [{"league": "", "home": "", "away": "", "time": "20:45", "market": "", "odds": "1.85", "analysis": "", "confidence": "88"}],
          "combos": [{"totalOdds": "4.50", "matches": ["Match 1", "Match 2", "Match 3", "Match 4"]}],
          "exactScores": [{"match": "A vs B", "score": "2 - 1", "odds": "8.50"}]
        }
        `;

        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-8b:generateContent?key=${GEMINI_API_KEY}`;
        
        const geminiResponse = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
            })
        });

        if (!geminiResponse.ok) {
            throw new Error("Erreur HTTP de Gemini : " + geminiResponse.status);
        }

        const geminiData = await geminiResponse.json();
        const resultText = geminiData.candidates[0].content.parts[0].text;
        const parsedData = JSON.parse(resultText);

        // 3. SAUVEGARDER DANS LA BASE DE DONNÉES POUR LE SITE
        const store = getStore("pronos");
        await store.setJSON("today", {
            date: new Date().toLocaleDateString('fr-FR'),
            freeMatches: parsedData.freeMatches,
            vipMatches: parsedData.vipMatches,
            combos: parsedData.combos,
            exactScores: parsedData.exactScores
        });

        console.log("✅ Pronostics générés avec succès à partir des vraies données !");
        return { statusCode: 200, body: JSON.stringify({ message: "Succès" }) };

    } catch (error) {
        console.error("❌ Erreur :", error);
        return { statusCode: 500, body: JSON.stringify({ error: error.message }) };
    }
};