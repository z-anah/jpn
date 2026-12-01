const { createApp, ref, computed, onMounted, onBeforeUnmount } = Vue;

marked.use(markedKatex({ throwOnError: false, nonStandard: true }));

createApp({
    setup() {
        // Follow the operating system's preferred color scheme.
        const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
        const applyTheme = () => {
            document.documentElement.classList.toggle('dark', colorScheme.matches);
        };
        applyTheme();

        // Editor & File State (starts empty so only the big square dropzone is shown)
        const hasFileLoaded = ref(false);
        const fileName = ref('');
        const rawMarkdown = ref('');
        const showEditor = ref(false);
        const isDragging = ref(false);
        const fileInput = ref(null);

        // TTS State
        const ttsReady = ref(false);
        const ttsWarmedUp = ref(false);
        const jpVoices = ref([]);
        const selectedVoiceURI = ref('');
        const speechRate = ref(1.0);
        const currentlySpeakingId = ref(null);
        const detectedJpColumnsCount = ref(0);

        // 'japanese' reads Japanese only; 'japanese-english' also reads English and skips romaji
        const readMode = ref('japanese');
        const readModeOptions = [
            { value: 'japanese', label: 'Read Japanese only' },
            { value: 'japanese-english', label: 'Read Japanese + English (no romaji)' }
        ];

        // Regex to match Japanese characters (Hiragana, Katakana, Jepang/CJK Unified Ideographs)
        const JP_CHAR_REGEX = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF\u3400-\u4DBF]/;
        const JP_CHAR_GLOBAL_REGEX = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF\u3400-\u4DBF]/g;

        // Header keywords that explicitly signify a Japanese column
        const JP_HEADER_KEYWORDS = [
            'japanese', '日本語', 'にほんご', 'nihongo', 'jp', 'jpn',
            'kana', 'kanji', 'hiragana', 'katakana', '仮名', '漢字', '和文'
        ];

        // File Picker & Drag-and-Drop Handlers
        const triggerFilePicker = () => {
            if (fileInput.value) fileInput.value.click();
        };

        // The most recently opened file is persisted so it can be reopened by default on load
        const LAST_FILE_KEY = 'md_reader_last_file';

        const saveLastFile = (name, content) => {
            try {
                localStorage.setItem(LAST_FILE_KEY, JSON.stringify({ name, content }));
            } catch (err) {
                // Storage can be full or unavailable (e.g. very large files); skip persisting
            }
        };

        const loadLastFile = () => {
            try {
                const saved = JSON.parse(localStorage.getItem(LAST_FILE_KEY) || 'null');
                if (saved && typeof saved.name === 'string' && typeof saved.content === 'string') {
                    return saved;
                }
            } catch (err) {
                // Corrupted entry; ignore and start with the dropzone
            }
            return null;
        };

        const openFileContent = (name, content) => {
            fileName.value = name;
            rawMarkdown.value = content;
            hasFileLoaded.value = true;
            showEditor.value = false;
            // Warm up Japanese TTS engine immediately on file load gesture
            warmUpSpeechEngine(false);
        };

        const readFileContent = (file) => {
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                const content = e.target.result || '';
                saveLastFile(file.name, content);
                openFileContent(file.name, content);
            };
            reader.readAsText(file, 'UTF-8');
        };

        const handleFileUpload = (event) => {
            const file = event.target.files[0];
            readFileContent(file);
            event.target.value = '';
        };

        const handleDragEnter = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
                isDragging.value = true;
            }
        };

        const handleDragOver = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.dataTransfer) {
                e.dataTransfer.dropEffect = 'copy';
                if (Array.from(e.dataTransfer.types || []).includes('Files')) {
                    isDragging.value = true;
                }
            }
        };

        const handleDragLeave = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.relatedTarget === null) {
                isDragging.value = false;
            }
        };

        const handleDrop = (e) => {
            e.preventDefault();
            e.stopPropagation();
            isDragging.value = false;
            const files = e.dataTransfer?.files;
            if (files && files.length > 0) {
                readFileContent(files[0]);
            }
        };

        const closeFile = () => {
            stopSpeaking();
            hasFileLoaded.value = false;
            fileName.value = '';
            rawMarkdown.value = '';
            showEditor.value = false;
        };

        // =========================================================
        // JAPANESE TTS INITIALIZATION, PRELOADING & NATURAL VOICES
        // =========================================================
        const scoreJapaneseVoice = (voice) => {
            const name = (voice.name || '').toLowerCase();
            let score = 0;
            if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 50;
            if (name.includes('nanami') || name.includes('keita') || name.includes('haruka') || name.includes('ayumi') || name.includes('ichiro') || name.includes('sayaka')) score += 40;
            if (name.includes('google') && name.includes('日本語')) score += 35;
            if (name.includes('kyoko') || name.includes('otoya') || name.includes('hattori')) score += 30;
            if (voice.localService) score += 10;
            if (voice.default) score += 5;
            return score;
        };

        const formatVoiceName = (voice) => {
            return voice.name
                .replace(/Microsoft\s+/i, '')
                .replace(/Online\s+\(Natural\)\s+-\s+/i, '')
                .replace(/Japanese\s+\(Japan\)/i, 'JP')
                .trim();
        };

        const loadJapaneseVoices = () => {
            if (!('speechSynthesis' in window)) return;
            const allVoices = window.speechSynthesis.getVoices() || [];
            const filtered = allVoices
                .filter(v => (v.lang || '').toLowerCase().startsWith('ja'))
                .sort((a, b) => scoreJapaneseVoice(b) - scoreJapaneseVoice(a));

            jpVoices.value = filtered;
            if (filtered.length > 0) {
                if (!selectedVoiceURI.value || !filtered.some(v => v.voiceURI === selectedVoiceURI.value)) {
                    selectedVoiceURI.value = filtered[0].voiceURI;
                }
                ttsReady.value = true;
            }
        };

        const warmUpSpeechEngine = (force = false) => {
            if (!('speechSynthesis' in window)) return;
            if (ttsWarmedUp.value && !force) return;

            try {
                window.speechSynthesis.cancel();
                const primer = new SpeechSynthesisUtterance(' ');
                primer.lang = 'ja-JP';
                primer.volume = 0;
                primer.rate = 1.0;

                const chosen = jpVoices.value.find(v => v.voiceURI === selectedVoiceURI.value);
                if (chosen) primer.voice = chosen;

                primer.onend = () => {
                    ttsWarmedUp.value = true;
                    ttsReady.value = true;
                };
                primer.onerror = () => {
                    // Ignore browser autoplay block before first user interaction
                };
                window.speechSynthesis.speak(primer);
            } catch (err) {
                // Fail silently if speech synthesis is restricted
            }
        };

        const handleFirstUserGesture = () => {
            loadJapaneseVoices();
            warmUpSpeechEngine(false);
        };

        const ttsStatusText = computed(() => {
            if (!('speechSynthesis' in window)) return 'Unsupported in this browser';
            if (jpVoices.value.length === 0) return 'Loading Japanese voices...';
            const activeVoice = jpVoices.value.find(v => v.voiceURI === selectedVoiceURI.value);
            return activeVoice ? `Ready (${formatVoiceName(activeVoice)})` : 'Ready';
        });

        // Extract strictly Japanese text (stripping furigana parentheses, romaji, and English notes)
        const extractJapaneseOnly = (rawText) => {
            if (!rawText) return '';
            // Remove bracketed/parenthesized readings or translations like (romaji) or [note]
            let cleaned = rawText
                .replace(/\([^)]*\)/g, ' ')
                .replace(/（[^）]*）/g, ' ')
                .replace(/\[[^\]]*\]/g, ' ')
                .replace(/【[^】]*】/g, ' ');

            // Keep Japanese characters and Japanese punctuation/numbers
            const segments = cleaned.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF\u3400-\u4DBF\u3000-\u303F\uFF01-\uFF5E0-9ー・、。！？「」『』〜]+/g);
            if (!segments) return '';

            return segments
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim();
        };

        // Japanese uses the user-selected voice; English uses the best available en-US voice
        const getVoiceForLang = (lang) => {
            if (lang.toLowerCase().startsWith('ja')) {
                return jpVoices.value.find(v => v.voiceURI === selectedVoiceURI.value);
            }
            const englishVoices = window.speechSynthesis.getVoices()
                .filter(v => (v.lang || '').toLowerCase().startsWith('en'));
            return englishVoices.find(v => v.lang.toLowerCase() === 'en-us' && v.default)
                || englishVoices.find(v => v.lang.toLowerCase() === 'en-us');
        };

        // Text is already filtered when the button is created, so it is spoken as-is
        const speakCell = (text, lang, cellId, btn) => {
            if (!('speechSynthesis' in window)) return;
            if (!text) return;

            // Toggle off if clicking the currently active cell
            if (currentlySpeakingId.value === cellId && window.speechSynthesis.speaking) {
                stopSpeaking();
                return;
            }

            window.speechSynthesis.cancel();

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = lang;
            utterance.rate = speechRate.value;
            utterance.pitch = 1.0;

            const voice = getVoiceForLang(lang);
            if (voice) utterance.voice = voice;

            currentlySpeakingId.value = cellId;

            utterance.onstart = () => highlightCell(btn);
            utterance.onend = () => {
                if (currentlySpeakingId.value === cellId) {
                    currentlySpeakingId.value = null;
                    clearHighlight();
                }
            };
            utterance.onerror = () => {
                if (currentlySpeakingId.value === cellId) {
                    currentlySpeakingId.value = null;
                }
                clearHighlight();
            };

            window.speechSynthesis.speak(utterance);
        };

        const stopSpeaking = () => {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
            currentlySpeakingId.value = null;
            clearHighlight();
        };

        // =========================================================
        // PLAY ALL JAPANESE CELLS (queued utterances, highlighted)
        // =========================================================
        const highlightCell = (btn) => {
            clearHighlight();
            const cell = btn.closest('.jp-cell-text');
            if (!cell) return;
            cell.classList.add('jp-now-playing');
            cell.scrollIntoView({ behavior: 'smooth', block: 'center' });
        };

        const clearHighlight = () => {
            document.querySelectorAll('.jp-now-playing')
                .forEach(el => el.classList.remove('jp-now-playing'));
        };

        const playAllJapanese = () => {
            if (!('speechSynthesis' in window)) return;
            window.speechSynthesis.cancel();

            const buttons = Array.from(document.querySelectorAll('[data-jp-tts]'));
            if (buttons.length === 0) return;

            currentlySpeakingId.value = 'play-all';

            // Queue every cell at once; the browser plays them in order without waiting for onend
            buttons.forEach((btn, index) => {
                const lang = btn.getAttribute('data-tts-lang') || 'ja-JP';
                const utt = new SpeechSynthesisUtterance(btn.getAttribute('data-jp-tts'));
                utt.lang = lang;
                utt.rate = speechRate.value;
                const voice = getVoiceForLang(lang);
                if (voice) utt.voice = voice;

                utt.onstart = () => highlightCell(btn);
                utt.onend = () => {
                    if (index === buttons.length - 1) {
                        currentlySpeakingId.value = null;
                        clearHighlight();
                    }
                };
                utt.onerror = () => {
                    currentlySpeakingId.value = null;
                    clearHighlight();
                };

                window.speechSynthesis.speak(utt);
            });
        };

        // =========================================================
        // MARKDOWN PARSING & JAPANESE TABLE COLUMN DETECTION
        // =========================================================
        const isJapaneseHeader = (headerText) => {
            const normalized = (headerText || '').trim().toLowerCase();
            if (!normalized) return false;
            return JP_HEADER_KEYWORDS.some(kw =>
                normalized === kw ||
                normalized.includes('japanese') ||
                normalized.includes('日本語') ||
                normalized.includes('nihongo') ||
                /\bjp\b/.test(normalized)
            );
        };

        const isRomajiHeader = (headerText) => {
            const normalized = (headerText || '').trim().toLowerCase();
            return /romaji|rōmaji|romanji|romanization|ローマ字/.test(normalized);
        };

        const isMeaningHeader = (headerText) => {
            const normalized = (headerText || '').trim().toLowerCase();
            return /meaning|definition|arti|meanings|definitions/.test(normalized);
        };

        const hasSignificantJapaneseContent = (cellTexts) => {
            const nonEmpty = cellTexts.filter(t => t.trim().length > 0);
            if (nonEmpty.length === 0) return false;
            let jpCells = 0;
            for (const text of nonEmpty) {
                const jpMatches = text.match(JP_CHAR_GLOBAL_REGEX) || [];
                if (jpMatches.length > 0 && JP_CHAR_REGEX.test(text)) {
                    jpCells++;
                }
            }
            return (jpCells / nonEmpty.length) >= 0.5;
        };

        const escapeAttr = (str) => {
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
        };

        const getCellText = (cell) => {
            const copy = cell.cloneNode(true);
            copy.querySelectorAll('.katex').forEach(math => {
                const source = math.querySelector('annotation[encoding="application/x-tex"]');
                if (source) math.replaceWith(source.textContent);
            });
            return copy.textContent;
        };

        const injectTtsButton = (cell, spokenText, lang, cellId) => {
            const originalInner = cell.innerHTML;
            cell.innerHTML = `
                                <div class="jp-cell-container">
                                    <span class="jp-cell-text">${originalInner}</span>
                                    <button type="button"
                                            data-jp-tts="${escapeAttr(spokenText)}"
                                            data-tts-lang="${lang}"
                                            data-cell-id="${cellId}"
                                            title="Read aloud"
                                            aria-label="Read aloud"
                                            class="jp-tts-btn border-mono-300 dark:border-mono-700 bg-mono-100 dark:bg-mono-900 text-mono-800 dark:text-mono-200 hover:bg-mono-950 hover:text-white hover:border-mono-950 dark:hover:bg-white dark:hover:text-mono-950 dark:hover:border-white">
                                        <span class="material-symbols-outlined text-[16px] pointer-events-none" aria-hidden="true">volume_up</span>
                                    </button>
                                </div>
                            `;
        };

        const processedHtml = computed(() => {
            if (!rawMarkdown.value.trim()) {
                detectedJpColumnsCount.value = 0;
                return '';
            }

            marked.setOptions({
                gfm: true,
                breaks: true
            });

            const rawHtml = marked.parse(rawMarkdown.value);
            const parser = new DOMParser();
            const doc = parser.parseFromString(rawHtml, 'text/html');

            let totalJpCols = 0;
            let cellCounter = 0;

            const tables = doc.querySelectorAll('table');
            tables.forEach((table) => {
                // Wrap table in responsive container
                const wrapper = doc.createElement('div');
                wrapper.className = 'md-table-wrapper';
                table.parentNode.insertBefore(wrapper, table);
                wrapper.appendChild(table);

                const rows = Array.from(table.querySelectorAll('tr'));
                if (rows.length === 0) return;

                const headerCells = Array.from(rows[0].querySelectorAll('th, td'));
                const colCount = headerCells.length;
                const jpColIndices = new Set();
                const romajiColIndices = new Set();
                const meaningColIndices = new Set();

                // 1. Check column headers for Japanese indicators and meanings
                headerCells.forEach((cell, colIdx) => {
                    const text = getCellText(cell);
                    if (isMeaningHeader(text)) {
                        meaningColIndices.add(colIdx);
                    } else if (isRomajiHeader(text)) {
                        romajiColIndices.add(colIdx);
                    } else if (isJapaneseHeader(text)) {
                        jpColIndices.add(colIdx);
                    }
                });

                // 2. Fallback: Check column cell script density if header wasn't explicit
                const bodyRows = rows.slice(1);
                if (bodyRows.length > 0) {
                    for (let colIdx = 0; colIdx < colCount; colIdx++) {
                        if (jpColIndices.has(colIdx) || romajiColIndices.has(colIdx) || meaningColIndices.has(colIdx)) continue;
                        const colTexts = bodyRows.map(r => {
                            const cells = r.querySelectorAll('td, th');
                            return cells[colIdx] ? getCellText(cells[colIdx]) : '';
                        });
                        if (hasSignificantJapaneseContent(colTexts)) {
                            jpColIndices.add(colIdx);
                        }
                    }
                }

                totalJpCols += jpColIndices.size;

                // 3. Apply hiding: change text color to match background
                // Hide meanings if hideTableMeanings is true
                // Hide Japanese and Romaji if hidJapaneseAndRomaji is true
                rows.forEach((row) => {
                    const cells = Array.from(row.querySelectorAll('td, th'));
                    cells.forEach((cell, colIdx) => {
                        const shouldHideMeaning = hideTableMeanings.value && meaningColIndices.has(colIdx);
                        const shouldHideJpRomaji = hidJapaneseAndRomaji.value && (jpColIndices.has(colIdx) || romajiColIndices.has(colIdx));
                        
                        if (shouldHideMeaning || shouldHideJpRomaji) {
                            // Change text color to match background (invisible)
                            cell.style.color = 'var(--hide-text-color, transparent)';
                            cell.classList.add('hidden-column-text');
                        }
                    });
                });

                // 4. Inject TTS buttons: Japanese columns always; other columns (English) in English mode.
                // Romaji columns are never read.
                bodyRows.forEach((row) => {
                    const cells = Array.from(row.querySelectorAll('td'));
                    cells.forEach((cell, colIdx) => {
                        if (romajiColIndices.has(colIdx)) return;
                        const isJp = jpColIndices.has(colIdx);
                        const isEn = readMode.value === 'japanese-english' && !isJp;
                        if (!isJp && !isEn) return;

                        const rawCellText = getCellText(cell).trim();
                        const spoken = isJp
                            ? extractJapaneseOnly(rawCellText)
                            : (/[A-Za-z]/.test(rawCellText) ? rawCellText : '');
                        if (!spoken) return;

                        injectTtsButton(cell, spoken, isJp ? 'ja-JP' : 'en-US', `jp-cell-${++cellCounter}`);
                    });
                });
            });

            detectedJpColumnsCount.value = totalJpCols;
            return doc.body.innerHTML;
        });

        const handleRenderedClick = (event) => {
            const btn = event.target.closest('[data-jp-tts]');
            if (!btn) return;
            const text = btn.getAttribute('data-jp-tts');
            const lang = btn.getAttribute('data-tts-lang') || 'ja-JP';
            const cellId = btn.getAttribute('data-cell-id');
            speakCell(text, lang, cellId, btn);
        };

        onMounted(() => {
            colorScheme.addEventListener('change', applyTheme);

            // Reopen the latest file by default
            const lastFile = loadLastFile();
            if (lastFile) openFileContent(lastFile.name, lastFile.content);

            // 1. Globally prevent browser from opening dropped files in a new tab/page
            window.addEventListener('dragenter', handleDragEnter, false);
            window.addEventListener('dragover', handleDragOver, false);
            window.addEventListener('dragleave', handleDragLeave, false);
            window.addEventListener('drop', handleDrop, false);

            // 2. Initialize & Preload Japanese TTS Engine immediately on mount
            if ('speechSynthesis' in window) {
                loadJapaneseVoices();
                window.speechSynthesis.onvoiceschanged = () => {
                    loadJapaneseVoices();
                    warmUpSpeechEngine(false);
                };
                // Attempt immediate silent warmup at init
                warmUpSpeechEngine(false);
            }

            // 3. Fallback gesture warmup so first click on any JP button is zero-latency
            window.addEventListener('pointerdown', handleFirstUserGesture, { once: true });
            window.addEventListener('keydown', handleFirstUserGesture, { once: true });
        });

        onBeforeUnmount(() => {
            stopSpeaking();
            colorScheme.removeEventListener('change', applyTheme);
            window.removeEventListener('dragenter', handleDragEnter, false);
            window.removeEventListener('dragover', handleDragOver, false);
            window.removeEventListener('dragleave', handleDragLeave, false);
            window.removeEventListener('drop', handleDrop, false);
            window.removeEventListener('pointerdown', handleFirstUserGesture);
            window.removeEventListener('keydown', handleFirstUserGesture);
        });

        const showVoiceMenu = ref(false);
        const showSpeedMenu = ref(false);
        const speedOptions = [0.75, 0.9, 1.0, 1.15];
        const chooseVoice = (uri) => {
            selectedVoiceURI.value = uri;
            showVoiceMenu.value = false;
            warmUpSpeechEngine(true);
        };
        const chooseSpeed = (rate) => {
            speechRate.value = rate;
            showSpeedMenu.value = false;
        };
        const textScale = ref(100);
        const zoomIn = () => { textScale.value = Math.min(textScale.value + 10, 200); };
        const zoomOut = () => { textScale.value = Math.max(textScale.value - 10, 70); };
        const hideTableMeanings = ref(false);
        const hidJapaneseAndRomaji = ref(false);
        const showModeMenu = ref(false);
        const chooseReadMode = (mode) => {
            readMode.value = mode;
            showModeMenu.value = false;
        };

        return {
            hasFileLoaded,
            showVoiceMenu,
            showSpeedMenu,
            speedOptions,
            chooseVoice,
            chooseSpeed,
            showModeMenu,
            readMode,
            readModeOptions,
            chooseReadMode,
            textScale,
            zoomIn,
            zoomOut,
            hideTableMeanings,
            hidJapaneseAndRomaji,
            fileName,
            rawMarkdown,
            showEditor,
            isDragging,
            fileInput,
            triggerFilePicker,
            handleFileUpload,
            handleDragEnter,
            handleDragOver,
            handleDragLeave,
            handleDrop,
            closeFile,
            ttsReady,
            ttsStatusText,
            jpVoices,
            selectedVoiceURI,
            speechRate,
            currentlySpeakingId,
            detectedJpColumnsCount,
            formatVoiceName,
            warmUpSpeechEngine,
            stopSpeaking,
            playAllJapanese,
            processedHtml,
            handleRenderedClick
        };
    }
}).mount('#app');
