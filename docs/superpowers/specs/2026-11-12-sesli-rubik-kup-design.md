# Sesli Küp — Görme Engelliler İçin Kameralı, Sesli Rubik Küp Çözme Uygulaması

**Tasarım taslağı · 12 Kasım 2026 · Durum: onay bekliyor**

"Sesli Küp" çalışma adıdır. Bu belge neyi, neden ve nasıl yapacağımızı anlatır; kod içermez. Onaylandıktan sonra adım adım uygulama planına dönüştürülecek.

---

## 1. Özet

Kullanıcı karışık bir 3×3 Rubik küpü kameraya gösterir. Uygulama altı yüzü sesli yönlendirmeyle tarar, küpün durumunu çıkarır, yaklaşık 20 hamlelik bir çözüm hesaplar ve bu çözümü 6 yaşındaki bir çocuğun anlayacağı kısa cümlelerle, hamle hamle seslendirir. Kamera çözüm boyunca açık kalır: her hamleden sonra küpe bakar, yanlış bir hamle görürse kullanıcıyı suçlamadan çözümü yeniden hesaplar.

Ekrana bakmak hiçbir aşamada gerekmez. Projenin iddiası budur.

Proje iki parçadan oluşur: **uygulama** ve **dokulu küp**. Dokulu küpte her rengin kendine özgü bir yüzey dokusu vardır; kullanıcı renkleri parmağıyla ayırt eder. Uygulama küpü kamerayla okur, kullanıcı küpü dokunarak okur; ikisi aynı küp üzerinde buluşur. Dokulu küp bu proje için özel üretilecektir ve dokuları renklidir: kamera rengi, parmak dokuyu okur. Küp henüz elde olmadığı için uygulama önce standart küple geliştirilir, dokulu küp geldiğinde bir "küp profili" olarak eklenir (bölüm 7.8).

Uygulamanın iki modu vardır:

- **Çöz:** Uygulama en kısa yolu bulur, kullanıcı hamleleri uygular. Amaç küpü bitirmektir.
- **Öğren:** Uygulama katman katman çözme yöntemini ders ders öğretir. Amaç kullanıcının bir gün küpü uygulamasız çözebilmesidir (bölüm 6.7).

## 2. Problem ve fark

Mevcut küp çözme uygulamaları iki noktada görmeye dayanır: taramada küpü ekrandaki kılavuza hizalamak gerekir, çözümde ise hamleler 3B animasyon veya ok işaretleriyle gösterilir. Görme engelli bir kullanıcı ikisini de yapamaz.

Bu projenin üç farkı:

1. **Sesle hizalama.** Uygulama küpü görüntüde kendisi bulur ve "biraz sola", "biraz yaklaş" diye yönlendirir. Kullanıcının bir çerçeveye nişan alması gerekmez.
2. **Beden yönüne göre anlatım.** "R, U', F2" gibi gösterimler veya renk adları yerine "sağ katmanı ileri çevir, bir tık" denir. Hamleyi yapmak için rengi bilmek gerekmez.
3. **Kendini düzelten rehber.** Kamera her hamleyi denetler. Hata olursa uygulama gerçek durumdan yeni çözüm hesaplar; kullanıcı "yanlış yaptın" cümlesini hiç duymaz.
4. **Dokulu küp.** Her rengin ayrı bir dokusu olduğu için kullanıcı küpü yalnızca talimatla çevirmez; tutuşu dokunarak kurar, ilerlemeyi parmağıyla izler ve küpün bittiğini kimseye sormadan kendi anlar.
5. **Öğreten ders modu.** Uygulama yalnızca çözdürmez; yöntemi öğretir. Dokular sayesinde çocuk parçaları parmağıyla tanır ("düz–noktalı kenar"), kamera her aşamayı denetler, destek adım adım azalır.

## 3. Hedef kullanıcı ve başarı ölçütleri

**Birincil kullanıcı:** Görme engelli veya az gören, 6 yaş ve üzeri kişi. Hedef küp, her rengi ayrı dokulu 3×3 küptür; standart renkli küp de desteklenir. Küp çözmeyi bilmesi gerekmez.

**İkincil kullanıcı:** Gören çocuklar, yeni başlayanlar ve demo sırasında jüri (ekranda eşlikçi görünümü vardır, bkz. bölüm 9).

**Başarı ölçütleri** (kullanıcı testlerinde ölçülecek):

| Ölçüt | Hedef |
|---|---|
| Normal oda ışığında taramanın ilk denemede geçerli küp vermesi | ≥ %90 |
| Altı yüzün taranma süresi (alışmış kullanıcı) | ≤ 2 dakika |
| Gözü kapalı kullanıcının küpü yardımsız bitirmesi | ≥ %80 |
| Tek hamlelik hatanın yeniden tarama gerektirmeden toparlanması | ≥ %80 |
| Ekrana bakma gereken adım sayısı | 0 |
| Gözü kapalı kullanıcının altı dokuyu parmakla doğru ayırt etmesi | ≥ %95 |
| Ders modunda ilk katı (Ders 0–3) ipucu düzeyinde tamamlayan kullanıcı | ≥ %70 |
| Tüm dersleri bitiren kullanıcının küpü uygulamasız çözebilmesi | En az bir kullanıcıda gösterilmiş |

## 4. Kapsam

**İlk sürümde var:**

- 3×3 küp, altı renk; iki küp profili: standart küp (baştan itibaren) ve dokulu küp (küp elde olunca)
- Dokulu küpte dokunarak tutuş kurma, dokunarak denetim ve dokunarak bitiş onayı
- Türkçe sesli anlatım
- Sesli hizalamalı altı yüz tarama
- Kısa çözüm (iki aşamalı algoritma, ~20 hamle)
- Hamle hamle sesli rehber, kamera ile doğrulama ve otomatik toparlanma
- Öğren modu: katman katman yöntemi öğreten sekiz ders, üç destek düzeyi, kamera ile aşama denetimi, cihazda saklanan ilerleme
- Alıştırma (altı temel hamle); Öğren modunun 1. dersidir, Çöz modunda da isteğe bağlı sunulur
- Çevrimdışı çalışma, sunucu yok

**İlk sürümde yok (bilinçli olarak):**

- 2×2, 4×4 ve diğer bulmacalar
- İleri (hızlı) çözme yöntemleri, süre tutma, yarış modu
- Hesap, skor tablosu, bulut kaydı
- İngilizce ve diğer diller (ifade katmanı buna hazır tasarlanır ama içerik yazılmaz)
- Dokuları kameradan tanıma (ilk sürümde kamera yalnızca rengi okur)

## 5. Yaklaşım seçimi

### 5.1 Platform

| Seçenek | Artı | Eksi |
|---|---|---|
| **A. Web uygulaması (PWA)** — önerilen | Kurulum yok, bağlantıyla açılır; telefon ve dizüstünde aynı kod; jüri kendi telefonunda deneyebilir; geliştirme hızlı | Türkçe ses kalitesi cihaza göre değişir; kamera ayarları sınırlı |
| B. Yerel mobil uygulama (Flutter / React Native) | En iyi kamera ve ses denetimi | İki platform, mağaza süreci, yavaş geliştirme |
| C. Masaüstü Python + OpenCV | Görüntü işleme için en hızlı prototip | Telefonda çalışmaz, ürün değil prototip olur |

**Karar: A.** Yarışma için "bağlantıyı aç, dene" en güçlü demodur. Görüntü işleme ve çözücü tarayıcıda yeterince hızlı çalışır. Ses kalitesi riski bölüm 7.7'deki hazır ses paketiyle kapatılır.

### 5.2 Çözüm algoritması

| Seçenek | Hamle sayısı | Değerlendirme |
|---|---|---|
| **İki aşamalı algoritma (Kociemba)** — önerilen | ~20 | Az hamle = az hata fırsatı, kısa oturum. Gözü kapalı kullanıcı için belirleyici. |
| Katman katman (başlangıç yöntemi) | 100+ | Öğreticidir ama beş kat uzun; her hamle bir hata riskidir. |

**Karar: her modun kendi çözücüsü.** Çöz modu iki aşamalı algoritmayı kullanır. Öğren modu katman katman yöntemi kullanır, çünkü insanın ezberleyip uygulayabileceği yöntem odur; bu çözücü proje içinde yazılır (bölüm 7.9).

İki aşamalı algoritma için hazır bir JavaScript uygulaması kullanılır (aday: `cubejs`; uygulamaya başlarken lisansı ve bakım durumu doğrulanacak). Tabloların ilk hazırlanması birkaç saniye sürer; bu iş tarama sırasında arka planda (Web Worker) yapılır.

### 5.3 Küpü görüntüde bulma

| Seçenek | Değerlendirme |
|---|---|
| Ekranda sabit kılavuz kare | Gören kullanıcı için basit; kör kullanıcı için kullanılamaz. Elendi. |
| **Klasik görüntü işleme (OpenCV.js)** — önerilen | Kenar/kontur bulma → kareye benzeyen parçalar → 3×3 ızgaraya oturtma. Eğitim verisi gerekmez, davranışı açıklanabilir. |
| Eğitilmiş nesne tanıma modeli | Zor ışıkta daha dayanıklı olabilir ama veri toplama ve eğitim gerektirir. İkinci sürüm adayı. |

**Karar: klasik görüntü işleme.** Faz 0'da gerçek fotoğraflarla sınanır; yetersiz kalırsa model seçeneğine dönülür.

## 6. Kullanıcı akışı

```
Karşılama → Kurulum → Mod seçimi
   ├─ Çöz:   Alıştırma (isteğe bağlı) → Tarama → Doğrulama → Çözüm hesabı
   │         → Rehberli çözüm → Kutlama
   └─ Öğren: Ders seçimi → Ders (tanı → birlikte yap → ipucuyla yap → kendin yap)
             → Rozet → sıradaki ders veya "kalanını birlikte bitirelim"
```

### 6.1 Karşılama ve kurulum

Uygulama açılır açılmaz konuşur: "Merhaba! Birlikte küp çözeceğiz. Başlamak için ekrana bir kez dokun." İlk dokunuş hem sesi hem kamerayı açar (tarayıcılar ikisi için de kullanıcı dokunuşu ister).

Sonra yerleşim anlatılır: cihaz sabit durur, kamera kullanıcıya bakar, kullanıcı küpü iki eliyle yanlarından tutup bir yüzünü kameraya gösterir. Uygulama küpü görünce bir "ding" sesi çalar; kullanıcı böylece doğru yerde olduğunu anlar.

Cihazın nasıl konacağı (dik yaslanmış telefon, dizüstü kamerası, masada yatan telefon) Faz 0'da denenip en kolay olanı varsayılan yapılacak.

### 6.2 Mod seçimi ve alıştırma

Mod seçimi sesle sunulur: "Küpü birlikte çözmek için bir kez, çözmeyi öğrenmek için iki kez dokun."

Alıştırma, Öğren modunun 1. dersiyle aynı içeriktir. Çöz modunda taramadan **önce** yapılır, çünkü hamleler küpün durumunu değiştirir. Altı temel hareket tek tek öğretilir; her biri kamera ile onaylanır. İstenirse "geç" denerek atlanır.

### 6.3 Tarama

Kullanıcı altı yüzü sırayla gösterir:

1. "Küpün bir yüzünü kameraya göster." → okunur, ding.
2. "Küpü topaç gibi sağa çevir, yeni yüz kameraya baksın." → üç kez tekrarlanır (dört yan yüz).
3. "Şimdi küpü öne doğru yatır, üst yüz kameraya baksın." → okunur.
4. "Küpü ters yöne iki kez yatır, alt yüz kameraya baksın." → okunur.

Her yüzde uygulama şu ölçümlerle sesli yönlendirir:

| Ölçüm | Söylenen |
|---|---|
| Izgara bulunamadı | "Küpü göremiyorum. Kameranın önünde tut." |
| Merkez kaymış | "Biraz sola." / "Biraz yukarı." (kullanıcının yönüne göre) |
| Çok uzak / çok yakın | "Biraz yaklaş." / "Biraz uzaklaş." |
| Yüz eğik | "Küpü düz tut." |
| Karanlık / parlama | "Burası karanlık, ışığa dön." / "Işık parlıyor, küpü biraz eğ." |
| Aynı yüz ikinci kez gösterildi | "Bu yüzü okumuştum. Küpü çevir." |

Sözlü yönlendirme en çok iki saniyede bir verilir. Arada sürekli bir "sıcak-soğuk" tonu çalar: küp doğru konuma yaklaştıkça ton incelir. Yüz, art arda yaklaşık yarım saniye boyunca aynı okunursa otomatik kaydedilir; kullanıcının bir tuşa basması gerekmez.

### 6.4 Doğrulama

Altı yüz okununca küp durumu sınanır (bölüm 7.3). Geçerliyse: "Harika, küpü tanıdım. Yirmi hamlede çözeceğiz." Geçersizse yalnızca şüpheli yüz yeniden istenir; hangisi olduğu bilinemiyorsa tarama baştan yapılır.

### 6.5 Rehberli çözüm

Her hamle için döngü:

1. Uygulama hamleyi söyler: "Sağ katmanı ileri çevir. Bir tık."
2. Kullanıcı çevirir, küpü yine kameraya gösterir.
3. Kamera, kameraya bakan yüzü beklenen görüntüyle karşılaştırır.
4. Tutuyorsa ding ve sıradaki hamle. Tutmuyorsa toparlanma (bölüm 7.6).

Her beş hamlede bir ilerleme söylenir: "Yarısını geçtik!" Eller küpte olduğu için akış tamamen eller serbest ilerler. Yedek denetimler: ekrana tek dokunuş = tekrar söyle, çift dokunuş = sıradaki hamle, uzun basış = "neredeyim?" (hamle numarası ve tutuş hatırlatması). Destekleyen tarayıcılarda "tekrar", "geri", "yardım" sesli komutları da çalışır; sesli komut zorunlu bir parça değildir.

### 6.6 Kutlama

Çözülmüş küp kamerada doğrulanır, bir zafer melodisi çalar: "Başardın! Küp çözüldü." Dokulu küpte ardından dokunarak onay gelir: "Şimdi her yüze dokun. Her yüzde tek bir doku hissedeceksin."

### 6.7 Öğren modu

Öğren modu dokulu küple kullanılmak üzere tasarlanmıştır: kullanıcı parçaları parmağıyla tanıyabilmelidir. Standart küpte bu mod yalnızca gören kullanıcılar için anlamlıdır.

**Öğretilen yöntem:** Katman katman başlangıç yöntemi. Çeşitleri arasından en az sayıda hareket dizisi ezberleten seçilir.

**Dersler:**

| Ders | Konu | Kullanıcı ne öğrenir |
|---|---|---|
| 0 | Küpü tanı | Altı doku; üç parça türü: orta (tek doku), kenar (iki doku), köşe (üç doku); ortaların yer değiştirmediği |
| 1 | Hamleler | Altı yüzü çevirmek; "bir tık", "iki tık"; yön sözcükleri |
| 2 | İlk artı | İlk yüzün dört kenarını yerine koymak |
| 3 | İlk kat | Dört köşeyi yerine koymak; ilk hareket dizisi |
| 4 | Orta kat | Dört kenarı yerine koymak |
| 5 | Son yüzde artı | Son yüzün kenarlarını yukarı baktırmak |
| 6 | Son katın kenarları | Kenarları doğru yerlerine taşımak |
| 7 | Son katın köşeleri ve bitiş | Köşeleri yerine koyup döndürmek; küpü bitirmek |

**Her dersin yapısı:**

1. **Hedefi tanı.** Uygulama dersin sonunda küpün nasıl hissedileceğini anlatır: "Bu dersin sonunda düz yüzde bir artı hissedeceksin."
2. **Yeni hareket.** Ders yeni bir hareket dizisi getiriyorsa dizi kısa bir tekerlemeyle öğretilir ve çözülmüş kısma zarar vermeyecek biçimde tekrar ettirilir. Her dizinin çocukça bir adı vardır (örn. "sağ dörtlü").
3. **Üç destek düzeyi.** Destek adım adım azalır:

| Düzey | Uygulama ne yapar | Kullanıcı ne yapar |
|---|---|---|
| Birlikte yap | Her hamleyi söyler ve nedenini açıklar | Uygular |
| İpucuyla yap | Hedef parçayı ve nerede olduğunu söyler: "Düz–noktalı kenar alt katta, sana bakıyor." | Parçayı dokunarak bulur, diziyi kendi uygular |
| Kendin yap | Susar; yalnızca istenince ipucu verir | Aşamayı tek başına bitirir, "bitti" der |

4. **Aşama denetimi.** Kullanıcı "bitti" deyince uygulama ilgili yüzleri kameraya göstertir ve hedefi sınar. Tutmuyorsa eksik parçayı söyler: "Üç kenar yerinde. Düz–çizgili kenar kaldı."
5. **Rozet.** Ders geçilince bir rozet sesi çalar, ilerleme cihazda saklanır.

**Köprü:** Kullanıcı herhangi bir dersin sonunda "kalanını birlikte bitirelim" diyebilir. Uygulama Çöz moduna geçer ve küpü o anki durumdan bitirtir. Böylece küçük çocuklar ilk derslerde kalsa bile her oturum çözülmüş bir küple biter.

**Parça dili:** Parçalar dokularıyla adlandırılır: "düz orta", "düz–noktalı kenar", "düz–noktalı–çizgili köşe". Hamleler yine beden yönüyle söylenir.

**Yaş notu:** Yöntemin tamamını tek başına uygulamak 6 yaş için zordur. Dersler bu yüzden bağımsız duraklardır; hedef herkesin kendi hızında ilerlemesidir, herkesin Ders 7'ye varması değil.

## 7. Teknik tasarım

### 7.1 Mimari

Tek sayfalık, sunucusuz bir web uygulaması. Tüm işlem cihazda yapılır; görüntü hiçbir yere gönderilmez.

```
┌─────────────────────────── Ana iş parçacığı ───────────────────────────┐
│  app (durum makinesi)                                                  │
│    ├── camera   : kamera akışı, kare yakalama                          │
│    ├── guide    : hamle → Türkçe cümle, oturum akışı                   │
│    ├── lessons  : ders içeriği, aşama denetimi, ilerleme kaydı         │
│    ├── speech   : konuşma, uyarı sesleri, titreşim, sesli komut        │
│    └── ui       : tek büyük dokunma alanı + eşlikçi görünümü           │
└───────────────┬─────────────────────────────────┬──────────────────────┘
                │ kareler                         │ küp durumu
        ┌───────▼────────┐               ┌────────▼────────┐
        │ vision worker  │               │ solver worker   │
        │ ızgara bulma,  │               │ iki aşamalı     │
        │ renk örnekleme │               │ çözücü          │
        └────────────────┘               └─────────────────┘
                      cube (saf mantık, her yerde kullanılır)
              model · hamleler · doğrulayıcı · renk sınıflandırma · yön bulucu
```

**Teknoloji:** TypeScript, Vite, OpenCV.js (worker içinde), iki aşamalı çözücü kütüphanesi, Web Speech API, Web Audio API, Service Worker (çevrimdışı), Vitest (testler). Arayüz çatısı kullanılmaz; ekran tek bir dokunma alanından ibarettir.

**Modül sınırları:**

| Modül | Ne yapar | Neye bağlı |
|---|---|---|
| `cube` | 54 karelik küp modeli, hamle uygulama, geçerlilik denetimi, renk kümeleme, tutuş yönü hesabı | Hiçbir şeye (saf işlevler, tamamen birim testli) |
| `vision` | Kareden 3×3 ızgara ve 9 renk örneği çıkarır; hizalama ölçümlerini verir | OpenCV.js |
| `solver` | Küp durumundan hamle listesi üretir; iki çözücü içerir: kısa çözüm ve katman katman | Çözücü kütüphanesi, `cube` |
| `lessons` | Dersleri yürütür, aşama hedeflerini sınar, ipucu üretir, ilerlemeyi saklar | `cube`, `solver`, `guide` |
| `guide` | Hamleyi tutuş yönüne göre cümleye çevirir; ifadeleri tek dosyada tutar | `cube` |
| `speech` | Konuşur, uyarı sesi çalar, sesli komut dinler | Tarayıcı API'leri |
| `camera` | Kamerayı açar, kareleri worker'a yollar | Tarayıcı API'leri |
| `app` | Durum makinesi; modülleri birbirine bağlar | Hepsi |

`cube` ve `guide` kamera olmadan test edilir. `vision` kayıtlı fotoğraflarla test edilir. Bu ayrım, projenin en riskli parçasını (görüntü işleme) diğerlerinden yalıtır.

### 7.2 Görüntü işleme hattı

Her kare (640×480, saniyede 10–15 kare) için:

1. Gri tonlama, bulanıklaştırma, kenar bulma.
2. Kontur çıkarma; dört köşeli, kareye yakın, uygun büyüklükteki parçaları tutma.
3. Parçaları 3×3 ızgaraya oturtma. 6–8 kare bulunduysa eksikler ızgara düzeninden tamamlanır.
4. Her karenin orta bölgesinden ortanca rengi alma (kenarlar ve parlamalar dışarıda kalır).
5. Izgaranın konumu, boyu, eğikliği ve parlaklığından hizalama ölçümlerini üretme.

**Bilinen tuzak:** Kamera kullanıcıya baktığı için kullanıcının solu görüntünün sağıdır. Hem yönlendirme cümleleri hem ızgara sütunlarının küp modeline aktarımı bu çevirmeyi tek bir yerde yapar ve testle sabitlenir.

### 7.3 Renk sınıflandırma ve küp doğrulama

Renkler yüz okunurken değil, **altı yüz tamamlanınca birlikte** sınıflandırılır. Böylece ışığa göre sabit eşikler gerekmez:

1. 54 örnek algısal renk uzayına (CIELAB) çevrilir.
2. Altı merkez karesi altı rengin çapası olur (merkezler küpte yer değiştirmez).
3. Kalan 48 kare, her renge tam 8 kare düşecek şekilde en yakın çapaya atanır. Kırmızı–turuncu karışıklığını çözen bu "eşit sayı" kısıtıdır.

Ardından küpün gerçekten var olabilecek bir küp olduğu denetlenir:

- Her renkten 9 kare
- 12 kenar ve 8 köşe parçasının her biri tam bir kez
- Köşe dönmeleri toplamı 3'e, kenar çevrilmeleri toplamı 2'ye bölünür
- Köşe ve kenar yer değişimlerinin tekliği-çiftliği aynı

**Otomatik yön düzeltme:** Kullanıcı bir yüzü 90° dönük göstermişse durum geçersiz çıkar. Bu durumda yüzlerin dönüş birleşimleri (en çok 4⁶ = 4096) denenir. Tam bir geçerli küp bulunursa o kabul edilir; birden çok bulunursa veya hiç bulunmazsa yeniden tarama istenir.

### 7.4 Tutuş yönü

Kullanıcıdan küpü belirli bir biçimde tutması istenmez. Kameraya bakan yüz ve o yüzün dönüklüğü, küpün 24 olası duruşundan hangisinde olduğunu belirler. Uygulama çözümü kullanıcının o anki tutuşuna göre yeniden adlandırır. Kullanıcı küpü elinde yanlışlıkla döndürürse aynı yolla fark edilir ve anlatım yeni tutuşa uyarlanır.

Sınır: Görüntüsü dönmeye karşı simetrik olan yüzlerde (çözüme yaklaşıldıkça artar) dönüklük görüntüden okunamaz. O anlarda uygulama son bilinen tutuşu sürdürür.

**Dokulu küpte:** Merkezler birbirine göre hiç oynamaz ve her birinin dokusu farklıdır. Bu yüzden uygulama tutuşu dokuyla tarif edebilir: "Noktalı ortayı üste al, çizgili orta sana baksın." Kullanıcı tutuşu parmağıyla her an yeniden kurar; kamera da doğrular. Ayrıntı bölüm 7.8'de.

**Standart küpte (zorunlu değil):** Üst merkeze bir, kullanıcıya bakan merkeze iki kabartma nokta etiketi yapıştırmak aynı işi görür.

### 7.5 Hamle dili

Altı yüzün adı: **üst, alt, sağ, sol, sana bakan, kameraya bakan.** Dönüş yönü saat yönüyle değil, elin gittiği yönle söylenir. Çeyrek tur "bir tık", yarım tur "iki tık"tır.

| Hamle | Söyleniş | Anlamı |
|---|---|---|
| R | "Sağ katmanı ileri çevir." | Katmanın üstü senden uzağa gider |
| R' | "Sağ katmanı kendine çevir." | Katmanın üstü sana gelir |
| L | "Sol katmanı kendine çevir." | |
| L' | "Sol katmanı ileri çevir." | |
| U | "Üst katmanı sola çevir." | Katmanın sana bakan kenarı sola gider |
| U' | "Üst katmanı sağa çevir." | |
| D | "Alt katmanı sağa çevir." | |
| D' | "Alt katmanı sola çevir." | |
| F | "Sana bakan yüzü sağa yatır." | Yüzün üst kenarı sağa gider |
| F' | "Sana bakan yüzü sola yatır." | |
| B | "Kameraya bakan yüzü sola yatır." | Senin gözünden: üst kenar sola gider |
| B' | "Kameraya bakan yüzü sağa yatır." | |

Yarım turlarda yön fark etmez: "Sağ katmanı iki tık çevir."

**Dil kuralları (6+ yaş):**

- Bir cümlede tek iş. Cümle en çok on iki sözcük.
- Terim yok: "saat yönü", "algoritma", "R hamlesi" kullanılmaz. Hamle cümlelerinde renk veya doku adı da geçmez; hamleler her zaman beden yönüyle söylenir. Doku adları tutuş kurarken, dokunarak denetimde ve Öğren modunda parçaları adlandırırken kullanılır.
- Hata dili yok: "yanlış", "olmadı", "hata" yerine "bir daha bakalım", "sorun değil".
- Düzenli cesaretlendirme, ama her hamlede değil (yorucu olur).
- Konuşma hızı ayarlanabilir: yavaş, normal, hızlı.

Tüm cümleler tek bir ifade dosyasında durur. Böylece metinler koda dokunmadan düzeltilir ve ileride başka dil eklenebilir.

### 7.6 Doğrulama ve toparlanma

Kamera yalnızca kendisine bakan yüzü görür. Bu yüz çoğu hamlede değişir; kullanıcıya bakan yüzün hamlelerinde değişmez. Bu yüzden doğrulama "yumuşaktır": görülebilen hamleler anında, görülemeyenler sonraki hamlelerde dolaylı olarak denetlenir. Görülemeyen hamlelerde uygulama, küpün kıpırdayıp yeniden durmasını "hamle yapıldı" sayar.

Beklenen görüntü tutmadığında üç basamak:

1. **Sessiz düzeltme.** Görülen yüz; önceki durumdan tek bir farklı hamleyle, hamle hiç yapılmamasıyla veya küpün elde dönmesiyle açıklanabiliyor mu? Tek bir açıklama varsa uygulama gerçek durumu benimser, çözümü oradan yeniden hesaplar ve devam eder: "Küçük bir değişiklik oldu, sorun değil. Devam ediyoruz."
2. **Kısa denetim.** Açıklama tek değilse birkaç yüz yeniden gösterilir.
3. **Yeniden tarama.** Durum yine belirsizse altı yüz baştan taranır. Yapılan hamleler boşa gitmez; çözüm o anki durumdan sürer.

### 7.7 Ses

- **Konuşma:** Önce tarayıcının Türkçe sesi (Web Speech API). Cihazda Türkçe ses yoksa veya kalitesi düşükse hazır ses paketine geçilir. İfade kümesi sonludur (yaklaşık 80 cümle), bu yüzden tamamı önceden seslendirilip uygulamayla birlikte dağıtılabilir; çevrimdışı ve her cihazda aynı sesle çalışır.
- **Uyarı sesleri:** Onay "ding"i, yumuşak "tekrar bak" sesi, hizalama tonu, zafer melodisi. Web Audio ile üretilir, dosya gerekmez.
- **Titreşim:** Destekleyen cihazlarda onay ve uyarı için kısa titreşim.
- **Ekran okuyucu:** Uygulama kendi konuşur; ekranda tek bir etiketli dokunma alanı bulunur, böylece TalkBack/VoiceOver ile çakışma en aza iner. Gerçek cihazlarda sınanacak.

### 7.8 Küp profilleri ve dokulu küp

Küpe özgü her şey tek bir **küp profili** dosyasında toplanır. Uygulamanın geri kalanı hangi küple çalıştığını bilmez.

| Profilde ne var | Standart küp | Dokulu küp |
|---|---|---|
| Altı rengin beklenen değerleri | Standart renkler | Küp gelince ölçülür |
| Görüntü ayarları (karenin örnekleme bölgesi, bulanıklaştırma miktarı) | Varsayılan | Kabartmanın gölgesine göre ayarlanır |
| Renk → doku adı eşlemesi | Yok | Altı doku adı |
| Doku cümleleri | Yok | Tutuş, denetim ve bitiş cümleleri |

Profil eklemek kod değişikliği gerektirmez. Bu sayede dokulu küp elde olmadan geliştirme durmaz; küp geldiğinde profil doldurulur ve fotoğraf setiyle sınanır.

**Dokular uygulamaya ne katar:**

1. **Tutuş kurma.** Taramadan sonra uygulama küpün nasıl tutulacağını dokuyla söyler ve kameradan doğrular. Kullanıcı küpü bırakıp geri aldığında aynı cümleyle tutuşu yeniden bulur.
2. **Dokunarak denetim.** "Neredeyim?" komutunda uygulama, kullanıcının parmağıyla sınayabileceği bir ipucu verir: "Üst yüzün ortası noktalı olmalı." Kamera göremediğinde (ışık, açı) bu ikinci bir güvence olur.
3. **Bitişi kendi anlama.** Çözüm bitince: "Şimdi her yüze dokun. Her yüzde tek bir doku hissedeceksin." Kullanıcı sonucu kimseye sormadan kendi doğrular. Bağımsızlık iddiasının en somut kanıtı budur.
4. **İlerleme hissi.** Ara duraklarda dokunsal ödül verilebilir: "Dokun bak, üst yüz artık hep pütürlü."

5. **Öğrenme.** Öğren modu tümüyle dokulara dayanır: çocuk "düz–noktalı kenarı" parmağıyla arar, bulur, yerine koyar.

**Küp tasarım önerileri.** Küp özel üretileceği için dokular ve renkler hem parmağa hem kameraya göre seçilebilir. Bunlar başlangıç önerileridir; son karar doku testlerinden çıkar.

| Konu | Öneri | Neden |
|---|---|---|
| Doku ve renk | Her karenin kabartması kendi renginde, tek renk | Kamera kareden düzgün bir renk okur; iki renkli desen okumayı bozar |
| Yüzey | Mat | Parlama renk okumanın en büyük düşmanıdır |
| Gövde | Koyu ve mat; kareler arasında belirgin boşluk | Izgara karelerin sınırından bulunur |
| Dönmeye dayanıklı doku | Doku 90° dönünce aynı hissedilmeli. "Yatay çizgili" ile "dikey çizgili" iki ayrı doku olamaz | Parçalar küpte dönerek yer değiştirir |
| Altı doku | Birbirinden olabildiğince farklı. Aday küme: düz, iri noktalı, çizgili, pütürlü, halkalı, tek tümsekli | Parmakla, özellikle çocuk parmağıyla karışmamalı |
| Altı renk | Birbirinden uzak tonlar; kırmızı–turuncu gibi yakın çiftlerden kaçınmak | Kamera ve az gören kullanıcı için |
| Kabartma yüksekliği | Net hissedilecek, ama katmanların dönmesine ve tutuşa engel olmayacak kadar. Braille noktası düzeyinden (yaklaşık yarım milimetre) başlayıp yukarı doğru denenir | |
| Dönüş hissi | Her çeyrek turda belirgin bir "tık" (mıknatıslı gövde) | "Bir tık" dili buna dayanır; yarım kalan dönüşleri önler |
| Kare kenarları | Yuvarlatılmış | Uzun oturumda parmağı yormaz |

**Doku adları** çocuğun parmağıyla hemen tanıyacağı sözcükler olmalıdır; son adlar son doku kümesiyle birlikte belirlenir. Uygulama dokuları tanıtan kısa bir tur içerir (Öğren modunda Ders 0): kullanıcı altı merkezi sırayla kameraya gösterir, uygulama her birinin adını söyler.

**Görüntü işlemeye etkisi:** Kabartma, karelerin içinde gölge ve iç kenar oluşturur. Buna karşı iki önlem tasarımda zaten var: ızgara, karelerin dış sınırlarından ve aralarındaki koyu boşluklardan kurulur; renk, karenin ortanca değerinden alınır, tek tek noktalardan değil. Dokulu küpün renkleri standart renklerden farklıysa bu sorun olmaz, çünkü sınıflandırma sabit renk değerlerine değil o küpün kendi altı merkezine dayanır (bölüm 7.3).

**Küp gelene kadar:** Standart bir küpün 54 karesine elle doku yapıştırılarak bir ön örnek hazırlanabilir (kabartma nokta etiketi, keçe, zımpara kâğıdı, oluklu bant vb.). Böylece hem dokunma deneyimi hem de kabartmanın kameraya etkisi erkenden sınanır; küp yarışmaya yetişmezse demo bu ön örnekle yapılır.

### 7.9 Ders motoru

Ders modu üç parçadan oluşur; üçü de kamera olmadan test edilebilir.

1. **Ders içeriği veri olarak tutulur.** Her ders bir dosyadır: hedef, cümleler, öğretilen hareket dizisi, tekerleme, aşama hedefi. Ders eklemek veya metin düzeltmek kod değişikliği gerektirmez.
2. **Aşama hedefleri `cube` içinde saf işlevlerdir.** "İlk artı tamam mı?", "ilk kat tamam mı?" gibi sorular küp durumundan yanıtlanır. Eksik parçaların listesi de buradan çıkar; ipuçları ve denetim cümleleri bu listeden üretilir.
3. **Katman katman çözücü.** Herhangi bir durumdan, öğretilen yöntemin kurallarıyla sıradaki aşamanın hamlelerini üretir. "Birlikte yap" düzeyi ve ipuçları buna dayanır. Proje içinde yazılır; kural tabanlıdır, her aşaması ayrı test edilir. Rastgele 1000 karışıklıkta aşama aşama çözüp sonucu doğrulayan test Çöz modundakiyle aynıdır.

**Durum bilgisi ve sınırı:** Uygulama küpün durumunu yalnızca hamleleri kendisi söylediğinde izleyebilir. "Kendin yap" düzeyinde kullanıcı serbest çevirir ve kamera tek yüz gördüğü için durum kaybolur. Bu yüzden aşama denetimi ve ipucu, ilgili yüzlerin yeniden kameraya gösterilmesini gerektirir. Denetim kullanıcı "bitti" veya "ipucu" dediğinde yapılır, sürekli değil. Taramanın hızlı ve zahmetsiz olması bu yüzden Öğren modunun da ön koşuludur.

**İlerleme kaydı:** Geçilen dersler ve seçilen destek düzeyi cihazın yerel deposunda saklanır. Hesap ve sunucu yoktur.

## 8. Riskler

| Risk | Etki | Önlem |
|---|---|---|
| Kapsamın büyümesi (uygulama + küp + ders modu) | Hiçbiri yarışmaya tam yetişmez | Üç alt proje, her biri kendi planıyla; her fazın sonunda gösterilebilir ürün; öncelik sırası bölüm 11'de |
| Yöntemin 6 yaş için ağır gelmesi | Çocuk bırakır | Bağımsız dersler, üç destek düzeyi, tekerlemeler, "kalanını birlikte bitirelim" köprüsü; çocuklarla erken deneme |
| Aşama denetiminin her seferinde tarama gerektirmesi | Ders akışı kesilir | Yalnızca ilgili yüzleri isteme; denetimi kullanıcı isteyince yapma; taramayı hızlandırma |
| Katman katman çözücünün yazımı | Zaman alır, hata barındırabilir | Kural tabanlı ve aşama aşama testli; önce Ders 2–3'ün aşamaları yazılır |
| Dokulu küpün yarışmaya yetişmemesi | Projenin yarısı gösterilemez | Elle dokulandırılmış ön örnek; uygulama standart küple de tam çalışır |
| Kabartmanın ızgara bulmayı veya renk okumayı bozması | Tarama başarısı düşer | Dış sınıra dayalı ızgara, ortanca renk, profil başına görüntü ayarı; ön örnekle erken sınama |
| Dokuların parmakla karıştırılması (özellikle çocuklarda) | Tutuş yanlış kurulur | Birbirinden çok farklı altı doku; doku tanıtım turu; tutuşu kameranın da doğrulaması |
| Zor ışıkta renklerin karışması (özellikle kırmızı–turuncu) | Geçersiz tarama | Toplu sınıflandırma + eşit sayı kısıtı + geçerlilik denetimi; ışık uyarısı; Faz 0'da gerçek fotoğraf seti |
| Izgaranın eller yüzünden bulunamaması | Tarama uzar | Eksik kareleri ızgaradan tamamlama; "küpü yanlarından tut" yönergesi |
| Kullanıcının tutuşu kaybetmesi | Yanlış hamleler | Tutuş yönünü kameradan bulma; dokulu merkezlerle tutuşu yeniden kurma; "neredeyim?" komutu |
| Cihazda Türkçe ses olmaması | Uygulama konuşamaz | Hazır ses paketi |
| Kamera izni penceresinin görsel olması | İlk açılışta takılma | İzin öncesi sesli açıklama; bir kez verilince hatırlanır; ilk kurulumda yardım alınabileceği belirtilir |
| Görülemeyen hamlelerde hatanın geç fark edilmesi | Birkaç hamle boşa gider | Üç basamaklı toparlanma; hiçbir durumda oturum kaybedilmez |
| Çözücü kütüphanesinin beklenen gibi çıkmaması | Gecikme | Faz 1'in ilk işi; yedek aday: `min2phase.js` |
| Yarışma günü internet olmaması | Demo çalışmaz | Çevrimdışı PWA; yedek olarak yerelde çalışan kopya |

## 9. Eşlikçi (jüri) görünümü

Ekran kör kullanıcı için gereksizdir ama boş bırakılmaz. Yüksek karşıtlıklı, büyük puntolu bir görünümde şunlar gösterilir: kamera görüntüsü ve bulunan ızgara, küpün açılımı, sıradaki hamle ve söylenen cümlenin yazısı. Bu hem az gören kullanıcılara hem öğretmen/veliye hem de jüriye uygulamanın ne "gördüğünü" anlatır.

## 10. Test planı

- **Birim testleri (`cube`, `guide`, `solver`):** Hamle tanımları, geçerlilik denetimi, yön düzeltme, tutuş yönü, hamle–cümle eşlemesi. Rastgele 1000 karışıklıkta "çöz → hamleleri uygula → çözülmüş mü?" döngüsü.
- **Görüntü testleri (`vision`):** Farklı ışık, farklı küp markası ve farklı arka planlarla çekilmiş, doğru yanıtı elle işaretlenmiş fotoğraf seti. Her değişiklikte başarı oranı ölçülür.
- **Uçtan uca:** Bilinen bir karışıklık kamera yerine kayıtlı karelerle beslenir; beklenen cümle dizisi denetlenir.
- **Kullanıcı testleri:** Önce gözü bağlı gören kullanıcılar, sonra görme engelli kullanıcılar (yerel bir görme engelliler derneği veya okuluyla iletişim önerilir). Bölüm 3'teki ölçütler kaydedilir. 6–8 yaş çocuklarla cümlelerin anlaşılırlığı ayrıca sınanır.
- **Ders testleri:** Aşama hedefleri ve katman katman çözücü birim testlidir. Her ders, hedef yaş grubundan çocuklarla denenir: hedef cümlesi anlaşılıyor mu, tekerleme akılda kalıyor mu, hangi düzeyde takılıyorlar?
- **Doku testleri:** Kullanıcı gözü kapalı altı dokuyu birbirinden ayırabiliyor mu, doku adları akılda kalıyor mu? Önce elle dokulandırılmış ön örnekle, sonra gerçek küple yapılır. Dokulu küpün fotoğrafları görüntü test setine ayrı bir grup olarak eklenir.

## 11. Yol haritası

Her fazın sonunda çalışan, gösterilebilir bir şey vardır.

| Faz | İçerik | Bitti sayılır, eğer |
|---|---|---|
| 0. Risk kırıcı | Proje iskeleti, kamera, ızgara bulma denemesi, fotoğraf seti, cihaz yerleşimi denemesi, elle dokulandırılmış ön örnek küp | Canlı kamerada bir yüzün 9 karesi hem standart küpte hem ön örnekte güvenilir biçimde bulunuyor |
| 1. Küp çekirdeği | Model, hamleler, doğrulayıcı, çözücü | Rastgele 1000 karışıklık testten geçiyor |
| 2. Tarama | Altı yüz akışı, renk sınıflandırma, sesli hizalama, yön düzeltme | Gözü kapalı kullanıcı geçerli tarama yapabiliyor |
| 3. Sesli rehber | Cümle üretici, konuşma, durum makinesi, dokunma denetimleri | Tarama + sesle çözüm baştan sona çalışıyor (**gösterilebilir ilk sürüm**) |
| 4. Kamera doğrulama | Hamle denetimi, tutuş yönü, üç basamaklı toparlanma | Bilerek yapılan yanlış hamle yeniden tarama olmadan toparlanıyor |
| 5. Dokulu küp | Küp profili yapısı, doku cümleleri, doku tanıtım turu, dokunarak tutuş/denetim/bitiş. Gerçek küp gelene kadar ön örnekle yapılır | Gözü kapalı kullanıcı tutuşu dokuyla kuruyor ve bitişi kendi doğruluyor |
| 6. Öğren modu, temel | Ders motoru, aşama hedefleri, katman katman çözücünün ilk aşamaları, Ders 0–3, üç destek düzeyi, aşama denetimi | Gözü kapalı kullanıcı ilk katı ipucu düzeyinde tamamlıyor |
| 7. Öğren modu, ileri | Ders 4–7, çözücünün kalan aşamaları, ilerleme kaydı, "kalanını birlikte bitirelim" köprüsü | Bir kullanıcı küpü baştan sona Öğren modunda çözüyor |
| 8. Cila | Eşlikçi görünümü, hazır ses paketi, çevrimdışı çalışma, kullanıcı testleri | Bölüm 3 ölçütleri tutuyor |
| 9. Yarışma paketi | Demo senaryosu, tanıtım videosu, proje raporu | Teslim dosyaları hazır |

**Alt projeler.** Proje tek bir uygulama planına sığmaz; üç alt projeye ayrılır ve her biri kendi planıyla yürür:

| Alt proje | Fazlar | Neye bağlı |
|---|---|---|
| 1. Çekirdek ve Çöz modu | 0–4 | Hiçbir şeye; standart küple tamamlanır |
| 2. Dokulu küp | 5 (küp üretimi koşut yürür) | Alt proje 1 |
| 3. Öğren modu | 6–7 | Alt proje 1 ve 2; dokulu küp veya ön örnek olmadan gözü kapalı denenemez |

Faz 3 sonunda yarışmaya girilebilecek bir ürün vardır. Faz 4–7 projeyi rakiplerinden ayıran kısımlardır. Küp profili yapısı Faz 1'den itibaren gözetilir (renkler ve görüntü ayarları koda gömülmez), böylece Faz 5 yalnızca içerik ekler.

**Süre daralırsa öncelik sırası:** Çöz modu (Faz 0–3) → dokulu küp ön örneği ve profili (Faz 5) → Öğren modu temel dersleri (Faz 6) → kamera doğrulama (Faz 4) → Öğren modu ileri dersleri (Faz 7). Gerekçe: jüri önünde "tara, sesle çöz, dokunarak öğren" üçlüsünü göstermek, toparlanma inceliğinden daha çok şey anlatır.

## 12. Yarışma sunumu için öneri

**Demo senaryosu (3 dakika):** Jüriden biri küpü karıştırır. Sunucu gözlerini bağlar, küpü kameraya gösterir, uygulamanın sesini izleyerek çözer. Ortada bilerek bir yanlış hamle yapılır; uygulamanın bunu fark edip toparlandığı gösterilir. Sonunda sunucu gözleri hâlâ bağlıyken yüzlere dokunup küpün bittiğini kendisi söyler; ardından dokulu küp jüriye elden ele dolaştırılır. Süre kalırsa Öğren modundan bir dakikalık kesit gösterilir: "ilk artı" dersinde çocuğun parçayı dokunarak bulması ve kameranın aşamayı onaylaması.

**Vurgulanacak noktalar:** Erişilebilirlik (ekransız kullanım), özgünlük (sesle hizalama + kendini düzelten rehber + dokulu küp), bağımsızlık (kullanıcı sonucu kendi doğrular), gizlilik (görüntü cihazdan çıkmaz, hesap yok; çocuk kullanıcılar için önemli), maliyet (uygulama ücretsizdir; tek ek gereç dokulu küptür, uygulama standart küple de çalışır), ölçülebilir sonuç (kullanıcı testi verileri).

## 13. Varsayımlar ve açık sorular

Bu taslak aşağıdaki varsayımlarla yazıldı. Yanlış olan varsa tasarım ona göre değişir.

1. **Platform web uygulamasıdır** (telefon ve bilgisayar tarayıcısı). Yarışma yerel mobil uygulama şart koşuyorsa bölüm 5.1 yeniden ele alınır.
2. **Dil yalnızca Türkçedir.**
3. **Küp 3×3'tür; hedef küp her rengi ayrı dokulu küptür, geliştirme standart küple başlar.** Dokulu küp özel üretilecek ve dokuları renkli olacaktır. Üretim yöntemi (3B baskı, kalıp, hazır gövdeye kabartma kaplama), üretici ve teslim tarihi bilinmiyor; bölüm 7.8'deki tasarım önerileri üreticiyle birlikte kesinleştirilecek.
4. **Uygulama hem çözdürür hem öğretir.** Öğretilen yöntem katman katman başlangıç yöntemidir. Hangi çeşidinin ve hangi hareket dizilerinin öğretileceği Öğren modunun kendi planında kesinleşir.
5. **Yarışmanın adı, teslim tarihi ve değerlendirme ölçütleri bilinmiyor.** Yol haritasına tarih konmadı; tarih belli olunca fazlar takvime oturtulacak ve gerekirse kapsam bölüm 11'deki öncelik sırasına göre kesilecek.
6. **Görme engelli test kullanıcılarına erişim** henüz bilinmiyor; yoksa testler gözü bağlı kullanıcılarla başlar.
