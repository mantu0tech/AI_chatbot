require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const dialogflow = require("@google-cloud/dialogflow");
const { v4: uuidv4 } = require("uuid");
const Groq = require("groq-sdk");

const app = express();
app.use(cors());
app.use(express.json());

// 👉 Serve ALL frontend files
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Load Dialogflow credentials
const CREDENTIALS = JSON.parse(fs.readFileSync("chatbot-api.json"));
const PROJECT_ID = CREDENTIALS.project_id;

const sessionClient = new dialogflow.SessionsClient({
  credentials: CREDENTIALS,
});

// 👉 Groq Client
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// Chat endpoint
app.post("/chat", async (req, res) => {
  try {
    const userMessage = req.body.message;

    const sessionId = uuidv4();
    const sessionPath = sessionClient.projectAgentSessionPath(
      PROJECT_ID,
      sessionId
    );

    const request = {
      session: sessionPath,
      queryInput: {
        text: {
          text: userMessage,
          languageCode: "en-US",
        },
      },
    };

    const responses = await sessionClient.detectIntent(request);
    const result = responses[0].queryResult;

    const intentName = result.intent?.displayName;

    // 👉 If Dialogflow doesn't understand → Groq AI
    if (intentName === "Default Fallback Intent") {
      const completion = await groq.chat.completions.create({
        model: "openai/gpt-oss-120b",
        messages: [
          { role: "system", content: "You are a helpful assistant." },
          { role: "user", content: userMessage },
        ],
      });

      return res.json({
        reply: completion.choices[0].message.content,
      });
    }

    // 👉 Otherwise → Dialogflow reply
    res.json({ reply: result.fulfillmentText });

  } catch (error) {
    console.error("Chat Error:", error);
    res.status(500).json({ reply: "Something went wrong" });
  }
});

app.listen(3000, () => {
  console.log("Server running at http://localhost:3000");
});
