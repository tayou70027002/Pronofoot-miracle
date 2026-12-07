import { getStore } from "@netlify/blobs";

export const handler = async (event, context) => {
    const store = getStore("pronos");
    let todayPronos = await store.get("today", { type: "json" });

    if (!todayPronos) {
        console.log("⚠️ Aucun pronostic trouvé. Génération d'urgence en cours...");
        const baseUrl = process.env.URL || 'http://localhost:8888';
        await fetch(`${baseUrl}/.netlify/functions/generate-ai`);
        
        await new Promise(r => setTimeout(r, 5000)); 
        todayPronos = await store.get("today", { type: "json" });
    }

    return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(todayPronos || { error: "Génération en cours, veuillez rafraîchir." })
    };
};