/* Fixed portal registry. Registry entries do not enable live routes or services. */
(function(root){const rows=[
  {
    "id": "P01",
    "label": "Ana sayfa ve ortak kartlar",
    "mode": "existing",
    "sources": [
      "index.html",
      "components/header/header.html"
    ],
    "required": "Kart metni, kapak, bağlantı, sıra, dil ve yayından kaldırma."
  },
  {
    "id": "P02",
    "label": "Hakkımızda",
    "mode": "existing",
    "sources": [
      "about.html"
    ],
    "required": "Metin, görsel, değer kartı ve çeviri sürümleri."
  },
  {
    "id": "P03",
    "label": "Vizyon, Misyon, Manifesto",
    "mode": "existing",
    "sources": [
      "vision.html",
      "mission.html",
      "manifesto.html"
    ],
    "required": "Sürümlü zengin metin, çeviri, önizleme ve insan onayı."
  },
  {
    "id": "P04",
    "label": "Projeler",
    "mode": "existing",
    "sources": [
      "projects.html"
    ],
    "required": "Proje aç, kapak/belge/video ekle, ekip, aşama, sonuç ve arşiv."
  },
  {
    "id": "P05",
    "label": "Gönüllüler ve salkımlar",
    "mode": "protected",
    "sources": [
      "volunteers.html"
    ],
    "required": "Başvuru, görev, salkım duyurusu, belge ve onay; sınırlı görünürlük."
  },
  {
    "id": "P06",
    "label": "Dijital vatandaşlık / Join",
    "mode": "protected",
    "sources": [
      "join.html"
    ],
    "required": "Kendi profili ve izinli ekleri, üyelik onayı, duyurular."
  },
  {
    "id": "P07",
    "label": "Humanitarian Action / Response",
    "mode": "protected",
    "sources": [
      "humanitarian-action.html"
    ],
    "required": "Korunan vaka, kanıt eki, yetkili görevlendirme; yayın için ayrı redaksiyon/onay."
  },
  {
    "id": "P08",
    "label": "Echoes Alert",
    "mode": "protected",
    "sources": [
      "echoes-alert.html"
    ],
    "required": "Başlık, bölge, süre, görsel, aciliyet, doğrulama ve geri çekme."
  },
  {
    "id": "P09",
    "label": "Echoes Missing",
    "mode": "protected",
    "sources": [
      "echoes-missing.html"
    ],
    "required": "Fotoğraf/başvuru eki, doğrulama, sınırlı yayın, güncelleme ve geri çekme."
  },
  {
    "id": "P10",
    "label": "Academy program kataloğu / kampüs",
    "mode": "public",
    "sources": [
      "academy.html",
      "academy-campus.html",
      "academy-program.html"
    ],
    "required": "Program aç, eğitmen ata, kapak/takvim/önkoşul/başvuru yönet."
  },
  {
    "id": "P11",
    "label": "Academy yazılı ders ve kitapçık",
    "mode": "restricted",
    "sources": [
      "academy/catalog/academy-catalog-reader.js",
      "creator-portal.html"
    ],
    "required": "PDF/zengin metin yükle, ders/haftaya bağla, kaynak/uzman onayı ve dil sürümü."
  },
  {
    "id": "P12",
    "label": "Academy video, ses ve altyazı",
    "mode": "restricted",
    "sources": [
      "academy-learning-lab.html",
      "academy/catalog/academy-media-bridge.js"
    ],
    "required": "Video/ses, kapak, VTT/SRT, transkript, süre, ders ataması ve özel erişim."
  },
  {
    "id": "P13",
    "label": "Learning Lab, ödev, sınav, ilerleme",
    "mode": "protected",
    "sources": [
      "academy-learning-lab.html",
      "academy/classroom/classroom-permission-gate.js"
    ],
    "required": "Ödev eki, öğrenci teslimi, eğitmen geri bildirimi; cevap anahtarı ayrı yetkili alan."
  },
  {
    "id": "P14",
    "label": "Academy canlı ders ve kayıtlar",
    "mode": "external",
    "sources": [
      "academy/classroom/live-classroom-boundary.js",
      "academy-learning-lab.html"
    ],
    "required": "Ders odası, kayıt izni, kayıt dosyası, notlar ve kontrollü paylaşım."
  },
  {
    "id": "P15",
    "label": "Academy sertifika ve sonuç belgeleri",
    "mode": "protected",
    "sources": [
      "academy-learning-lab.html"
    ],
    "required": "Onaylı sonuç, belge şablonu, doğrulanabilir kayıt; taslakla gerçek belgeyi ayır."
  },
  {
    "id": "P16",
    "label": "Media / Global Media Network / haber ve basın",
    "mode": "public",
    "sources": [
      "media.html",
      "sections/media/section-04.html",
      "creator-portal.html"
    ],
    "required": "Haber, makale, röportaj, basın açıklaması, görsel/video; kaynak/hak ve insan onayı."
  },
  {
    "id": "P17",
    "label": "Echoes TV içerik yükleme",
    "mode": "handoff",
    "sources": [
      "tv-control/index.html",
      "tv-server/api.py",
      "tv-server/control.py"
    ],
    "required": "Dosyayı özel depoya al, sunucu probe/normalize, kapak/altyazıyı kalıcı bağla; incele/onayla/yayımla."
  },
  {
    "id": "P18",
    "label": "TV yayın akışı, canlı geçiş, VOD ve tanıtımlar",
    "mode": "external",
    "sources": [
      "tv.html",
      "tv-control/index.html",
      "tv-control/catalog-panel.js",
      "tv-server/control.py"
    ],
    "required": "Kod yazmadan zamanlama, şimdi/sonraki, canlı/fallback, VOD, kategori, sponsor/kurumsal tanıtım slotları."
  },
  {
    "id": "P19",
    "label": "Echoes Radio müzik, şiir, program dosyaları",
    "mode": "handoff",
    "sources": [
      "radio.html",
      "assets/js/radio.js",
      "creator-portal.html"
    ],
    "required": "Ses dosyası, kapak, eser sahibi/hak bilgisi, tür, program; dinle/incele/onayla."
  },
  {
    "id": "P20",
    "label": "Radio program akışı / Poetry Hour / canlı",
    "mode": "external",
    "sources": [
      "radio.html",
      "assets/js/radio.js"
    ],
    "required": "Sürükle-sırala playlist, yayın saati, Poetry Hour koruması, canlı/fallback, tanıtım slotu."
  },
  {
    "id": "P21",
    "label": "Sosyal Medya içerik alımı",
    "mode": "handoff",
    "sources": [
      "creator-portal.html",
      "creator-editor.html",
      "social-media.html"
    ],
    "required": "Tek yükleme, platforma göre başlık/açıklama/etiket, kapak/altyazı, hak ve editör kuyruğu."
  },
  {
    "id": "P22",
    "label": "Sosyal Medya platforma yayın / takvim",
    "mode": "external",
    "sources": [
      "social-media.html",
      "sections/social-media/section-02.html",
      "sections/social-media/section-03.html"
    ],
    "required": "Onaylı yayın paketi/indirme, planlama; desteklenen platform API yetkileri varsa gerçek gönderi kaydı."
  },
  {
    "id": "P23",
    "label": "Stories / topluluk hikâyeleri",
    "mode": "public",
    "sources": [
      "stories.html",
      "creator-portal.html",
      "creator-editor.html"
    ],
    "required": "Metin, fotoğraf, ses/video hikâye, yazar izni ve çok dil; insan onayıyla yayın."
  },
  {
    "id": "P24",
    "label": "Echoes / kitap, şiir, edebiyat",
    "mode": "public",
    "sources": [
      "echoes.html",
      "living-blueprint-book.html",
      "creator-portal.html"
    ],
    "required": "Kitap/PDF/EPUB, şiir, kapak, yazar, dil, hak/ücretli-ücretsiz tercihi; erişim politikası."
  },
  {
    "id": "P25",
    "label": "Ayın / Yılın Echo'su",
    "mode": "public",
    "sources": [
      "echo-of-month.html",
      "echo-of-year.html"
    ],
    "required": "Aday göster, görsel/eser ekle, değerlendirme, onaylı sonuç ve arşiv."
  },
  {
    "id": "P26",
    "label": "Echoes Market ürünler / dijital eserler",
    "mode": "commerce",
    "sources": [
      "marketplace.html",
      "commerce-v4124/index.html",
      "producer-product-portal-v1.html"
    ],
    "required": "Satıcı kendi hesabından ürün, fiyat, stok, varyant, 6 görsel, dijital ana dosya ve hak yönetimi."
  },
  {
    "id": "P27",
    "label": "Echoes Collection fiziksel ürün / tasarım",
    "mode": "commerce",
    "sources": [
      "merchandise.html",
      "commerce-v4124/index.html",
      "producer-product-portal-v1.html"
    ],
    "required": "Tasarım/ürün görseli, ölçü/renk, stok, teslimat ve üretici açıklaması; onay."
  },
  {
    "id": "P28",
    "label": "Üretici vitrini / profil / hikâye",
    "mode": "commerce",
    "sources": [
      "producer-storefront-v1-synthetic-preview.html",
      "producer-unified-flow-v1-synthetic-test.html",
      "storefront.html"
    ],
    "required": "Logo/portre, üretici hikâyesi, görsel/video, ülke ve sahiplik; kendi kayıtlarını düzenleme."
  },
  {
    "id": "P29",
    "label": "EC bakiye / sipariş / iade belgeleri",
    "mode": "commerce",
    "sources": [
      "ec-wallet-preview.html",
      "commerce-v4124/index.html"
    ],
    "required": "Gerekirse yalnız izinli sipariş destek eki; EC defteri manuel dosyayla/bakiye alanıyla değiştirilemez."
  },
  {
    "id": "P30",
    "label": "Dijital Kütüphanem",
    "mode": "commerce",
    "sources": [
      "commerce-v4124/index.html"
    ],
    "required": "Yükleyen üretici/eğitmen/Media sahibi; müşteri yetkili içeriğe erişir, sürüm/iade hakkı korunur."
  },
  {
    "id": "P31",
    "label": "Partners / sponsorlar",
    "mode": "public",
    "sources": [
      "partners.html"
    ],
    "required": "Kurum profili, logo, belge, teklif ve tanıtım videosu; yetkili insan onayı."
  },
  {
    "id": "P32",
    "label": "Yönetim / kurul / salkım belgeleri",
    "mode": "protected",
    "sources": [
      "governance.html",
      "governance-documents.html",
      "governance-center.html"
    ],
    "required": "Gündem, tutanak, karar, rapor ve ek; kurul/salkım görünürlüğü ve sürüm kaydı."
  },
  {
    "id": "P33",
    "label": "Toplantı odası / tercüme / kayıt",
    "mode": "external",
    "sources": [
      "governance-center.html",
      "governance-center-jaas-v12.html"
    ],
    "required": "Sunum/belge ekle, kayıt/transkript/altyazı, erişim süresi ve katılımcı yetkisi."
  },
  {
    "id": "P34",
    "label": "İletişim",
    "mode": "protected",
    "sources": [
      "contact.html"
    ],
    "required": "Mesaj, isteğe bağlı sınırlı ek, teslim alındısı, konuya göre görevliye yönlendirme."
  },
  {
    "id": "P35",
    "label": "Nexus / Echoes Hub",
    "mode": "public",
    "sources": [
      "nexus.html"
    ],
    "required": "İzinli bağlantı/kaynak, duyuru ve paylaşılan dosya; bölüm yetkisi ve onay."
  },
  {
    "id": "P36",
    "label": "Ortak Admin V3 medya kütüphanesi",
    "mode": "common",
    "sources": [
      "admin-v3/index.html",
      "admin-v3/media/media.js"
    ],
    "required": "Örneği yeni ortak akışa model al; yükleme ilerlemesi/tekrar, önizleme ve içerikten dosya seçici."
  },
  {
    "id": "P37",
    "label": "Admin içerik, kategori, dil ve sayfa yönetimi",
    "mode": "common",
    "sources": [
      "admin-v3/content/content.js",
      "admin-v3/content/library.js",
      "admin-v3/categories/categories.js"
    ],
    "required": "Medya seçiciyle bağlama; bölüm/kanal/dil hedefi, önizleme, yayın/geri çekme, arşiv ve sürüm."
  },
  {
    "id": "P38",
    "label": "Hesap / profil görselleri ve ortak dosya politikası",
    "mode": "common",
    "sources": [
      "creator-portal.html",
      "creator-editor.html"
    ],
    "required": "Her kişi kendi hesabı; dosya sahibi/sınırları, rol talebi ve erişimi kaldırma; ortak hesap yok."
  }
];const all=Object.freeze(rows.map(x=>Object.freeze({...x,sources:Object.freeze(x.sources)})));const channels=Object.freeze(all.filter(x=>['public','handoff','restricted'].includes(x.mode)).map(x=>x.id));const api=Object.freeze({all,channels,get:id=>all.find(x=>x.id===id)||null});if(typeof module==='object')module.exports=api;else root.EchoesRegistry=api})(globalThis);
