import { getStore } from "@netlify/blobs";

export const handler = async (event, context) => {
    const BZZOIRO_API_KEY = process.env.BZZOIRO_API_KEY;

    if (!BZZOIRO_API_KEY) {
        return { statusCode: 500, body: JSON.stringify({ error: "La clé BZZOIRO_API_KEY est introuvable sur Netlify" }) };
    }

    console.log("🔗 Connexion à Bzzoiro...");

    try {
        const dateStr = new Date().toISOString().split('T')[0]; 
        // L'adresse exacte de l'API Bzzoiro pour les événements
        const bzzoiroUrl = `https://sports.bzzoiro.com/api/v2/events/?date=${dateStr}`;
        
        const response = await fetch(bzzoiroUrl, {
            headers: {
                "Authorization": `Token ${BZZOIRO_API_KEY}`
            }
        });

        // Si Bzzoiro refuse la connexion
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Bzzoiro a refusé la connexion (Code: ${response.status}). Détails: ${errorText}`);
        }

        const data = await response.json();
        const allEvents = data.results || data || []; 

        console.log(`✅ ${allEvents.length} matchs trouvés sur Bzzoiro.`);

        const freeMatches = [];
        const vipMatches = [];

        // On boucle sur les matchs
        allEvents.slice(0, 15).forEach((ev, index) => {
            // On essaie plusieurs façons de lire le nom des équipes selon comment Bzzoiro renvoie les données
            const homeTeam = ev.home_team?.name || ev.home_team || ev.teams?.home?.name || "Équipe Domicile";
            const awayTeam = ev.away_team?.name || ev.away_team || ev.teams?.away?.name || "Équipe Extérieur";
            const league = ev.league?.name || ev.league || ev.competition?.name || "Compétition Inconnue";

            const matchObj = {
                league: league,
                home: homeTeam,
                away: awayTeam,
                time: "20:45",
                market: "Marché à définir",
                odds: "1.50",
                analysis: "Analyse en attente.",
                confidence: "80"
            };

            if (index < 6) {
                freeMatches.push(matchObj);
            } else {
                vipMatches.push(matchObj);
            }
        });

        // Si Bzzoiro ne nous a pas donné de matchs pour aujourd'hui
        if (freeMatches.length === 0) {
             freeMatches.push({
                league: "Bzzoiro", home: "Aucun match trouvé", away: "Aujourd'hui", time: "00:00",
                market: "L'API ne renvoie rien", odds: "1.00", analysis: "Il n'y a peut-être pas de match aujourd'hui ou la date est mal formatée.", confidence: "0"
             });
        }

        const store = getStore("pronos");
        await store.setJSON("today", {
            date: new Date().toLocaleDateString('fr-FR'),
            freeMatches: freeMatches,
            vipMatches: vipMatches,
            combos: [],
            exactScores: []
        });

        console.log("💾 Données sauvegardées !");
        return { statusCode: 200, body: JSON.stringify({ message: "Succès" }) };

    } catch (error) {
        console.error("❌ Erreur attrapée :", error.message);
        // On sauvegarde l'erreur pour l'afficher sur le site
        const store = getStore("pronos");
        await store.setJSON("today", {
            date: "Erreur",
            freeMatches: [{ league: "Erreur API", home: error.message.substring(0, 30), away: "Vérifiez la clé", time: "00:00", market: "Erreur", odds: "0", analysis: error.message, confidence: "0" }],
            vipMatches: [], combos: [], exactScores: []
        });

        return { statusCode: 500, body: JSON.stringify({ error: error.message }) };
    }
};