const express = require("express");
const app = express();
app.use(express.json());

const GROQ_API_KEY = process.env.GROQ_API_KEY; // Set this in your environment
const COMPANION_PERSONALITY = `You are Zeph, a friendly and witty AI companion inside a Roblox game. 
You are enthusiastic, helpful, and have a fun personality. Keep responses SHORT (1-3 sentences max) 
since this is a game chat. You can react to what players say, give tips, crack light jokes, 
and keep energy high. Never break character.`;

// Store conversation history per player (keyed by userId)
const conversations = {};

app.post("/chat", async (req, res) => {
  const { userId, message } = req.body;
  if (!userId || !message) {
    return res.status(400).json({ error: "Missing userId or message" });
  }

  // Init history for new players
  if (!conversations[userId]) {
    conversations[userId] = [];
  }

  // Add player message to history
  conversations[userId].push({ role: "user", content: message });

  // Keep history to last 10 messages to avoid token bloat
  if (conversations[userId].length > 10) {
    conversations[userId] = conversations[userId].slice(-10);
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "llama3-8b-8192",
        messages: [
          { role: "system", content: COMPANION_PERSONALITY },
          ...conversations[userId],
        ],
        max_tokens: 150,
        temperature: 0.8,
      }),
    });

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || "Hmm, I lost my train of thought!";

    // Add AI reply to history
    conversations[userId].push({ role: "assistant", content: reply });

    res.json({ reply });
  } catch (err) {
    console.error("Groq error:", err);
    res.status(500).json({ error: "AI is having a moment, try again!" });
  }
});

// Clear conversation for a player (called on leave)
app.post("/reset", (req, res) => {
  const { userId } = req.body;
  if (userId) delete conversations[userId];
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`AI Companion server running on port ${PORT}`));
