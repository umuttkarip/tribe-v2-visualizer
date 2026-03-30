const i18n = {
    en: {
        loading: "Loading brain network...",
        low: "Low",
        high: "High",
        activity: "Activity",
        threshold: "Threshold",
        camAxial: "Axial (Top)",
        camSagittal: "Sagittal (Side)",
        camCoronal: "Coronal (Front)",
        camPosterior: "Posterior (Back)",
        btnNormal: "Pial",
        btnInflated: "Inflated",
        btnLive: "Live",
        btnCumul: "Cumulative",
        btnDelta: "Delta",
        cmapHot: "Heatmap (Hot)",
        cmapViridis: "Natural (Viridis)",
        cmapPlasma: "High Contrast (Plasma)",
        rptTitle: "Brain Response Report",
        rptSec: "Second:",
        hemiAsym: "Hemispheric Asymmetry",
        rightDom: "Right Dom.",
        leftDom: "Left Dom.",
        roiRegion: "Region:",
        roiAll: "All",
        roiVisual: "Visual",
        roiAuditory: "Auditory",
        roiLanguage: "Language",
        roiMotor: "Motor",
        roiSomato: "Somatosensory",
        roiPref: "Prefrontal",
        markerAdd: "Add",
        btnSs: "Screenshot",
        btnPdf: "PDF Report",
        btnTour: "Guided Tour",
        lblMode: "Mode: ",
        modeLive: "Live",
        modeDelta: "Delta",
        modeCumul: "Cumulative",
        tourPrev: "← Prev",
        tourNext: "Next →",
        tourFinish: "Finish ✓",
        
        // Dynamic Strings
        hemiLeft: "Left",
        hemiRight: "Right",
        hemisphere: "Hemisphere",
        chartMeanAct: "Mean Activation",
        chartLh: "Left Hemisphere",
        chartRh: "Right Hemisphere",
        chartAudio: "Audio RMS",
        chartTime: "Time (s)",
        chartAct: "Activation",
        tooltipVertex: "Vertex",
        pdfReportTitle: "N E U R O M A R K E T I N G   A N A L Y S I S",
        pdfAsymTrend: "Asymmetry (Prefrontal) Trend:",
        pdfAsymLh: "Left Prefrontal Dominance",
        pdfAsymRh: "Right Prefrontal Dominance",
        pdfAsymNeutral: "Neutral / Balanced",
        pdfAsymIndex: "Average Asymmetry Index:",
        pdfPeakMark: "Critical Peak:",
        pdfPeakLoc: "second (Intensity:",
        pdfTotalTime: "Total Analysis Time:",
        pdfSec: "seconds | Vertices:",
        pdfAsymSummary: "HEMISPHERIC ASYMMETRY BREAKDOWN",
        pdfLhDur: "Left Prefrontal Dominance Duration:",
        pdfRhDur: "Right Prefrontal Dominance Duration:",
        pdfNeuDur: "Neutral Duration:",
        pdfAsymRange: "Asymmetry Range:",
        pdfAsymHeader: "HEMISPHERIC ASYMMETRY BREAKDOWN",
        pdfRoiTable: "REGIONAL ACTIVATION (ROI) SUMMARY",
        pdfRoiHeader: "Region             Mean Act.   Max Act.    Vertices",
        pdfPeakHeader: "HIGHEST ACTIVATION MOMENTS (PEAKS)",
        pdfPeakCol1: "RANK",
        pdfPeakCol2: "SECOND",
        pdfPeakCol3: "ACTIVATION SCORE",
        pdfMarkers: "TEMPORAL MARKERS (CRITICAL EVENTS)",
        
        // Tour Strings
        tour1Title: "3D Brain Panel",
        tour1Body: "Visualizes the structural and functional representation of the human brain. You can freely rotate, pan, and zoom to inspect cortical activation continuously.",
        tour2Title: "Threshold Filter",
        tour2Body: "Filters out low-level noise. As you drag the slider right, only 'peak' neural responses remain visible on the cortex.",
        tour3Title: "Camera Angles",
        tour3Body: "Quick-align buttons allowing you to instantly switch the anatomical perspective to Axial, Sagittal, Coronal, or Posterior views.",
        tour4Title: "Modes & Visualization",
        tour4Body: "<strong>Pial / Inflated:</strong> Switch between the natural folded cortex and smoothed out map to see inside the sulci.<br><br><strong>Data Modes:</strong> Toggle between single-frame (Live), accumulating traces (Cumulative), or frame-by-frame activation differences (Delta).",
        tour5Title: "Video Sync",
        tour5Body: "The focal stimulus material. It plays in perfect parallel with the 3D brain, ensuring BOLD signals match frame-by-frame context.",
        tour6Title: "Time & Speed",
        tour6Body: "Control playback progress via the timeline. You can slow down the speed (0.5x) to catch micro-bursts of neural activity in detailed scenes.",
        tour7Title: "Hemispheric Asymmetry",
        tour7Body: "Calculates the mathematical difference between left and right prefrontal BOLD activation. In neuromarketing literature, this asymmetry is correlated with approach/withdrawal motivation.<br><br>• <strong>Left Dom. (>0):</strong> Left prefrontal is relatively more active.<br>• <strong>Right Dom. (<0):</strong> Right prefrontal is relatively more active.",
        tour8Title: "ROI Filters",
        tour8Body: "Isolates rendering strictly to known functional networks. Selecting 'Visual' turns off everything except the Occipital pole, allowing focused analysis.",
        tour9Title: "Timeline & Markers",
        tour9Body: "Plots overall emotional intensity along with left/right cortical splits. <strong>Double-click anywhere on the chart</strong> to tag an ad event (e.g., 'Logo appeared').",
        tour10Title: "Export Report",
        tour10Body: "The most powerful feature. Instantly snapshots the 3D model, aggregates all graphs, calculates regional averages, logs your custom markers, and outputs a professional PDF document.",
        tour11Title: "Fullscreen Mode",
        tour11Body: "Expands the visualization panel to full screen to maximize focus. You can exit fullscreen mode using the Esc key or by clicking this button again.",
        tour12Title: "Colormap Palette",
        tour12Body: "Determines the color spectrum used to display activation levels. Heatmap (Hot), Natural Colors (Viridis), and High Contrast (Plasma) palettes can be selected as needed.",
        tour13Title: "Color Scale",
        tour13Body: "The legend unit indicating the numerical equivalents of the active color palette. Low brightness represents weak activation, while high and bright tones represent high values.",
        tour14Title: "System Details",
        tour14Body: "Lists the anatomical topology used by the interface (fsaverage5 etc.), total analysis duration of the examined structure, and current processing mode.<br><br>The guided tour is complete. You can now begin exploring your analysis data."
    },
    tr: {
        loading: "Beyin ağı yükleniyor...",
        low: "Düşük",
        high: "Yüksek",
        activity: "Aktivite",
        threshold: "Eşik",
        camAxial: "Aksiyel (Üst)",
        camSagittal: "Sajital (Yan)",
        camCoronal: "Koronal (Ön)",
        camPosterior: "Posterior (Arka)",
        btnNormal: "Normal",
        btnInflated: "Şişirilmiş",
        btnLive: "Canlı",
        btnCumul: "Birikimli",
        btnDelta: "Değişim",
        cmapHot: "Isı Haritası (Hot)",
        cmapViridis: "Doğal Renkler (Viridis)",
        cmapPlasma: "Yüksek Kontrast (Plasma)",
        rptTitle: "Beyin Tepki Raporu",
        rptSec: "Saniye:",
        hemiAsym: "Hemisferik Asimetri",
        rightDom: "Sağ Baskın",
        leftDom: "Sol Baskın",
        roiRegion: "Bölge:",
        roiAll: "Tümü",
        roiVisual: "Görsel",
        roiAuditory: "İşitsel",
        roiLanguage: "Dil",
        roiMotor: "Hareket",
        roiSomato: "Dokunma",
        roiPref: "Prefrontal",
        markerAdd: "Ekle",
        btnSs: "Ekran Görüntüsü",
        btnPdf: "PDF Raporu",
        btnTour: "Rehberli Tur",
        lblMode: "Mod: ",
        modeLive: "Canlı",
        modeDelta: "Değişim",
        modeCumul: "Birikimli",
        tourPrev: "← Önceki",
        tourNext: "Sonraki →",
        tourFinish: "Bitir ✓",
        
        // Dynamic Strings
        hemiLeft: "Sol",
        hemiRight: "Sağ",
        hemisphere: "Yarımküre",
        chartMeanAct: "Ortalama Aktivasyon",
        chartLh: "Sol Yarımküre",
        chartRh: "Sağ Yarımküre",
        chartAudio: "Ses Seviyesi (RMS)",
        chartTime: "Saniye",
        chartAct: "Aktivasyon",
        tooltipVertex: "Vertex id",
        pdfReportTitle: "N O R O P A Z A R L A M A   A N A L I Z I",
        pdfAsymTrend: "Asimetri (Prefrontal) Egilimi:",
        pdfAsymLh: "Sol Prefrontal Baskin",
        pdfAsymRh: "Sag Prefrontal Baskin",
        pdfAsymNeutral: "Notr / Dengeli",
        pdfAsymIndex: "Asimetri Endeksi Ortalamasi:",
        pdfPeakMark: "En Kritik An (Zirve):",
        pdfPeakLoc: "saniye (Yogunluk:",
        pdfTotalTime: "Toplam Analiz Suresi:",
        pdfSec: "saniye | Vertex Sayisi:",
        pdfAsymSummary: "HEMISFERIK ASIMETRI OZETI",
        pdfLhDur: "Sol Prefrontal Baskin Suresi:",
        pdfRhDur: "Sag Prefrontal Baskin Suresi:",
        pdfNeuDur: "Notr Sure:",
        pdfAsymRange: "Asimetri Araligi:",
        pdfAsymHeader: "HEMISFERIK ASIMETRI OZETI",
        pdfRoiTable: "BEYIN BOLGESI ANALIZI (ROI)",
        pdfRoiHeader: "Bolge              Ortalama    Maksimum    Vertex Sayisi",
        pdfPeakHeader: "EN YUKSEK AKTIVASYON ANLARI (Zirve)",
        pdfPeakCol1: "SIRA",
        pdfPeakCol2: "SANIYE",
        pdfPeakCol3: "AKTIVASYON SKORU",
        pdfMarkers: "ZAMAN CIZELGESI ETIKETLERI VE BEYIN GORUNTULERI",
        
        // Tour Strings
        tour1Title: "3 Boyutlu Beyin Paneli",
        tour1Body: "İnsan beyninin yapısal ve işlevsel haritasıdır. Fare ile basılı tutarak beyni kendi etrafında döndürebilir, sağ tıklayarak kaydırabilir ve tekerlek ile yakınlaşıp kortikal aktivasyonu saniye saniye izleyebilirsiniz.",
        tour2Title: "Aktiflik Eşiği (Threshold)",
        tour2Body: "Ekranda yer alan gürültüyü (düşük etkili aktiviteleri) filtreler. Sürgüyü sağa çektikçe yalnızca 'zirve (peak)' yapan nöral değişimler ekranda parlamaya devam eder.",
        tour3Title: "Kamera Açıları",
        tour3Body: "Kortekste manuel gezinmek yerine beyni tam ortalayarak Aksiyel, Sajital, Koronal veya Posterior anatomik açılara anında geçiş yapmanızı sağlayan kamera setleridir.",
        tour4Title: "Görünümler ve Veri Modları",
        tour4Body: "<strong>Normal / Şişirilmiş:</strong> Doğal kıvrımlı yüzey ile kıvrımların dışarı itildiği, sulkusların (oyukların) içinin tamamen görülebildiği yüzey arası geçiştir.<br><br><strong>Canlı / Birikimli / Değişim:</strong> Verinin o anki (canlı), tüm zamanların üst üste binmiş hali (birikimli) veya saniyeler arası nöral aktivasyon artış/azalış farkını (değişim) ekrana yansıtır.",
        tour5Title: "Uyaran Videosu",
        tour5Body: "Modelin referans aldığı test odak materyalidir. Oynatım esnasında model, videonun zaman çizelgesiyle senkronize çalışarak aktivasyon değişimlerini yansıtır.",
        tour6Title: "Zaman ve Hız Kontrolleri",
        tour6Body: "Videonun ilerleyişi ve oynatma arayüzü kontrolleridir. Daha ince aralıklı (mikro boyutlu) analizler için sağ bölümde yer alan hız seçeneklerini (0.5x) kullanarak akışı yavaşlatabilir veya genel süreci hızlandırabilirsiniz.",
        tour7Title: "Hemisferik Asimetri",
        tour7Body: "Sol ve sağ prefrontal korteks BOLD aktivasyonu arasındaki matematiksel farkı ölçer. Nöropazarlama literatüründe bu asimetri duygusal tutum eğilimleriyle (yaklaşım/kaçınma) ilişkilendirilir.<br><br>• <strong>Sol Baskın (>0):</strong> Sol prefrontal bölgenin görece daha aktif olduğu anları belirtir.<br>• <strong>Sağ Baskın (<0):</strong> Sağ prefrontal bölgenin görece daha aktif olduğu anları gösterir.",
        tour8Title: "Bölgesel (ROI) Filtreleme",
        tour8Body: "Tüm beyinde oluşan karmaşayı engellemek için sadece spesifik anatomik ağları izole eder. Örneğin 'Görsel' seçildiğinde Oksipital lob dışındaki tüm ışıklar kapanır.",
        tour9Title: "Zaman Çizelgesi ve Etiketleme",
        tour9Body: "Videonun geneline yayılan duygusal yoğunluğu, beyin loplarına göre renklendirilmiş şekilde gösterir.<br><strong>ÖNEMLİ:</strong> Grafiğe <strong>Çift Tıklayarak</strong> o saniyeye (Örn: 'Logonun belirmesi') işaret levhaları bırakabilir, raporlamaya not düşebilirsiniz.",
        tour10Title: "Profesyonel Raporlama (PDF)",
        tour10Body: "En kritik modül. Yaptığınız analiz ve etiketleme süreci bittiğinde tıklandığı an; 3D modelin başlangıç, zirve ve bitiş anı fotoğraflarını yakalar. Bölgesel istatistikleri ve sizin eklediğiniz zaman levhalarını derleyerek son kullanıcı için PDF dökümüne dönüştürür.",
        tour11Title: "Tam Ekran Modu",
        tour11Body: "Görselleştirme panelini tam ekrana taşıyarak odak aralığını artırır. Tam ekran modundan klavyenizin Esc tuşu ile veya aynı butona tıklayarak çıkış yapabilirsiniz.",
        tour12Title: "Renk Haritası Paleti",
        tour12Body: "Aktivasyon seviyelerinin gösteriminde kullanılacak renk spektrumunu belirler. İhtiyaca göre Isı Haritası (Hot), Doğal Renkler (Viridis) ve Yüksek Kontrast (Plasma) paletleri seçilebilir.",
        tour13Title: "Renk Skalası",
        tour13Body: "Kullanılan renk paletinin sayısal karşılıklarını belirten legend birimidir. Düşük ışıklılık düzeyi zayıf aktivasyonu, yüksek ve parlak tonlar yüksek değeri ifade eder.",
        tour14Title: "Sistem Detayları",
        tour14Body: "Arayüzün kullandığı anatomik topoloji (fsaverage5 vb.), incelenen yapının toplam analiz süresi (veri havuzu) ve mevcut işlem modu listelenir.<br><br>Rehberli tur tamamlandı. Analiz verilerinizi incelemeye başlayabilirsiniz."
    }
};

let currentLang = 'en';

function setLanguage(lang) {
    if (!i18n[lang]) return;
    currentLang = lang;
    
    // Update simple text tags
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (i18n[lang][key]) {
            el.innerHTML = i18n[lang][key];
        }
    });

    // Update toggle button text
    const toggleBtn = document.getElementById('lang-toggle');
    if (toggleBtn) {
        toggleBtn.textContent = lang === 'en' ? '[TR]' : '[EN]';
    }

    // Trigger an event so app.js can re-render dynamic charts/labels if needed
    window.dispatchEvent(new CustomEvent('languageChanged', { detail: lang }));
}

// Add event listener to the toggle
document.addEventListener('DOMContentLoaded', () => {
    const toggleBtn = document.getElementById('lang-toggle');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            const newLang = currentLang === 'en' ? 'tr' : 'en';
            setLanguage(newLang);
        });
    }
    
    // Initialize default language
    setLanguage(currentLang);
});

// Helper to get string inside JS
function t(key) {
    return i18n[currentLang][key] || key;
}
