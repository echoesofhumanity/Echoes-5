(() => {
  const DATA_URL = "data/radio/schedule.json";
  const words = {"en":["Radio status","Listen","Pause","Connecting…","Retry","Unavailable","Connection not verified","On air · playing","Connecting to the radio","Paused","Stream unavailable — retry","Broadcast information unavailable"],"tr":["Radyo durumu","Dinle","Duraklat","Bağlanıyor…","Yeniden dene","Kullanılamıyor","Yayın bağlantısı henüz doğrulanmadı","Yayında · dinleniyor","Radyoya bağlanılıyor","Duraklatıldı","Yayın bağlantısı kullanılamıyor — yeniden dene","Yayın bilgisi kullanılamıyor"],"de":["Radiostatus","Anhören","Pause","Verbindung…","Erneut versuchen","Nicht verfügbar","Verbindung noch nicht bestätigt","Auf Sendung · Wiedergabe","Verbindung zum Radio","Pausiert","Stream nicht verfügbar — erneut versuchen","Sendungsinformationen nicht verfügbar"],"fr":["État de la radio","Écouter","Pause","Connexion…","Réessayer","Indisponible","Connexion non vérifiée","À l’antenne · lecture","Connexion à la radio","En pause","Flux indisponible — réessayer","Informations de diffusion indisponibles"],"es":["Estado de la radio","Escuchar","Pausa","Conectando…","Reintentar","No disponible","Conexión aún no verificada","En emisión · reproduciendo","Conectando con la radio","En pausa","Emisión no disponible — reintentar","Información de emisión no disponible"],"pt":["Estado da rádio","Ouvir","Pausa","A ligar…","Tentar novamente","Indisponível","Ligação ainda não verificada","No ar · em reprodução","A ligar à rádio","Em pausa","Emissão indisponível — tentar novamente","Informação da emissão indisponível"],"ru":["Состояние радио","Слушать","Пауза","Подключение…","Повторить","Недоступно","Подключение пока не подтверждено","В эфире · воспроизведение","Подключение к радио","Пауза","Поток недоступен — повторить","Информация о вещании недоступна"],"zh":["广播状态","收听","暂停","连接中…","重试","不可用","连接尚未验证","正在播出 · 播放中","正在连接广播","已暂停","广播流不可用 — 请重试","广播信息不可用"],"ar":["حالة الراديو","استمع","إيقاف مؤقت","جارٍ الاتصال…","إعادة المحاولة","غير متاح","لم يتم التحقق من الاتصال بعد","على الهواء · قيد التشغيل","جارٍ الاتصال بالراديو","متوقف مؤقتًا","البث غير متاح — أعد المحاولة","معلومات البث غير متاحة"]};
  const language = () => words[(document.documentElement.lang || "en").split("-")[0]] || words.en;
  let metadataUnavailable = true;
  const showMetadataStatus = () => { if (metadataUnavailable) setText("#radio-live-now-title", language()[11]); };

  const setText = (selector, value) => {
    const element = document.querySelector(selector);
    if (element && value && element.textContent !== value) element.textContent = value;
  };

  const hasValidTime = (value) => {
    if (!value) return false;
    return !Number.isNaN(Date.parse(value));
  };

  const isAllowedStreamSource = (source, type, policy) => {
    if (!source || !type || !policy) return false;

    try {
      const url = new URL(source, window.location.href);
      const protocol = url.protocol.replace(":", "");
      const acceptedProtocols = Array.isArray(policy.acceptedProtocols) ? policy.acceptedProtocols : [];
      const acceptedTypes = Array.isArray(policy.acceptedStreamTypes) ? policy.acceptedStreamTypes : [];

      if (policy.requireSecureSource && protocol !== "https") return false;
      if (acceptedProtocols.length && !acceptedProtocols.includes(protocol)) return false;
      if (acceptedTypes.length && !acceptedTypes.includes(type)) return false;

      return true;
    } catch {
      return false;
    }
  };

  const resolveLiveState = (data) => {
    const live = data?.live;
    const validStream = isAllowedStreamSource(
      live?.streamSource,
      live?.streamType,
      data?.streamPolicy
    );
    const isLive = Boolean(
      live?.enabled &&
      live?.authorized &&
      live?.status === "on-air" &&
      validStream
    );

    if (!isLive) return null;

    return {
      title: live.programTitle || "Echoes Radio Live",
      format: "live",
      host: live.presenter || "Echoes Radio",
      streamSource: live.streamSource,
      streamType: live.streamType,
      startedAt: live.startedAt || null,
      isLive: true
    };
  };

  const resolveProgramState = (data) => {
    const liveProgram = resolveLiveState(data);
    const schedule = Array.isArray(data?.schedule) ? data.schedule : [];
    const nowTime = Date.now();

    const timedPrograms = schedule
      .filter((program) => hasValidTime(program.startAt) && hasValidTime(program.endAt))
      .map((program) => ({
        ...program,
        startTime: Date.parse(program.startAt),
        endTime: Date.parse(program.endAt)
      }))
      .sort((a, b) => a.startTime - b.startTime);

    const scheduledNow = timedPrograms.find(
      (program) => program.status !== "cancelled" && program.startTime <= nowTime && nowTime < program.endTime
    );

    const nextProgram = timedPrograms.find(
      (program) => program.status !== "cancelled" && program.startTime > nowTime
    );

    return {
      now: liveProgram || data?.now || scheduledNow || null,
      upNext: data?.upNext || nextProgram || null,
      live: Boolean(liveProgram)
    };
  };

  const renderRadioSchedule = (data) => {
    if (!data) return;

    const state = resolveProgramState(data);

    setText("#radio-now", state.now?.title || "Awaiting scheduled broadcast");
    setText("#radio-next", state.upNext?.title || "Schedule will appear here");
    setText("#radio-flow", data.fallback?.label || "24/7 Flow");
  };

  // Display verified Icecast metadata without changing scheduled-program logic.
  const initializeNowMetadata = (schedule) => {
    const nowElement = document.querySelector("#radio-now");
    const liveNowElement = document.querySelector("#radio-live-now-title");
    if (!nowElement && !liveNowElement) return;

    const refresh = async () => {
      try {
        const response = await fetch("https://138.2.134.174/radio-now", {
          cache: "no-store",
          signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) throw new Error("Now metadata request failed");
        const data = await response.json();
        if (typeof data.title !== "string" || !data.title.trim()) {
          throw new Error("Now metadata title unavailable");
        }
        metadataUnavailable = false;
        if (nowElement) nowElement.textContent = data.title.trim();
        if (liveNowElement) liveNowElement.textContent = data.title.trim();
      } catch (error) {
        metadataUnavailable = true;
        renderRadioSchedule(schedule);
        showMetadataStatus();
        console.warn("Echoes Radio now metadata unavailable.", error);
      }
    };

    refresh();
    window.setInterval(refresh, 30000);
  };

  const loadStreamEndpoint = async () => {
    if (!window.EchoesRadioStream?.loadEndpoint) return null;

    try {
      return await window.EchoesRadioStream.loadEndpoint();
    } catch (error) {
      console.warn("Echoes Radio stream endpoint unavailable.", error);
      return null;
    }
  };

  const configurePlayer = (streamEndpoint) => {
    if (!window.EchoesRadioPlayer?.configure) return false;
    return window.EchoesRadioPlayer.configure(streamEndpoint);
  };

  const syncListenerControl = (playerConfigured) => {
    const control = document.querySelector("#radio-play-toggle");
    if (!control) return;
    const indicator = document.querySelector("#on-air .radio-indicator");

    const sync = () => {
      const state = window.EchoesRadioPlayer?.getState?.().state || "unconfigured";
      const playing = state === "playing";
      const buffering = state === "buffering";
      control.disabled = !playerConfigured;
      control.setAttribute("aria-disabled", String(!playerConfigured));
      control.setAttribute("aria-pressed", String(playing));
      control.setAttribute("aria-busy", String(buffering));
      const t = language(), error = state === "error";
      const label = !playerConfigured ? t[5] : playing ? t[2] : buffering ? t[3] : error ? t[4] : t[1];
      const status = !playerConfigured ? t[5] : playing ? t[7] : buffering ? t[8] : state === "paused" ? t[9] : error ? t[10] : t[6];
      if (control.textContent !== label) control.textContent = label;
      control.setAttribute("aria-label", label);
      if (indicator && indicator.textContent !== status) indicator.textContent = status;
      setText("#radio-status-heading", t[0]);
      showMetadataStatus();
    };

    sync();
    window.setInterval(sync, 500);
    if (!playerConfigured) return;

    control.addEventListener("click", async () => {
      const player = window.EchoesRadioPlayer;
      if (!player || control.getAttribute("aria-busy") === "true") return;
      if (player.getState?.().state === "playing") {
        player.pause();
      } else {
        const playback = player.play();
        sync();
        await playback;
      }
      sync();
    });

    // The timer above reflects media changes and language changes even when unconfigured.
    window.addEventListener("pagehide", () => {
      window.EchoesRadioPlayer?.pause?.();
    }, { once: true });
  };

  // Read only the public, filtered listener statistics endpoint.
  const initializeListenerStats = () => {
    const counter = document.querySelector("#radio-live-listeners");
    const peakCounter = document.querySelector("#radio-peak-listeners");
    if (!counter || !peakCounter) return;

    const refresh = async () => {
      try {
        const response = await fetch("https://138.2.134.174/radio-stats", {
          cache: "no-store",
          signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) throw new Error("Statistics request failed");
        const data = await response.json();
        if (!Number.isSafeInteger(data.listeners) || data.listeners < 0) {
          throw new Error("Invalid listener count");
        }
        counter.textContent = String(data.listeners);
        counter.setAttribute("aria-label", `${data.listeners} live listeners`);
        if (!Number.isSafeInteger(data.peakListeners) || data.peakListeners < 0) {
          throw new Error("Invalid peak listener count");
        }
        peakCounter.textContent = String(data.peakListeners);
        peakCounter.setAttribute("aria-label", `${data.peakListeners} peak concurrent listeners`);
      } catch (error) {
        counter.textContent = "—";
        counter.setAttribute("aria-label", "Live listener count unavailable");
        peakCounter.textContent = "—";
        peakCounter.setAttribute("aria-label", "Peak listener count unavailable");
        console.warn("Echoes Radio listener statistics unavailable.", error);
      }
    };

    refresh();
    window.setInterval(refresh, 30000);
  };

  const initializeRadio = async () => {
    const [scheduleResult, streamEndpoint] = await Promise.all([
      fetch(DATA_URL, { cache: "no-store" })
        .then((response) => {
          if (!response.ok) throw new Error(`Radio schedule request failed: ${response.status}`);
          return response.json();
        })
        .catch((error) => {
          console.warn("Echoes Radio schedule unavailable.", error);
          return null;
        }),
      loadStreamEndpoint()
    ]);

    renderRadioSchedule(scheduleResult);
    initializeNowMetadata(scheduleResult);
    const playerConfigured = configurePlayer(streamEndpoint);
    syncListenerControl(playerConfigured);
    initializeListenerStats();

    window.EchoesRadioRuntime = Object.freeze({
      streamEndpoint,
      playerConfigured
    });
  };

  initializeRadio();
})();
