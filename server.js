const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const app = express();

const PORT = Number(process.env.PORT || 3001);
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || 'https://video.spdwivedi.me';
const N8N_BASE = process.env.N8N_BASE || 'https://n8n.spdwivedi.me/webhook';
const HEYGEN_API_KEY = process.env.HEYGEN_API_KEY || 'YOUR_ACTUAL_HEYGEN_KEY_HERE';
const DID_API_KEY = process.env.DID_API_KEY || 'YOUR_ACTUAL_DID_KEY_HERE';

// Increase limit to handle high-quality audio Base64 strings
app.use(express.json({ limit: '50mb' }));
app.use(express.static('public')); 

// --- STAGES 1 & 2: Scripting and Audio ---
app.post('/api/generate-script', async (req, res) => {
    try {
        const response = await axios.post(`${N8N_BASE}/generate-script`, { url: req.body.url });
        res.json(response.data);
    } catch (e) { res.status(500).json({ error: "Stage 1 Failed" }); }
});

app.post('/api/generate-audio', async (req, res) => {
    try {
        const response = await axios.post(`${N8N_BASE}/generate-audio`, { script: req.body.script });
        res.json(response.data);
    } catch (e) { res.status(500).json({ error: "Stage 2 Failed" }); }
});

// --- STAGE 3: Video Job Starter (Audio-to-Video) ---
app.post('/api/generate-video', async (req, res) => {
    let { provider, apiKey, audioData, avatarModel } = req.body;

    // MASTER KEY FALLBACK
    const finalKey = apiKey || (provider === 'heygen' ? HEYGEN_API_KEY : DID_API_KEY);

    if (!finalKey || finalKey.includes("YOUR_ACTUAL")) {
        console.log(`User attempted to use ${provider} without a key. Triggering 402 error.`);
        return res.status(402).json({ error: "Insufficient Credits on Server Key" });
    }

    try {
        console.log(`Processing video with ${provider} key for avatar: ${avatarModel}...`);
        let publicAudioUrl = "";

        if (audioData.includes('/demos/')) {
            publicAudioUrl = audioData.startsWith('http') ? audioData : `${PUBLIC_BASE_URL}${audioData}`;
            console.log(`Using existing demo audio: ${publicAudioUrl}`);
        } else {
            const base64String = audioData.replace(/^data:audio\/\w+;base64,/, "");
            const fileName = `job_audio_${Date.now()}.mp3`;
            const filePath = path.join(__dirname, 'public', 'demos', fileName);
            fs.writeFileSync(filePath, base64String, { encoding: 'base64' });
            publicAudioUrl = `${PUBLIC_BASE_URL}/demos/${fileName}`;
            console.log(`Hosted new audio at: ${publicAudioUrl}`);
        }

        // 🟢 LIVE: Hitting n8n to start the video generation!
        const n8nRes = await axios.post(`${N8N_BASE}/generate-video`, { 
            apiKey: finalKey, 
            provider, 
            audioUrl: publicAudioUrl,
            avatarModel: avatarModel 
        });
        
        return res.json({ jobId: n8nRes.data.id, status: "processing" });

    } catch (e) {
        console.error("Video Pipeline Error:", e.message);
        res.status(500).json({ error: "Video Pipeline Failed" });
    }
});

// --- STAGE 4: Video Status Polling Checker ---
app.get('/api/video-status/:id', async (req, res) => {
    const jobId = req.params.id;
    const { provider, apiKey } = req.query;

    try {
        // 🟢 LIVE: Asking n8n if HeyGen is finished rendering
        const n8nCheck = await axios.get(`${N8N_BASE}/video-status`, {
            params: { id: jobId, provider: provider, apiKey: apiKey }
        });
        
        res.json(n8nCheck.data); 
    } catch (e) {
        res.json({ status: "processing" });
    }
});

app.listen(PORT, () => console.log(`AI Pipeline Live on Port ${PORT}`));