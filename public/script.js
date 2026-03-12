let videoPollInterval; 

// Modal Logic
function toggleModal() {
    document.getElementById('info-modal').classList.toggle('hidden');
}

// 🟢 NEW: Free Tools Modal Logic
function toggleFreeToolsModal() {
    document.getElementById('free-tools-modal').classList.toggle('hidden');
}

// 🟢 NEW: Dynamic Avatar Selection Logic
function updateAvatarOptions() {
    const provider = document.getElementById('provider-select').value;
    const avatarSelect = document.getElementById('avatar-select');
    avatarSelect.innerHTML = ''; // Clear previous options

    let options = [];

    if (provider === 'heygen') {
        options = [
            { name: 'HeyGen Male (Eric Professional)', value: 'Eric_public_pro1_20230608' },
            { name: 'HeyGen Female (Daisy Casual)', value: 'Daisy-skirt-20230818' }
        ];
    } else if (provider === 'did') {
        options = [
            { name: 'D-ID Male Presenter', value: 's3://d-id-images-prod/matt/image.png' },
            { name: 'D-ID Female Presenter', value: 's3://d-id-images-prod/jane/image.png' }
        ];
    }

    // Inject the new options into the HTML dropdown
    options.forEach(opt => {
        const el = document.createElement('option');
        el.value = opt.value;
        el.innerText = opt.name;
        avatarSelect.appendChild(el);
    });
}

// 🟢 NEW: Initialize avatar options as soon as the page loads
document.addEventListener('DOMContentLoaded', updateAvatarOptions);

// Sidebar State Updater
function updateSidebar(stepId, status) {
    const el = document.getElementById(stepId);
    el.className = 'step'; 
    if (status) el.classList.add(status); // 'active' or 'completed'
}

// Reset entire sidebar
function resetSidebar() {
    updateSidebar('step-link', '');
    updateSidebar('step-script', '');
    updateSidebar('step-audio', '');
    updateSidebar('step-video', '');
}

// Start the Pipeline (Stages 1 & 2)
async function startPipeline() {
    const url = document.getElementById('url-input').value;
    if(!url) return alert("Please enter a URL");

    resetSidebar();
    document.body.classList.add('loading');
    document.getElementById('results-section').classList.remove('hidden');
    
    try {
        updateSidebar('step-link', 'active');
        
        // Visual transition for UX
        setTimeout(() => {
            updateSidebar('step-link', 'completed');
            updateSidebar('step-script', 'active');
        }, 2000); 

        const scriptRes = await fetch('/api/generate-script', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });
        const scriptData = await scriptRes.json();
        
        document.getElementById('script-output').value = scriptData.script || "Error drafting script.";
        updateSidebar('step-script', 'completed');

        updateSidebar('step-audio', 'active');
        const audioRes = await fetch('/api/generate-audio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ script: scriptData.script })
        });
        const audioData = await audioRes.json();
        
        const base64Audio = audioData.audio_url || audioData.audioUrl || audioData.audio || audioData.data || audioData.base64;

        if(base64Audio) {
            if (base64Audio.startsWith('http') || base64Audio.startsWith('data:')) {
                document.getElementById('audio-output').src = base64Audio;
            } else {
                document.getElementById('audio-output').src = `data:audio/mp3;base64,${base64Audio}`;
            }
        }
        
        updateSidebar('step-audio', 'completed');
        updateSidebar('step-video', 'active'); 

    } catch (err) {
        alert("Pipeline Error: " + err.message);
    } finally {
        document.body.classList.remove('loading');
    }
}

// Regenerate audio if the user edits the script
async function regenerateAudio() {
    const editedScript = document.getElementById('script-output').value;
    if(!editedScript) return alert("Script is empty.");

    document.body.classList.add('loading');
    updateSidebar('step-audio', 'active');
    updateSidebar('step-video', ''); 

    try {
        const audioRes = await fetch('/api/generate-audio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ script: editedScript })
        });
        const audioData = await audioRes.json();
        
        const base64Audio = audioData.audio_url || audioData.audioUrl || audioData.audio || audioData.data || audioData.base64;

        if(base64Audio) {
            if (base64Audio.startsWith('http') || base64Audio.startsWith('data:')) {
                document.getElementById('audio-output').src = base64Audio;
            } else {
                document.getElementById('audio-output').src = `data:audio/mp3;base64,${base64Audio}`;
            }
        }
        
        updateSidebar('step-audio', 'completed');
        updateSidebar('step-video', 'active'); 
    } catch (err) {
        alert("Audio Error: " + err.message);
    } finally {
        document.body.classList.remove('loading');
    }
}

// Stage 3: The BYOK Video Generator (With Polling, Status Bar, and Avatar Selection)
async function generateVideo() {
    const provider = document.getElementById('provider-select').value;
    const apiKey = document.getElementById('api-key-input').value;
    const audioData = document.getElementById('audio-output').src;
    
    // 🟢 NEW: Grab the selected Avatar ID
    const avatarModel = document.getElementById('avatar-select').value; 
    
    const btn = document.getElementById('render-video-btn');

    if (!audioData || audioData === "" || audioData.includes('audio-output')) {
        return alert("Please generate audio first!");
    }

    if (!confirm(`Confirm: This will use credits on ${provider.toUpperCase()}. Continue?`)) return;

    btn.disabled = true;
    updateSidebar('step-video', 'active');
    
    let seconds = 0;
    const timer = setInterval(() => {
        seconds++;
        btn.innerText = `🎬 Rendering Avatar... (${seconds}s)`;
    }, 1000);

    try {
        const response = await fetch('/api/generate-video', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // 🟢 NEW: Add avatarModel to the payload sent to the server
            body: JSON.stringify({ provider, apiKey, audioData, avatarModel }) 
        });
        const startData = await response.json();

        if (response.status !== 200) throw new Error(startData.error);

        videoPollInterval = setInterval(async () => {
            try {
                const statusRes = await fetch(`/api/video-status/${startData.jobId}?provider=${provider}&apiKey=${apiKey}`);
                const statusData = await statusRes.json();
                
                if (statusData.videoUrl) {
                    clearInterval(timer);
                    clearInterval(videoPollInterval);
                    
                    document.getElementById('video-output-wrapper').classList.remove('hidden');
                    document.getElementById('video-output').src = statusData.videoUrl;
                    
                    updateSidebar('step-video', 'completed');
                    btn.disabled = false;
                    btn.innerText = "Render Avatar Video";
                } else if (statusData.status === "failed") {
                    throw new Error("API Provider failed to render.");
                }
            } catch (pollErr) {
                console.log("Waiting for video...");
            }
        }, 10000); 

    } catch (err) {
        clearInterval(timer);
        clearInterval(videoPollInterval);
        btn.disabled = false;
        btn.innerText = "Render Avatar Video";
        alert("Rendering Error: " + err.message);
    }
}

// Dynamic Demo Data Loader
function loadDemoData(demoType) {
    resetSidebar();
    document.getElementById('results-section').classList.remove('hidden');
    
    const demoAssets = {
        'youtube': {
            url: "https://www.youtube.com/watch?v=S131Lt08si0",
            script: "AI video generators are insane! They create full videos with scripts, voiceovers, footage, and subtitles, cutting production time by 90%. Right now is the best time to jump in. I've found only three AI video generators worth discussing: InVideo AI, Pictory AI, and Fliki AI. To find the best, I'm making the same video on all three: How Paris became the most popular tourist destination. InVideo AI lets you just type what you want. Create an 8-minute YouTube video in English explaining how Paris became the most popular tourist destination in the world. You can even add specific instructions like, Include a joke, Use a young British male accent, and Start with a drone shot of the Eiffel Tower. It's ridiculously powerful. Then you choose your audience, look and feel, and platform. Boom, your video is being created. Pictory AI works differently, turning your script into a full video with clips, voiceover, and subtitles automatically. Fliki AI is a mix of both. You can use a prompt like InVideo AI, or a script like Pictory AI, plus blogs, tweets, and more. These tools are changing video creation forever. Get ahead of the game",
            audio: "/demos/yt_audio.mp3",
            video: "/demos/yt_video.mp4"
        },
        'instagram': {
            url: "https://www.instagram.com/reel/DVqxYHfk9SB/",
            script: "सुंदर पिचाई की सैलरी अब 6300 करोड़ इसको सैलरी नहीं फंड घोषित कर दो नहीं नहीं सुंदर बैंक घोषित कर दो गूगल इट साल का 6000 करोड़ मतलब महीने का 500 करोड़ यार ये बन्दा हर रोज 16 करोड़ कमा रहा है और मैं अभी भी 2BHK का सोच रहा हूं कब जाएगी मेरी यह मिडिल क्लास थिंकिंग हम उसे एडमिरे करते हैं पर मुझे लगता है उसके पैरंट खुश नहीं हैं काश और मेहनत करता सरकारी नौकरी में होता गूगल की एच आर क्या कर रही है पिचई सर के साथ वन आन वन करो पूछा क्यों नहीं रखी अपनी सैलरी कॉन्फिडेंशियल और मैं बोलूंगा जब आप टॉप पर होते हो आप कौवे की तरह हो आपको बस उड़ाना है क्या-क्या करना है और नीचे के लोगों पर डैश करनी है",
            audio: "/demos/ig_audio.mp3",
            video: "/demos/ig_video.mp4"
        },
        'wikipedia': {
            url: "https://en.wikipedia.org/wiki/Artificial_intelligence",
            script: "Artificial intelligence. Machines mastering human-like intelligence. Learning, reasoning, solving problems, making decisions. AI does it all. Think advanced search, your favorite recommendations, virtual assistants, even self-driving cars. AI creates art, writes text, and dominates strategy games. We're in an incredible AI boom. Major companies are now chasing Artificial General Intelligence. AI that can conquer any cognitive task as well as a human. The future is here, powered by AI",
            audio: "/demos/wiki_audio.mp3",
            video: "/demos/wiki_video.mp4"
        },
        'old-project': {
            url: "https://www.youtube.com/watch?v=fRhiPn85nBQ",
            script: "Hello! I'm Surya Prakash Dvivedi, and I'm revolutionizing AI training! Deep learning needs massive data, but labeling is slow and expensive. My project, Policy Gradient Active Learning, changes that. I built an AI that teaches itself to pick only the most valuable images for training! Using reinforcement learning, it intelligently selects data, drastically cutting down labeling effort. The results? My RL agent hit 90% accuracy with just 60 samples – traditional methods needed 70! It learned to pinpoint the most challenging images, clustering around decision boundaries. This isn't just theory; it's a breakthrough making AI development vastly more efficient. Get ready for smarter, faster AI!",
            audio: "/demos/presentation_audio.mp3",
            video: "/demos/presentation_video.mp4"
        }
    };

    const data = demoAssets[demoType];
    document.getElementById('url-input').value = data.url;
    
    updateSidebar('step-link', 'active');
    
    setTimeout(() => {
        updateSidebar('step-link', 'completed');
        updateSidebar('step-script', 'active');
    }, 800);

    setTimeout(() => {
        document.getElementById('script-output').value = data.script;
        updateSidebar('step-script', 'completed');
        updateSidebar('step-audio', 'active');
    }, 1800);
    
    setTimeout(() => {
        document.getElementById('audio-output').src = data.audio; 
        updateSidebar('step-audio', 'completed');
        updateSidebar('step-video', 'active');
    }, 2800);

    setTimeout(() => {
        document.getElementById('video-output-wrapper').classList.remove('hidden');
        document.getElementById('video-output').src = data.video;
        updateSidebar('step-video', 'completed');
    }, 4000);
}