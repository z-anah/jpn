const { createApp, ref, computed, onMounted, onUnmounted } = Vue;

createApp({
  setup() {
    // Navigation & App State
    const screen = ref('home'); // 'home' | 'play' | 'complete'
    const chapters = [
      { key: 'bab-001', code: 'BAB 1', title: 'Perkenalan', file: 'data/bab-001.csv' },
      { key: 'bab-002', code: 'BAB 2', title: '', file: 'data/bab-002.csv' },
      { key: 'bab-008', code: 'BAB 8', title: '', file: 'data/bab-008.csv' }
    ];
    const chapterData = ref({});
    const selectedChapterKeys = ref(['bab-001']);
    const dataLoaded = ref(false);
    const sentences = computed(() =>
      chapters
        .filter(ch => selectedChapterKeys.value.includes(ch.key))
        .flatMap(ch => chapterData.value[ch.key] || [])
    );

    // Parse CSV with quoted fields (supports commas and escaped "" inside quotes)
    function parseCsv(text) {
      const rows = [];
      let row = [];
      let field = '';
      let inQuotes = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inQuotes) {
          if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
          else if (c === '"') inQuotes = false;
          else field += c;
        } else if (c === '"') {
          inQuotes = true;
        } else if (c === ',') {
          row.push(field); field = '';
        } else if (c === '\n' || c === '\r') {
          if (c === '\r' && text[i + 1] === '\n') i++;
          row.push(field); field = '';
          if (row.length > 1 || row[0] !== '') rows.push(row);
          row = [];
        } else {
          field += c;
        }
      }
      if (field !== '' || row.length) { row.push(field); rows.push(row); }

      const [header, ...body] = rows;
      const hasId = header.includes('id');
      return body.map((cols, i) => {
        const row = Object.fromEntries(header.map((key, idx) => [key, cols[idx] ?? '']));
        row.id = hasId ? Number(row.id) : i + 1;
        return row;
      });
    }

    async function loadChapters() {
      await Promise.all(chapters.map(async ch => {
        try {
          const res = await fetch(ch.file);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const rows = parseCsv(await res.text()).map(row => ({
            ...row,
            uid: `${ch.key}:${row.id}`,
            chapter: ch.code
          }));
          chapterData.value = { ...chapterData.value, [ch.key]: rows };
        } catch (err) {
          showToast(`Gagal memuat ${ch.file}`);
        }
      }));
      dataLoaded.value = true;
    }

    function toggleChapter(key) {
      playClick();
      const isSelected = selectedChapterKeys.value.includes(key);
      if (isSelected) {
        if (selectedChapterKeys.value.length === 1) {
          showToast('Minimal pilih satu bab');
          return;
        }
        selectedChapterKeys.value = selectedChapterKeys.value.filter(k => k !== key);
      } else {
        selectedChapterKeys.value = [...selectedChapterKeys.value, key];
      }
    }

    const selectedChapter = computed(() => {
      const picked = chapters.filter(ch => selectedChapterKeys.value.includes(ch.key));
      return { code: picked.map(ch => ch.code).join(' + ') };
    });

    // Progressive Stages Definition
    const stages = ref([
      {
        id: 1,
        shortTitle: 'Latihan Baca',
        title: 'Tahap 1: Latihan Baca',
        difficulty: '★☆☆☆',
        desc: 'Baca Hiragana/Katakana di hati → Reveal Romaji + Audio JP',
        instruction: 'Baca teks Jepang di hati, lalu cek pelafalannya'
      },
      {
        id: 2,
        shortTitle: 'Terjemah → ID',
        title: 'Tahap 2: Terjemah ke Indonesia',
        difficulty: '★★☆☆',
        desc: 'Dengar TTS Jepang → Tebak arti di otak → Reveal Indonesia',
        instruction: 'Dengar kalimat Jepang, tebak arti Indonesianya'
      },
      {
        id: 3,
        shortTitle: 'Terjemah → JP',
        title: 'Tahap 3: Tebak Bahasa Jepang',
        difficulty: '★★★☆',
        desc: 'Dengar/baca Indonesia → Rangkai JP di otak → Reveal JP',
        instruction: 'Ubah kalimat Indonesia ini ke Bahasa Jepang di otak'
      },
      {
        id: 4,
        shortTitle: 'Dikte Audio',
        title: 'Tahap 4: Dikte & Ingat',
        difficulty: '★★★★',
        desc: 'Dengar audio JP saja → Rangkai kalimat & partikel → Reveal',
        instruction: 'Dengarkan dikte audio Jepang & bayangkan tulisannya'
      }
    ]);

    const selectedStageId = ref(1);
    const shuffleMode = ref(false);
    const stage2ShowText = ref(false);

    // Hands-free mode (tahap 2 & 3): play audio -> jeda menebak -> reveal -> kartu berikutnya
    const autoMode = ref(false);
    const AUTO_NEXT_DELAY_MS = 1500;
    const AUTO_NEXT_STAGE_DELAY_MS = 2000;
    let autoToken = 0;
    let autoTimer = null;

    // Gameplay Deck & Evaluation State
    const activeDeck = ref([]);
    const currentIndex = ref(0);
    const isRevealed = ref(false);
    const reviewQueueCount = ref(0);
    // Mastery keys are "bab-xxx:id"; legacy numeric ids belonged to bab-001
    const masteredIds = ref(
      JSON.parse(localStorage.getItem('kanamind_mastered_b1') || '[]')
        .map(v => (typeof v === 'number' ? `bab-001:${v}` : v))
    );
    const masteredCount = computed(() =>
      sentences.value.filter(s => masteredIds.value.includes(s.uid)).length
    );
    const sessionCorrect = ref(0);
    const sessionTotal = ref(0);

    // Orientation, Device & Fullscreen State
    const isPortrait = ref(false);
    const isDesktop = ref(false);
    const bypassBlocker = ref(false);
    const isFullscreen = ref(false);

    // Audio & Visual Feedback State
    const sfxEnabled = ref(true);
    const isSpeaking = ref(false);
    const ttsStatusText = ref('TTS Siap');
    const flashTrigger = ref(false);
    const flashKey = ref(0);
    const statusToast = ref('');
    let audioCtx = null;

    // Computed Properties
    const showDeviceBlocker = computed(() => isPortrait.value || isDesktop.value);

    const currentStage = computed(() =>
      stages.value.find(s => s.id === selectedStageId.value) || stages.value[0]
    );

    const currentCard = computed(() =>
      activeDeck.value[currentIndex.value] || sentences.value[0]
    );

    const progressPercent = computed(() => {
      if (!activeDeck.value.length) return 0;
      return Math.round(((currentIndex.value + 1) / activeDeck.value.length) * 100);
    });

    const sessionAccuracy = computed(() => {
      if (sessionTotal.value === 0) return 100;
      return Math.round((sessionCorrect.value / sessionTotal.value) * 100);
    });

    const audioButtonLabel = computed(() => {
      if (selectedStageId.value === 3 && !isRevealed.value) return 'Suara ID';
      if (selectedStageId.value === 4) return 'Putar Dikte';
      return 'Putar JP';
    });

    // Web Audio API Synthesizer for Subtle Tactile Clicks & Chimes
    function initAudioContext() {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
    }

    function playTone(freq = 520, duration = 0.045, type = 'sine', gainVal = 0.08) {
      if (!sfxEnabled.value) return;
      try {
        initAudioContext();
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
      } catch (e) {
        // Ignore audio errors on restricted devices
      }
    }

    function playClick() {
      playTone(600, 0.035, 'triangle', 0.07);
    }

    function playRevealSound() {
      playTone(540, 0.06, 'sine', 0.08);
      setTimeout(() => playTone(760, 0.08, 'sine', 0.07), 45);
    }

    function playSuccessSound() {
      playTone(660, 0.06, 'sine', 0.08);
      setTimeout(() => playTone(880, 0.1, 'sine', 0.09), 55);
    }

    function triggerVisualFlash() {
      flashKey.value++;
      flashTrigger.value = true;
      setTimeout(() => {
        flashTrigger.value = false;
      }, 280);
    }

    // Rank voices by how natural they sound (neural/online > Google > premium/enhanced > local)
    function pickNaturalVoice(lang) {
      const prefix = lang.split('-')[0].toLowerCase();
      const scoreVoice = (v) => {
        const name = v.name.toLowerCase();
        let score = 0;
        if (v.lang.toLowerCase() === lang.toLowerCase()) score += 2;
        if (name.includes('natural') || name.includes('neural')) score += 6;
        if (name.includes('online')) score += 4;
        if (name.includes('google')) score += 4;
        if (name.includes('premium') || name.includes('enhanced')) score += 3;
        if (!v.localService) score += 1;
        return score;
      };
      const candidates = window.speechSynthesis.getVoices()
        .filter(v => v.lang.toLowerCase().startsWith(prefix));
      if (!candidates.length) return null;
      return candidates.reduce((best, v) => (scoreVoice(v) > scoreVoice(best) ? v : best));
    }

    // Web Speech API (TTS) Handler
    function speakText(text, lang = 'ja-JP', rate = 0.95, onDone = null) {
      if (!('speechSynthesis' in window)) {
        ttsStatusText.value = 'Browser tidak mendukung TTS';
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.rate = rate;
        utterance.pitch = 1.0;

        // Prefer native Japanese or Indonesian voice if available
        const matchedVoice = pickNaturalVoice(lang);
        if (matchedVoice) utterance.voice = matchedVoice;

        utterance.onstart = () => {
          isSpeaking.value = true;
          ttsStatusText.value = lang === 'ja-JP' ? `Memutar JP (${rate}x)` : 'Memutar ID';
        };
        utterance.onend = () => {
          isSpeaking.value = false;
          ttsStatusText.value = 'TTS Siap';
          if (onDone) onDone();
        };
        utterance.onerror = () => {
          isSpeaking.value = false;
          ttsStatusText.value = 'Audio siap diputar ulang';
        };

        window.speechSynthesis.speak(utterance);
      } catch (err) {
        isSpeaking.value = false;
        ttsStatusText.value = 'Gagal memutar TTS';
      }
    }

    function playPrimaryAudio() {
      playClick();
      const card = currentCard.value;
      if (!card) return;

      if (selectedStageId.value === 3 && !isRevealed.value) {
        speakText(card.id_text, 'id-ID', 1.0);
      } else {
        speakText(card.jp, 'ja-JP', 0.95);
      }
    }

    function playSlowAudio() {
      playClick();
      const card = currentCard.value;
      if (!card) return;
      speakText(card.jp, 'ja-JP', 0.62);
    }

    // Auto-play audio based on stage rules when card loads
    function autoTriggerStageAudio() {
      const card = currentCard.value;
      if (!card) return;
      cancelAutoStep();
      const token = autoToken;
      setTimeout(() => {
        if (token !== autoToken) return;
        if (selectedStageId.value === 2 || selectedStageId.value === 4) {
          speakText(card.jp, 'ja-JP', 0.95, () => onAutoAudioDone(token));
        } else if (selectedStageId.value === 3) {
          speakText(card.id_text, 'id-ID', 1.0, () => onAutoAudioDone(token));
        }
      }, 180);
    }

    function cancelAutoStep() {
      autoToken++;
      clearTimeout(autoTimer);
      autoTimer = null;
    }

    function runAutoStep(token, ms, fn) {
      clearTimeout(autoTimer);
      autoTimer = setTimeout(() => {
        if (token === autoToken && autoMode.value) fn();
      }, ms);
    }

    // Jeda menebak: 2 detik dasar + 0,25 detik per karakter jawaban (4–12 detik)
    function guessPauseMs(answerText) {
      const len = [...answerText].length;
      return Math.min(12000, Math.max(4000, 2000 + 250 * len));
    }

    function isAutoStage() {
      return selectedStageId.value === 2 || selectedStageId.value === 3;
    }

    function onAutoAudioDone(token) {
      if (token !== autoToken || !autoMode.value || isRevealed.value || !isAutoStage()) return;
      const card = currentCard.value;
      const answer = selectedStageId.value === 2 ? card.id_text : card.jp;
      runAutoStep(token, guessPauseMs(answer), () => {
        doReveal(() => runAutoStep(token, AUTO_NEXT_DELAY_MS, nextCard));
      });
    }

    function toggleAutoMode() {
      playClick();
      autoMode.value = !autoMode.value;
      if (!autoMode.value) {
        cancelAutoStep();
        window.speechSynthesis && window.speechSynthesis.cancel();
        return;
      }
      if (!isAutoStage()) return;
      if (isRevealed.value) {
        runAutoStep(autoToken, AUTO_NEXT_DELAY_MS, nextCard);
      } else {
        autoTriggerStageAudio();
      }
    }

    // Game Flow Controls
    function selectStage(stage) {
      playClick();
      selectedStageId.value = stage.id;
    }

    function startGame() {
      if (!sentences.value.length) return;
      playSuccessSound();
      triggerVisualFlash();
      let list = [...sentences.value];
      if (shuffleMode.value) {
        for (let i = list.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
      }
      activeDeck.value = list;
      currentIndex.value = 0;
      isRevealed.value = false;
      reviewQueueCount.value = 0;
      sessionCorrect.value = 0;
      sessionTotal.value = 0;
      screen.value = 'play';
      autoTriggerStageAudio();
    }

    function revealAnswer() {
      cancelAutoStep();
      doReveal(null);
    }

    function doReveal(onFinished) {
      if (isRevealed.value) return;
      isRevealed.value = true;
      playRevealSound();
      triggerVisualFlash();

      // After reveal: play Japanese, pause briefly, then play the Indonesian meaning
      const card = currentCard.value;
      speakText(card.jp, 'ja-JP', 0.95, () => {
        setTimeout(() => speakText(card.id_text, 'id-ID', 1.0, onFinished), 100);
      });
    }

    function rateCard(remembered) {
      cancelAutoStep();
      sessionTotal.value++;
      const card = currentCard.value;

      if (remembered) {
        playSuccessSound();
        sessionCorrect.value++;
        if (!masteredIds.value.includes(card.uid)) {
          masteredIds.value.push(card.uid);
          localStorage.setItem('kanamind_mastered_b1', JSON.stringify(masteredIds.value));
        }
      } else {
        playClick();
        // Re-insert card 3 positions ahead for brain reinforcement
        const insertPos = Math.min(currentIndex.value + 3, activeDeck.value.length);
        activeDeck.value.splice(insertPos, 0, { ...card });
        reviewQueueCount.value++;
      }

      triggerVisualFlash();
      nextCard();
    }

    function nextCard() {
      window.speechSynthesis && window.speechSynthesis.cancel();
      isSpeaking.value = false;
      if (currentIndex.value < activeDeck.value.length - 1) {
        currentIndex.value++;
        isRevealed.value = false;
        autoTriggerStageAudio();
      } else {
        screen.value = 'complete';
        playSuccessSound();
        if (autoMode.value && selectedStageId.value === 2) {
          runAutoStep(autoToken, AUTO_NEXT_STAGE_DELAY_MS, nextStage);
        }
      }
    }

    function prevCard() {
      if (currentIndex.value > 0) {
        playClick();
        cancelAutoStep();
        window.speechSynthesis && window.speechSynthesis.cancel();
        currentIndex.value--;
        isRevealed.value = false;
        if (autoMode.value && isAutoStage()) autoTriggerStageAudio();
      }
    }

    function nextStage() {
      if (selectedStageId.value < 4) {
        selectedStageId.value++;
        startGame();
      }
    }

    function goHome() {
      playClick();
      cancelAutoStep();
      window.speechSynthesis && window.speechSynthesis.cancel();
      screen.value = 'home';
    }

    function resetProgress() {
      playClick();
      masteredIds.value = [];
      localStorage.removeItem('kanamind_mastered_b1');
      showToast('Progres direset');
    }

    function toggleSfx() {
      sfxEnabled.value = !sfxEnabled.value;
      if (sfxEnabled.value) playClick();
    }

    function showToast(msg) {
      statusToast.value = msg;
      setTimeout(() => { statusToast.value = ''; }, 2500);
    }

    // Viewport, Orientation & Fullscreen Detection
    function checkViewport() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      isPortrait.value = h > w;
      // Enforce mobile-only landscape viewport (typical mobile landscape max width <= 960px)
      isDesktop.value = w > 960 && h > 540;
    }

    async function toggleFullscreen() {
      playClick();
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => { });
          }
        } else {
          await document.exitFullscreen();
        }
      } catch (e) {
        showToast('Fullscreen dibatasi browser');
      }
    }

    async function requestLandscapeFullscreen() {
      playClick();
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
        if (window.screen.orientation && window.screen.orientation.lock) {
          await window.screen.orientation.lock('landscape');
        }
      } catch (e) {
        // Fallback if device browser blocks programmatic orientation lock
      }
      checkViewport();
    }

    function enableBypass() {
      playClick();
      bypassBlocker.value = true;
    }

    function handleFullscreenChange() {
      isFullscreen.value = !!document.fullscreenElement;
    }

    onMounted(() => {
      checkViewport();
      loadChapters();
      window.addEventListener('resize', checkViewport);
      window.addEventListener('orientationchange', checkViewport);
      document.addEventListener('fullscreenchange', handleFullscreenChange);

      // Preload TTS voices
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
      }
    });

    onUnmounted(() => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    });

    return {
      screen,
      sentences,
      dataLoaded,
      selectedChapter,
      chapters,
      selectedChapterKeys,
      toggleChapter,
      masteredCount,
      stages,
      selectedStageId,
      shuffleMode,
      stage2ShowText,
      activeDeck,
      currentIndex,
      isRevealed,
      reviewQueueCount,
      masteredIds,
      sessionCorrect,
      sessionTotal,
      isPortrait,
      isDesktop,
      bypassBlocker,
      showDeviceBlocker,
      isFullscreen,
      sfxEnabled,
      isSpeaking,
      ttsStatusText,
      flashTrigger,
      flashKey,
      statusToast,
      currentStage,
      currentCard,
      progressPercent,
      sessionAccuracy,
      audioButtonLabel,
      playClick,
      playPrimaryAudio,
      playSlowAudio,
      selectStage,
      startGame,
      revealAnswer,
      autoMode,
      toggleAutoMode,
      rateCard,
      prevCard,
      nextStage,
      goHome,
      resetProgress,
      toggleSfx,
      toggleFullscreen,
      requestLandscapeFullscreen,
      enableBypass
    };
  }
}).mount('#app');
