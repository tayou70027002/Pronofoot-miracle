export const handler = async (event, context) => {
    console.log("⏰ [06:00] Réveil du robot. Lancement de la génération...");
    
    const baseUrl = process.env.URL || 'http://localhost:8888';
    try {
        const res = await fetch(`${baseUrl}/.netlify/functions/generate-ai`);
        const data = await res.json();
        console.log("✅ Génération automatique terminée :", data);
        return { statusCode: 200, body: "Cron OK" };
    } catch (error) {
        console.error("❌ Échec du Cron :", error);
        return { statusCode: 500, body: "Cron Error" };
    }
};