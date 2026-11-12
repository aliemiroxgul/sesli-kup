# Öğren Modu, Temel (Faz 6) — Tasarım

**Tasarım · 12 Kasım 2026 · Durum: kullanıcı incelemesi bekliyor**

Bu belge ana taslağın ([2026-11-12-sesli-rubik-kup-design.md](2026-11-12-sesli-rubik-kup-design.md)) bölüm 6.7, 7.9 ve 11'deki Öğren modunun ilk dilimini (Faz 6) kesinleştirir. Ana taslakla çelişen bir şey varsa bu belge geçerlidir ve farkı açıkça belirtir.

---

## 1. Amaç ve kapsam

Kullanıcı, uygulamanın desteği adım adım azalırken küpün ilk katını kendisi kurmayı öğrenir.

**Bitti sayılır, eğer:** gözü kapalı (ya da bağlı) bir kullanıcı ilk katı İpucuyla yap düzeyinde tamamlıyor (ana taslak bölüm 11, Faz 6).

**Kapsamda:**

- Ders 0 (küpü tanı), Ders 1 (hamleler), Ders 2 (ilk artı), Ders 3 (ilk kat)
- Ders motoru: ders içeriği veri olarak, üç destek düzeyi, aşama denetimi
- Aşama hedefleri (saf işlevler) ve katman katman çözücünün ilk üç aşaması
- Karşılamada mod seçimi
- İlerleme kaydı (geçilen dersler, destek düzeyi)

**Kapsam dışında (Faz 7 ve sonrası):**

- Ders 4–7 ve çözücünün kalan aşamaları
- "Kalanını birlikte bitirelim" köprüsü
- Doku adları ve dokunarak denetim (Faz 5'e bağlı)

### 1.1 Ana taslaktan farklar

| Konu | Ana taslak | Bu belge | Neden |
|---|---|---|---|
| Parça adları | Doku adları ("düz–noktalı kenar") | Renk adları ("beyaz–kırmızı kenar") | Dokulu küp (Faz 5) henüz yok. Adlar küp profilinden gelir; Faz 5 yalnızca profile doku adlarını ekler, ders kodu değişmez. |
| Faz sırası | Öğren modu Faz 5'e bağlı | Faz 6, Faz 5'ten önce yapılır | Renk adlarıyla gören ve gözü bağlı kullanıcılarla denenebilir. Gözü kapalı denemenin tam anlamı dokulu küple gelir. |
| İlerleme kaydı | Faz 7 | Faz 6 | Rozet adımı ilerlemeyi saklamayı gerektiriyor; iş küçük. |
| Küpü elde döndürme | Hiç döndürülmez | Köşe aşamasında topaç dönüşü var | Tek hareket dizisiyle dört köşeyi koymanın yolu bu (bölüm 2.1). |

## 2. Öğretilen yöntem

Ana taslağın açık bıraktığı yöntem çeşidi burada kesinleşir: **papatya + sağ dörtlü.** Ders 2–3 boyunca ezberlenecek tek hareket dizisi sağ dörtlüdür.

**İlk katın rengi:** Kullanıcının tutuşunda alttaki ortanın rengidir. Uygulama küpü belirli bir renk alta gelecek biçimde döndürtmez. Papatya üstte, ilk kat altta kurulur; papatya ve artı aşamalarında küp elde hiç döndürülmez. Tek istisna köşe aşamasıdır (bölüm 2.1).

### 2.1 Aşamalar

| Aşama | Hedef | Yöntem |
|---|---|---|
| `daisy` (papatya) | İlk kat renginden dört kenar, üst ortanın çevresinde; ilk kat rengi yukarı bakıyor | Kenar orta katta ise yan yüz çevrilerek üste çıkarılır. Alt katta ise iki tıkla üste çıkarılır. Üst katta ters bakıyorsa yan yüz çevrilir, sonra orta kattaki durum uygulanır. Çıkarmadan önce üst katman, hedef boşluk o kenarın üstüne gelecek biçimde çevrilir ki papatyadaki başka bir kenar bozulmasın. |
| `cross` (ilk artı) | İlk kat renginden dört kenar alt yüzde; her kenarın yan rengi kendi yan ortasıyla aynı | Üst katman, papatyadaki bir kenarın yan rengi kendi ortasının üstüne gelene dek çevrilir. Sonra o yan yüz iki tık çevrilir. Dört kenar için tekrarlanır. |
| `corners` (ilk kat) | Artı ve dört köşe yerinde ve doğru yönde | Köşe üst kattaysa üst katman, köşe kendi yerinin tam üstüne (sağ öne) gelene dek çevrilir; sağ dörtlü köşe yerine oturana dek tekrarlanır (en çok 5 kez). Köşe alt katta yanlış yerde ya da yanlış yöndeyse bir sağ dörtlü onu üste çıkarır. |

**Köşe aşamasında tutuş:** Sağ dörtlü yalnızca sağ ön alt köşeyi yerine koyar. Dört köşeden üçünün hedef yeri başka bir köşededir. Her köşe için başka bir hareket dizisi öğretmek yerine (ezber yükü dört katına çıkar), uygulama hedef yeri sağ öne getirmek için **küpü topaç gibi döndürtür** (dikey eksende tüm küp dönüşü, bir ya da iki çeyrek). Cümle mevcut tarama cümlesiyle aynıdır: "Küpü topaç gibi çevir. Sağ yandaki yüz kameraya gelsin." Alt kat ve üst kat yerinde kalır, yalnızca yan yüzler yer değiştirir; ilk kat yine altta durur.

Sıra şöyledir: (1) hedef yeri sağ öne getirecek topaç dönüşü, (2) köşe üst kattaysa üst katman, köşe sağ ön üstte olana dek çevrilir, (3) sağ dörtlü köşe oturana dek tekrarlanır. Uygulama topaç dönüşünü küp modelinde de uygular (`rotateCube`) ve kameranın beklediği görünüşü buna göre günceller, böylece tutuş bilgisi kaybolmaz. Bu, Öğren modunda küpün elde döndürüldüğü tek yerdir.

### 2.2 Sağ dörtlü

Dizi: sağ katman ileri, üst katman (ön kenarı sola), sağ katman kendine, üst katman (ön kenarı sağa). Mevcut hamle cümleleriyle söylenir. Tekerleme ders içeriğinde durur; taslak: "Sağ yukarı, üst sola, sağ aşağı, üst sağa."

## 3. Dersler

| Ders | Hedef cümlesi (taslak) | İçerik | Geçme koşulu |
|---|---|---|---|
| 0. Küpü tanı | "Bu derste küpün renklerini ve parçalarını tanıyacaksın." | Kullanıcı altı yüzü sırayla gösterir (mevcut tarama akışı). Her yüz okununca uygulama ortanın rengini söyler. Sonra parça türleri anlatılır: orta tek renk, kenar iki renk, köşe üç renk; ortalar yer değiştirmez. | Altı yüz okundu |
| 1. Hamleler | "Bu derste küpün altı yüzünü çevirmeyi öğreneceksin." | Altı temel hamle sırayla söylenir, her biri bir tık. Hamle kamerada `judgeMove` ile onaylanır; kameradan görülemeyen hamlede çift dokunuş beklenir. Yanlış hamle görülürse "Olmadı, geri al" denir ve tersini yaptırır. Sonra sağ dörtlü tekerlemesiyle tanıtılır ve altı kez yaptırılır (altı kez yapınca küp eski hâline döner; bunu da söyler). | Altı hamle ve altı sağ dörtlü onaylandı |
| 2. İlk artı | "Bu dersin sonunda alt yüzde bir artı hissedeceksin." | Önce papatya, sonra artı. Üç destek düzeyiyle (bölüm 4). | Kendin yap düzeyinde aşama denetimi geçti |
| 3. İlk kat | "Bu dersin sonunda alt kat tamamen bitmiş olacak." | Dört köşe, sağ dörtlüyle. Üç destek düzeyiyle. | Kendin yap düzeyinde aşama denetimi geçti |

Dersler sırayla açılır, ama kullanıcı geçtiği herhangi bir dersi yeniden seçebilir.

## 4. Üç destek düzeyi (Ders 2 ve 3)

Her ders üç turdan oluşur: **Birlikte yap → İpucuyla yap → Kendin yap.** Bir tur aşama denetimiyle biter. Denetim geçilince sonraki tura geçilir.

**Tur başı hazırlık:** Her turun başında küp, dersin hedefini bozacak biçimde karıştırılmış olmalıdır. Uygulama karıştırma hamlelerini (6–8 rastgele hamle) söyler ve sonucu modelde tutar. İlk tur öncesinde küp zaten karışık olabilir; bu durumda önce tarama yapılır, karıştırma atlanır. Karıştırma önceki bir aşamayı bozduysa (örneğin Ders 3'te artı bozulduysa) uygulama "Önce artıyı birlikte kuralım" der ve o aşamayı Birlikte yap düzeyinde kurdurur.

| Düzey | Uygulama | Kullanıcı | Durum bilgisi |
|---|---|---|---|
| Birlikte yap | Çözücünün hamlelerini söyler; her parçadan önce "Şimdi beyaz–kırmızı kenarı yerine koyacağız" diye neyin neden yapıldığını söyler. Kamera her hamleyi `judgeMove` ile izler, Çöz modundaki gibi. | Söyleneni yapar | Model + kamera |
| İpucuyla yap | Sıradaki parçayı ve yerini söyler: "Beyaz–kırmızı kenar orta katta, sağ önde." Hamleleri söylemez. | Parçayı bulur, hamleleri kendisi yapar, bitince iki kez dokunur | Her iki dokunuştan sonra altı yüz yeniden taranır |
| Kendin yap | Susar | Aşamayı tek başına bitirir. İpucu için uzun basar, bitince iki kez dokunur | Uzun basış ve iki dokunuş taramayı başlatır |

İpucuyla yap düzeyinde kullanıcının hamleleri izlenmez, çünkü kamera yalnızca tek yüz görür ve hangi hamlenin yapıldığını her zaman çıkaramaz. Ana taslağın bölüm 7.9'daki "Durum bilgisi ve sınırı" notu geçerlidir.

## 5. Aşama denetimi

1. Kullanıcı iki kez dokunur ("bitti").
2. Altı yüz mevcut tarama akışıyla yeniden okunur. Renk sınıflandırma her renkten dokuz kare olmasına dayandığı için yalnızca ilgili yüzleri taramak yetmez.
3. Aşama hedefi sınanır.
   - **Tutuyorsa:** rozet sesi çalar, "Harika! Artı tamam." denir, sonraki tura ya da derse geçilir.
   - **Tutmuyorsa:** yerindeki ve eksik parça sayısı ve ilk eksik parçanın adı söylenir: "Üç kenar yerinde. Beyaz–mavi kenar kaldı." Kullanıcı aynı düzeyde devam eder.
4. Aynı turda üç kez denetimden geçemezse uygulama "İstersen bu sefer birlikte yapalım" der: bir dokunuş Birlikte yap düzeyine iner, iki dokunuş aynı düzeyde devam eder.

Tarama tutuşu değiştirmez: kullanıcı dersin başındaki tutuşa geri döner (mevcut `returnHold` cümlesi).

## 6. Giriş ve kontroller

**Mod seçimi:** Karşılama cümlesi iki modu sunar: "Küpü birlikte çözmek için bir kez, çözmeyi öğrenmek için iki kez dokun." Doğrudan giriş için `?ogren` adresi kalır.

**Ders seçimi:** Öğren modu açılınca uygulama kaydedilmiş ilerlemeye bakar ve sıradaki dersi önerir: "Ders 2, ilk artı. Başlamak için bir kez, başka ders için iki kez dokun." İki dokunuş dersleri sırayla okur; her dersten sonra bir dokunuş onu seçer.

| Hareket | Ders sırasında |
|---|---|
| Tek dokunuş | Son cümleyi tekrarlar |
| Çift dokunuş | Birlikte yap: hamle yapıldı (kamera göremediyse). İpucuyla / Kendin yap: "bitti", denetimi başlatır |
| Uzun basış | Birlikte yap ve İpucuyla yap: neredeyim ("Ders 2, ipucuyla yap. İki kenar yerinde."). Kendin yap: ipucu ister |

## 7. Teknik tasarım

### 7.1 Yeni birimler

| Birim | Ne yapar | Neye bağlı |
|---|---|---|
| `src/cube/goals.ts` | `daisyGoal`, `crossGoal`, `firstLayerGoal`: küp durumundan `{ done: boolean, placed: Piece[], missing: Piece[] }` döner. İlk kat rengi alttaki ortadan alınır. | `cube` |
| `src/cube/pieces.ts` | Kenar ve köşe parçalarının yerleri (hangi karelerden oluştuğu), bir parçanın şu anki yeri ve yönü | `cube` |
| `src/solver/lbl.ts` | Katman katman çözücü, ilk üç aşama. `nextStep(facelets, stage)` sıradaki parçayı, yerini, gerekiyorsa tüm küp dönüşünü ve hamleleri döner; aşama bittiyse `undefined`. `solveStage` aşama bitene dek `nextStep`'i çağırır. | `cube` |
| `src/lessons/types.ts`, `ders0.ts` … `ders3.ts` | Ders içeriği veri olarak: başlık, hedef cümlesi, tekerleme, kullanılan aşamalar, geçme koşulu. | `cube`, `solver` türleri |
| `src/guide/pieces.ts` | Parça ve yer cümleleri: "beyaz–kırmızı kenar", "üst katta, sağ önde", eksik parça özeti. Renk adlarını profilden alır. | `guide`, `profile` |
| `src/guide/phrases.tr.ts` | `trLearn` bölümü: ders, düzey, denetim, rozet cümleleri. Metinler yalnızca burada. | — |
| `src/profile/profile.ts` | `CubeProfile`'a `pieceNames` eklenir: altı rengin adı ve örnek RGB değeri. Tarama paletindeki her orta en yakın ada eşlenir. Faz 5'te dokulu küp profili kendi adlarını verir. | — |
| `src/learn/progress.ts` | Geçilen dersleri ve son düzeyi `localStorage`'a yazar ve okur. Erişim hata verirse ilerleme boş sayılır; uygulama çalışmaya devam eder. | — |
| `src/app/learn.ts` | `LearnApp` durum makinesi: ders seçimi → tur hazırlığı → düzey akışı → denetim → rozet. `SolveApp` gibi bağımlılıklarını (`say`, `ding`, `tone`, tarama) dışarıdan alır, böylece kamera olmadan test edilir. | `scan`, `guide`, `solver/lbl`, `lessons`, `learn` |
| `src/app/run-learn.ts` | `LearnApp`'i sayfaya, kameraya ve dokunma tanıyıcıya bağlar. | `app` |
| `src/app/main.ts` | `?ogren` ve karşılamada mod seçimi. | — |

### 7.2 Yeniden kullanılanlar

- `ScanSession`: Ders 0 ve aşama denetimindeki tam tarama
- `judgeMove`, `FaceStabilizer`, `buildPalette`: Birlikte yap düzeyinde ve Ders 1'de hamle izleme
- `moveToPhrase`: bütün hamle cümleleri
- `rotateCube`: köşe aşamasındaki topaç dönüşü

`SolveApp` ile `LearnApp` arasında ortak olan "hamle dizisini söyle ve kamerayla izle" kısmı, `SolveApp`'ten küçük bir yardımcıya (`src/app/guided-moves.ts`) çıkarılır ve iki uygulama da onu kullanır. Bu, `SolveApp`'in davranışını değiştirmez; mevcut `solve.test.ts` testleri değişmeden geçmelidir.

### 7.3 Hata durumları

| Durum | Davranış |
|---|---|
| Denetim taraması geçersiz küp verir | Mevcut Çöz modu davranışı: "Bir daha bakalım" ve yeniden tarama |
| Birlikte yap düzeyinde açıklanamayan yüz art arda görülür | Çöz modundaki gibi yeniden tarama; ardından aşama o durumdan devam eder |
| Kamera açılamaz | Ders 0 ve denetim yapılamaz; `noCamera` cümlesi söylenir |
| `localStorage` kullanılamaz | İlerleme kaydedilmez; dersler yine oynanır |

## 8. Test

- `goals`: çözülmüş küpte bütün hedefler tutar; bilinen karışıklıklarda eksik parça listesi doğru.
- `lbl`: 1000 rastgele karışıklıkta `daisy → cross → corners` sırasıyla çözülür, her aşamadan sonra o aşamanın hedefi tutar ve önceki aşamalar bozulmaz. Köşe aşamasında sağ dörtlü tekrarı 5'i geçmez.
- `pieces` (guide): renk ve yer cümleleri; profilden ad eşleme.
- `progress`: kaydet/oku; erişim hata verince boş ilerleme.
- `LearnApp`: yapay kamera ve sahte konuşmayla Ders 2'nin üç turu baştan sona; denetimden geçemeyince eksik parça cümlesi; üç başarısızlıktan sonra Birlikte yap önerisi.
- Tarayıcıda `?ogren&yapay` ile uçtan uca deneme; ardından gerçek kamerayla, gözü bağlı bir kullanıcıyla Ders 2–3.
