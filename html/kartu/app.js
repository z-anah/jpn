const { createApp, ref, computed, onMounted, onUnmounted } = Vue;

createApp({
  setup() {
    // Navigation State: 1 = List Pembelajaran, 2 = List Cara Belajar, 3 = Cara Belajar
    const currentPage = ref(1);
    const selectedLesson = ref(null);
    const activeMode = ref(null);
    const showCsvModal = ref(false);

    // Study State
    const gridRevealed = ref([]);
    const currentIndex = ref(0);
    const singleRevealed = ref(false);
    const singleWhispered = ref(false);
    const randomCount = ref(1);
    const randomPassed = ref([]);

    // Stopwatch & hasil akhir (ditampilkan di VICTORY SCREEN / halaman 4)
    const elapsedMs = ref(0);
    const victory = ref(null);
    let timerStartedAt = 0;
    let timerId = null;

    // TTS & Natural Voice State
    const ttsReady = ref(false);
    const ttsWarmedUp = ref(false);
    const jpVoices = ref([]);
    const selectedVoiceURI = ref('');
    const speechRate = ref(0.85);
    const currentlySpeakingId = ref(null);
    // Keep a reference so the browser does not garbage-collect the utterance before it ends
    let activeUtterance = null;

    // Lessons List (loaded from data/lessons.csv on mount; each row points to 1 card CSV)
    const lessons = ref([]);

    // 3 Study Modes
    const studyModes = ref([
      {
        id: 'grid',
        shortTitle: 'GRID SUSUN',
        title: 'Susun',
        description: 'Tampilkan semua kartu berurutan.'
      },
      {
        id: 'seq',
        shortTitle: '1 CARD SUSUN',
        title: 'Kartu Berurutan',
        description: 'Latihan 1 kartu secara berurutan.'
      },
      {
        id: 'random',
        shortTitle: '1 CARD RANDOM',
        title: 'Kartu Acak',
        description: 'Latihan 1 kartu secara acak.'
      }
    ]);

    // Fetch a CSV file text (cache-busted)
    async function fetchCsvText(path) {
      const res = await fetch(`${path}?${Date.now()}`);
      if (!res.ok) throw new Error(`Gagal memuat ${path} (${res.status})`);
      return res.text();
    }

    // Load the lesson list from data/lessons.csv
    async function loadLessons() {
      const rows = parseCSV(await fetchCsvText('data/lessons.csv'));
      lessons.value = rows.map(row => ({
        id: row.id,
        code: row.code,
        title: row.title,
        previewKanji: row.previewKanji,
        csvFile: row.csvFile,
        // Folder hierarchy shown on the card, e.g. data/MNNI01/k/1-x.csv -> ['MNNI01', 'k', '1-x']
        levels: row.csvFile.replace(/^data\//, '').replace(/\.csv$/, '').split('/'),
        csv: ''
      }));
    }

    // Fetch each lesson's CSV file text
    async function loadLessonCsv(lesson) {
      lesson.csv = await fetchCsvText(lesson.csvFile);
    }

    // Split one CSV line into fields, respecting double-quoted fields (e.g. "a, b")
    function splitCsvLine(line) {
      const fields = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          fields.push(current);
          current = '';
        } else {
          current += ch;
        }
      }
      fields.push(current);
      return fields.map(f => f.trim());
    }

    // Clean CSV Parser Function
    function parseCSV(csvText) {
      const lines = csvText
        .trim()
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line.length > 0);

      if (lines.length < 2) return [];

      const headers = splitCsvLine(lines[0]);
      return lines.slice(1).map(line => {
        const values = splitCsvLine(line);
        const obj = {};
        headers.forEach((header, idx) => {
          obj[header] = values[idx] !== undefined ? values[idx] : '';
        });
        return obj;
      });
    }

    // Parsed Cards for Currently Selected Lesson
    const parsedCards = computed(() => {
      if (!selectedLesson.value) return [];
      return parseCSV(selectedLesson.value.csv);
    });

    // Current Single Card
    const currentCard = computed(() => {
      if (!parsedCards.value.length) return { Arti: '', Jepang: '', Romaji: '' };
      return parsedCards.value[currentIndex.value] || parsedCards.value[0];
    });

    const singleActionLabel = computed(() => {
      if (singleRevealed.value) return 'LANJUT';
      return singleWhispered.value ? 'INTIP' : 'BISIK';
    });

    // Count of Revealed Cards in Grid Mode
    const revealedCount = computed(() => {
      return gridRevealed.value.filter(Boolean).length;
    });

    // Check if all cards are revealed in Grid Mode
    const allGridRevealed = computed(() => {
      if (!gridRevealed.value.length) return false;
      return gridRevealed.value.every(Boolean);
    });

    // Page 1 -> Page 2
    function selectLesson(lesson) {
      selectedLesson.value = lesson;
      currentPage.value = 2;
    }

    // Page 1 folder navigation: folderPath mirrors lesson.levels (e.g. ['MNNI01', 'k'])
    const folderPath = ref([]);

    function lessonsInFolder(path) {
      return lessons.value.filter(lesson =>
        lesson.levels.length > path.length &&
        path.every((seg, i) => lesson.levels[i] === seg)
      );
    }

    // Sub-folders at the current level, with the number of lessons inside each
    const folderItems = computed(() => {
      const depth = folderPath.value.length;
      const folders = new Map();
      lessonsInFolder(folderPath.value).forEach(lesson => {
        if (lesson.levels.length > depth + 1) {
          const name = lesson.levels[depth];
          folders.set(name, (folders.get(name) || 0) + 1);
        }
      });
      return [...folders].map(([name, count]) => ({ name, count }));
    });

    // Lessons directly inside the current folder
    const lessonItems = computed(() => {
      const depth = folderPath.value.length;
      return lessonsInFolder(folderPath.value).filter(lesson => lesson.levels.length === depth + 1);
    });

    const folderLessonCount = computed(() => lessonsInFolder(folderPath.value).length);

    function enterFolder(name) {
      folderPath.value = [...folderPath.value, name];
    }

    function goToFolder(depth) {
      folderPath.value = folderPath.value.slice(0, depth);
    }

    // Breadcrumb on page 2: folder segments of the selected lesson or group
    const isGroupSelected = computed(() => selectedLesson.value?.csvFile === null);
    const studyFolderPath = computed(() => {
      if (!selectedLesson.value) return [];
      const levels = selectedLesson.value.levels;
      return isGroupSelected.value ? levels : levels.slice(0, -1);
    });

    // Return from page 2 to page 1 at the given folder depth
    function backToFolder(depth) {
      folderPath.value = studyFolderPath.value.slice(0, depth);
      selectedLesson.value = null;
      currentPage.value = 1;
    }

    // Join CSV texts into one deck, keeping only the first header row
    function mergeCsvTexts(texts) {
      const rows = [];
      texts.forEach((text, i) => {
        const lines = text.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        rows.push(...(i === 0 ? lines : lines.slice(1)));
      });
      return rows.join('\n');
    }

    // Study every lesson inside the current folder as one deck
    function selectGroup() {
      const group = lessonsInFolder(folderPath.value);
      if (!group.length) return;
      selectedLesson.value = {
        id: 'group:' + folderPath.value.join('/'),
        code: 'GRUP',
        title: folderPath.value.join(' > ') || 'Semua Modul',
        csvFile: null,
        levels: [...folderPath.value],
        csv: mergeCsvTexts(group.map(lesson => lesson.csv))
      };
      currentPage.value = 2;
    }

    // Page 2 -> Page 3
    function selectMode(mode) {
      activeMode.value = mode;
      restartStudy();
    }

    // Kronometer hanya berjalan untuk Kartu Berurutan & Kartu Acak
    function startStopwatch() {
      stopStopwatch();
      timerStartedAt = Date.now();
      elapsedMs.value = 0;
      timerId = setInterval(() => {
        elapsedMs.value = Date.now() - timerStartedAt;
      }, 100);
    }

    function stopStopwatch() {
      if (timerId === null) return elapsedMs.value;
      clearInterval(timerId);
      timerId = null;
      elapsedMs.value = Date.now() - timerStartedAt;
      return elapsedMs.value;
    }

    function formatDuration(ms) {
      const totalSec = Math.floor(ms / 1000);
      const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
      const ss = String(totalSec % 60).padStart(2, '0');
      const tenth = Math.floor((ms % 1000) / 100);
      return `${mm}:${ss}.${tenth}`;
    }

    const elapsedText = computed(() => formatDuration(elapsedMs.value));

    const isLastSequentialCard = computed(() =>
      activeMode.value?.id === 'seq' && parsedCards.value.length > 0 &&
      currentIndex.value === parsedCards.value.length - 1
    );

    // Mulai ulang mode aktif dari kartu pertama (atau acak untuk Kartu Acak)
    function restartStudy() {
      const total = parsedCards.value.length;

      gridRevealed.value = new Array(total).fill(false);
      singleRevealed.value = false;
      singleWhispered.value = false;
      randomPassed.value = new Array(total).fill(false);
      randomCount.value = 1;
      stopSpeech();

      if (activeMode.value?.id === 'random' && total > 0) {
        currentIndex.value = Math.floor(Math.random() * total);
      } else {
        currentIndex.value = 0;
      }

      if (activeMode.value?.id === 'grid') {
        stopStopwatch();
      } else {
        startStopwatch();
      }
      victory.value = null;
      currentPage.value = 3;
    }

    // Semua kartu selesai: hentikan kronometer dan tampilkan VICTORY SCREEN
    function finishStudy() {
      const timeMs = stopStopwatch();
      stopSpeech();
      const total = parsedCards.value.length;
      victory.value = {
        modeTitle: activeMode.value?.title || '',
        total,
        timeMs,
        perCardMs: total ? timeMs / total : 0
      };
      currentPage.value = 4;
    }

    // Back Navigation
    function goBack() {
      if (showCsvModal.value) {
        showCsvModal.value = false;
        return;
      }
      if (currentPage.value === 4) {
        currentPage.value = 2;
      } else if (currentPage.value === 3) {
        stopStopwatch();
        currentPage.value = 2;
      } else if (currentPage.value === 2) {
        currentPage.value = 1;
        selectedLesson.value = null;
      } else if (folderPath.value.length) {
        goToFolder(folderPath.value.length - 1);
      }
    }

    // Grid Mode Actions
    function toggleGridCard(idx) {
      gridRevealed.value[idx] = !gridRevealed.value[idx];
      if (gridRevealed.value[idx]) {
        speakCard(parsedCards.value[idx]);
      }
    }

    function toggleAllGrid() {
      if (allGridRevealed.value) {
        gridRevealed.value = gridRevealed.value.map(() => false);
      } else {
        gridRevealed.value = gridRevealed.value.map(() => true);
      }
    }

    // Single Card Sequential Actions
    function nextSequentialCard() {
      const total = parsedCards.value.length;
      if (!total) return;
      if (currentIndex.value >= total - 1) {
        finishStudy();
        return;
      }
      singleRevealed.value = false;
      singleWhispered.value = false;
      stopSpeech();
      currentIndex.value += 1;
    }

    function prevSequentialCard() {
      const total = parsedCards.value.length;
      if (!total) return;
      singleRevealed.value = false;
      singleWhispered.value = false;
      stopSpeech();
      currentIndex.value = (currentIndex.value - 1 + total) % total;
    }

    // Single Card Random Action
    // Setiap kartu yang sudah dilewati ditandai; kartu yang sudah lewat tidak muncul lagi
    function nextRandomCard() {
      const total = parsedCards.value.length;
      if (!total) return;
      singleRevealed.value = false;
      singleWhispered.value = false;
      stopSpeech();

      randomPassed.value[currentIndex.value] = true;
      const remaining = [];
      for (let i = 0; i < total; i++) {
        if (!randomPassed.value[i]) remaining.push(i);
      }

      if (remaining.length === 0) {
        finishStudy();
        return;
      }

      currentIndex.value = remaining[Math.floor(Math.random() * remaining.length)];
      randomCount.value += 1;
    }

    // =========================================================
    // NATURAL VOICE TTS ENGINE (Edge & Chrome Optimized)
    // =========================================================
    const scoreJapaneseVoice = (voice) => {
      const name = (voice.name || '').toLowerCase();
      let score = 0;
      // Prioritaskan suara natural / neural (terutama bawaan Edge seperti Nanami/Keita Natural)
      if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 50;
      if (name.includes('nanami') || name.includes('keita') || name.includes('haruka') || name.includes('ayumi')) score += 40;
      if (name.includes('google') && name.includes('日本語')) score += 35;
      if (voice.localService) score += 10;
      if (voice.default) score += 5;
      return score;
    };

    function formatVoiceName(voice) {
      return voice.name
        .replace(/Microsoft\s+/i, '')
        .replace(/Online\s+\(Natural\)\s+-\s+/i, '')
        .replace(/Japanese\s+\(Japan\)/i, 'JP')
        .trim();
    }

    function findIndonesianVoice() {
      if (!('speechSynthesis' in window)) return null;
      const idVoices = (window.speechSynthesis.getVoices() || [])
        .filter(v => (v.lang || '').toLowerCase().startsWith('id'));
      return idVoices.sort((a, b) => scoreJapaneseVoice(b) - scoreJapaneseVoice(a))[0] || null;
    }

    function loadJapaneseVoices() {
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
    }

    function warmUpSpeechEngine(force = false) {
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
          // Ignore autoplay block restrictions before interaction
        };
        window.speechSynthesis.speak(primer);
      } catch (err) {
        // Fail silently if speech synthesis is restricted
      }
    }

    const ttsStatusText = computed(() => {
      if (!('speechSynthesis' in window)) return 'Unsupported in this browser';
      if (jpVoices.value.length === 0) return 'Loading Japanese voices...';
      const activeVoice = jpVoices.value.find(v => v.voiceURI === selectedVoiceURI.value);
      return activeVoice ? `Ready (${formatVoiceName(activeVoice)})` : 'Ready';
    });

    function chooseVoice(uri) {
      selectedVoiceURI.value = uri;
      warmUpSpeechEngine(true);
    }

    function extractJapaneseOnly(rawText) {
      if (!rawText) return '';
      let cleaned = rawText
        .replace(/\([^)]*\)/g, ' ')
        .replace(/（[^）]*）/g, ' ')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/【[^】]*】/g, ' ');

      const segments = cleaned.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF\u3400-\u4DBF\u3000-\u303F\uFF01-\uFF5E0-9ー・、。！？「」『』〜]+/g);
      if (!segments) return '';
      return segments.join(' ').replace(/\s+/g, ' ').trim();
    }

    function stopSpeech() {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      activeUtterance = null;
      currentlySpeakingId.value = null;
    }

    function speakCard(card, includeMeaning = true) {
      if (!card || !('speechSynthesis' in window)) return;
      const rawText = card.Jepang || '';
      const text = extractJapaneseOnly(rawText) || rawText;
      if (!text) return;

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ja-JP';
      utterance.rate = speechRate.value;
      utterance.pitch = 1.0;

      const voice = jpVoices.value.find(v => v.voiceURI === selectedVoiceURI.value);
      if (voice) utterance.voice = voice;

      const meaning = includeMeaning ? (card.Arti || '').trim() : '';
      const meaningUtterance = meaning ? new SpeechSynthesisUtterance(meaning) : null;

      currentlySpeakingId.value = card;
      activeUtterance = meaningUtterance || utterance;

      const clearIfLast = (u) => {
        if (activeUtterance === u) activeUtterance = null;
        currentlySpeakingId.value = null;
      };

      utterance.onend = () => {
        if (!meaningUtterance) clearIfLast(utterance);
      };
      utterance.onerror = (e) => {
        if (!meaningUtterance) clearIfLast(utterance);
        if (e.error !== 'canceled' && e.error !== 'interrupted') {
          console.error('TTS error:', e.error);
        }
      };

      window.speechSynthesis.speak(utterance);

      if (meaningUtterance) {
        meaningUtterance.lang = 'id-ID';
        meaningUtterance.rate = speechRate.value;
        meaningUtterance.pitch = 1.0;
        const idVoice = findIndonesianVoice();
        if (idVoice) meaningUtterance.voice = idVoice;
        meaningUtterance.onend = () => clearIfLast(meaningUtterance);
        meaningUtterance.onerror = (e) => {
          clearIfLast(meaningUtterance);
          if (e.error !== 'canceled' && e.error !== 'interrupted') {
            console.error('TTS error:', e.error);
          }
        };
        window.speechSynthesis.speak(meaningUtterance);
      }
    }

    // Single Card Modes: BISIK -> INTIP -> LANJUT
    function handleSinglePrimaryAction() {
      if (!parsedCards.value.length) return;
      if (!singleWhispered.value) {
        singleWhispered.value = true;
        speakCard(currentCard.value, false);
      } else if (!singleRevealed.value) {
        singleRevealed.value = true;
      } else {
        if (activeMode.value?.id === 'seq') {
          nextSequentialCard();
        } else if (activeMode.value?.id === 'random') {
          nextRandomCard();
        }
      }
    }

    // Keyboard Arcade Shortcuts
    function handleKeydown(e) {
      if (e.key === 'Escape') {
        if (showCsvModal.value) {
          showCsvModal.value = false;
        } else if (currentPage.value > 1 || folderPath.value.length) {
          goBack();
        }
        return;
      }

      if (currentPage.value === 1 && e.key === 'Backspace' && folderPath.value.length) {
        e.preventDefault();
        goBack();
        return;
      }

      if (currentPage.value === 3 && activeMode.value && !showCsvModal.value) {
        if (activeMode.value.id === 'seq' || activeMode.value.id === 'random') {
          if (e.code === 'Space' || e.key === 'Enter') {
            e.preventDefault();
            handleSinglePrimaryAction();
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            if (activeMode.value.id === 'seq') nextSequentialCard();
            else nextRandomCard();
          } else if (e.key === 'ArrowLeft' && activeMode.value.id === 'seq') {
            e.preventDefault();
            prevSequentialCard();
          }
        }
      }
    }

    // Inisialisasi event pendukung interaksi agar Edge mengizinkan pemutaran audio
    function handleFirstUserGesture() {
      loadJapaneseVoices();
      warmUpSpeechEngine(false);
    }

    onMounted(() => {
      window.addEventListener('keydown', handleKeydown);
      window.addEventListener('pointerdown', handleFirstUserGesture, { once: true });
      window.addEventListener('keydown', handleFirstUserGesture, { once: true });

      if ('speechSynthesis' in window) {
        loadJapaneseVoices();
        window.speechSynthesis.onvoiceschanged = () => {
          loadJapaneseVoices();
          warmUpSpeechEngine(false);
        };
        warmUpSpeechEngine(false);
      }

      loadLessons()
        .then(() => Promise.all(lessons.value.map(loadLessonCsv)))
        .catch(err => {
          console.error(err);
        });
    });

    onUnmounted(() => {
      stopSpeech();
      stopStopwatch();
      window.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('pointerdown', handleFirstUserGesture);
      window.removeEventListener('keydown', handleFirstUserGesture);
    });

    return {
      currentPage,
      selectedLesson,
      activeMode,
      showCsvModal,
      gridRevealed,
      currentIndex,
      singleRevealed,
      singleActionLabel,
      randomCount,
      victory,
      elapsedText,
      formatDuration,
      isLastSequentialCard,
      restartStudy,
      lessons,
      folderPath,
      folderItems,
      lessonItems,
      folderLessonCount,
      enterFolder,
      goToFolder,
      backToFolder,
      isGroupSelected,
      studyFolderPath,
      selectGroup,
      studyModes,
      parsedCards,
      currentCard,
      revealedCount,
      allGridRevealed,
      parseCSV,
      selectLesson,
      selectMode,
      goBack,
      toggleGridCard,
      toggleAllGrid,
      nextSequentialCard,
      prevSequentialCard,
      nextRandomCard,
      handleSinglePrimaryAction,
      ttsReady,
      ttsStatusText,
      jpVoices,
      selectedVoiceURI,
      speechRate,
      formatVoiceName,
      chooseVoice,
      warmUpSpeechEngine
    };
  }
}).mount('#app');