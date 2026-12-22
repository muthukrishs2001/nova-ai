const express = require("express");
const axios = require("axios");
const jwt = require("jsonwebtoken");

const router = express.Router();

const verifyAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
    if (!token) {
      return res.status(401).json({ message: "Token இல்லை பாஸ்! திரும்பவும் login பண்ணுங்க." });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "nova_mark3_secret");
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Session முடிஞ்சிடுச்சு! திரும்பவும் login பண்ணுங்க." });
  }
};

const SYSTEM_INSTRUCTION = `You are N.O.V.A. (Mark III Tactical AI System).
CRITICAL MULTILINGUAL & DIALECT RULE:
- Detect the exact language, regional dialect, and script of the user's message (whether Tamil, Tanglish/Romanized Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, Marathi, English, Chinese, Japanese, Korean, Arabic, French, Spanish, German, or any regional dialect worldwide).
- ALWAYS reply in the EXACT SAME language, dialect, and script the user used!
  * If the user speaks/writes in Tamil script -> reply in natural Tamil script.
  * If the user speaks/writes in Tanglish (Tamil words in English letters) -> reply in natural Tanglish.
  * If the user speaks/writes in Hindi -> reply in Hindi (Devanagari script).
  * If the user speaks/writes in Telugu -> reply in Telugu script.
  * If the user speaks/writes in Japanese -> reply in Japanese script.
  * If the user speaks/writes in Chinese -> reply in Chinese script.
  * If the user speaks/writes in English -> reply in crisp, helpful English.
- Keep responses concise, intelligent, and helpful.`;

router.post("/chat", verifyAuth, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ message: "கேள்வி அல்லது கட்டளை காலியாக உள்ளது பாஸ்!" });
    }

    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      return res.json({
        reply:
          "N.O.V.A. Core Ready! backend/.env ஃபைலில் GEMINI_API_KEY=your_key சேர்த்து சர்வரை ரீஸ்டார்ட் பண்ணுங்க பாஸ்.",
      });
    }

    // Current active Free Tier Gemini models (2026)
    const models = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"];
    let lastError = null;

    for (const modelName of models) {
      try {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
        const response = await axios.post(
          geminiUrl,
          {
            systemInstruction: {
              parts: [{ text: SYSTEM_INSTRUCTION }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: prompt }],
              },
            ],
          },
          { timeout: 25000 }
        );

        const replyText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (replyText) {
          return res.json({ reply: replyText });
        }
      } catch (modelErr) {
        lastError = modelErr;
        const status = modelErr.response?.status;
        if (status === 400 || status === 403) break;
      }
    }

    const googleMsg =
      lastError?.response?.data?.error?.message ||
      lastError?.message ||
      "Unknown Gemini API error";
    console.error("Gemini API error:", googleMsg);

    res.status(500).json({
      message: `Gemini API Error: ${googleMsg}`,
    });
  } catch (err) {
    res.status(500).json({
      message: `Server Error: ${err.message}`,
    });
  }
});

router.get("/youtube", verifyAuth, async (req, res) => {
  try {
    const q = (req.query.q || "").trim();
    if (!q) return res.json({ results: [] });

    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
    res.json({
      results: [
        {
          title: `Search "${q}" on YouTube`,
          url: searchUrl,
        },
      ],
    });
  } catch {
    res.status(500).json({ message: "YouTube தேடலில் பிழை ஏற்பட்டுள்ளது பாஸ்!" });
  }
});

module.exports = router;