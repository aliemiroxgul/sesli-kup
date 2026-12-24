# Sesli Küp — Proje raporu (taslak)

> Bu bir taslaktır. Köşeli parantezli yerler kullanıcı testlerinden ve yarışma koşullarından
> sonra doldurulacak. Teknik ayrıntının kaynağı: `docs/superpowers/specs/`.

## 1. Özet

Sesli Küp, görme engelli ve az gören kullanıcıların Rubik küpü ekrana hiç bakmadan çözmesini
ve çözmeyi öğrenmesini sağlayan bir web uygulamasıdır. Kullanıcı küpü kameraya gösterir;
uygulama sesle yönlendirerek altı yüzü okur, çözümü hesaplar ve hamleleri beden yönüyle
("sağ katmanı yukarı çevir, bir tık") söyler. Kamera her hamleyi denetler; yanlış hamlede
kullanıcıyı suçlamadan yeni çözüm hesaplar. Her rengi ayrı dokulu bir küple kullanıcı tutuşu
parmağıyla kurar ve küpün bittiğini kendisi doğrular.

## 2. Problem

Küp çözme uygulamaları iki yerde görmeye dayanır: taramada küpü ekrandaki çerçeveye
hizalamak ve çözümde 3B animasyon ya da okları izlemek. Görme engelli bir kullanıcı ikisini
de yapamaz.

## 3. Çözüm ve özgün yanlar

1. **Sesle hizalama:** Uygulama küpü görüntüde kendisi bulur, "biraz sola", "biraz yaklaş" der.
2. **Beden yönüyle anlatım:** Gösterim harfleri ve renk adları yerine "sağ katman", "sana bakan
   yüz", "bir tık", "iki tık". Sağ dörtlü gibi diziler kısa tekerlemelerle öğretilir.
3. **Kendini düzelten rehber:** Kamera her hamleden sonra küpe bakar; başka bir hamle görürse
   gerçek durumdan yeni çözüm hesaplar. Görülemeyen hamlelerde kullanıcı iki kez dokunur.
4. **Dokulu küp:** Her renk kendi kabartmasını taşır (düz, noktalı, çizgili…). Uygulama
   parçaları dokuyla adlandırır, tutuşu dokuyla tarif eder, bitişte "her yüze dokun" der.
5. **Öğren modu:** Katman katman yöntemi sekiz derste öğretir (Ders 0–7). Her derste üç destek
   düzeyi vardır: Birlikte yap, İpucuyla yap, Kendin yap. Kamera her aşamayı denetler; eksik
   parçayı adıyla söyler. "Kalanını birlikte bitirelim" köprüsüyle her oturum çözülmüş bir küple biter.

6. **Baştan sona sesle kullanım:** Ana ekran tek bir dokunma alanıdır. Hesaba giriş, yüzey
   tanıtma, çözme, tekrar, ipucu, hız ve duraklatma sesli komutla yapılır.
7. **Renk ve doku birlikte:** Her karenin rengine ek olarak dokusu (Laplace ve Sobel varyansı)
   ölçülür. Kullanıcı kendi yapıştırdığı altı malzemeyi "yüzey tanıt" ile uygulamaya öğretir.

## 4. Teknik yapı

| Parça | Ne yapar |
|---|---|
| Görüntü işleme (`src/vision`) | Izgarayı karelerin sınırlarından ve aralarındaki gölgelerden bulur; rengi karenin ortanca değerinden alır. Ayrı iş parçacığında (Web Worker) çalışır. |
| Tarama (`src/scan`) | Altı yüzü sesli hizalamayla okur, renkleri toplu sınıflandırır, küpün geçerliliğini denetler. |
| Çözücü (`src/solver`) | Çöz modunda iki aşamalı algoritma (~20 hamle, kameranın göremediği ön yüz hamlesi kullanılmaz). Öğren modunda proje içinde yazılmış kural tabanlı katman katman çözücü. |
| Rehber (`src/guide`) | Hamle ve parça cümleleri; bütün Türkçe metin tek dosyadadır. |
| Küp profilleri (`src/profile`) | Standart ve dokulu küp; renk, doku adı ve görüntü ayarları koda gömülmez. |
| Ses (`src/speech`) | Ahenk Cep Türkçe konuşma modeli. Sabit cümleler önceden seslendirilip uygulamayla gelir (yaklaşık 1170 cümle, 15 MB); ipucu gibi değişen cümleler telefonda, ayrı iş parçacığında üretilir (17 MB model). İkisi de olmazsa cihazın kendi sesi kullanılır. |
| Sesli asistan (`src/assistant`) | Ana ekranın durum makinesi: giriş, komutlar, yüzey tanıtma, çözüm. Web Speech API ile dinler ve konuşur; konuşurken mikrofonu kapatır. |
| Yüzey tanıma (`src/surfaces`, `src/vision/texture.ts`) | Renk ve doku imzaları; tanıtma sırasında ayrılmış okumalarla doğruluk ölçümü. |
| Hesap ve analiz (`src/account`, `src/stats`, `/analiz/`) | Kişi başına süre, hata, ipucu, komut ve tanıma ölçümleri; CSV ve yazdırma. |
| Uygulama (`src/app`) | Çöz ve Öğren modlarının durum makineleri; kamera olmadan, yapay küple test edilir. |

Gizlilik: görüntü cihazdan çıkmaz, projenin sunucusu yoktur. Hesap, yalnızca o tarayıcıda duran
bir addır; ölçümler de orada saklanır. Sesli komutta tarayıcı, sesi metne çevirmek için kendi
üreticisinin (Google, Apple) sunucusuna gönderebilir. Uygulama bir kez açıldıktan sonra
internetsiz çalışır; internetsizken sesli komut yerine dokunuş kullanılır.

## 5. Test

- Birim ve uçtan uca testler: [sayı] test. Rastgele 1000 karışıklıkta Çöz modu çözücüsü ve
  katman katman çözücünün sekiz aşaması doğrulanır. Öğren modunun her dersi yapay kamera ve
  yapay kullanıcıyla baştan sona oynatılır.
- Görüntü testleri: elle işaretlenmiş fotoğraf seti (`photos/`).
- Kullanıcı testleri: [tarih, katılımcı sayısı, gözü bağlı / görme engelli dağılımı].

## 6. Sonuçlar

| Ölçüt | Hedef | Ölçülen |
|---|---|---|
| Normal ışıkta ilk denemede geçerli tarama | ≥ %90 | [ ] |
| Altı yüzün taranma süresi | ≤ 2 dk | [ ] |
| Gözü kapalı kullanıcının küpü yardımsız bitirmesi | ≥ %80 | [ ] |
| Tek hamlelik hatanın yeniden taramasız toparlanması | ≥ %80 | [ ] |
| Ekrana bakma gereken adım | 0 | 0 |
| Altı dokunun parmakla ayırt edilmesi | ≥ %95 | [ ] |
| İlk katı ipucu düzeyinde tamamlayan kullanıcı | ≥ %70 | [ ] |

## 7. Sınırlar ve sonraki adımlar

- Doku adları ve dokulu küpün renk/görüntü ayarları ön örnekle belirlendi; gerçek küp gelince
  profil yeniden ölçülecek.
- Konuşma cihazın Türkçe sesine dayanır; hazır ses paketi henüz yok.
- Yalnızca 3×3 küp ve Türkçe.

## 8. Ekler

- Demo senaryosu: `docs/yarisma/demo-senaryosu.md`
- Tasarım belgeleri: `docs/superpowers/specs/`
- Tanıtım videosu: [bağlantı]
- Ses: uygulamadaki ses yapay zekâyla üretilmiştir. Model Ahenk Cep (ağırlıklar CC BY 4.0,
  kod Apache-2.0, github.com/ozguradmin/ahenk-turkish-tts); ayrıntı
  `public/models/ahenk-cep/NOTICE.md`. Model telefonda çalışır, ses sunucuya gönderilmez.
