// What to do after the preview: our converter for files, our lab for scans, our
// shop for film. [title, text] each. The facts are those on the sites themselves
// (January 2027). Film goes abroad, but not to most EU countries, Russia or parts
// of the Middle East, so those languages are referred to the shop's own list.
const partnerContent = {
  en: {
    title: "After the preview",
    converter: [
      "Convert files you already have",
      "Open photographed or scanned negatives in Negative Converter. It removes the orange mask, crops and balances the color, reads RAW and exports 16-bit TIFF. Free, with nothing uploaded.",
    ],
    scan: [
      "Have your negatives scanned in Tokyo",
      "Neo Analog Lab, the darkroom behind this viewer, also scans film that is already developed: 35mm, 120 and sheets. Your film always comes back to you.",
    ],
    shop: [
      "Film for the next roll",
      "Film, paper and darkroom supplies. 35mm and 120 film ships to more than 130 countries and regions.",
    ],
  },
  zh: {
    title: "看过之后",
    converter: [
      "把底片文件转成照片",
      "已经拍好或扫描好的底片，用 Negative Converter 打开：自动去色罩、裁切、调色，支持 RAW，可导出 16 位 TIFF。免费，照片不上传。",
    ],
    scan: [
      "把底片寄到东京扫描",
      "这个查看器背后的暗房 Neo Analog Lab 也接已冲洗底片的扫描：35mm、120 和页片都可以，扫描后底片一定寄还。",
    ],
    shop: ["下一卷胶片", "胶卷、相纸和暗房用品。35mm 和 120 胶卷可寄往 130 多个国家和地区。"],
  },
  ru: {
    title: "Что дальше",
    converter: [
      "Превратите файлы в фотографии",
      "Откройте снятые или отсканированные негативы в Negative Converter: он убирает оранжевую маску, обрезает кадр, выравнивает цвет, читает RAW и сохраняет 16-битный TIFF. Бесплатно, файлы никуда не загружаются.",
    ],
    scan: [
      "Сканирование негативов в Токио",
      "Лаборатория Neo Analog Lab, которая делает этот просмотрщик, сканирует и уже проявленную пленку: 35 мм, 120 и листовую. Пленку мы всегда возвращаем; страну выберите в форме заказа.",
    ],
    shop: [
      "Пленка для следующих кадров",
      "Пленка, бумага и товары для темной комнаты. Куда доставляем, указано на сайте магазина.",
    ],
  },
  es: {
    title: "Después de la vista previa",
    converter: [
      "Convierte los archivos que ya tienes",
      "Abre tus negativos fotografiados o escaneados en Negative Converter: quita la máscara naranja, recorta, equilibra el color, lee RAW y exporta TIFF de 16 bits. Gratis y sin subir nada.",
    ],
    scan: [
      "Escaneamos tus negativos en Tokio",
      "Neo Analog Lab, el laboratorio que hace este visor, también escanea película ya revelada: 35 mm, 120 y hojas. Siempre devolvemos la película.",
    ],
    shop: [
      "Película para el próximo carrete",
      "Película, papel y material de laboratorio. La tienda indica a qué países envía.",
    ],
  },
  fr: {
    title: "Après l'aperçu",
    converter: [
      "Convertir vos fichiers",
      "Ouvrez vos négatifs photographiés ou scannés dans Negative Converter : il retire le masque orange, recadre, équilibre les couleurs, lit le RAW et exporte en TIFF 16 bits. Gratuit, sans envoi de fichiers.",
    ],
    scan: [
      "Faire scanner vos négatifs à Tokyo",
      "Neo Analog Lab, le laboratoire qui a créé cette visionneuse, scanne aussi les films déjà développés : 35 mm, 120 et plans-films. Vos films vous sont toujours rendus.",
    ],
    shop: [
      "Des films pour la suite",
      "Films, papiers et matériel de labo. La boutique indique les pays livrés.",
    ],
  },
  it: {
    title: "Dopo l'anteprima",
    converter: [
      "Converti i file che hai già",
      "Apri i negativi fotografati o scansionati in Negative Converter: toglie la maschera arancione, ritaglia, bilancia i colori, legge i RAW ed esporta TIFF a 16 bit. Gratis, senza caricare nulla.",
    ],
    scan: [
      "Scansioniamo i tuoi negativi a Tokyo",
      "Neo Analog Lab, il laboratorio che ha creato questo visualizzatore, scansiona anche pellicole già sviluppate: 35 mm, 120 e piane. La pellicola ti viene sempre restituita.",
    ],
    shop: [
      "Pellicola per il prossimo rullino",
      "Pellicola, carta e materiale da camera oscura. Il negozio indica in quali paesi spedisce.",
    ],
  },
  el: {
    title: "Μετά την προεπισκόπηση",
    converter: [
      "Μετατρέψτε τα αρχεία που έχετε",
      "Ανοίξτε φωτογραφημένα ή σαρωμένα αρνητικά στο Negative Converter: αφαιρεί την πορτοκαλί μάσκα, κόβει, διορθώνει το χρώμα, διαβάζει RAW και εξάγει TIFF 16 bit. Δωρεάν, χωρίς μεταφόρτωση αρχείων.",
    ],
    scan: [
      "Σάρωση αρνητικών στο Τόκιο",
      "Το Neo Analog Lab, το εργαστήριο που φτιάχνει αυτό το εργαλείο, σαρώνει και εμφανισμένα φιλμ: 35 mm, 120 και φύλλα. Το φιλμ σάς επιστρέφεται πάντα.",
    ],
    shop: [
      "Φιλμ για το επόμενο ρολό",
      "Φιλμ, χαρτί και είδη σκοτεινού θαλάμου. Το κατάστημα αναφέρει σε ποιες χώρες στέλνει.",
    ],
  },
  vi: {
    title: "Sau khi xem trước",
    converter: [
      "Chuyển đổi tệp bạn đã có",
      "Mở phim âm bản đã chụp hoặc đã quét bằng Negative Converter: tự khử lớp màu cam, cắt khung, cân màu, đọc RAW và xuất TIFF 16 bit. Miễn phí, không tải ảnh lên.",
    ],
    scan: [
      "Gửi phim đến Tokyo để quét",
      "Neo Analog Lab, phòng tối làm ra công cụ này, cũng nhận quét phim đã tráng: 35mm, 120 và phim tấm. Phim luôn được gửi trả lại bạn.",
    ],
    shop: [
      "Phim cho cuộn tiếp theo",
      "Phim, giấy ảnh và dụng cụ phòng tối. Phim 35mm và 120 được gửi đến hơn 130 quốc gia và vùng lãnh thổ.",
    ],
  },
  id: {
    title: "Setelah pratinjau",
    converter: [
      "Ubah file yang sudah ada",
      "Buka negatif yang sudah difoto atau dipindai di Negative Converter: masker oranye dihapus, bingkai dipotong, warna diseimbangkan, bisa membaca RAW dan mengekspor TIFF 16-bit. Gratis, tanpa mengunggah apa pun.",
    ],
    scan: [
      "Pindai negatif Anda di Tokyo",
      "Neo Analog Lab, kamar gelap di balik penampil ini, juga memindai film yang sudah dicuci: 35mm, 120, dan lembaran. Film Anda selalu dikembalikan.",
    ],
    shop: [
      "Film untuk rol berikutnya",
      "Film, kertas foto, dan perlengkapan kamar gelap. Film 35mm dan 120 dikirim ke lebih dari 130 negara dan wilayah.",
    ],
  },
  ja: {
    title: "プレビューのあとに",
    converter: [
      "手元のファイルを写真にする",
      "撮影やスキャンが済んだネガはNegative Converterで。オレンジマスクの除去、切り抜き、色の調整を自動で行い、RAWの読み込みと16bit TIFFの書き出しに対応しています。無料で、写真はアップロードされません。",
    ],
    scan: [
      "ネガを東京でスキャンする",
      "このビューアーを作っている暗室 Neo Analog Lab では、現像済みフィルムのスキャンだけでも承ります。35mm・120・シートに対応し、フィルムは必ずお返しします。",
    ],
    shop: ["次の1本を選ぶ", "フィルム、印画紙、薬品、暗室用品の店です。"],
  },
  hi: {
    title: "प्रीव्यू के बाद",
    converter: [
      "अपनी मौजूदा फ़ाइलें बदलें",
      "खींची या स्कैन की हुई नेगेटिव फ़ाइलें Negative Converter में खोलें: यह नारंगी मास्क हटाता है, क्रॉप और रंग ठीक करता है, RAW पढ़ता है और 16-बिट TIFF देता है। मुफ़्त, कुछ भी अपलोड नहीं होता।",
    ],
    scan: [
      "टोक्यो में नेगेटिव स्कैन करवाएँ",
      "इस व्यूअर को बनाने वाला डार्करूम Neo Analog Lab पहले से डेवलप की हुई फिल्म भी स्कैन करता है: 35mm, 120 और शीट। आपकी फिल्म हमेशा लौटाई जाती है।",
    ],
    shop: [
      "अगले रोल के लिए फिल्म",
      "फिल्म, फ़ोटो पेपर और डार्करूम का सामान। 35mm और 120 फिल्म 130 से ज़्यादा देशों और क्षेत्रों में भेजी जाती है।",
    ],
  },
  ko: {
    title: "미리보기 다음에는",
    converter: [
      "가지고 있는 파일을 사진으로",
      "촬영하거나 스캔한 네거티브를 Negative Converter로 여세요. 오렌지 마스크 제거, 자르기, 색 보정을 자동으로 하고, RAW를 읽고 16비트 TIFF로 내보냅니다. 무료이며 사진은 업로드되지 않습니다.",
    ],
    scan: [
      "도쿄에서 네거티브 스캔하기",
      "이 뷰어를 만든 암실 Neo Analog Lab은 이미 현상된 필름도 스캔합니다. 35mm, 120, 시트 필름 모두 가능하며, 필름은 반드시 돌려보내 드립니다.",
    ],
    shop: [
      "다음 롤을 위한 필름",
      "필름, 인화지, 암실 용품. 35mm와 120 필름은 130곳이 넘는 국가와 지역으로 보냅니다.",
    ],
  },
  uk: {
    title: "Що далі",
    converter: [
      "Перетворіть файли на фотографії",
      "Відкрийте зняті або відскановані негативи в Negative Converter: він прибирає помаранчеву маску, обрізає кадр, вирівнює колір, читає RAW і зберігає 16-бітний TIFF. Безкоштовно, файли нікуди не завантажуються.",
    ],
    scan: [
      "Сканування негативів у Токіо",
      "Лабораторія Neo Analog Lab, яка робить цей переглядач, сканує і вже проявлену плівку: 35 мм, 120 та листову. Плівку ми завжди повертаємо; країну виберіть у формі замовлення.",
    ],
    shop: [
      "Плівка для наступних кадрів",
      "Плівка, папір і товари для темної кімнати. Куди доставляємо, вказано на сайті магазину.",
    ],
  },
  ar: {
    title: "بعد المعاينة",
    converter: [
      "حوّل الملفات التي لديك",
      "افتح النيجاتيف المصوَّر أو الممسوح ضوئيًا في Negative Converter: يزيل القناع البرتقالي ويقصّ ويوازن الألوان، ويقرأ RAW ويصدّر TIFF بعمق 16 بت. مجاني ومن دون رفع أي ملف.",
    ],
    scan: [
      "مسح النيجاتيف في طوكيو",
      "يمسح Neo Analog Lab، المعمل الذي صنع هذا العارض، الأفلام المحمّضة أيضًا: 35 مم و120 والأفلام المسطّحة. ونعيد إليك فيلمك دائمًا.",
    ],
    shop: [
      "فيلم للبكرة القادمة",
      "أفلام وورق ومستلزمات الغرفة المظلمة. يوضّح المتجر البلدان التي يشحن إليها.",
    ],
  },
  he: {
    title: "אחרי התצוגה המקדימה",
    converter: [
      "המירו קבצים שכבר יש לכם",
      "פתחו נגטיבים שצולמו או נסרקו ב-Negative Converter: הוא מסיר את המסכה הכתומה, חותך, מאזן צבע, קורא RAW ומייצא TIFF של 16 ביט. חינם, בלי להעלות שום קובץ.",
    ],
    scan: [
      "סריקת נגטיבים בטוקיו",
      "Neo Analog Lab, המעבדה שיצרה את המציג הזה, סורקת גם פילם שכבר פותח: 35 מ״מ, 120 ודפים. הפילם תמיד חוזר אליכם.",
    ],
    shop: [
      "פילם לגליל הבא",
      "פילם, נייר וציוד לחדר חושך. החנות מציינת לאילו מדינות היא שולחת.",
    ],
  },
};

export function getPartnerContent(locale) {
  return partnerContent[locale] ?? partnerContent.en;
}
