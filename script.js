document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const dropContent = document.getElementById('drop-content');
    const previewContainer = document.getElementById('preview-container');
    const imagePreview = document.getElementById('image-preview');
    const removeBtn = document.getElementById('remove-btn');
    const generateBtn = document.getElementById('generate-btn');
    
    const uploadSection = document.getElementById('upload-section');
    const processingSection = document.getElementById('processing-section');
    const resultsSection = document.getElementById('results-section');
    const progress = document.getElementById('progress');
    const resultsGrid = document.getElementById('results-grid');
    const startOverBtn = document.getElementById('start-over-btn');
    const loadingDesc = document.getElementById('loading-desc');
    
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxClose = document.getElementById('lightbox-close');
    const lightboxDownload = document.getElementById('lightbox-download');

    // Settings API
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeSettings = document.getElementById('close-settings');
    const saveSettings = document.getElementById('save-settings');
    const apiKeyInput = document.getElementById('api-key');
    const apiWarning = document.getElementById('api-warning');

    let currentFile = null;
    let originalImageDimensions = { width: 0, height: 0 };
    let generatedImagesData = [];
    
    // --- API Configuration ---
    
    function getApiKey() {
        return localStorage.getItem('hf_api_key');
    }

    function checkApiKey() {
        const key = getApiKey();
        if (!key) {
            apiWarning.classList.remove('hidden');
        } else {
            apiWarning.classList.add('hidden');
            apiKeyInput.value = key;
        }
    }

    checkApiKey();

    settingsBtn.addEventListener('click', () => {
        settingsModal.classList.remove('hidden');
    });

    closeSettings.addEventListener('click', () => {
        settingsModal.classList.add('hidden');
    });

    saveSettings.addEventListener('click', () => {
        const key = apiKeyInput.value.trim();
        if (key) {
            localStorage.setItem('hf_api_key', key);
            checkApiKey();
            settingsModal.classList.add('hidden');
        } else {
            localStorage.removeItem('hf_api_key');
            checkApiKey();
            settingsModal.classList.add('hidden');
        }
    });

    // --- Upload Logic ---
    
    dropZone.addEventListener('click', (e) => {
        if (e.target !== removeBtn && !removeBtn.contains(e.target)) {
            fileInput.click();
        }
    });

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
    });

    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    });

    fileInput.addEventListener('change', function() {
        handleFiles(this.files);
    });

    function handleFiles(files) {
        if (files.length === 0) return;
        const file = files[0];
        
        if (!file.type.match('image.*')) {
            alert('Please upload an image file.');
            return;
        }

        currentFile = file;
        const reader = new FileReader();
        
        reader.onload = (e) => {
            imagePreview.src = e.target.result;
            
            const img = new Image();
            img.onload = function() {
                originalImageDimensions.width = this.width;
                originalImageDimensions.height = this.height;
            };
            img.src = e.target.result;

            dropContent.classList.add('hidden');
            previewContainer.classList.remove('hidden');
            
            generateBtn.disabled = false;
            generateBtn.classList.remove('disabled');
        };
        
        reader.readAsDataURL(file);
    }

    removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        resetUpload();
    });

    function resetUpload() {
        currentFile = null;
        fileInput.value = '';
        imagePreview.src = '';
        
        dropContent.classList.remove('hidden');
        previewContainer.classList.add('hidden');
        
        generateBtn.disabled = true;
        generateBtn.classList.add('disabled');
    }

    // --- Generation & API Logic ---

    const readFileAsArrayBuffer = (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
            reader.readAsArrayBuffer(file);
        });
    };

    async function generateRealAI(fileBuffer, apiKey) {
        // Models: Using stabilityai/stable-diffusion-xl-refiner-1.0 as a placeholder for img2img HD upscaling available on free HF Inference API.
        const API_URL = "https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-xl-refiner-1.0";
        
        const results = [];
        
        // Buat 4 gambar. Pada API gratis, kita bisa mendapatkan error rate-limit, jadi saya beri fallback.
        for (let i = 0; i < 4; i++) {
            progress.style.width = `${((i) / 4) * 100}%`;
            loadingDesc.innerText = `Processing variation ${i + 1} of 4 via Hugging Face Server...`;
            
            try {
                const response = await fetch(API_URL, {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${apiKey}`,
                        "Content-Type": "application/octet-stream"
                    },
                    body: fileBuffer
                });

                if (!response.ok) {
                    const err = await response.json();
                    throw new Error(err.error || 'API Error');
                }

                const blob = await response.blob();
                const objectURL = URL.createObjectURL(blob);
                results.push(objectURL);

            } catch (error) {
                console.error("API call failed", error);
                // Fallback to dummy if API fails (e.g. model loading or rate limit)
                alert(`Peringatan (Variasi ${i+1}): Server API Hugging Face error atau sibuk (${error.message}). Menampilkan hasil dummy untuk variasi ini.`);
                results.push(`https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?q=80&w=1080&auto=format&fit=crop`);
            }
        }
        
        return results;
    }

    async function simulateGeneration() {
        return new Promise(resolve => {
            let progressValue = 0;
            const progressTimer = setInterval(() => {
                progressValue += 5;
                if (progressValue >= 100) progressValue = 100;
                progress.style.width = `${progressValue}%`;
                
                if (progressValue >= 100) {
                    clearInterval(progressTimer);
                    resolve([
                        `https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1080&auto=format&fit=crop`,
                        `https://images.unsplash.com/photo-1549692520-acc6669e2f0c?q=80&w=1080&auto=format&fit=crop`,
                        `https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?q=80&w=1080&auto=format&fit=crop`,
                        `https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=1080&auto=format&fit=crop`
                    ]);
                }
            }, 100);
        });
    }

    generateBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        
        const apiKey = getApiKey();
        
        uploadSection.classList.add('hidden');
        processingSection.classList.remove('hidden');
        progress.style.width = '0%';
        
        if (apiKey) {
            loadingDesc.innerText = "Connecting to AI Server...";
            try {
                const fileBuffer = await readFileAsArrayBuffer(currentFile);
                generatedImagesData = await generateRealAI(fileBuffer, apiKey);
            } catch (e) {
                alert("Gagal membaca file gambar.");
                generatedImagesData = await simulateGeneration();
            }
        } else {
            loadingDesc.innerText = "Mode Simulasi (Tanpa API Key). Memproses dummy HD image...";
            generatedImagesData = await simulateGeneration();
        }

        progress.style.width = '100%';
        setTimeout(showResults, 500);
    });

    function showResults() {
        processingSection.classList.add('hidden');
        resultsSection.classList.remove('hidden');
        renderResults();
    }

    function renderResults() {
        resultsGrid.innerHTML = '';
        
        generatedImagesData.forEach((imgSrc, index) => {
            const card = document.createElement('div');
            card.className = 'result-card';
            
            if(originalImageDimensions.width && originalImageDimensions.height) {
                card.style.aspectRatio = `${originalImageDimensions.width} / ${originalImageDimensions.height}`;
            }

            card.innerHTML = `
                <img src="${imgSrc}" alt="HD Result ${index + 1}" class="result-img">
                <div class="result-overlay">
                    <button class="action-btn preview-action" data-index="${index}">
                        <i class="fa-solid fa-eye"></i> Preview HD
                    </button>
                    <button class="action-btn download-action" data-index="${index}">
                        <i class="fa-solid fa-download"></i> Download
                    </button>
                </div>
            `;
            resultsGrid.appendChild(card);
        });

        document.querySelectorAll('.preview-action').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = e.currentTarget.getAttribute('data-index');
                openLightbox(index);
            });
        });

        document.querySelectorAll('.download-action').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = e.currentTarget.getAttribute('data-index');
                downloadImage(index);
            });
        });
    }

    startOverBtn.addEventListener('click', () => {
        resultsSection.classList.add('hidden');
        uploadSection.classList.remove('hidden');
        resetUpload();
        progress.style.width = '0%';
    });

    // --- Lightbox & Download Logic ---
    
    let currentLightboxIndex = 0;

    function openLightbox(index) {
        currentLightboxIndex = index;
        lightboxImg.src = generatedImagesData[index];
        lightbox.classList.remove('hidden');
        document.body.style.overflow = 'hidden'; 
    }

    function closeLightbox() {
        lightbox.classList.add('hidden');
        document.body.style.overflow = '';
        setTimeout(() => { lightboxImg.src = ''; }, 300);
    }

    lightboxClose.addEventListener('click', closeLightbox);
    
    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) {
            closeLightbox();
        }
    });

    lightboxDownload.addEventListener('click', () => {
        downloadImage(currentLightboxIndex);
    });

    function downloadImage(index) {
        const imgSrc = generatedImagesData[index];
        const btn = document.querySelector(`.download-action[data-index="${index}"]`);
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Downloading...';
        
        fetch(imgSrc)
            .then(response => response.blob())
            .then(blob => {
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.style.display = 'none';
                a.href = url;
                a.download = `pixelperfect-hd-${Date.now()}-${parseInt(index)+1}.jpg`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                btn.innerHTML = '<i class="fa-solid fa-check"></i> Downloaded';
                setTimeout(() => { btn.innerHTML = originalText; }, 2000);
            })
            .catch(() => {
                const a = document.createElement('a');
                a.href = imgSrc;
                a.download = `pixelperfect-hd-${Date.now()}-${parseInt(index)+1}.jpg`;
                a.target = '_blank';
                document.body.appendChild(a);
                a.click();
                btn.innerHTML = originalText;
            });
    }
});
