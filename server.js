import "dotenv/config";
import express from "express";
import cors from "cors";
import { AccessToken } from "livekit-server-sdk";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TRANSCRIPTS_DIR = path.join(__dirname, "transcripts");
fs.mkdirSync(TRANSCRIPTS_DIR, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;
const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY;
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET;

if (!LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    console.error("Missing LIVEKIT_API_KEY or LIVEKIT_API_SECRET in .env");
    process.exit(1);
}

app.post("/token", async (req, res) => {
    const { roomName, participantName } = req.body;

    if (!roomName || !participantName) {
        return res.status(400).json({ error: "roomName and participantName are required" });
    }

    try {
        const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
            identity: participantName,
            ttl: "6h",
        });

        at.addGrant({
            roomJoin: true,
            room: roomName,
            canPublish: true,
            canSubscribe: true,
            canPublishData: true,
        });

        const token = await at.toJwt();
        res.json({ token });
    } catch (err) {
        console.error("Token generation error:", err);
        res.status(500).json({ error: "Failed to generate token" });
    }
});

app.post("/transcript", (req, res) => {
    const { roomName, line } = req.body;

    if (!roomName || !line) {
        return res.status(400).json({ error: "roomName and line are required" });
    }

    // Sanitise room name so it's safe as a filename
    const safeName = roomName.replace(/[^a-z0-9_-]/gi, "_");
    const filePath = path.join(TRANSCRIPTS_DIR, `${safeName}.txt`);

    try {
        fs.appendFileSync(filePath, line + "\n", "utf8");
        res.json({ ok: true });
    } catch (err) {
        console.error("Failed to write transcript:", err);
        res.status(500).json({ error: "Failed to write transcript" });
    }
});

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.listen(PORT, "0.0.0.0", () => {
    console.log(`✅  Token server running on http://localhost:${PORT}`);
});