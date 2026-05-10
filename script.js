document.addEventListener('DOMContentLoaded', () => {
    const videoElement = document.getElementById('inputVideo');
    const canvasElement = document.getElementById('outputCanvas');
    const canvasCtx = canvasElement.getContext('2d');
    const loadingOverlay = document.getElementById('loadingOverlay');
    const startBtn = document.getElementById('startBtn');
    const toggleBtn = document.getElementById('toggleMesh');
    const latencyDisplay = document.getElementById('latency-val');
    const fpsDisplay = document.getElementById('fps-val');
    const confBar = document.getElementById('conf-bar');
    const confVal = document.getElementById('conf-val');
    const attBar = document.getElementById('att-bar');
    const attVal = document.getElementById('att-val');
    const vertexVal = document.getElementById('vertex-count');
    const consoleLog = document.getElementById('consoleLog');
    const timeDisplay = document.getElementById('current-time');

    let faceMesh;
    let camera;
    let isProcessing = false;
    let showMesh = true;
    let lastFrameTime = Date.now();

    // UI: Update Clock
    setInterval(() => {
        const now = new Date();
        timeDisplay.innerText = now.toTimeString().split(' ')[0];
    }, 1000);

    function addLog(msg, type = 'system') {
        const div = document.createElement('div');
        div.className = `log-entry ${type}`;
        const time = new Date().toLocaleTimeString([], {hour12: false}).split(' ')[0];
        div.innerText = `[${time}] ${msg}`;
        consoleLog.appendChild(div);
        consoleLog.scrollTop = consoleLog.scrollHeight;
        if (consoleLog.children.length > 20) consoleLog.removeChild(consoleLog.children[0]);
    }

    // Step 1: Initialize FaceMesh
    async function initFaceMesh() {
        addLog('Loading TensorFlow/MediaPipe architecture...');
        faceMesh = new FaceMesh({locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
        }});

        faceMesh.setOptions({
            maxNumFaces: 1,
            refineLandmarks: true,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.7
        });

        faceMesh.onResults(onResults);
        addLog('Neural networks initialized. Awaiting camera permission.');
    }

    // Step 2: Result Handler
    function onResults(results) {
        const now = Date.now();
        const delta = now - lastFrameTime;
        lastFrameTime = now;
        const fps = Math.round(1000 / delta);

        loadingOverlay.style.opacity = 0;
        setTimeout(() => loadingOverlay.style.display = 'none', 500);

        // Update stats
        fpsDisplay.innerText = `${fps} FPS`;
        latencyDisplay.innerText = `${delta} ms`;

        // Draw background video frame
        canvasCtx.save();
        canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
        canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height);

        if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
            const landmarks = results.multiFaceLandmarks[0];
            
            // Calculate mock "Attention Quotient" based on face tilt (simplified for visual)
            const nose = landmarks[1];
            const leftEye = landmarks[33];
            const rightEye = landmarks[263];
            const attentiveness = Math.min(100, Math.max(0, 100 - Math.abs(leftEye.y - rightEye.y)*500));
            
            confVal.innerText = "98.4%";
            confBar.style.width = "98.4%";
            attVal.innerText = `${attentiveness.toFixed(1)}%`;
            attBar.style.width = `${attentiveness}%`;
            vertexVal.innerText = landmarks.length;

            if(Math.random() > 0.95) addLog(`Target acquired. Depth-Z: ${nose.z.toFixed(4)}`, 'data');

            if (showMesh) {
                drawConnectors(canvasCtx, landmarks, FACEMESH_TESSELATION, {color: 'rgba(0, 255, 242, 0.2)', lineWidth: 0.5});
                drawConnectors(canvasCtx, landmarks, FACEMESH_RIGHT_EYE, {color: '#FF3030', lineWidth: 1});
                drawConnectors(canvasCtx, landmarks, FACEMESH_LEFT_EYE, {color: '#30FF30', lineWidth: 1});
                drawConnectors(canvasCtx, landmarks, FACEMESH_FACE_OVAL, {color: '#E0E0E0', lineWidth: 1});
                
                // Draw special cyber-grid dots on key points
                canvasCtx.fillStyle = '#00fff2';
                for(let i=0; i<landmarks.length; i+=20) {
                    const pt = landmarks[i];
                    canvasCtx.beginPath();
                    canvasCtx.arc(pt.x * canvasElement.width, pt.y * canvasElement.height, 2, 0, 2*Math.PI);
                    canvasCtx.fill();
                }
            }
        } else {
            confVal.innerText = "0%";
            confBar.style.width = "0%";
            vertexVal.innerText = "0";
            if(Math.random() > 0.98) addLog('Scanning for neural vector signature...', 'warn');
        }
        canvasCtx.restore();
    }

    // Resize handling
    function resizeCanvas() {
        const rect = canvasElement.parentElement.getBoundingClientRect();
        canvasElement.width = rect.width;
        canvasElement.height = rect.height;
    }

    window.addEventListener('resize', resizeCanvas);

    // Interaction
    startBtn.addEventListener('click', async () => {
        startBtn.disabled = true;
        startBtn.innerText = 'ESTABLISHING LINK...';
        
        loadingOverlay.style.display = 'flex';
        loadingOverlay.style.opacity = 1;
        
        resizeCanvas();
        
        try {
            await initFaceMesh();

            camera = new Camera(videoElement, {
                onFrame: async () => {
                    await faceMesh.send({image: videoElement});
                },
                width: 1280,
                height: 720
            });

            addLog('Starting media feed camera channel...', 'system');
            await camera.start();
            
            startBtn.innerText = 'LINK ESTABLISHED';
            toggleBtn.disabled = false;
            addLog('Uplink completed successfully.', 'system');
        } catch (err) {
            addLog('ERR: Camera interface failure.', 'warn');
            console.error(err);
            startBtn.disabled = false;
            startBtn.innerText = 'RETRY LINK';
        }
    });

    toggleBtn.addEventListener('click', () => {
        showMesh = !showMesh;
        addLog(showMesh ? 'HUD overlay: ENABLED' : 'HUD overlay: DISABLED', 'system');
    });
});
