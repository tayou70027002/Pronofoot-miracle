import { getStore } from "@netlify/blobs";

export const handler = async (event, context) => {
    try {
        const store = getStore("pronos");
        const todayPronos = await store.get("today", { type: "json" });

        if (!todayPronos) {
            return {
                statusCode: 200,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ error: "La base de données est vide. Allez dans l'Admin et cliquez sur 'Forcer la régénération'." })
            };
        }

        return {
            statusCode: 200,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(todayPronos)
        };
    } catch (error) {
        return {
            statusCode: 500,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ error: "Erreur de lecture de la base : " + error.message })
        };
    }
};