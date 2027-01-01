/* Japanese test page - test-ja.js
 * Practice: play one phrase in two voices. Record the phrase and show the scores.
 * Voice check: score computer voices, with no microphone.
 * Plain JavaScript. The Azure SDK file loads before this file (js/vendor/).
 * The key stays in the storage of this browser. The code never logs the key.
 */
(function () {
  'use strict';

  var SDK = window.SpeechSDK;

  // ---------- Constants ----------
  var LANG = 'ja-JP';
  var PASS_ACCURACY = 75;
  var PASS_FLUENCY = 70;
  var SILENCE_MS = '1000';
  var RETRY_DELAYS = [2000, 4000, 8000];
  var VOICES = ['ja-JP-NanamiNeural', 'ja-JP-KeitaNeural'];
  var CHECK_JA_VOICE = 'ja-JP-NanamiNeural';
  var CHECK_EN_VOICE = 'en-US-JennyNeural';
  var STORE_KEY = 'spanish-azure-key';
  var STORE_REGION = 'spanish-azure-region';
  var STORE_PROFILE = 'spanish-test-ja-profile';
  var STORE_LOG = 'spanish-test-ja-log';

  // The same phrases for both profiles.
  var PHRASES = [
    { ja: 'すみません。', romaji: 'Sumimasen', en: 'Excuse me.' },
    { ja: '二人です。', romaji: 'Futari desu', en: 'Two people.' },
    { ja: '予約しています。', romaji: 'Yoyaku shite imasu', en: 'I have a reservation.' },
    { ja: 'おすすめは何ですか。', romaji: 'Osusume wa nan desu ka', en: 'What do you recommend?' },
    { ja: 'これを二つください。', romaji: 'Kore o futatsu kudasai', en: 'Two of these, please.' },
    { ja: 'お水をください。', romaji: 'Omizu o kudasai', en: 'Water, please.' },
    { ja: 'お会計をお願いします。', romaji: 'Okaikei o onegai shimasu', en: 'The check, please.' },
    { ja: '駅はどこですか。', romaji: 'Eki wa doko desu ka', en: 'Where is the station?' },
    { ja: 'この電車は京都に行きますか。', romaji: 'Kono densha wa Kyōto ni ikimasu ka', en: 'Does this train go to Kyoto?' },
    { ja: '切符を二枚お願いします。', romaji: 'Kippu o nimai onegai shimasu', en: 'Two tickets, please.' }
  ];

  // ---------- Parts in Latin letters ----------
  // Word pieces from the ten phrases. The longest match wins.
  var WORDS = {
    'すみません': 'sumimasen',
    '二人': 'futari', 'ふたり': 'futari', '人': 'ri',
    'です': 'desu',
    '予約': 'yoyaku', 'よやく': 'yoyaku', '予': 'yo', '約': 'yaku',
    'して': 'shite', 'います': 'imasu', 'ます': 'masu',
    'おすすめ': 'osusume',
    '何': 'nan', 'なん': 'nan',
    'これ': 'kore', 'この': 'kono',
    '二つ': 'futatsu', 'ふたつ': 'futatsu',
    'ください': 'kudasai',
    'お水': 'omizu', '水': 'mizu', 'みず': 'mizu',
    'お会計': 'okaikei', '会計': 'kaikei', 'かいけい': 'kaikei', '会': 'kai', '計': 'kei',
    'お願い': 'onegai', '願い': 'negai', 'ねがい': 'negai', '願': 'nega',
    'します': 'shimasu',
    '駅': 'eki', 'えき': 'eki',
    'どこ': 'doko',
    '電車': 'densha', 'でんしゃ': 'densha', '電': 'den', '車': 'sha',
    '京都': 'Kyōto', 'きょうと': 'Kyōto', '京': 'kyō', '都': 'to',
    '行き': 'iki', '行': 'i',
    '切符': 'kippu', 'きっぷ': 'kippu', '切': 'kip', '符': 'pu',
    '二枚': 'nimai', 'にまい': 'nimai', '二': 'ni', '枚': 'mai'
  };

  var KANA = {};
  (function () {
    var rows = [
      'あいうえお', 'a i u e o',
      'かきくけこ', 'ka ki ku ke ko',
      'がぎぐげご', 'ga gi gu ge go',
      'さしすせそ', 'sa shi su se so',
      'ざじずぜぞ', 'za ji zu ze zo',
      'たちつてと', 'ta chi tsu te to',
      'だぢづでど', 'da ji zu de do',
      'なにぬねの', 'na ni nu ne no',
      'はひふへほ', 'ha hi fu he ho',
      'ばびぶべぼ', 'ba bi bu be bo',
      'ぱぴぷぺぽ', 'pa pi pu pe po',
      'まみむめも', 'ma mi mu me mo',
      'やゆよ', 'ya yu yo',
      'らりるれろ', 'ra ri ru re ro',
      'わをん', 'wa o n'
    ];
    for (var r = 0; r < rows.length; r += 2) {
      var sounds = rows[r + 1].split(' ');
      for (var i = 0; i < sounds.length; i++) { KANA[rows[r].charAt(i)] = sounds[i]; }
    }
    // Two-character sounds with a small ya, yu, or yo.
    var bases = { 'き': 'ky', 'ぎ': 'gy', 'し': 'sh', 'じ': 'j', 'ち': 'ch', 'ぢ': 'j', 'に': 'ny',
      'ひ': 'hy', 'び': 'by', 'ぴ': 'py', 'み': 'my', 'り': 'ry' };
    Object.keys(bases).forEach(function (b) {
      KANA[b + 'ゃ'] = bases[b] + 'a';
      KANA[b + 'ゅ'] = bases[b] + 'u';
      KANA[b + 'ょ'] = bases[b] + 'o';
    });
  })();

  // Change katakana to hiragana. The long mark stays.
  function toHiragana(s) {
    return s.replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }

  function toRomaji(token, n) {
    var unknown = 'part ' + n;
    var s = String(token || '').replace(/[\s。、．，？！「」『』・…〜.,?!'"():;\-]/g, '');
    if (!s) { return unknown; }
    if (s === 'は' || s === 'ハ') { return 'wa'; }

    var out = '';
    var double = false;
    var i = 0;
    while (i < s.length) {
      var piece = null;
      var len = 0;
      for (var l = s.length - i; l > 0; l--) {
        var part = s.substr(i, l);
        if (WORDS.hasOwnProperty(part)) { piece = WORDS[part]; len = l; break; }
      }
      if (piece === null) {
        var two = toHiragana(s.substr(i, 2));
        var one = toHiragana(s.charAt(i));
        if (two.length === 2 && KANA.hasOwnProperty(two)) {
          piece = KANA[two]; len = 2;
        } else if (KANA.hasOwnProperty(one)) {
          piece = KANA[one]; len = 1;
        } else if (one === 'っ') {
          double = true; i += 1; continue;
        } else if (one === 'ー' && /[aiueo]$/.test(out)) {
          piece = out.charAt(out.length - 1); len = 1;
        } else {
          return unknown;
        }
      }
      if (double) {
        piece = (piece.indexOf('ch') === 0 ? 't' : piece.charAt(0)) + piece;
        double = false;
      }
      out += piece;
      i += len;
    }
    return out || unknown;
  }

  // ---------- Small helpers ----------
  function $(id) { return document.getElementById(id); }

  function store(name, value) {
    try {
      if (value === null) { localStorage.removeItem(name); } else { localStorage.setItem(name, value); }
      return true;
    } catch (e) { return false; }
  }
  function load(name) {
    try { return localStorage.getItem(name); } catch (e) { return null; }
  }

  // Remove the key from any text before the page shows the text.
  function redact(text) {
    var s = String(text == null ? '' : text);
    var key = load(STORE_KEY);
    if (key && key.length > 5) { s = s.split(key).join('[key hidden]'); }
    return s;
  }

  var JAPANESE = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/g;

  // Status lines show Latin letters only.
  function setStatus(el, text, isError) {
    el.textContent = String(text || '').replace(JAPANESE, '');
    if (isError) { el.classList.add('error'); } else { el.classList.remove('error'); }
  }

  function getCredentials() {
    var key = (load(STORE_KEY) || '').trim();
    var region = (load(STORE_REGION) || '').replace(/\s+/g, '').toLowerCase();
    if (!key || !region) { return null; }
    return { key: key, region: region };
  }

  // Turn an error text from Azure or the browser into a clear message.
  function explainError(raw) {
    var t = redact(raw);
    var lower = t.toLowerCase();
    if (lower.indexOf('permission') !== -1 || lower.indexOf('notallowed') !== -1 ||
        (lower.indexOf('denied') !== -1 && lower.indexOf('microphone') !== -1)) {
      return 'No microphone permission. Allow the microphone for this page in Safari. Then tap Record again.';
    }
    if (/status\w*\W*(401|403)/.test(lower) || lower.indexOf('authentication') !== -1 || lower.indexOf('unauthorized') !== -1 ||
        lower.indexOf('forbidden') !== -1) {
      return 'Azure did not accept the key or the region. Check both in Settings.';
    }
    if (isTooManyText(lower)) {
      return 'Too many requests. Wait 10 seconds. Then try again.';
    }
    if (lower.indexOf('network') !== -1 || lower.indexOf('failed to fetch') !== -1 ||
        lower.indexOf('websocket') !== -1 || lower.indexOf('connection') !== -1 ||
        lower.indexOf('offline') !== -1) {
      return 'No network, or Azure cannot be reached. Check the connection and the region. Then try again.';
    }
    return 'Error: ' + t;
  }

  function isTooManyText(text) {
    var lower = String(text).toLowerCase();
    return /status\w*\W*429/.test(lower) || lower.indexOf('too many') !== -1 ||
      lower.indexOf('concurrent') !== -1 || lower.indexOf('throttl') !== -1;
  }

  function safeClose(obj) {
    try { if (obj && obj.close) { obj.close(); } } catch (e) { /* ignore */ }
  }

  function seconds(ms) { return Number((ms / 1000).toFixed(1)); }

  function isStandalone() {
    return window.navigator.standalone === true ||
      !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  // ---------- State ----------
  var mode = 'idle'; // 'idle', 'recording', 'loading', or 'check'

  function phraseIndex() { return Number($('phrase').value) || 0; }

  function updateControls() {
    var idle = mode === 'idle';
    var i = phraseIndex();
    $('profile').disabled = !idle;
    $('phrase').disabled = !idle;
    $('prevPhrase').disabled = !idle || i === 0;
    $('nextPhrase').disabled = !idle || i === PHRASES.length - 1;
    $('loadVoices').disabled = !idle;
    $('recordBtn').disabled = !(idle || mode === 'recording');
    $('checkBtn').disabled = !(idle || mode === 'check');

    var buttons = document.querySelectorAll('button.play');
    for (var b = 0; b < buttons.length; b++) {
      var has = !!clips[i + '|' + buttons[b].getAttribute('data-voice')];
      buttons[b].disabled = !has || mode === 'recording';
    }
  }

  function setMode(next) {
    mode = next;
    var recording = next === 'recording';
    $('recordBtn').textContent = recording ? 'Recording… tap to cancel' : 'Record';
    $('recordBtn').classList.toggle('recording', recording);
    $('checkBtn').textContent = next === 'check' ? 'Stop voice check' : 'Run voice check';
    $('busy').hidden = true;
    updateControls();
  }

  // ---------- Settings ----------
  function initSettings() {
    // The key is not put back in the field. The field shows only that a key exists.
    function showKeyState() {
      $('azureKey').value = '';
      $('azureKey').placeholder = load(STORE_KEY) ? 'Key saved on this device' : 'Paste the key here';
    }
    showKeyState();
    $('azureRegion').value = load(STORE_REGION) || '';
    if (getCredentials()) { setStatus($('settingsStatus'), 'A key is saved on this device.'); }

    $('saveSettings').addEventListener('click', function () {
      var key = $('azureKey').value.trim() || (load(STORE_KEY) || '');
      var region = $('azureRegion').value.replace(/\s+/g, '').toLowerCase();
      var status = $('settingsStatus');
      if (!key || !region) {
        setStatus(status, 'Type the key and the region. Then tap Save.', true);
        return;
      }
      var okKey = store(STORE_KEY, key);
      var okRegion = store(STORE_REGION, region);
      if (okKey && okRegion) {
        showKeyState();
        $('azureRegion').value = region;
        setStatus(status, 'Saved on this device.');
      } else {
        setStatus(status, 'Safari did not save the settings. Turn off Private Browsing and try again.', true);
      }
    });

    $('clearKey').addEventListener('click', function () {
      store(STORE_KEY, null);
      showKeyState();
      setStatus($('settingsStatus'), 'The key is gone from this device.');
    });

    var profile = load(STORE_PROFILE);
    if (profile === 'cade' || profile === 'casey') { $('profile').value = profile; }
    $('profile').addEventListener('change', function () {
      store(STORE_PROFILE, $('profile').value);
      $('resultBox').hidden = true;
      setStatus($('recordStatus'), '');
    });
  }

  // ---------- Phrases ----------
  function fillPhrases() {
    PHRASES.forEach(function (p, i) {
      var opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = (i + 1) + '. ' + p.romaji;
      $('phrase').appendChild(opt);
    });
    $('phrase').value = '0';
  }

  function showPhrase() {
    var i = phraseIndex();
    $('romaji').textContent = PHRASES[i].romaji;
    $('english').textContent = PHRASES[i].en;
    $('resultBox').hidden = true;
    setStatus($('recordStatus'), '');
    stopPlayer();
    var ready = VOICES.every(function (v) { return !!clips[i + '|' + v]; });
    setStatus($('voiceStatus'), ready ? 'Voices ready. Tap a play button.' : '');
    updateControls();
  }

  function stepPhrase(step) {
    var i = phraseIndex() + step;
    if (i < 0 || i >= PHRASES.length) { return; }
    $('phrase').value = String(i);
    showPhrase();
  }

  // ---------- Voices ----------
  var clips = {}; // 'phrase index|voice name' -> ArrayBuffer
  var currentUrl = null;

  // Wait. A stop of the voice check ends the wait at once.
  function sleep(ms, run) {
    return new Promise(function (resolve) {
      var timer = setTimeout(resolve, ms);
      if (run) { run.abort = function () { clearTimeout(timer); resolve(); }; }
    });
  }

  function synthesizeOnce(text, voice, format, creds, run) {
    return new Promise(function (resolve) {
      var synth = null;
      var done = false;
      function finish(outcome) {
        if (done) { return; }
        done = true;
        safeClose(synth);
        resolve(outcome);
      }
      if (run) { run.abort = function () { finish({ ok: false, error: 'Stopped.' }); }; }
      try {
        var cfg = SDK.SpeechConfig.fromSubscription(creds.key, creds.region);
        cfg.speechSynthesisVoiceName = voice;
        cfg.speechSynthesisOutputFormat = format;
        synth = new SDK.SpeechSynthesizer(cfg, null); // null: no auto play, we get the data
        synth.speakTextAsync(
          text,
          function (res) {
            var ok = res.reason === SDK.ResultReason.SynthesizingAudioCompleted;
            var tooMany = false;
            if (!ok) {
              try {
                tooMany = SDK.CancellationDetails.fromResult(res).ErrorCode === SDK.CancellationErrorCode.TooManyRequests;
              } catch (e) { tooMany = false; }
            }
            finish({ ok: ok, data: ok ? res.audioData : null, error: ok ? '' : (res.errorDetails || 'Voice request failed.'), tooMany: tooMany });
          },
          function (err) { finish({ ok: false, error: String(err) }); }
        );
      } catch (e2) {
        finish({ ok: false, error: String(e2 && e2.message ? e2.message : e2) });
      }
    });
  }

  // Get one voice clip from Azure. Retry up to three times on "too many requests".
  async function synthesize(text, voice, format, creds, statusEl, run) {
    for (var attempt = 0; ; attempt++) {
      var outcome = await synthesizeOnce(text, voice, format, creds, run);
      if (outcome.ok) { return outcome.data; }
      var tooMany = outcome.tooMany || isTooManyText(redact(outcome.error));
      if (tooMany && attempt < RETRY_DELAYS.length && !(run && run.stopped)) {
        setStatus(statusEl, 'Azure says too many requests. Waiting ' + (RETRY_DELAYS[attempt] / 1000) + ' seconds…');
        await sleep(RETRY_DELAYS[attempt], run);
        if (!(run && run.stopped)) { continue; }
      }
      throw new Error(tooMany ? '429 Too many requests' : outcome.error);
    }
  }

  async function loadVoices() {
    if (mode !== 'idle') { return; }
    var status = $('voiceStatus');
    var creds = getCredentials();
    if (!creds) {
      setStatus(status, 'The key or the region is missing. Type both in Settings. Then tap Save.', true);
      $('settings').scrollIntoView();
      return;
    }
    if (!SDK) {
      setStatus(status, 'The Azure file did not load. Reload the page.', true);
      return;
    }
    var i = phraseIndex();
    setMode('loading');
    setStatus(status, 'Loading the voices…');
    try {
      for (var v = 0; v < VOICES.length; v++) {
        var id = i + '|' + VOICES[v];
        if (!clips[id]) {
          clips[id] = await synthesize(PHRASES[i].ja, VOICES[v],
            SDK.SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3, creds, status, null);
        }
      }
      setStatus(status, 'Voices ready. Tap a play button.');
    } catch (e) {
      setStatus(status, explainError(e && e.message ? e.message : e), true);
    }
    setMode('idle');
  }

  function stopPlayer() {
    try { $('player').pause(); } catch (e) { /* ignore */ }
  }

  // Each play starts from a tap. Safari blocks sound that does not start from a tap.
  function playClip(voice, rate) {
    var data = clips[phraseIndex() + '|' + voice];
    if (!data || mode === 'recording') { return; }
    var player = $('player');
    if (currentUrl) { URL.revokeObjectURL(currentUrl); }
    currentUrl = URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' }));
    player.src = currentUrl;
    player.defaultPlaybackRate = rate;
    player.playbackRate = rate;
    if ('preservesPitch' in player) { player.preservesPitch = true; }
    if ('webkitPreservesPitch' in player) { player.webkitPreservesPitch = true; }
    var p = player.play();
    if (p && p.catch) {
      p.catch(function (e) {
        if (e && e.name === 'AbortError') { return; } // a new tap or a recording stopped this clip
        setStatus($('voiceStatus'), 'The browser did not play the sound: ' + redact(e && e.message ? e.message : e), true);
      });
    }
  }

  // ---------- Recognizer and results ----------
  // Scripted mode: the phrase is the reference text. Scale 0-100. Miscue on.
  function createRecognizer(creds, audioConfig, refText) {
    var speechConfig = SDK.SpeechConfig.fromSubscription(creds.key, creds.region);
    speechConfig.speechRecognitionLanguage = LANG;
    speechConfig.setProperty(SDK.PropertyId.Speech_SegmentationSilenceTimeoutMs, SILENCE_MS);
    var recognizer = new SDK.SpeechRecognizer(speechConfig, audioConfig);
    try {
      var pa = new SDK.PronunciationAssessmentConfig(
        refText,
        SDK.PronunciationAssessmentGradingSystem.HundredMark,
        SDK.PronunciationAssessmentGranularity.Phoneme,
        true
      );
      pa.applyTo(recognizer);
    } catch (e) {
      safeClose(recognizer);
      throw e;
    }
    return recognizer;
  }

  // Sort one result: 'ok', 'not-heard', or 'error'.
  function classify(result) {
    var R = SDK.ResultReason;
    if (result.reason === R.RecognizedSpeech) { return { kind: 'ok' }; }
    if (result.reason === R.NoMatch) { return { kind: 'not-heard' }; }
    if (result.reason !== R.Canceled) { return { kind: 'error', message: 'Unexpected result from Azure. Try again.' }; }

    var details = SDK.CancellationDetails.fromResult(result);
    var code = SDK.CancellationErrorCode;
    if (SDK.CancellationReason && details.reason === SDK.CancellationReason.EndOfStream) { return { kind: 'not-heard' }; }
    if (details.ErrorCode === code.AuthenticationFailure || details.ErrorCode === code.Forbidden) {
      return { kind: 'error', message: 'Azure did not accept the key or the region. Check both in Settings.' };
    }
    if (details.ErrorCode === code.TooManyRequests) {
      return { kind: 'error', tooMany: true, message: 'Too many requests. Wait 10 seconds. Then try again.' };
    }
    if (details.ErrorCode === code.ConnectionFailure) {
      return {
        kind: 'error',
        tooMany: isTooManyText(details.errorDetails || ''),
        message: 'No network, or Azure cannot be reached. Check the connection and the region. Then try again.'
      };
    }
    var text = details.errorDetails || 'The recording stopped with an error.';
    return { kind: 'error', tooMany: isTooManyText(text), message: explainError(text) };
  }

  function num(v) { return typeof v === 'number' ? Math.round(v) : null; }

  function readScores(result) {
    var rawText = '';
    try {
      rawText = result.properties.getProperty(SDK.PropertyId.SpeechServiceResponse_JsonResult) || '';
    } catch (e) { rawText = ''; }
    var raw = null;
    try { raw = JSON.parse(rawText); } catch (e2) { raw = null; }

    var pr = null;
    try { pr = SDK.PronunciationAssessmentResult.fromResult(result); } catch (e3) { pr = null; }

    function score(name) {
      try { return pr ? num(pr[name]) : null; } catch (e) { return null; }
    }

    var words = [];
    try { words = pr ? (pr.detailResult.Words || []) : []; } catch (e4) { words = []; }
    if (!words.length && raw && raw.NBest && raw.NBest[0] && raw.NBest[0].Words) {
      words = raw.NBest[0].Words;
    }

    var parts = words.map(function (w, i) {
      var wpa = w.PronunciationAssessment || {};
      return {
        w: w.Word,
        r: toRomaji(w.Word, i + 1),
        s: num(wpa.AccuracyScore),
        e: wpa.ErrorType || 'None',
        p: (w.Phonemes || []).map(function (p) {
          return num(p.PronunciationAssessment && p.PronunciationAssessment.AccuracyScore);
        })
      };
    });

    var out = {
      pron: score('pronunciationScore'),
      accuracy: score('accuracyScore'),
      fluency: score('fluencyScore'),
      completeness: score('completenessScore'),
      parts: parts,
      omitted: parts.filter(function (p) { return p.e === 'Omission'; }),
      inserted: parts.filter(function (p) { return p.e === 'Insertion'; }),
      heard: result.text || '',
      audioSeconds: typeof result.duration === 'number' ? seconds(result.duration / 10000) : null,
      rawText: raw ? JSON.stringify(raw, null, 2) : (rawText || '(no JSON returned)')
    };
    out.hasScores = out.accuracy !== null && out.pron !== null;
    // Compare the rounded scores.
    out.pass = out.hasScores && out.accuracy >= PASS_ACCURACY && out.fluency >= PASS_FLUENCY && out.omitted.length === 0;
    return out;
  }

  function logEntry(type, profile, index, outcome, r, extra) {
    var ok = r && r.hasScores;
    var entry = {
      type: type,
      time: new Date().toISOString(),
      profile: profile,
      phrase: index + 1,
      romaji: PHRASES[index].romaji,
      outcome: outcome,
      pron: ok ? r.pron : null,
      accuracy: ok ? r.accuracy : null,
      fluency: ok ? r.fluency : null,
      completeness: ok ? r.completeness : null,
      omitted: r ? r.omitted.length : 0,
      inserted: r ? r.inserted.length : 0,
      pass: r ? r.pass : false,
      secondsTapToResult: null,
      secondsSpeechEndToResult: null,
      audioSeconds: r ? r.audioSeconds : null,
      heard: r ? r.heard : '',
      parts: r ? r.parts : [],
      device: navigator.userAgent,
      standalone: isStandalone()
    };
    Object.keys(extra).forEach(function (k) { entry[k] = extra[k]; });
    addLog(entry);
  }

  // ---------- Record and score ----------
  var rec = {
    recognizer: null,
    audioConfig: null,
    index: 0,
    profile: '',
    tTap: 0,
    tSpeechEnd: 0,
    finished: true
  };

  function closeRecognizer() {
    safeClose(rec.recognizer);
    safeClose(rec.audioConfig);
    rec.recognizer = null;
    rec.audioConfig = null;
  }

  function endRecording(message, isError) {
    rec.finished = true;
    closeRecognizer();
    setMode('idle');
    setStatus($('recordStatus'), message, isError);
  }

  function startRecording() {
    var creds = getCredentials();
    if (!creds) {
      setStatus($('recordStatus'), 'The key or the region is missing. Type both in Settings. Then tap Save.', true);
      $('settings').scrollIntoView();
      return;
    }
    if (!SDK) {
      setStatus($('recordStatus'), 'The Azure file did not load. Reload the page.', true);
      return;
    }

    stopPlayer();
    rec.index = phraseIndex();
    rec.profile = $('profile').value;
    rec.finished = false;
    rec.tSpeechEnd = 0;
    rec.tTap = performance.now();
    $('resultBox').hidden = true;
    setStatus($('recordStatus'), 'Allow the microphone if Safari asks. Then say the phrase.');
    setMode('recording');

    var recognizer;
    try {
      rec.audioConfig = SDK.AudioConfig.fromDefaultMicrophoneInput();
      recognizer = createRecognizer(creds, rec.audioConfig, PHRASES[rec.index].ja);
    } catch (e) {
      endRecording(explainError(e && e.message ? e.message : e), true);
      return;
    }
    rec.recognizer = recognizer;

    var mine = recognizer; // callbacks of an old recording must not change a new recording
    recognizer.speechEndDetected = function () {
      if (rec.recognizer !== mine) { return; }
      rec.tSpeechEnd = performance.now();
      if (!rec.finished) { $('busy').hidden = false; }
    };

    // Single-shot recognition: one result for one phrase.
    try {
      recognizer.recognizeOnceAsync(
        function (result) {
          if (rec.finished || rec.recognizer !== mine) { return; }
          var tDone = performance.now();
          rec.finished = true;
          closeRecognizer();
          setMode('idle');
          try {
            handleResult(result, tDone);
          } catch (e) {
            setStatus($('recordStatus'), explainError(e && e.message ? e.message : e), true);
          }
        },
        function (err) {
          if (rec.finished || rec.recognizer !== mine) { return; }
          endRecording(explainError(err), true);
        }
      );
    } catch (e2) {
      endRecording(explainError(e2 && e2.message ? e2.message : e2), true);
    }
  }

  function cancelRecording() {
    if (rec.finished) { return; }
    endRecording('Recording cancelled.');
  }

  function fmtSeconds(s) { return s === null ? '-' : s.toFixed(1) + ' s'; }

  function handleResult(result, tDone) {
    var sorted = classify(result);
    var times = {
      secondsTapToResult: seconds(tDone - rec.tTap),
      secondsSpeechEndToResult: rec.tSpeechEnd ? seconds(tDone - rec.tSpeechEnd) : null
    };
    if (sorted.kind === 'not-heard') {
      setStatus($('recordStatus'), 'No speech found. Tap Record. Then speak after the tap.', true);
      logEntry('recording', rec.profile, rec.index, 'not-heard', null, times);
      return;
    }
    if (sorted.kind === 'error') {
      setStatus($('recordStatus'), sorted.message, true);
      return;
    }
    setStatus($('recordStatus'), 'Done.');
    var r = readScores(result);
    showScores(r, times);
    logEntry('recording', rec.profile, rec.index, r.hasScores ? 'scored' : 'no-scores', r, times);
  }

  function colorClass(score) {
    if (score >= 80) { return 'green'; }
    if (score >= 60) { return 'yellow'; }
    return 'red';
  }

  function listParts(list) {
    if (!list.length) { return '0'; }
    return list.length + ' (' + list.map(function (p) { return p.r; }).join(', ') + ')';
  }

  function showScores(r, times) {
    $('technical').open = false;
    $('rawJson').textContent = r.rawText;
    $('heard').textContent = r.heard;

    var warning = $('scoreWarning');
    warning.hidden = r.hasScores;
    warning.textContent = r.hasScores ? '' : 'Azure returned text but no pronunciation scores.';

    var box = $('parts');
    box.innerHTML = '';
    r.parts.forEach(function (part) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'word ' + (part.s === null ? '' : colorClass(part.s));
      if (part.e === 'Omission') { btn.classList.add('omitted'); }
      if (part.e === 'Insertion') { btn.classList.add('inserted'); }
      btn.textContent = part.r;
      btn.addEventListener('click', function () {
        var text = part.r + ': score ' + (part.s === null ? 'none' : part.s) + '. Error type: ' + part.e + '.';
        if (part.p.length) {
          text += ' Sound scores: ' + part.p.map(function (s) { return s === null ? '?' : s; }).join(', ') + '.';
        }
        setStatus($('partDetail'), text);
      });
      box.appendChild(btn);
    });
    setStatus($('partDetail'), '');

    var verdict = $('verdict');
    verdict.textContent = !r.hasScores ? 'No score.' : (r.pass ? 'Pass' : 'Fail');
    verdict.className = 'verdict ' + (r.pass ? 'pass' : 'fail');

    function shown(v) { return v === null ? '-' : String(v); }
    $('sPron').textContent = shown(r.pron);
    $('sAcc').textContent = shown(r.accuracy);
    $('sFlu').textContent = shown(r.fluency);
    $('sCom').textContent = shown(r.completeness);
    $('sOmit').textContent = listParts(r.omitted);
    $('sIns').textContent = listParts(r.inserted);
    $('tTotal').textContent = fmtSeconds(times.secondsTapToResult);
    $('tWait').textContent = times.secondsSpeechEndToResult === null ? 'not measured' : fmtSeconds(times.secondsSpeechEndToResult);
    $('tAudio').textContent = fmtSeconds(r.audioSeconds);

    $('resultBox').hidden = false;
    $('resultBox').scrollIntoView();
  }

  // ---------- Voice check ----------
  var check = null; // { stopped, abort } for the run in progress

  // Score one WAV clip. The result has the same kinds as classify().
  function scoreWaveOnce(data, refText, creds, run) {
    return new Promise(function (resolve) {
      var audioConfig = null;
      var recognizer = null;
      var done = false;
      function finish(outcome) {
        if (done) { return; }
        done = true;
        safeClose(recognizer);
        safeClose(audioConfig);
        resolve(outcome);
      }
      function fail(err) {
        var text = String(err && err.message ? err.message : err);
        finish({ kind: 'error', tooMany: isTooManyText(redact(text)), message: explainError(text) });
      }
      run.abort = function () { finish({ kind: 'stopped' }); };
      try {
        audioConfig = SDK.AudioConfig.fromWavFileInput(new File([data], 'clip.wav', { type: 'audio/wav' }));
        recognizer = createRecognizer(creds, audioConfig, refText);
        recognizer.recognizeOnceAsync(
          function (result) {
            if (done) { return; }
            try {
              var sorted = classify(result);
              if (sorted.kind === 'ok') { sorted.scores = readScores(result); }
              finish(sorted);
            } catch (e) { fail(e); }
          },
          fail
        );
      } catch (e2) { fail(e2); }
    });
  }

  async function scoreWave(data, refText, creds, run) {
    for (var attempt = 0; ; attempt++) {
      var outcome = await scoreWaveOnce(data, refText, creds, run);
      if (outcome.kind === 'error' && outcome.tooMany && attempt < RETRY_DELAYS.length && !run.stopped) {
        setStatus($('checkStatus'), 'Azure says too many requests. Waiting ' + (RETRY_DELAYS[attempt] / 1000) + ' seconds…');
        await sleep(RETRY_DELAYS[attempt], run);
        if (run.stopped) { return { kind: 'stopped' }; }
        continue;
      }
      return outcome;
    }
  }

  function resetCheckTable() {
    var body = $('checkRows');
    body.innerHTML = '';
    PHRASES.forEach(function (p, i) {
      var row = document.createElement('tr');
      var head = document.createElement('th');
      head.textContent = (i + 1) + '. ' + p.romaji;
      row.appendChild(head);
      ['checkJa', 'checkEn'].forEach(function (prefix) {
        var cell = document.createElement('td');
        cell.id = prefix + i;
        cell.textContent = '-';
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    $('avgJa').textContent = '-';
    $('avgEn').textContent = '-';
    $('notHeard').textContent = '';
  }

  function average(list) {
    if (!list.length) { return '-'; }
    return String(Math.round(list.reduce(function (a, b) { return a + b; }, 0) / list.length));
  }

  async function runCheck() {
    if (mode !== 'idle') { return; }
    var status = $('checkStatus');
    var creds = getCredentials();
    if (!creds) {
      setStatus(status, 'The key or the region is missing. Type both in Settings. Then tap Save.', true);
      $('settings').scrollIntoView();
      return;
    }
    if (!SDK) {
      setStatus(status, 'The Azure file did not load. Reload the page.', true);
      return;
    }

    var run = { stopped: false, abort: null };
    check = run;
    var profile = $('profile').value;
    var sides = [
      { voice: CHECK_JA_VOICE, cell: 'checkJa', avg: 'avgJa', scores: [], missed: 0,
        text: function (p) { return p.ja; } },
      // Remove the macron for the American voice.
      { voice: CHECK_EN_VOICE, cell: 'checkEn', avg: 'avgEn', scores: [], missed: 0,
        text: function (p) { return p.romaji.normalize('NFD').replace(/\u0304/g, ''); } }
    ];
    var total = PHRASES.length * sides.length;
    var count = 0;
    var failure = '';
    resetCheckTable();
    setStatus(status, '');
    setMode('check');

    try {
      for (var i = 0; i < PHRASES.length && !run.stopped && !failure; i++) {
        for (var s = 0; s < sides.length && !run.stopped && !failure; s++) {
          var side = sides[s];
          count += 1;
          setStatus($('checkProgress'), 'Check ' + count + ' of ' + total);
          var t0 = performance.now();
          var data = await synthesize(side.text(PHRASES[i]), side.voice,
            SDK.SpeechSynthesisOutputFormat.Riff16Khz16BitMonoPcm, creds, status, run);
          if (run.stopped) { break; }
          var outcome = await scoreWave(data, PHRASES[i].ja, creds, run);
          if (run.stopped || outcome.kind === 'stopped') { break; }
          if (outcome.kind === 'error') { failure = outcome.message; break; }
          setStatus(status, '');

          var r = outcome.scores || null;
          var result = 'not-heard';
          if (outcome.kind === 'not-heard') {
            side.missed += 1;
            $(side.cell + i).textContent = 'not heard';
          } else if (r.hasScores) {
            result = 'scored';
            side.scores.push(r.accuracy);
            $(side.cell + i).textContent = String(r.accuracy);
          } else {
            result = 'no-scores';
            $(side.cell + i).textContent = 'no score';
          }
          $(side.avg).textContent = average(side.scores);
          $('notHeard').textContent = 'Not heard: Japanese voice ' + sides[0].missed + ', American voice ' + sides[1].missed + '.';
          logEntry('voice-check', profile, i, result, r,
            { voice: side.voice, secondsTapToResult: seconds(performance.now() - t0) });
        }
      }
    } catch (e) {
      if (!run.stopped) { failure = explainError(e && e.message ? e.message : e); }
    }

    check = null;
    setMode('idle');
    if (run.stopped) {
      setStatus(status, 'Voice check stopped.');
    } else if (failure) {
      setStatus(status, 'Voice check stopped. ' + failure, true);
    } else {
      setStatus(status, 'Voice check done.');
    }
  }

  function stopCheck() {
    if (!check || check.stopped) { return; }
    check.stopped = true;
    if (check.abort) { check.abort(); }
  }

  // ---------- Log ----------
  var logEntries = [];

  function loadLog() {
    var text = load(STORE_LOG);
    if (!text) { return; }
    try {
      var parsed = JSON.parse(text);
      if (Array.isArray(parsed)) { logEntries = parsed; }
    } catch (e) { logEntries = []; }
  }

  function addLog(entry) {
    logEntries.push(entry);
    store(STORE_LOG, JSON.stringify(logEntries));
    updateLogCount();
  }

  function updateLogCount() {
    $('logCount').textContent = 'Lines in the log: ' + logEntries.length;
  }

  function copyLog() {
    // Write Japanese letters as JSON escape codes. The text stays the same data.
    // One line for each entry keeps the copied text short.
    var lines = logEntries.map(function (entry) { return JSON.stringify(entry); });
    var text = ('[\n' + lines.join(',\n') + '\n]').replace(JAPANESE, function (c) {
      return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4);
    });
    var area = $('logText');
    area.value = text;
    area.hidden = false;
    var status = $('logStatus');

    function fallback() {
      area.focus();
      area.select();
      area.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      setStatus(status, ok ? 'Copied.' : 'Copy failed. Hold your finger on the text. Then tap Select All and Copy.', !ok);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { setStatus(status, 'Copied.'); },
        fallback
      );
    } else {
      fallback();
    }
  }

  function clearLog() {
    logEntries = [];
    store(STORE_LOG, null);
    $('logText').value = '';
    $('logText').hidden = true;
    updateLogCount();
    setStatus($('logStatus'), 'Log cleared.');
  }

  // ---------- Start ----------
  function init() {
    initSettings();
    loadLog();
    updateLogCount();
    fillPhrases();
    resetCheckTable();
    showPhrase();

    $('phrase').addEventListener('change', showPhrase);
    $('prevPhrase').addEventListener('click', function () { stepPhrase(-1); });
    $('nextPhrase').addEventListener('click', function () { stepPhrase(1); });
    $('loadVoices').addEventListener('click', loadVoices);
    $('recordBtn').addEventListener('click', function () {
      if (mode === 'recording') { cancelRecording(); } else if (mode === 'idle') { startRecording(); }
    });
    $('checkBtn').addEventListener('click', function () {
      if (mode === 'check') { stopCheck(); } else { runCheck(); }
    });

    var plays = document.querySelectorAll('button.play');
    for (var i = 0; i < plays.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          playClip(btn.getAttribute('data-voice'), Number(btn.getAttribute('data-rate')) || 1);
        });
      })(plays[i]);
    }

    $('copyLog').addEventListener('click', copyLog);
    $('clearLog').addEventListener('click', clearLog);

    if (!SDK) {
      setStatus($('recordStatus'), 'The Azure file did not load. Check js/vendor/ and reload the page.', true);
    }
  }

  init();
})();
