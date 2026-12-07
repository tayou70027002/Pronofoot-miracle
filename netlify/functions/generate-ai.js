import { getStore } from "@netlify/blobs";

export const handler = async (event, context) => {
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

    if (!GEMINI_API_KEY) return { statusCode: 500, body: "Clé Gemini manquante sur Netlify" };

    console.log("🧠 L'IA commence son travail...");

    try {
        const matches = [
            { id: 1, league: "Premier League", home: "Man City", away: "Brighton" },
            { id: 2, league: "La Liga", home: "Real Madrid", away: "Getafe" },
            { id: 3, league: "Ligue 1", home: "PSG", away: "Nantes" },
            { id: 4, league: "Serie A", home: "Inter Milan", away: "Cagliari" },
            { id: 5, league: "Bundesliga", home: "Bayern", away: "Mainz" },
            { id: 6, league: "Eredivisie", home: "Ajax", away: "Volendam" },
            { id: 7, league: "Champions League", home: "Arsenal", away: "Chelsea" },
            { id: 8, league: "Liga", home: "Barcelone", away: "Atletico" },
            { id: 9, league: "Serie A", home: "Juventus", away: "Milan" },
            { id: 10, league: "Bundesliga", home: "Dortmund", away: "Leipzig" }
        ];

        const prompt = `
        Tu es une IA experte en paris sportifs. Voici une liste de matchs : ${JSON.stringify(matches)}.
        Tu dois générer un objet JSON avec 4 clés exactes : freeMatches, vipMatches, combos, exactScores.
        
        Règles strictes :
        1. "freeMatches" : 6 matchs maximum. Choisis le marché le plus sûr. Les cotes doivent être STRICTEMENT entre 1.06 et 1.40.
        2. "vipMatches" : 10 analyses détaillées. Marché le plus sûr, ajoute une analyse de 2 phrases et un pourcentage de confiance (entre 80 et 95). Cotes libres.
        3. "combos" : 6 combinés de 4 matchs. Donne la cote totale.
        4. "exactScores" : 3 scores exacts avec leurs cotes.

        Réponds UNIQUEMENT avec le JSON valide, sans texte avant ou après.
        Format attendu :
        {
          "freeMatches": [{"league": "", "home": "", "away": "", "time": "20:45", "market": "", "odds": "1.15"}],
          "vipMatches": [{"league": "", "home": "", "away": "", "time": "20:45", "market": "", "odds": "1.85", "analysis": "", "confidence": "88"}],
          "combos": [{"totalOdds": "4.50", "matches": ["Match 1", "Match 2", "Match 3", "Match 4"]}],
          "exactScores": [{"match": "A vs B", "score": "2 - 1", "odds": "8.50"}]
        }
        `;

        // Utilisation du modèle "gemini-1.5-flash-8b" qui est très rapide
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-8b:generateContent?key=${GEMINI_API_KEY}`;
        
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
            })
        });

        if (!response.ok) {
            throw new Error("Erreur HTTP de Gemini : " + response.status);
        }

        const data = await response.json();
        const resultText = data.candidates[0].content.parts[0].text;
        
        const store = getStore("pronos");
        await store.setJSON("today", {
            date: new Date().toLocaleDateString('fr-FR'),
            freeMatches: JSON.parse(resultText).freeMatches,
            vipMatches: JSON.parse(resultText).vipMatches,
            combos: JSON.parse(resultText).combos,
            exactScores: JSON.parse(resultText).exactScores
        });

        console.log("✅ Données générées et sauvegardées.");
        return { statusCode: 200, body: JSON.stringify({ message: "Succès" }) };

    } catch (error) {
        console.error("❌ Erreur IA:", error);
        return { statusCode: 500, body: JSON.stringify({ error: error.message }) };
    }
};