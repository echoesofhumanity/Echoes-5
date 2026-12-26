/* Echoes TV: local test loop until the verified HTTPS HLS origin is configured. */
(()=>{'use strict';
const video=document.getElementById('player'),slate=document.getElementById('slate'),status=document.getElementById('status'),badge=document.getElementById('tvMode'),retry=document.getElementById('tvRetry');
const words={
en:['Test transmission','Looping test video · server connection pending.','Connecting to broadcast…','On air','Paused','Playback unavailable. Please try again.','Retry broadcast','Play video'],
tr:['Test yayını','Döngüde test videosu · sunucu bağlantısı bekleniyor.','Yayına bağlanıyor…','Yayında','Duraklatıldı','Video oynatılamıyor. Lütfen tekrar deneyin.','Yayını yeniden dene','Videoyu oynat'],
de:['Testsendung','Testvideo in Schleife · Serververbindung ausstehend.','Verbindung zur Sendung…','Auf Sendung','Pausiert','Wiedergabe nicht verfügbar. Bitte erneut versuchen.','Sendung erneut versuchen','Video abspielen'],
fr:['Diffusion de test','Vidéo de test en boucle · connexion au serveur en attente.','Connexion à la diffusion…','En direct','En pause','Lecture indisponible. Veuillez réessayer.','Réessayer la diffusion','Lire la vidéo'],
es:['Emisión de prueba','Vídeo de prueba en bucle · conexión al servidor pendiente.','Conectando con la emisión…','En directo','En pausa','No se puede reproducir. Inténtalo de nuevo.','Reintentar emisión','Reproducir vídeo'],
pt:['Transmissão de teste','Vídeo de teste em repetição · ligação ao servidor pendente.','A ligar à transmissão…','Em direto','Em pausa','Reprodução indisponível. Tente novamente.','Tentar transmissão novamente','Reproduzir vídeo'],
ru:['Тестовое вещание','Тестовое видео по кругу · ожидание подключения сервера.','Подключение к эфиру…','В эфире','Пауза','Видео недоступно. Попробуйте ещё раз.','Повторить подключение','Воспроизвести видео'],
zh:['测试播出','循环测试视频 · 等待服务器连接。','正在连接广播…','正在直播','已暂停','无法播放，请重试。','重试广播','播放视频'],
ar:['بث تجريبي','فيديو تجريبي متكرر · بانتظار اتصال الخادم.','جارٍ الاتصال بالبث…','على الهواء','متوقف مؤقتًا','تعذر التشغيل. يرجى المحاولة مجددًا.','إعادة محاولة البث','تشغيل الفيديو']};
video.muted=true;video.autoplay=true;
let config={},engine=null,timeout=null,retryTimer=null,epoch=0,attempt=0,state='test',hls=null,stopped=false,activeTestSource=null;
try{config=JSON.parse(document.getElementById('tv-broadcast-config').textContent)}catch{}
function safe(value,local=false){try{if(typeof value!=='string'||!value.trim())return null;const u=new URL(value,location.href);if(u.username||u.password||u.hash)return null;if(local&&u.origin===location.origin)return u.href;return u.protocol==='https:'?u.href:null}catch{return null}}
hls=safe(config.hls);const fallback=safe(config.fallback,true),broadcast=safe(config.broadcast,true);
function render(){const w=words[document.documentElement.lang]||words.en,live=video.dataset.mode==='live';badge.textContent=w[live?(state==='playing'?3:state==='paused'?4:state==='error'?5:2):0];badge.classList.toggle('is-live',state==='playing'&&live);status.textContent=w[state==='error'?5:state==='connecting'?2:state==='paused'?4:state==='blocked'?7:live&&state==='playing'?3:1];video.setAttribute('aria-label',live?w[3]:w[0]);retry.textContent=w[hls?6:7];retry.hidden=state!=='error'&&state!=='blocked'&&(!hls||live);}
function show(next){state=next;render()}
function release(){epoch++;clearTimeout(timeout);clearTimeout(retryTimer);timeout=retryTimer=null;if(engine){engine.destroy();engine=null}video.pause();video.removeAttribute('src');video.load()}
function play(){const current=epoch;const p=video.play();if(p)p.catch(()=>{if(current===epoch&&!stopped){clearTimeout(timeout);show('blocked')}})}
function test(reserve=false){release();video.dataset.mode='test';video.loop=true;video.muted=true;video.autoplay=true;video.hidden=false;slate.hidden=true;activeTestSource=reserve?fallback:(broadcast||fallback);video.dataset.testSource=broadcast&&activeTestSource===broadcast?'volume01':'reserve';if(!activeTestSource){slate.hidden=false;video.hidden=true;show('error');return}show('test');video.src=activeTestSource;video.load();if(broadcast&&activeTestSource===broadcast)timeout=setTimeout(failed,25000);play()}
function failed(){if(stopped||retryTimer)return;clearTimeout(timeout);if(video.dataset.mode!=='live'){if(broadcast&&activeTestSource===broadcast&&fallback&&fallback!==broadcast){test(true);return}slate.hidden=false;video.hidden=true;show('error');return}if(attempt++>=2){test();return}show('connecting');retryTimer=setTimeout(connect,1000*attempt)}
function connect(){release();video.dataset.mode='live';video.loop=false;video.hidden=false;slate.hidden=true;show('connecting');const current=epoch;timeout=setTimeout(()=>{if(current===epoch)failed()},12000);
if(video.canPlayType('application/vnd.apple.mpegurl')){video.src=hls;video.load();play();return}
if(window.Hls?.isSupported()){engine=new Hls();engine.on(Hls.Events.MANIFEST_PARSED,()=>{if(current===epoch)play()});engine.on(Hls.Events.ERROR,(_,data)=>{if(current===epoch&&data.fatal)failed()});engine.loadSource(hls);engine.attachMedia(video);return}test()}
function start(){stopped=false;attempt=0;if(!hls){test();return}if(video.canPlayType('application/vnd.apple.mpegurl')||window.Hls){connect();return}const current=epoch,lib=document.createElement('script');lib.src='assets/vendor/hls-1.6.13.min.js';show('connecting');timeout=setTimeout(()=>{if(current===epoch&&!stopped)test()},8000);lib.onload=()=>{if(current===epoch&&!stopped)connect()};lib.onerror=()=>{if(current===epoch&&!stopped)test()};document.head.append(lib)}
video.addEventListener('playing',()=>{clearTimeout(timeout);clearTimeout(retryTimer);timeout=retryTimer=null;attempt=0;slate.hidden=true;show('playing')});
video.addEventListener('pause',()=>{if(!stopped&&state==='playing')show('paused')});
video.addEventListener('waiting',()=>{if(video.dataset.mode==='live'){show('connecting');clearTimeout(timeout);timeout=setTimeout(failed,12000)}else if(broadcast&&activeTestSource===broadcast&&!video.paused){clearTimeout(timeout);timeout=setTimeout(failed,25000)}});
video.addEventListener('error',()=>{if(!stopped&&video.getAttribute('src'))failed()});
retry.addEventListener('click',()=>{if(hls){start()}else if(state==='blocked'){play()}else test()});
document.getElementById('language').addEventListener('change',render);
window.addEventListener('pagehide',()=>{stopped=true;release()});
window.addEventListener('pageshow',event=>{if(event.persisted)start()});
start();
})();

