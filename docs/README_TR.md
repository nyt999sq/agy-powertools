<div align="center">
  <img src="../assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Antigravity 2.0 için yerel geliştirme eklentisi</strong></p>
  <p>Çok dilli arayüz, bağlam ve kullanım istatistikleri, kompakt düzen, sohbet dallandırma ve düzenleme, çoklu hesap geçişi, TUN'suz proxy, SSH ve WSL2 desteği</p>
  <!-- plugin-badges:start -->
  <p>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/releases"><img src="https://img.shields.io/github/v/release/WhiteBr1ck/agy-powertools?label=Release&color=2563eb" height="20" alt="Release" /></a>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/WhiteBr1ck/agy-powertools/ci.yml?label=CI" height="20" alt="CI" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/WhiteBr1ck/agy-powertools?label=License&color=16a34a" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Antigravity-2.35.0-0f172a" height="20" alt="Antigravity 2.35.0" />
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13-339933" height="20" alt="Node.js >= 22.13" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL2-475569" height="20" alt="Platform" />
  </p>
  <!-- plugin-badges:end -->
  <p><a href="../README.md">简体中文</a> | <a href="README_ZH_TW.md">繁體中文</a> | <a href="../README_EN.md">English</a> | <a href="README_FR.md">Français</a> | <a href="README_JA.md">日本語</a> | <a href="README_KO.md">한국어</a> | <a href="README_DE.md">Deutsch</a> | <a href="README_ES.md">Español</a> | <a href="README_RU.md">Русский</a> | <a href="README_VI.md">Tiếng Việt</a> | <a href="README_PT_BR.md">Português (BR)</a> | <strong>Türkçe</strong></p>
  <p>
    <a href="#ekran-goruntuleri">Ekran Görüntüleri</a> |
    <a href="#ozellikler">Özellikler</a> |
    <a href="#kurulum">Kurulum</a> |
    <a href="#yapilandirma">Yapılandırma</a> |
    <a href="#surum-notlari">Sürüm Notları</a>
  </p>
</div>

<p align="center">
  <img src="./images/hero-workspace.png" alt="Agy Powertools çalışma alanı" width="100%" />
</p>

> Yerel hata ayıklama arayüzü üzerinden Antigravity 2.0'a bağlanır ve yerel SQLite ile JSONL oturum dosyalarını salt okunur biçimde okur. İstemci kurulum dosyalarını değiştirmez ve harici web sayfaları açmaz.

---

<a id="ekran-goruntuleri"></a>
## Ekran Görüntüleri

<table>
  <tr>
    <th width="50%">Bağlam Penceresi ve Hız İstatistikleri</th>
    <th width="50%">Genel Bakış Görev İlerlemesi ve Kota</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-composer.png" alt="Bağlam penceresi ve hız istatistikleri" width="100%" />
      <p>Model seçicinin yanında bağlam kullanımını, önbellek yeniden kullanımını ve üretim hızını görün; isteğe bağlı olarak yazım kutusu çevresinde kota halkasını etkinleştirin.</p>
    </td>
    <td>
      <img src="./images/card-overview-panel.png" alt="Genel Bakış görev ilerlemesi ve kota" width="100%" />
      <p>Sağdaki Genel Bakış panelinde canlı yürütme adımlarını, adım sürelerini ve kalan model kotalarını takip edin; daraltmak için bölüm başlıklarına tıklayın.</p>
    </td>
  </tr>
  <tr>
    <th>Kullanım Özeti (Açık Tema)</th>
    <th>Kullanım Özeti (Koyu Tema)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-dashboard-light.png" alt="Açık temada kullanım özeti" width="100%" />
      <p>Varsayılan olarak mevcut haftalık kota döngüsünü baz alır; istek sayısını, tokenları, önbellek isabet oranını, tahmini maliyeti, 53 haftalık ısı haritasını ve model sağlığını gösterir.</p>
    </td>
    <td>
      <img src="./images/card-dashboard-dark.png" alt="Koyu temada kullanım özeti" width="100%" />
      <p>İstemcinin açık ve koyu temalarına uyum sağlar; modeller arasında token payını, maliyet payını, önbellek isabet oranını ve hızı karşılaştırır.</p>
    </td>
  </tr>
  <tr>
    <th>İstekler ve Önbellek Anomalileri</th>
    <th>Çoklu Hesap ve Kota Yöneticisi (Varsayılan kapalı)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-requests.png" alt="İstek olayları ve önbellek anomalileri" width="100%" />
      <p>İstekleri hesaba, modele, sohbete ve duruma göre filtreleyin; soğuk başlangıçları ve sıkıştırmaları yok sayarak kısa aralıklı önbellek düşüşlerini işaretleyin.</p>
    </td>
    <td>
      <img src="./images/card-accounts.png" alt="Çoklu hesap geçişi ve kota yönetimi" width="100%" />
      <p>İşletim sistemi anahtarlıkları üzerinden birden fazla Google hesabını yerelde saklayıp değiştirin; 5 saatlik ve haftalık kotaları tek yerden izleyin.</p>
    </td>
  </tr>
  <tr>
    <th>Dil ve Görünüm Ayarları</th>
    <th>TUN'suz Proxy (Varsayılan kapalı)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-settings.png" alt="Dil ve görünüm ayarları" width="100%" />
      <p>12 arayüz dili arasından seçim yapın; kompakt düzeni, kullanıcı balonu renklendirmesini, token birimini ve para birimini yönetin.</p>
    </td>
    <td>
      <img src="./images/card-proxy.png" alt="TUN'suz uygulama proxy ayarları" width="100%" />
      <p>Yalnızca Antigravity'yi yerleşik bağlantı testleri, HTTP/1.1 zorlama ve uygulama içi güncelleme doğrulamasıyla HTTP veya SOCKS5 üzerinden yönlendirin.</p>
    </td>
  </tr>
</table>

---

<a id="ozellikler"></a>
## Özellikler

- **Çok dilli arayüz (12 dil)**: Sohbet metinlerine ve kod bloklarına dokunmadan Powertools panellerini, yaygın Antigravity menülerini, izin pencerelerini, ayarları ve Swarm iframe'lerini yerelleştirir.
- **Bağlam ve hız telemetrisi**: Yazım kutusunun yanına alt ajan istatistikleri dahil bağlam kullanım halkası (önbellek yeniden kullanımı, sıkıştırma sayısı, Orchestrator planlayıcı/yürütücü çubukları) ve hız göstergesi (`tok/s`, TTFT, model/araç süresi ve tahmini oturum maliyeti) ekler.
- **Yerel kullanım ve istek panosu**: Masaüstü ve `agy` CLI kullanımını birleştiren `Powertools` kenar çubuğu sayfası ekler; 53 haftalık ısı haritası, token/maliyet grafikleri, istek günlüğü, önbellek anomalisi bayrakları, tek tıkla hata kopyalama, kota tahminleri ve resmi API fiyat yenileme sunar.
- **Kompakt düzen ve canlı aşama güncellemeleri**: İstemci yazı tipi boyutunu korurken satır yüksekliğini ve blok boşluklarını sıkılaştırır; çok adımlı araç çalışmalarında kısa ilerleme güncellemeleri gösterir ve tamamlandığında üst süre başlığında toplar.
- **Sohbet dallandırma ve yerinde düzenleme**: Herhangi bir yanıttan veya sohbet menüsünden tam geçmişi koruyarak yeni sohbet çatallayın (alt ajan çağıranlar dahil) ya da gönderilen mesajları Antigravity'nin yerel düzenleyicisiyle yerinde düzenleyin.
- **Çoklu hesap geçişi (varsayılan kapalı)**: Düz metin token saklamadan birden fazla Google hesabını izole tutmak için Windows Credential Manager, macOS Keychain veya Linux Secret Service kullanır; kenar çubuğundan 5 saatlik/haftalık kotaları görüntüleyip geçiş yapmanızı sağlar.
- **TUN'suz uygulama proxy'si (varsayılan kapalı)**: Yeniden başlatmada yalnızca Antigravity için proxy bayrakları ve ortam değişkenleri enjekte eder; HTTP CONNECT / SOCKS5 testi, soğuk başlangıç istemleri ve `EOF` kopmalarını azaltmak için isteğe bağlı `GODEBUG=http2client=0` desteği sunar.
- **SSH uzak ve WSL2 desteği**: Sunucuya hiçbir şey kurmadan yerel OpenSSH üzerinden masaüstü `SSH` pencerelerinde uzak oturum, alt ajan ve pano metriklerini okur; NAT ve Mirrored ağ kiplerinde yerleşik WSL2 arka uçlarını destekler.
- **Dosya sağ tık menüsü ve yardımcı araçlar**: Sohbete eklemek, yerel uygulamayla açmak (`#L:C` atlamalı), klasörde göstermek veya yolunu kopyalamak için dosya bağlantılarına ya da Dosyalar ağacına sağ tıklayın.

---

## Küçük Ama Havalı Özellikler

<p align="center">
  <img src="./images/card-border-beam.webp" alt="Çalışan yazım kutusu kenar ışını önizlemesi" width="100%" />
</p>

- **Çalışan yazım kutusu kenar ışını (varsayılan kapalı)**: [border-beam-ios](https://github.com/ismnoiet/border-beam-ios) esinlenmeli hafif yuvarlatılmış dikdörtgen SDF WebGL gölgelendiricisiyle ajan çalışırken yazım kutusu çevresinde akıcı bir ışık izi oluşturur; tur bittiğinde sıfır boşta CPU/GPU maliyetiyle söner. 6 renk paleti (`Gemini`, `Aurora`, `Colorful`, `Neon`, `Accent`, `Quota`) ve Ayarlar'da canlı **Önizlemeyi dene** düğmesi içerir.

---

<a id="kurulum"></a>
## Kurulum

> Gereksinimler: Antigravity kurulmuş ve en az bir kez çalıştırılmış olmalıdır. Yerel Node.js `>= 22.13` kullanır veya Antigravity ile gelen `agy-node` çalışma zamanına düşer. `npm install` veya yönetici yetkisi gerekmez.

### Seçenek 1: Bir Ajana Kurdurma (Önerilen)

Antigravity'ye veya yerel bir kodlama ajanına şu istemi gönderin:

> Please install Agy Powertools from https://github.com/WhiteBr1ck/agy-powertools . Read README_EN.md and docs/INSTALL_AGENT.md first, and run the unified installer provided by the project using local Node.js or Antigravity's bundled runtime. Keep all other plugins, account settings, and chat history intact, and do not force-close the running client. Verify the installed version afterward and remind me if a client restart is needed.

Ayrıntılar için [Ajan kurulum rehberi](INSTALL_AGENT.md) dosyasına bakın.

### Seçenek 2: Komut Satırı

[Releases](https://github.com/WhiteBr1ck/agy-powertools/releases) sayfasından en son ZIP paketini indirip çıkartın (veya bu repoyu klonlayın) ve çalıştırın:

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

Yeniden kurulum kayıtlı ayarlarınızı korur ve çalışan Antigravity penceresini zorla kapatmaz. Mevcut göreviniz bittiğinde Antigravity'yi yeniden başlatın; sol kenar çubuğunda **Powertools** görünecektir.

### Güncelleme ve Kaldırma

- **Uygulama içi güncelleme**: **Powertools -> Ayarlar -> Hakkında -> Güncellemeleri denetle** yolunu izleyin ve **Güncellemeyi yükle** düğmesine tıklayın. Paketler SHA-256 ile doğrulanır ve başlatma başarısız olursa otomatik geri alınır.
- **Kaldırma**: `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1` (Windows) veya `sh ./uninstall.sh` (macOS / Linux / WSL2) çalıştırın. Tercihlerinizi korumak için `--keep-settings` ekleyin. Yerel sohbet geçmişi, hesaplar ve diğer eklentiler etkilenmez.

---

<a id="yapilandirma"></a>
## Yapılandırma

Her ayar **Powertools -> Ayarlar** altında canlı olarak uygulanır ve otomatik kaydedilir (**Varsayılanları geri yükle** alt kısımda yer alır).

<details>
<summary><strong>Tüm ayarları, ortam değişkenlerini ve yolları genişlet</strong></summary>

### Arayüz ve Görünüm

| Ayar | Varsayılan | Açıklama |
| --- | --- | --- |
| Powertools'u Etkinleştir | Açık | Ana anahtar; kayıtlı ayarları koruyarak tüm arayüz geliştirmelerini duraklatır |
| Dil | `简体中文` | `Türkçe` dahil 12 arayüz dilinden birini seçin |
| Yerel yazı tipi ve kalınlık | İstemci varsayılanı | Aile veya yerelleştirilmiş ada göre arayıp uygulayın; kalınlık bağımsız ayarlanır |
| Kompakt düzen | Açık | İstemci yazı tipi boyutunu koruyarak satır yüksekliğini (`1.4`) ve blok boşluklarını daraltır |
| Kullanıcı mesaj balonlarını renklendir | Kapalı | Kullanıcı mesajlarına hafif renk tonu ve kenarlık ekler |
| Sohbet taslağını her zaman göster | Açık | Çok turlu sohbetlerde tur gezinme çubuğunu görünür tutar |
| Sohbet değiştirirken Genel Bakış'ı açık tut | Açık | Sohbetler arasında sağdaki Genel Bakış panelinin açık durumunu korur |
| Proje başına sohbet sayısı | `Varsayılan (6)` | Kenar çubuğunda proje başına görünen sohbet sayısını ayarlar (`Varsayılan (6)`, `1-10` veya `Tümünü göster`) |
| Klasörleri kenar çubuğuna bırak | Açık | Yerel klasörleri kenar çubuğuna sürükleyerek proje oluşturun veya açın |
| Kenar çubuğu çalışma kenar ışını | Kapalı | Çalışan kenar çubuğu sohbetlerinin çevresinde akan kenar ışını çizer |
| Kenar çubuğu çalışan sohbetler grubu | Kapalı | Etkin sohbetleri, alt ajanları ve onay uyarılarını kenar çubuğunun üstüne sabitler |
| Görev çubuğu okunmamış rozeti | Açık | Arka plan sohbetleri bittiğinde pencere başlığında `(N)` okunmamış sayacı gösterir |

### Telemetri ve İlerleme

| Ayar | Varsayılan | Açıklama |
| --- | --- | --- |
| Token birimi | `K / M / B (Uluslararası)` | Token ve istek sayıları için `K / M / B` veya `Wan / Yi` birimini seçin |
| Görüntüleme para birimi | `USD ($)` | Tahmini maliyetler için `USD ($)` veya `CNY (¥)` para birimini seçin |
| Bağlam halkası | Açık | Bağlam kullanım halkasını, önbellek yeniden kullanımını ve Orchestrator çubuklarını gösterir |
| Hız ve istatistikler | Açık | Hız göstergesini, oturum telemetrisini ve tahmini maliyeti gösterir |
| Görev ilerlemesi | Açık | Kontrol listesi ilerlemesini, canlı aşamayı ve adım sürelerini gösteren daraltılabilir bölüm |
| Genel Bakış'ta kotayı göster | Kapalı | 5 saatlik ve haftalık kalan kotaları gösteren daraltılabilir bölüm |
| Başlık çubuğu hızlı genel bakış | Kapalı | Sohbetten ayrılmadan 6 sekmeli hızlı pencereyi açan sağ üst başlık düğmesi ekler |
| Yazım kutusu kota halesi | Kapalı | Yazım kutusu çevresinde kalan kotayı saat yönünde çizer (zümrüt, kehribar veya kırmızı) |
| Çalışan yazım kutusu kenar ışını | Kapalı | Çalışırken yazım kutusu çevresinde akıcı kenar ışını canlandırır |
| Alt ajan bağlam ve telemetrisi | Açık | Alt ajan başına model, bağlam, token, önbellek, hız ve maliyet gösterir |
| Tur süresi / Araçları genişlet | Açık | Biten turlarda toplam süreyi gösterir ve tıklamayla araç ayrıntılarını açar |
| Tur alt bilgisi telemetrisi | Kapalı | Yanıt alt bilgisinde tur başına model, önbellek, token ve maliyet gösterir |

### Ortam Değişkenleri ve Yollar

| Ad / Yol | Açıklama |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | Yalıtılmış profiller için özel Antigravity kullanıcı veri dizini |
| `ANTIGRAVITY_CLI_DATA_DIR` | Özel `agy` CLI veri dizini (varsayılan `~/.gemini/antigravity-cli`) |
| `ANTIGRAVITY_CDP_PORT_FILE` | `DevToolsActivePort` için açık dosya yolu (`AGY_BROWSER_ACTIVE_PORT_FILE` da desteklenir) |
| `~/.gemini/config/plugins/agy-powertools/` | Kurulu eklenti dosyaları ve çalışma zamanı betikleri |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | Kayıtlı ayarlar, hesap üst verileri, kota örnekleri ve fiyat önbelleği |

</details>

---

<a id="surum-notlari"></a>
## Sürüm Notları

### v2.20.0-beta.7

**Beta İyileştirmeleri ve Performans Güçlendirmesi**
- `translate` Çevirici ve akış halinde düşünme çevirisi güçlendirildi: toplu zaman aşımı geri dönüşü ve karma tam/yarım genişlikli yer tutucu geri yükleme (PR #266), başarısız yeniden deneme fırtınası koruması / kontrol çubuğu DOM kararlılığı / önbellek temizlemede LRU eşitleme (PR #267), değiştirme modunda üzerine gelindiğinde özgün metni gösterme (PR #268), gecikmeli eşzamansız atomik önbellek yazımı / akış kuyruğu `useCache: false` ve güvenli yükseltme / çok paragraflı ücretsiz toplu çeviri (PR #269, teşekkürler @GavinYeow123) ve hafif yalın dosya adı ile kod tanımlayıcı koruması (#270)
- `beta-ai` Adım ve komut özeti çevirisi (`betaActivityTranslate`), manuel modda ve düşünme çevirisi kapalıyken bile çalışacak bağımsız bir anahtar olarak ayrıldı (#271)
- `proxy` Keep-Alive HTTPS proxy tünel havuzlama, proxy kapsamlı TLS oturumu yeniden kullanımı ve ayrılmış bağlantı/akış zaman aşımları güçlendirildi (PR #277, teşekkürler @Hi-Jiajun)
- `analytics` Analitik önbellekleri (`db-events-cache.json`, `usage-history-cache.json`) için Windows yeniden adlandırma denemeli ve düzenli kapanış yazımlı parçalı eşzamansız atomik yazma eklendi (PR #278, teşekkürler @Hi-Jiajun)

**v2.19.8 Kararlı İyileştirmelerinin Tamamını İçerir**
- `paste` 1-32 MiB boyutundaki büyük pano düz metinlerini otomatik temizlemeli (14 gün / 256 MiB) yerel dosya başvurusu olarak eşzamansız kaydedip ekler, 13 arayüz dilinin tamamını destekler (PR #265, teşekkürler @LeonMinGod)
- `composer` Hız/telemetri filtreleme ve saniye altı `xxxms` TTFT, sıkıştırma öncesi eski önbellek çubukları, kapasite aşımında tam hata halkası, 1M pencerede `<0.1%`, logaritmik `SpeedIcon`, 13 dilde açıklamalı girintili düşünme tokenları ve letterbox SVG üzerine gelme koordinatları düzeltildi (PR #260, #261, #262, teşekkürler @GavinYeow123)
- `overview` Genel Bakış grafikleri, filtreleri, >100k yığın taşması, takma ad çeviri koruması ve model/kimlik yedekleri düzeltildi; haftalık `expired` ve `unstarted` durumları ayrıldı, hedefli WAL/klasör eş manuel yenilemesi eklendi, Genel Bakış/Sağlık `recorded`/`retryErrors`/`avgTps` metrikleri hizalandı ve pencere gizliyken veya pano dışı sekmelerde 15 sn yoklama duraklatıldı (PR #273, #274, #276, #275, teşekkürler @GavinYeow123)
- `session` `telemetry` token toplamları SQLite `requests` ile hizalandı, `errorCount` tekilleştirildi, akış dışı/kontrol noktası süreleri `modelTimeMs` içine eklendi ve fiyat/kur okumaları `mtimeMs:size` ile önbelleğe alındı (#263, teşekkürler @GavinYeow123)
- `accounts` Otomatik geçiş aday araması öncesi/sonrası ve geri sayım yürütülmeden önce `stillDepleted()` yeniden doğrulanır, tek grupta `active` geri dönüşü sağlanır (PR #259, teşekkürler @yulong-ge)
- `sidebar` Çok sekmeli `/btw` yan soru takibi için DOM/fiber tanıma ve paylaşılan sağlayıcı temizliği güçlendirildi (#272, teşekkürler @foreverchen9)

### v2.20.0-beta.6

**Beta Özel Düzeltmeleri**
- `office` `sshKind === 'local'` bildiren yerel masaüstü pencerelerinin Office Önizleme, Yerel HTML Önizleme ve İstem Geliştirme içinde yanlışlıkla uzak SSH olarak sınıflandırılmasını düzeltir ve sayfa yenilendikten sonra ana bilgisayarı yeniden yoklar; Office dışındaki sekme tıklama ve imleç gezinmelerinde erken yüklemeyi önlerken Office Önizlemede yerel bağlantı açma, gecikmeli eşitleme ve yedek bağlamayı geri yükler (PR #251, teşekkürler @we1jia)
- `ui` Ayarlarda İstem Geliştirici özel yönergeler metin alanının üzerindeki yaklaşık 220px dikey boşluğu düzeltir (`.pt-enhance-meta { flex: none }`) ve Codex kayıtlı çaba koruması ile yapılandırılmamış model uyarısını 3 sütunlu seçiciye uyarlar (PR #255, teşekkürler @nyt999sq)

**v2.19.7 Kararlı İyileştirmelerinin Tamamını İçerir**
- `accounts` 13 arayüz dilinin tamamında otomatik geçiş tetikleyici kota grubu filtresi (`autoSwitchQuotaGroup`: `any` / `active` / `gemini` / `claude`) ekler (#250, teşekkürler @Ceasers)
- `quota` Kota tahmininde `segDelta` içindeki sıçrama/titreme kaynaklı çift sayımı düzeltir ve `cycleStartMs` sınır kırpmasını güçlendirir (#253, teşekkürler @fanchengliu)
- `sidebar` Kenar Çubuğu Çalışanlar Grubunda kısıtlanmış durum denetimleri ve süre sonuyla arka plan `/btw` görevlerini kalıcı olarak izler (#252, teşekkürler @Ceasers); arka plan oturumlarının boşta veya yeni sohbetleri kilitlememesi için Beta AI tur denetimini geçerli sohbetle sınırlar (PR #257, teşekkürler @nyt999sq)
- `ui` Giriş kutusu kota halesine tüm çevreyi saran zarif bir arka plan izi ekler ve pencere görünür ancak odaksızken çalışma ışınını yaklaşık 20fps ile sınırlar (#254, teşekkürler @axunhiro-source); Windows doğrudan kısayollarını `windowsHide: false` ile başlatır (#256, teşekkürler @sfgawrgarf)
- `subagent` 15 sn düşürülmüş TTL ile Codex `models_cache.json` ve `[desktop]` çaba yedeklerini ekler ve Alt Ajan çalışma alanında canlı `phase` eşitlemesini sağlar (PR #255, teşekkürler @nyt999sq)

### v2.20.0-beta.5

**Performans ve Beta İyileştirmeleri**
- `office` Çevrimdışı Office önizlemesindeki darboğazlar giderildi: XLSX önizleme ve araması ilk 256 sütunla sınırlandırıldı (seyrek `XFD1000` sayfalarında 82 MB JSON şişmesini önler), parçalar arasında O(N^2) disk okumasını ve yinelenen SHA-256 özet hesaplamasını ortadan kaldıran 30 sn sınırlı doğrulanmış DOCX önbelleği eklendi, XLSX ZIP girişleri tek geçişte açıldı, 380 satırlık stil sayfasının her 500 ms nabızda yeniden yazılması durduruldu ve hem yerel hem Sidecar önizlemelerine 175 ms arama gecikmesi (debounce) eklendi (#245, teşekkürler @GavinYeow123)
- `perf` PR #239 içindeki güvenli optimizasyonlar seçilerek güçlendirildi (teşekkürler @Hi-Jiajun): bayt konumu tabanlı artımlı `transcript.jsonl` ayrıştırma (`fstatSync` eksik okuma koruması + 16 MiB önbellek sınırı) ve 64 KB başlangıç bloğu başlık taraması; `p50`/`p90`/`last` TTFT yüzdelikleri, akıl yürütme kademesine göre önbellek anomali ayrımı ve TTFT `stateValueSig` yenilemesi; düşünme çevirisinde artımlı `'append'` CDP deltaları ve 2 yollu sıralı ücretsiz çeviri; `ino`/`bigint` damgalı proxy ayarları önbelleklemesi; kapsamlı 30 dakikalık `temperature` negatif önbelleği, resmi `api.openai.com` `prompt_cache_key`, niyet tahmini için akıl yürütme `maxTokens: 1024` ve birleşik `#228` akıl yürütme çabasıyla Gemini 2.5 Flash düşünme kapatma desteği
- `v2.19.6` sürümündeki tüm kararlı özellikleri ve düzeltmeleri içerir (`Ort. TTFT` / `Avg TTFT` sütunu PR #234, çoklu cihaz eşitlemesi ve isteğe bağlı aile grubu paylaşımlı kota havuzu #237, Windows `agy-node.cmd` ve `conhost.exe` düzeltmesi PR #240 / #238, arka uç/UI/i18n/otomatik izin/proxy düzeltmeleri PR #241/#242/#243, alt ajan MCP ve Codex watchdog güvenilirliği #244/#247, sabitlenmiş alt ajan panelinde tarayıcı örtüşmesi #248, döküm araması/VT LRU/çalışma alanı sınırları #245 ve CDP/SSH/yönlendirme/başlatıcı güvenlik sertleştirmesi #246)

### v2.20.0-beta.4

**Yeni Özellikler (Beta Ön Sürümü)**
- `subagent` Alt ajan `Yürütme modeli` seçicisi üç sütunlu sağlayıcı / model / düşünme düzeyi seçicisine yükseltildi; özel sağlayıcı modelleri için dört protokolde (OpenAI / Responses / Anthropic / Gemini) düşünme düzeyi yapılandırmasını destekler, önce API yetenek üst verilerini okur ve eksik olduğunda kullanılabilir düzeyleri model ailesine göre filtreler (#228, teşekkürler @huangjinbo)
- `browser` Sohbet ve giriş iyileştirmeleri altına varsayılan olarak kapalı `Yerleşik tarayıcıda yerel HTML önizlemesi (Beta)` anahtarı eklendi; yerleşik tarayıcı adres çubuğunun yanından, `.html` dosya sağ tık menüsünden ve adres çubuğuna girilen yerel yollardan 128 bit rastgele belirteçle korunan geri döngü (loopback) rotası üzerinden yerel HTML ve aynı dizindeki kaynakları güvenli biçimde önizler (#233, teşekkürler @meruchan0623)
- `stats` Hız göstergesi çizgi grafiğine istek başına önbellek isabet oranı eğrisi (%0–%100) ve altta çift gösterge değerleri eklendi; uzun model adları artık sıra numaralarını kapatmaz ve önbellek verisi olmadığında grafik otomatik olarak tek eğriye döner (PR #230, teşekkürler @qimengdunjia)
- `translate` Düşünme süreci çevirisi ve yeni sohbet başlığı otomatik çevirisi için paylaşılan `Hedef dil` seçeneği eklendi; varsayılan olarak `Arayüz dilini izle` ayarındadır, ayrı bir hedef dil seçilmesine ve önbelleğin bağımsız yalıtılmasına olanak tanır (PR #221, teşekkürler @Aegisir)
- `motion` macOS parıltı ve animasyon ayarlarına varsayılanı `Ekrana uydur` olan `Animasyon kare hızı` üst sınırı (15 / 24 / 30 / 45 / 60 FPS) eklendi; yüksek yenileme hızlı ekranlarda GPU kullanımını azaltmak için durum animasyonlarını ve 3D ilerleme küresini tek elden sınırlar (PR #226, teşekkürler @F1yingWhite)

**İyileştirmeler ve Uyumluluk**
- `chat` PR #219 iyileştirmeleri dahil edildi: ana sohbet düşünme blokları ve MCP kartlarının otomatik daraltılması kabarcıklanmayan React `onClick` işleyicilerine taşındı ve görünür açılır katmanlar açıkken tarama duraklatıldı; MCP otomatik daraltma altına `Daraltma zamanlaması` alt seçeneği eklendi (varsayılan `Tamamlanınca otomatik daralt`, isteğe bağlı `Hemen daralt`; onay bekleyen, hatalı ve elle genişletilen kartlar her zaman korunur, teşekkürler @soaringmz)
- `compat` Topluluk tamamlayıcı uzantılarının güvenle bir arada çalışabilmesi için temel MutationObserver ve DOM tarayıcılarında (`native-ui` / `native-beta-ai` / `native-i18n`, ayrıca i18n içinde `[translate="no"]`) `[data-agy-ext-root]` düğümleri tutarlı biçimde yok sayılır (teşekkürler @holoiallo)
- `v2.19.5` sürümündeki tüm kararlı değişiklikleri içerir (Tayca ve 16 küresel para birimi PR #232, temkinli arka plan kota eşitlemesi #231 ve ayarlar sayfası tipografi ile yazı kalınlığı birleştirmesi #225)

### v2.20.0-beta.3

**Yeni Özellikler (Beta Ön Sürümü)**
- `composer` İşletim sistemi dosya yöneticisinden 20 MB üzerindeki yerel dosyalar yapıştırıldığında da yerel dosya referansları ekler; farklı boyutlarda çoklu yapıştırmayı destekler ve ek yükleme sırasında sohbet değiştirilse bile hedef taslağı korur, fark (diff) yorum kutularını hariç tutar ve bağlantı kopması hatalarını bildirir (PR #211 temel alınarak uyarlanıp güçlendirildi, teşekkürler @MayIHaveK)
- `chat` Sohbet iyileştirmeleri altına varsayılan olarak kapalı iki anahtar ekler: `Düşünme bloklarını otomatik genişlet` (elle daraltmaya saygı göstererek ana sohbetteki düşünme bloklarını üretim sırasında ve sonrasında açık tutar) ve `Tamamlanan MCP araç kartlarını otomatik daralt` (çalışan, onay bekleyen, hata veren veya elle genişletilen kartlara dokunmadan tamamlanan tüm yerel MCP araç kartlarını daraltır; #218, teşekkürler @soaringmz)
- `sidebar` Kenar çubuğu ve düzen altına varsayılan olarak kapalı `Kenar çubuğu başlıklarında oluşturma tarihini göster` anahtarını ekler; başlıkların önünde aynı boyutta soluk tablosal `MM-DD` tarih ön eki gösterir, gruplanmış veya yerel alt başlığı bulunan satırlarda yinelenen proje adlarını gizler ve yalnızca gruplanmamış, yerel alt başlığı olmayan satırlara kısaltılmış proje adını eklerken kayıtlı başlıkları değiştirmez (PR #216 temel alınarak görünüm ve yinelenme ayıklaması uyarlandı, teşekkürler @xiaojinlucky)

**Hata Düzeltmeleri**
- `v2.19.4` sürümündeki tüm düzeltmeleri içerir (Windows güncellemelerinde `/health` zaman aşımı için çalışan işleyici doğrulaması ve yoklama sonrası PID teyidi PR #213, PowerShell `ConstrainedLanguage` kurulum düzeltmeleri ile kimlik bilgisi kasası tanılaması #210 ve işletim sistemi azaltılmış hareket ayarında 3D ilerleme küresi animasyonu #215)

### v2.20.0-beta.2

**Yeni Özellikler (Beta Ön Sürümü)**
- `analytics` Yerel, önbellekteki, SSH ve eşitlenen kullanım olaylarında masaüstü (`App`) ile `agy` CLI (`CLI`) kaynaklarını işaretler; CLI kayıtları bulunduğunda kaynak filtrelerini ve satır rozetlerini otomatik gösterir ve Telemetri ve ilerleme altına `Antigravity CLI kullanımını birleştir` anahtarını ekler (varsayılan açık, değiştirildiğinde kota kontrol noktalarını yeniden hesaplar; #208, teşekkürler @zxc1518343069)
- `accounts` Hesap Ekle penceresine yerel `authService` yetkilendirme kodu kipini kullanan manuel OAuth yetkilendirme kodu yedeği ekler; doğrudan kod veya geri dönüş URL'si yapıştırmayı destekler ve iptal edildiğinde etkin oturum durumunu geri yükler (#195, teşekkürler @xinjiajuan)
- `beta-ai` Gelişmiş (Beta) altına mevcut özel sağlayıcıları kullanarak taslağı yerinde yeniden yazan ve tek tıkla geri yükleme sunan isteğe bağlı giriş kutusu İstem geliştirme özelliğini (`Alt+Shift+E`, varsayılan kapalı) ekler; tüm alanlarda kırpma öncesi gizli bilgi maskeleme, bağımsız varsayılan kapalı son konuşma geçmişi anahtarı, büyük/küçük harf duyarsız `.env*` ile sınırlı sembolik bağlantı denetimleri ve fail-closed SSH işleme ile güçlendirilmiştir (PR #196 temel alınarak uyarlanıp güçlendirildi, teşekkürler @nyt999sq)
- `office-preview` Sohbet iyileştirmeleri altına yerel dosya sekmelerinde ve Sidecar'da çevrimdışı `.xlsx`, `.csv`, `.tsv` ve `.docx` görüntüleme için isteğe bağlı Office önizlemesi (Beta) özelliğini (varsayılan kapalı) ekler (sayfa içi arama, sayfalama, ana hat, yakınlaştırma ve alıntı ekleme); DOM'a eklemeden önce ekran dışı etkisiz izin listesi temizliği, çift yönlü ZIP üstbilgisi ve gerçek açılan bayt sınırları ile ana süreç çalışma alanı kök doğrulamasıyla güçlendirilmiştir (PR #164 temel alınarak uyarlanıp güçlendirildi, teşekkürler @we1jia)

**Hata Düzeltmeleri**
- `v2.19.3` sürümündeki tüm düzeltmeleri içerir (`sync --disable` ve anlık görüntü sıralaması #180, fiyatlandırılmamış model kota takibi #182 ve alt ajan `waitMs: 0`/`async: true` ile belirtilmeyen `cwd` koruması #183)

### v2.19.5

**Yeni Özellikler**
- `i18n` Yerel menüleri, ayarlar sayfasını, geri sayımları ve düşünme çevirisi atlama algılamasını kapsayan Tayca (`ไทย`, 13. arayüz dili) eklendi (PR #232, teşekkürler @EEMEEMMEEx)
- `pricing` Canlı döviz kuru gösterimi 16 küresel para birimine (`USD`, `CNY`, `HKD`, `TWD`, `EUR`, `GBP`, `JPY`, `KRW`, `THB`, `SGD`, `CAD`, `AUD`, `BRL`, `TRY`, `VND`, `RUB`) genişletildi; `JPY`/`KRW`/`VND` için ondalıksız otomatik biçimlendirme ve eski `fx-rate.json` önbellekleriyle geriye dönük uyumluluk sağlandı (PR #232 temel alınarak genişletildi, teşekkürler @EEMEEMMEEx)

**Hata Düzeltmeleri**
- `quota` Arka plan kota eşitleme ilkesi sıkılaştırıldı: periyodik arka plan yoklaması, her tur sonundaki eşitleme ve Genel Bakış'ın normal açılışı artık arka planda otomatik olarak `forceRefresh: true` tetiklemeden yalnızca istemcinin yerel `language_server` önbelleğini okur; kota göstergeleri ile otomatik hesap değiştirme kapalıysa ve panel açık değilse arka plan yoklaması durdurulur; elle yenilemeye 30 saniyelik, kota tükendiğinde otomatik hesap değiştirme doğrulamasına ise 5 dakikalık bekleme süresi eklendi (#231, teşekkürler @xCube007)
- `ui` Ayarlar sayfasındaki ana satırlar ile alt çekmece başlıkları, kaydırıcı etiketleri ve açıklama metinlerinin yazı tipi boyutu, kalınlık ve satır yüksekliği hiyerarşisi birleştirildi; macOS ve diğer platformlarda alt öğe etiketlerinin üst satırlardan daha kalın veya sıkışık görünmesi giderildi (#225, teşekkürler @inkcoalw-arch)

### v2.19.4

**Hata Düzeltmeleri**
- `updates` Windows uygulama içi güncellemelerinde aday sidecar `/health` denetimi zaman aşımına uğradığında oluşan hatalı geri almalar düzeltildi: geri dönüş olarak yerel loopback CDP üzerinden çalışan işleyici sürümü, paket parmak izi ve sağlıklı durum doğrulaması yapılırken doğrulama öncesinde ve sonrasında aynı aday sidecar PID'sinin ve kimliğinin etkin kaldığı teyit edilir (PR #213 uyarlaması ve yoklama sonrası PID doğrulaması ile, teşekkürler @xiaojinlucky)
- `windows` `$env:APPDATA` ve `node --version` kullanılarak `install.ps1` / `uninstall.ps1` betiklerinin PowerShell `ConstrainedLanguage` modunda hata vermesi düzeltildi; `Add-Type` ConstrainedLanguage ilkesi tarafından engellendiğinde `credential-vault` için maskelenmiş tanılama kayıtları ve yönlendirici arayüz uyarıları eklendi (#210, teşekkürler @Ceasers)
- `progress` İşletim sisteminde azaltılmış hareket etkin olsa bile 3D görev ilerleme küresi açıkken animasyonun sürmesi sağlandı (#174 ile uyumlu); pencere odağı kaybolduğunda veya gizlendiğinde otomatik duraklatma korundu (#215, teşekkürler @Myoontyee)

### v2.19.3

**Hata Düzeltmeleri**
- `sync` `set-dir --disable` veya `add-ssh --disable` verildiğinde `scripts/sync.mjs` betiğinin anında eşitleme çalıştırması düzeltildi; eşitleme koordinatöründe yerel anlık görüntü dışa aktarımları sıraya alındı ve yayımlamadan önce etkinleştirme bayrağı ile yapılandırma sürümünün yeniden denetlenmesi sağlandı (#180, teşekkürler @csszyft)
- `quota` Fiyatlandırılmamış model isteklerinin token sayıları, istek sayıları ve kontrol noktalarından düşürülmesi durdurularak yeni eklenen modellerin yanlış uzak kullanım farkı algılaması tetiklemesi önlendi; fiyatlandırma sağlanana kadar USD tahmini duraklatılırken token tahminleri etkin tutuldu (#182, teşekkürler @csszyft)
- `subagent` Seri MCP dağıtımı altında anında engellemeyen başlatma ve durum denetimleri için `external_worker_run` içinde `waitMs: 0` ve `async: true` desteği eklendi; belirtilmeyen `cwd` değerinin eklenti kurulum dizinine geri dönmesi önlendi (#183, teşekkürler @GavinYeow123)

### v2.19.2

**Yeni Özellikler**
- `updates` **Ayarlar -> Hakkında** bölümüne SemVer 2.0 ön sürüm karşılaştırması, kanala göre önbellek yalıtımı, Kararlı kanala dönerken sürüm düşürmeme davranışı ve kompakt Beta rozetleriyle "Kararlı (Stable)" / "Beta" çift güncelleme kanalı eklendi
- `progress` "Görev ilerlemesi" altına, düzen kaymasına yol açmadan 3D küre tuvalini devre dışı bırakıp animasyon döngüsünü temiz biçimde durduran "3D durum küresini göster" (`progressOrb`) alt anahtarı eklendi (#205, teşekkürler @lkw0831)

**Hata Düzeltmeleri**
- `updates` Powertools TUN'suz proxy ve ortam değişkeni proxy'leri ayarlanmadığında işletim sistemi proxy'sine (Windows/macOS/Linux) otomatik geri dönüş, sistem proxy'sine ulaşılamadığında ise doğrudan bağlantıya otomatik geçiş sağlandı (#203, teşekkürler @notsoabstract)
- `sidebar` 150ms içinde ayrılma veya satır dışı hedeflere geçiş sırasında kenar çubuğu üzerine gelince yanıt önizleme kartlarının açık takılı kalması düzeltildi; işaretçi hareketi sınır korumaları ve sahipsiz kart temizliği eklendi (#207, teşekkürler @Hibioru421)
- `sidebar` "Yerel dört nokta döndürücüyü gizle" seçeneğinin izleme grubu döndürücüsü ile etkin alt görev ve alt ajan satırı döndürücülerini gizleyememesi düzeltildi (#202, teşekkürler @foreverchen9)
- `host` Aynı sürümün üzerine yazarak yapılan kurulumların yeniden başlatma gerekmeden arayüzü anında yeniden yüklemesi için canlı enjeksiyona `bundleHash` içerik parmak izi eklendi

### v2.19.1

**Yeni Özellikler**
- `custom-css` Varsayılan olarak kapalı, kalıcı ve anında yeniden yüklenen Özel CSS düzenleyicisi (`custom.css`) ile AI istem yardımcısı eklendi (#184 / PR #187, teşekkürler `@csszyft`)
- `subagent` Metin seçiminde açılan yüzen "Alıntıla" düğmesi ve devam mesajı giriş kutusu alıntı etiketleri, yerel daraltılabilir araç grupları, 24 öğelik LRU ayrıntı önbelleği ve tamamlananları temizleme düğmesi eklendi (PR #185, teşekkürler `@csszyft`)
- `subagent` Kalp atışı zaman aşımı/yeniden deneme destekli 4 protokollü Direct-API SSE akışı ve model bağlam penceresi kataloğuyla otomatik bağlam sıkıştırma eklendi (PR #185, teşekkürler `@csszyft`)
- `turn-meta` Bağımsız manuel `/compact` tur maliyeti kullanıcı balonunun altında sağa hizalı olarak gösterildi ve sıkıştırma tahminlerini bozmamak için boş, başarısız veya 429 yanıtları filtrelendi (PR #190, teşekkürler `@csszyft`)
- `updates` **Ayarlar -> Hakkında** bölümündeki sürüm notları `docs/README_<LANG>.md` dosyalarından 12 dilin tamamı için iki dilli geri dönüş ve engellemeyen tembel yükleme desteğiyle yerelleştirildi (PR #198, teşekkürler `@nhattuan612`)

**Hata Düzeltmeleri**
- `update` Sürümler arası paket doğrulaması (`crossVersion`) ayrıştırıldı, "İndiriliyor..." durumunda takılı kalmak yerine güncelleme hatalarının doğrudan gösterilmesi sağlandı, `update-worker.log` ile ölü çalışan hızlı hata tespiti eklendi ve indirme güncelleme şeridine kapatma düğmesi yerleştirildi (#177, #193, #197 / PR #191, teşekkürler `@jakero`)
- `subagent` Sağdaki Powertools alt ajan genel bakışı ve sabitlenmiş yan panel kesin biçimde etkin sohbete kapsamlandırıldı (boş oturum geçişlerinde otomatik gizleme, sohbet başına geri yükleme ve satır içi "Mevcut / Tümü" geçişiyle), eşzamanlı üst oturum ilişkilendirmesi güçlendirildi, kullanıcı balonu köşe kırpılması ile flex yatay taşması düzeltildi ve "Alıntıla" ile "Web Araması" için satır içi SVG simgeleri kullanıldı
- `subagent` Windows npm genel `codex.exe` shim algılaması Store MSIX ACL ipucuyla düzeltildi (#176 / PR #186, teşekkürler `@GavinYeow123`), sabit kodlanmış `maxTokens` üst sınırları boş akıl yürütme korumasıyla kaldırıldı (PR #178, teşekkürler `@csszyft`), Gemini `thoughtSignature` ile yerel `functionCall.id` alanları açık `syntheticId` etiketiyle korundu (#181 / PR #194, teşekkürler `@BigApple12138`) ve doğrudan `http://` özel AI sağlayıcı uç noktalarına izin verildi (#201)
- `ssh` & `translate` `lib/native-client.js` içindeki eksik `reconnectSshWindow` dışa aktarımı (#170 / PR #171, teşekkürler `@qimengdunjia`), `lib/translator.mjs` içindeki `useCache`/`kind: 'title'` ve Sidecar ayar senkronizasyonu geri yüklendi (PR #175, teşekkürler `@everlst`)
- `accounts` Windows yeniden başlatma güvenliği güçlendirildi (Junction/reparse-point denetimleri, makbuz doğrulaması, `runSwitchExclusive` kilidi, Win32 `1168` ayrımı) ve hesap değiştirme yeniden başlatmalarında gönderilmemiş giriş kutusu taslakları VBScript olmadan korundu (#188 / PR #189, teşekkürler `@csszyft`)
- `ui` & `i18n` Beta Ayarları bölüm başlıklarındaki yinelemeler ("Çeviri" / "Yardım ve ajanlar") kaldırıldı, QuickPopover Ayarları flex-shrink kırpılması ile tüm dillerde "İstekler" tablosundaki zaman damgası/model sütunu çakışması düzeltildi (PR #199, teşekkürler `@jakero`) ve 12 dilin tamamındaki eksik yerel arayüz çevirileri tamamlandı (PR #192, teşekkürler `@Assistest`)

### v2.19.0

**Yeni Özellikler**
- `overview` Genel Bakış'a proje/çalışma alanı kullanım halka grafiği ile Tokenlar, İstekler ve Maliyet arasında geçiş yapılabilen 28 yuvalı etkinlik ısı haritası listesi eklendi (PR #167, teşekkürler `@hankexu`)
- `ssh` Linux SSH pencerelerinde uzak çoklu hesap kimlik bilgileri için şifreli yedekleme, yeniden bağlantılı hesap değiştirme ve istek aralığına göre kullanım ilişkilendirmesi desteklendi (#170 / PR #171, teşekkürler `@qimengdunjia`)
- `sidebar` Kenar çubuğundaki sabitlenmiş "Çalışıyor" izleme grubuna okunmamış sohbetleri isteğe bağlı koruma, sürükleme veya klavyeyle yükseklik ayarı ve üzerine gelince yanıt önizlemesi eklendi (#165 / PR #172, teşekkürler `@FlowerOfFire`, `@openai0229`)
- `translate` Gelişmiş bölümüne mevcut veya kullanıcının düzenlediği başlıkları ezmeden yeni sohbet başlıklarını yerel API ile yeniden adlandıran isteğe bağlı otomatik çeviri eklendi (PR #175, teşekkürler `@everlst`)
- `auto-allow` İstatistik ve Sohbet bölümüne yapılandırılabilir kapsam ve yalnızca Turbo modu kısıtlamasıyla varsayılan olarak kapalı izin istemlerini otomatik onaylama özelliği eklendi (PR #166, teşekkürler `@shusfun`)
- `windows` TUN'suz proxy ayarlarına soğuk başlangıçta yeniden başlatmaya gerek kalmadan proxy ve hata ayıklama bayraklarını uygulayan tek adımlı Windows masaüstü doğrudan başlatma kısayolu eklendi (#168, teşekkürler `@wuyi-levard`)
- `ui` Dar pencere düzenleri, yönlü sekme içerik geçişleri, birleşik açılır kart kapanış animasyonu ve sabitlenen filtre çubukları iyileştirildi (PR #162, teşekkürler `@ChouChiu`)

**Hata Düzeltmeleri**
- `subagent` Sabitlenmiş alt ajan paneli yalın başlık çubuğu ve ortalanmış 680px sütunla yerel stile hizalandı; üst çubuktaki gereksiz "Alt Ajanlar" sekmesi kaldırıldı
- `subagent` Canlı Codex rollout `last_token_usage` ve `model_context_window` değerlerini okuyup ayrılmış Anthropic önbellek tokenlarını toplayarak alt ajan bağlam penceresi telemetrisi düzeltildi
- `subagent` Ayrıştırılmış arka plan yürütmesi, `waitOnly` devam ettirme ve etkinlik kesintisi gözetleyicisiyle uzun süren harici alt ajanların 3 dakikalık MCP sınırında iptal olması önlendi
- `quota` Yeni giriş yapılan ve önceden kullanılmış hesaplardaki düşük kota tahmini düzeltildi: uzak kullanım farkı işaretleri 16 kontrol noktasının ötesinde saklandı, ilk örnek algılaması esnetildi ve doğrulanmış yerel artış dilimlerine öncelik verildi
- `accounts` 3'ten fazla hesap kaydedildiğinde kenar çubuğu hesap açılır penceresi satırlarının sıkışıp üst üste binmesi önlendi (#173, teşekkürler `@onekuta`)
- `tooltip` İmleç hedeften veya pencereden ayrıldığında tur alt bilgi araç ipuçlarının her zaman kapanması sağlandı (#169, teşekkürler `@Hibioru421`)
- `motion` İşletim sisteminde azaltılmış hareket açık olsa bile kullanıcının açıkça etkinleştirdiği giriş kutusu ve kenar çubuğu ışın animasyonlarının oynatılması sağlandı (#174, teşekkürler `@YttriumWillow`)
- `windows` ASCII olmayan kullanıcı adları Antigravity'nin `agy-node.cmd` dosyasını bozduğunda kurulu `sidecar.json` dosyasının yerel ASCII yolundaki `node.exe` dosyasına otomatik yönlendirilmesi sağlandı (#138, teşekkürler `@xyjddd`)

**Performans**
- `motion` Pencere gizliyken veya odak dışındayken giriş kutusu çalışma ışını ve 3B ilerleme küresi çizimi otomatik olarak duraklatıldı (PR #162)
- `sidebar` Üzerine gelince yanıt önizlemesi için tüm `document.body` alt ağacı yerine daraltılmış DOM gözlem kapsamı kullanıldı

### v2.18.0
- **Alt Ajanlar (Powertools) (Beta, varsayılan kapalı)**: Yerel depo okuma/yazma, test ve inceleme görevlerini resmi MCP (`agy-powertools_external`) ve aşamalı Skill üzerinden yerel OpenAI Codex'e (bağımsız `codex` CLI ile Windows Store / macOS `Codex Desktop` gömülü ikililerini otomatik algılar; büyük/küçük harfi koruyan dinamik model keşfi ve model başına akıl yürütme düzeyi sunar) veya 4 protokollü özel sağlayıcılara devreder; sıfır `PreInvocation` kanca yüküyle çalışır.
- **Yerel sabitlenebilir yan panel, sekmeler ve tam ekran çalışma alanı**: Genel Bakış'a bağlam halkaları ve tam model etiketleriyle kompakt `32px` tek satırlık `Alt Ajanlar (Powertools)` bölümü ekler; tıklandığında yerel yardımcı panel sekme çubuğuyla bütünleşik sabitlenmiş görünümü açar veya düşünme süreci, araç çağrıları, `+X -Y` dosya farkları, bağlam/hız açılır pencereleri, çok turlu devam mesajları ve kopyalanabilir Codex terminal devam komutları için yerel Markdown, daraltılabilir bloklar ve kullanıcı balonlarını yeniden kullanan tam ekran çalışma alanına genişler.
- **Gelişmiş Direct-API çalışma alanı araçları ve sağlayıcıya özgü yerel web araması**: Direct-API alt ajanları satır numaralı okuma, glob/grep araması, LCS tabanlı kesin satır farkı sayımı, salt okunur araçların paralel çalıştırılması, adım başına atomik oturum kalıcılığı ve OpenAI, OpenAI Responses, Anthropic ile Gemini genelinde otomatik yedek önbellekli yerel web araması sunar.

### v2.17.3
- **Uzun yapıştırılan metnin yerel `.txt` ekine otomatik dönüştürülmesi (closes #135)**: **İstatistik ve Sohbet -> Sohbet iyileştirmeleri** altına varsayılan olarak kapalı **Uzun yapıştırılan metni otomatik ekle** anahtarı ve yapılandırılabilir eşik (`1,000` / `2,000` / `4,000` / `8,000` karakter) eklendi; etkinleştirildiğinde ana veya alt ajan yazım kutusuna yapıştırılan uzun düz metinler yerel `pasted-N.txt` eklerine dönüştürülerek yalnızca Antigravity'nin konuşmaya özel `.user_uploaded/` dizininde saklanır (çalışma alanını ve Git'i kirletmez); >1 MB içeriklerde, >=5 mevcut ek varken, görsel/dosya yapıştırmalarında veya kısıtlı SSH pencerelerinde otomatik olarak yerel yapıştırmaya geri döner ve hata durumunda metnin tamamını kurtarır.
- **İsteğe bağlı çoklu cihaz kullanım eşitlemesi ve Genel Bakış cihaz dağılımı (PR #140 dahil edilip güçlendirilerek, teşekkürler `@oxibys`)**: **Sistem** altına varsayılan olarak kapalı **Çoklu cihaz kullanım eşitlemesi** eklendi; sohbet metinlerini asla eşitlemeden paylaşılan klasör veya SSH üzerinden birden fazla cihazın kullanım ve maliyet istatistiklerini birleştirir ve Genel Bakış'ta **Cihaza göre kullanım** halka grafiği, cihaz filtreleri, istek başına cihaz rozetleri ile [scripts/sync.mjs](../scripts/sync.mjs) komut satırı aracını sunar. Devre dışıyken sıfır G/Ç ve sıfır SSH taraması, SMB/NAS takılmalarını önleyen engelleyici olmayan eşzamansız `sync.status`, uzak JSON beyaz liste doğrulaması ve yol denetimleri, `retryErrors` ve `CHECKPOINT` sıkıştırma uyumluluğu, [atomic-fs.mjs](../lib/atomic-fs.mjs) ile atomik yazım ve 12 dil eşitliği ile güçlendirildi.
- **Tek tıkla eşzamansız yerel proxy otomatik algılama (PR #155'ten esinlenen yalın yeniden yazım, teşekkürler `@x1han`)**: Yalnızca **Hesaplar ve Proxy -> Ağ proxy'si** altındaki **Otomatik algıla** düğmesine tıklandığında çalışan hafif ve tamamen eşzamansız [proxy-detect.mjs](../lib/proxy-detect.mjs) modülü eklendi; işletim sistemi proxy ayarlarını (Windows tam yol `reg.exe`, macOS `scutil`, Linux `gsettings` manuel modu, WSL2 ana makinesi), ortam değişkenlerini ve 6 güvenli yaygın proxy portunu (`:8080`/`:8888` geliştirme sunucuları hariç) yanlış algılamaları önlemek için gerçek TLS+HTTPS bağlantısıyla doğrular; kimlik bilgilerinin farklı proxy'lere taşınmasını önlemek için farklı bir `host:port` adayına geçildiğinde `authDraft` değerini kesin olarak temizler ve 12 arayüz dilinin tamamını kapsar.

### v2.17.2
- **Niyet tahminindeki işlenmemiş reddin yardımcı süreç çökmesine yol açması giderildi ve akıl yürütme modeli uyumluluğu geliştirildi (closes #152)**: İptal veya HTTP hatası sırasında Node 24 yardımcı sürecini çökerten [intent-predictor.mjs](../lib/intent-predictor.mjs) içindeki türetilmiş `.finally()` işlenmemiş reddi düzeltildi; `maxTokens` değeri `70` düzeyinden `256` düzeyine çıkarıldı, boş tahminlerin önbelleğe alınması engellendi ve `<think>`/`<thought>` blokları otomatik ayıklandı; [ai-provider.mjs](../lib/ai-provider.mjs) içinde `temperature` isteğe bağlı hale getirilerek HTTP 400 reddinde `temperature` olmadan tek seferlik otomatik yeniden deneme eklendi; uzun düşünme bloklarında kaydırma gerekmemesi için manuel Düşünme Çevirisi düğmesi üst kısma yerleştirildi.
- **Canlı yerel `update_steps` ayrıştırmasıyla yenilenen Görev İlerlemesi paneli (closes #139)**: [progress.mjs](../lib/progress.mjs) artık `PLANNER_RESPONSE` içindeki `update_steps` verisini ayrıştırıyor (JSON dize ve dizi desteği, 5 adım durumunun tamamı, zaman damgasına göre `task.md` ile birlikte çalışma ve tamamlanmamış listelerin turlar arasında taşınması); [native-panels.js](../lib/native-panels.js) dış halkasız sade 3B parçacık küresini korurken 20 noktalı kapsül ilerleme çubuğu ve yerel tek renkli liste simgeleri ekliyor (duraklatılmış tamamlanmamış adımlar donmuş yükleyici yerine `pause` simgesine geçiyor) ve adım listesi mevcutken son araç izlerini alttaki `Araçlar N >` açılır düğmesinde topluyor.
- **`CHECKPOINT` bağlam sıkıştırma isteklerinin izlenmesi ve fiyatlandırılması (PR #161 dahil edilip güçlendirilerek, teşekkürler `@csszyft`)**: Gerçek bağlam sıkıştırmaları (`kind: 'compaction'`) [database.mjs](../lib/database.mjs), [analytics.mjs](../lib/analytics.mjs), [dashboard.mjs](../lib/dashboard.mjs) ve [session-parser.mjs](../lib/session-parser.mjs) genelinde kullanım toplamlarına, tahmini maliyete ve kota takibine dahil edildi; doğrulanmış model enum çözümlemesi, önceki üretimden deterministik yedekleme, ön doldurmanın normal kod çözme hızı `avgTps` değerini düşürmesini engelleme, tur başına uyumlu maliyet/token hesabı, `.pt-compaction-tag` etiketleri ve 12 dilde ayrıntılı araç ipuçları eklendi.
- **Atomik yazma güçlendirmesi, güvenlik sertleştirmesi ve güncelleyici/proxy/macOS güvenilirliği**:
  - **Benzersiz geçici dosya ile atomik dosya sistemi yazımı (closes #144)**: Çoklu yardımcı süreç paralel çalışmasında `ENOENT` yarış durumlarını önlemek için tüm 10 ayar ve önbellek yazıcısında ortak [atomic-fs.mjs](../lib/atomic-fs.mjs) (`${filePath}.${pid}.${uuid}.tmp`, özel `wx` oluşturma, Windows yeniden adlandırma denemeleri ve `finally` temizliği) kullanıma alındı.
  - **Yerel yardımcı arayüz kimlik doğrulamasında fail-closed sertleştirme (closes #146)**: [sidecar-ui.mjs](../lib/sidecar-ui.mjs) içinde `token` eksik veya boş olduğunda `/api/*` istekleri her zaman `401` ile reddediliyor ve doğrulama sabit zamanlı `crypto.timingSafeEqual` ile yapılıyor.
  - **Paylaşımlı proxy hız sınırlarında GitHub Web Releases yedeği (closes #151, PR #153 dahil edilerek, teşekkürler `@BlankXP`)**: GitHub API HTTP 403/429 sınırlarına takıldığında sıkı biçimde doğrulanan (kaynak, yönlendirme ve 4 KB `.sha256` sınırı, proxy destekli) GitHub Web Releases kanalına otomatik geçiş yapılır; aynı sürümün önbelleğe alınmış sürüm notları korunur ve `RATE_LIMITED` hataları tüm yüzeylerde yerelleştirilir.
  - **Proxy otomatik yeniden başlatma devre kesici kilitlenmesi giderildi (closes #141)**: Hata ayıklama portu hazır olduğunda `lastProxyAutoRelaunchAt` değerinin silinmesi düzeltildi, 30 dakikalık otomatik sönümlenme süresi (TTL) ile proxy değişikliğinde veya manuel yeniden başlatmada otomatik sıfırlama eklendi ve devre kesici uyarıları Ayarlar ekranına taşındı.
  - **macOS Electron Helper paket yanlış algılaması giderildi (closes #157, PR #158 dahil edilip genişletilerek, teşekkürler `@xiaozixiaobei`)**: Hem `resolveMacSourceApp` hem de `resolveAntigravityExecutable` içinde `Antigravity Helper.app` ve `Contents/Frameworks` gömülü paketleri filtreleniyor.
- **Arayüz iyileştirmeleri ve 12 dilde yerelleştirme**:
  - **12 desteklenen dil için Türkçe (`tr`) yerelleştirmesi eklendi (PR #142 dahil edilip tamamlanarak, teşekkürler `@brhnshn`)**: Tüm 9 harici dil paketinde %100 eşitlik sağlandı, Türkçe çeviri algılaması eklendi, [lib/calendar-vendor.js](../lib/calendar-vendor.js) `tr` ile yeniden derlendi, [docs/README_TR.md](README_TR.md) eklendi ve 12 README dosyasının tamamındaki dil çubukları güncellendi.
  - **İsteğe bağlı satır içi adım/komut özeti çevirisi ve i18n sıcak yeniden yükleme (PR #143 dahil edilerek, closes #145, PR #156 dahil edilerek; teşekkürler `@Hi-Jiajun`, `@oxibys`)**: Varsayılan olarak kapalı `betaActivityTranslate` alt anahtarı ve toplu çeviri hattı (kapalıyken sıfır yük, özgün öznitelik koruması ve AI eşzamanlılık sınırı) eklendi; alt ajanlar, Swarm ve plan yükseltme istemlerinin 12 dildeki çevirileri tamamlandı; `custom-i18n.json` değişikliklerinin her 4 saniyede otomatik sıcak yeniden yüklenmesi sağlandı ve dallanmış oturumlarda sabit kodlu Çince yedek etiketler yerelleştirildi.
  - **Açılır pencere mikro etkileşimleri ve durum düzeltmeleri**: `PR #149` (teşekkürler `@zhangr930103`) içinden iki mikro etkileşim seçilerek eklendi — Oturum İstatistikleri penceresinde son 14 isteğin aktarım hızı çizgi grafiği ile üzerine gelince nişangah ve Bağlam Ayrıntıları penceresinde çift yönlü segment/açıklama vurgulaması ile 2 renkli adım girdi önbelleği çubuğu; **Hesap kotası** penceresi çubukları net 6 px yuvarlatılmış düz çubuklara güncellendi; Genel Bakış'ta özel olmayan zaman aralığı seçimleri varsayılan olarak otomatik kaydediliyor (closes #160); ana tur durduktan sonra bile çalışan Yan Sorular (Side Question) ve etkin alt ajanlar kenar çubuğu çalışma ışınına yansıtılıyor (closes #150).

### v2.17.1
- **5 saatlik ve haftalık sınırları eşzamanlı gösteren birleşik eşmerkezli çift halkalı yazım kutusu kota göstergesi (closes #136, PR #137 fikrinden yararlanılarak, teşekkürler `@CryingCamel`)**: **Ayarlar -> İstatistikler ve Sohbet -> Kota penceresi** altına `5s + Haftalık` seçeneğini ekler; her iki sınırı tek bir düğmede Apple tarzı `17x17` eşmerkezli çift halkalı SVG ile birleştirir (dış halka = 5 saatlik, iç halka = haftalık; bağımsız anlamsal renklendirmeli halkalar ve `94% / 77%` etiketleri tek bir **Hesap kotası** penceresini açar; tek havuzlu modellerde otomatik olarak tek halkaya döner ve **Soluk gri**, **Yalnızca simge** ve dar duyarlı modlara uyum sağlar).
- **Tek satırlı Genel Bakış satırlarında iç içe alt ajan genişletme düğmesinin korunması ve üzerine gelince tam başlık ipuçları (closes #132, PR #134 referansıyla, teşekkürler `@PIGzyj233`)**: Genel Bakış'taki alt ajan satırlarını kompakt tek satır (`32px`) olarak korur, iç içe üst satırlara React uyumlu satır içi genişletme vekil düğmesi ekler (`expand_more` yedeği ve canlı alt öğe sayısı takibiyle) ve kesilmiş tam adları göstermek için tüm alt ajan başlıklarına tema uyumlu Powertools araç ipuçları bağlar.
- **Çalışan Yazım Kutusu Kenar Işını ve Kenar Çubuğu Çalışma Kenar Işını için kesintisiz hız kaydırıcıları (closes #127)**: **Animasyon ve Kenar Çubuğu** altına her iki efekt için `0.25x - 2.0x` kesintisiz hız kaydırıcıları ekler (varsayılan `1.0x`, `0.05x` adım, ayar dışa/içe aktarmada taşınabilir); WebGL fazını sıfırlamadan gerçek zamanlı akıcı ayar ve Ayarlar'da senkronize önizleme sunar.
- **Yeni sürüm 12 saatlik önbelleği geçtiğinde uygulama içi güncelleyicinin sonsuz yeniden deneme kilidinin giderilmesi (closes #124)**: Arka uçta `update-check.json` dosyasını anında yenileyerek yapılandırılmış `VERSION_CHANGED` üst verisi döndürür; Hakkında, kayan güncelleme bildirimi ve Yardımcı Panel otomatik olarak en yeni sürüme senkronize olur ve kurulum hatasında **Tekrar denetle** düğmesi sunar.
- **macOS doğrudan başlatıcısının yanıt vermemesi ve soğuk başlangıçta otomatik yeniden başlatmada oturum kapanması sorunlarının giderilmesi (closes #126, closes #128, PR #129 dahil edilerek, teşekkürler `@statertly-pixel`)**:
  - `RECORDED_NODE` değerinden Electron Helper ikililerini filtreler ve yükseltmede önceden oluşturulmuş bozuk `.app` sarmalayıcılarını otomatik onarır (#126 / PR #129);
  - macOS otomatik yeniden başlatmasından önce soğuk başlangıç kararlılık süresi (`missingPortPolls >= 2`) ekler, önce ana süreci düzgünce kapatıp tek örnekle yeniden başlatmadan önce tüm `.app/Contents/` süreç ağacının (`Contents/Frameworks/` Helper süreçleri ve `language_server` dahil) tamamen kapanmasını bekler, `/usr/bin/open` komutundan `-n` seçeneğini kaldırır ve `cleanGuiEnv` içinde artık ortam değişkenlerini temizler.
- **Kalıcı artımlı veritabanı olay önbelleği ve daha hızlı pano/kota RPC çağrıları (PR #122 dahil edilip güçlendirilerek, teşekkürler `@lnb-git`)**: `.db/-wal` damgalı olay girişlerini `db-events-cache.json` dosyasında kalıcı tutarak `dashboard` ve `quota.observe` çağrılarında gereksiz tam SQLite taramalarını önler; dosya adı regex doğrulaması, yüklenen olay şeması doğrulaması ile normalleştirmesi ve açık `force: true` durumunda anında diske yazma ile güçlendirildi.
- **11 desteklenen dil için Brezilya Portekizcesi (`pt-BR`) yerelleştirmesi eklendi (PR #123 dahil edilip tamamlanarak, teşekkürler `@weesrnp`)**: `pt-BR` için tüm 724 `uiEntries` kaydında %100 `v2.17.1` eşitliği sağlar, `lib/translator.mjs` içine Portekizce çeviri ve atlama algılamasını bağlar, `lib/calendar-vendor.js` paketini `ptBR` ile yeniden derler, [docs/README_PT_BR.md](README_PT_BR.md) dosyasını ekler ve tüm 11 README dil çubuğuna `Português (BR)` bağlantısını yerleştirir.

### v2.17.0
- **Yeni 6. Ayarlar sekmesi «Gelişmiş» (tüm deneysel AI özellikleri varsayılan olarak kapalı ve kullanılmadığında 0 bayt tembel yüklemeli)**:
  - **Düşünme çevirisi (Beta)**: Kutudan çıktığı anda oturum açma gerektirmeyen **Google Çeviri** (`translateHtml` + `gtx` + Microsoft Edge yedeği) ve isteğe bağlı özel AI akış çevirisi sunar; kod bloklarını, URL'leri ve tanımlayıcıları yer tutucu maskelemeyle korur.
  - **Yazım kutusu niyet tahmini (Beta)**: Yanıt bittiğinde ve ana yazım kutusu boş olduğunda sonraki istem önerileri üretir; `Tab` ile kabul edilebilir, yazma veya `Esc` ile anında iptal edilir.
  - **Çok protokollü Özel Sağlayıcılar ve birleşik Model seçimi**: `0600` izinli `ai-providers.json` dosyasında OpenAI uyumlu, OpenAI Responses, Anthropic uyumlu ve Gemini uyumlu uç noktaları yönetir.
- **Sade yazım kutusu göstergeleri ve MD3 Expressive dalgalı kota açılır penceresi**: **Yalnızca simge** ve **Soluk gri** gösterge modları, tek renkli kota halesi tonu ve yazım kutusu kota göstergesi eklendi.
- **Dar pencerelerde Genel Bakış panelini sabitleme**: **Animasyon ve Kenar Çubuğu** altına dar pencerelerde Genel Bakış'ı sabit tutan seçenek eklendi.

Tam sürüm geçmişi için [README_EN.md](../README_EN.md#changelog) sayfasına bakın.

---

## Lisans ve Bağlantılar

- **Lisans**: [MIT License](../LICENSE) (`react-day-picker` ve `date-fns` kullanan özel HextaUI tarih aralığı seçici için bkz. [lib/vendor/NOTICE.txt](../lib/vendor/NOTICE.txt))
- **Hata Bildirimi**: [GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues) (lütfen işletim sistemini, Antigravity sürümünü ve eklenti sürümünü belirtin)
- **Topluluk**: [LINUX DO](https://linux.do/)
