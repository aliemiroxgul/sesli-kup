# Demo senaryosu (3 dakika)

Ana taslağın 12. bölümündeki öneriden yazıldı. Her satır bir sahnedir; süreler yaklaşık.

## Hazırlık (sahneye çıkmadan)

- Telefon sabit bir ayakta, ön kamera sunucuya bakıyor. Ses açık, ekran kilidi kapalı.
- Uygulama bir kez internetli açılmış olmalı; sonra internetsiz de açılır (çevrimdışı önbellek).
- Ana ekran (adres sade) sesle çalışır ve dokulu küp içindir. Eski dokunmatik menü `?menu` ile açılır.
- Sesli komut için internet gerekir: tarayıcı sesi metne kendi sunucusunda çevirir. İnternet yoksa aynı akış dokunuşla yürür.
- Sunucunun hesabı açılmış, yüzeyler sahnenin ışığında "yüzey tanıt" ile tanıtılmış olmalı.
- Rapor sayfası (`/analiz/`) prova günü bir kez açılmalı. Demo verisi gösterilirse örnek veri olduğu söylenir.
- Yedek: aynı telefonda `?demo` (kamerasız sesli demo) ve dizüstünde `npm run preview` ile yerel kopya.
- Göz bandı, ikinci bir karışık küp, jüriye uzatılacak dokulu küp.

## Akış

| Süre | Sahne | Ne söylenir / ne olur |
|---|---|---|
| 0:00–0:20 | Giriş | Sunucu: "Görme engelli biri Rubik küpü nasıl çözer? Ekrana bakmadan." Jüriden biri küpü karıştırır. |
| 0:20–0:30 | Göz bandı | Sunucu gözlerini bağlar, ekrana bir kez dokunur. Uygulama adını sorar; "evet" ve "başla" der. |
| 0:30–1:20 | Tarama | Uygulama "biraz sola", "biraz yaklaş" diye yönlendirir, altı yüzü okur. Eşlikçi görünümünde ızgara ve küp açılımı belirir; jüri uygulamanın ne gördüğünü izler. |
| 1:20–2:20 | Çözüm | Hamleler beden yönüyle söylenir ("Sağ katmanı yukarı çevir. Bir tık."). Kamera her hamleyi görünce kendisi ilerler. |
| ~1:50 | Bilerek hata | Sunucu bir hamleyi bilerek yanlış yapar. Uygulama suçlamadan "Küçük bir değişiklik oldu, sorun değil" der ve yeni çözümle devam eder. |
| 2:20–2:40 | Bitiş | "Başardın! Küp çözüldü." Dokulu küpte: "Şimdi her yüze dokun. Her yüzde tek bir doku hissedeceksin." Sunucu göz bandı takılıyken yüzlere dokunup küpün bittiğini kendisi söyler. |
| 2:40–3:00 | Elden ele | Dokulu küp jüriye uzatılır. Kapanış: "Görüntü ve kayıtlar cihazdan çıkmaz, ücretsiz." Ardından öğrenme analizi sayfası gösterilir. |

## Süre kalırsa: Öğren modundan bir dakika

- İki kez dokunarak Öğren modu açılır; Ders 2, İlk artı, İpucuyla yap düzeyi.
- Uygulama "Düz–noktalı kenar üst katta, solda" der; çocuk parçayı parmağıyla bulur.
- "Bitti" (iki dokunuş) → uygulama küpü taratır, "Harika! artı tamam." der.

## Bir şey ters giderse

| Durum | Ne yapılır |
|---|---|
| Işık kötü, tarama uzuyor | Küpü ışığa çevir; uygulama "Burası karanlık, ışığa dön" der. Gerekirse sunucu bunu anlatıya katar. |
| Kamera izni sorulursa | İzin verilir; tarayıcı bir kez verilen izni hatırlar. Prova günü verilmiş olmalı. |
| Uygulama yeniden tarama isterse | Sorun değil: "Renkleri tam seçemedim. Küpü baştan tarayalım." Toparlanma özelliğinin parçası olarak anlatılır. |
| Telefon çalışmazsa | `?demo` adresi: kamerasız, aynı seslerle çözüm anlatımı. |
