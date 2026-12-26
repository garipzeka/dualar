/**
 * Zikirmatik Çoklu Dil Desteği (i18n) Motoru
 * Desteklenen Diller:
 *  - tr: Türkçe (Varsayılan)
 *  - en: English
 *  - de: Deutsch
 *  - fr: Français
 *  - ar: العربية (RTL)
 *  - ru: Русский
 *  - es: Español
 *  - id: Bahasa Indonesia
 */

(function () {
    const SUPPORTED_LANGUAGES = ['tr', 'en', 'ar', 'zh', 'hi', 'bn', 'es', 'pt', 'ur', 'id', 'de', 'ja', 'fr', 'ru'];
    const TRANSLATIONS = {
  "tr": {
    "menu_share_app": "Uygulamayı Tavsiye Et",
    "menu_feedback": "Hata / Sorun Bildir",
    "share_dua_title": "Bu Duayı / Sureyi Paylaş",
    "share_modal_title": "Paylaş",
    "share_tab_dua": "Bu Dua / Sure",
    "share_tab_app": "Uygulamayı Tavsiye Et",
    "btn_share_whatsapp": "WhatsApp ile Paylaş",
    "btn_share_other": "Paylaş",
    "btn_copy_text": "Kopyala",
    "recommend_app_btn": "Uygulamayı Tavsiye Et (WhatsApp)",
    "report_issue_btn": "Hata ve Sorun Bildir",
    "feedback_modal_title": "Hata ve Sorun Bildir",
    "feedback_category_label": "Kategori / Konu",
    "feedback_desc_label": "Açıklama",
    "feedback_desc_placeholder": "Sorunu veya önerinizi kısaca açıklayın...",
    "feedback_send_whatsapp": "WhatsApp ile Gönder",
    "feedback_send_email": "E-posta ile Gönder",
    "feedback_image_label": "Resim (isteğe bağlı)",
    "feedback_image_add": "📷 Resim Ekle",
    "feedback_image_remove": "Kaldır",
    "feedback_copy_report": "Raporu Kopyala",
    "feedback_include_sysinfo": "Cihaz ve sürüm bilgisi eklensin",
    "menu_kaza": "Kaza Namazı",
    "menu_namaz_tertip": "Namaz Sure Sıralaması",
    "tertip_modal_title": "Namaz Sure Sıralaması",
    "tertip_modal_intro": "Namazın 1. rekatında okuduğunuz sûreye göre 2. rekatta okunabilecek zamm-ı sûreleri görün.",
    "tertip_rules_title": "Temel Tertip Kuralları",
    "tertip_rule_1": "Sûreler mushaf sırasına göre yukarıdan aşağı okunur; geriye gidilmez.",
    "tertip_rule_2": "Arada tek bir sûre atlamak mekruhtur (peşi sıra veya en az 2 sûre atlanarak okunur).",
    "tertip_rule_3": "2. rekatta 1. rekattan 3 ayet veya daha uzun sûre okumak mekruhtur.",
    "tertip_select_label": "1. Rekatta Okunan Sûreyi Seçin:",
    "tertip_box_title": "Namazda 2. Rekatta Okunabilecek Sûreler:",
    "tertip_readable_label": "✓ Okunabilir:",
    "tertip_table_title": "Tüm Sıralama Tablosu",
    "tertip_ayat_unit": "Ayet",
    "tertip_first_rakat": "1. Rekat",
    "tertip_second_rakat": "2. Rekat",
    "tertip_setup_title": "Ezbere Bildiğiniz Sûreleri Seçin",
    "tertip_setup_desc": "Namaz Sure ve Duaları şablonundaki sûrelerden bildiklerinizi işaretleyin; sadece bildikleriniz içinden rekat sıralaması oluşturalım.",
    "tertip_preset_last10": "Son 10 Sûre",
    "tertip_preset_all": "Tümü (21)",
    "tertip_preset_clear": "Temizle",
    "tertip_continue_btn": "Devam Et ({n} sûre) →",
    "tertip_need_one": "Lütfen en az 1 sûre seçin",
    "tertip_known_count": "Bildiğiniz sûreler: {n}",
    "tertip_edit_known": "✏️ Sûreleri Düzenle",
    "tertip_prayer_label": "Namaz Vakti / Türü:",
    "tertip_vakit_serbest": "Serbest",
    "tertip_vakit_sabah": "Sabah",
    "tertip_vakit_ogle": "Öğle",
    "tertip_vakit_ikindi": "İkindi",
    "tertip_vakit_aksam": "Akşam",
    "tertip_vakit_yatsi": "Yatsı",
    "tertip_vakit_vitr": "Vitr",
    "tertip_part_2r": "2 Rekat",
    "tertip_part_3r": "3 Rekat",
    "tertip_part_4r": "4 Rekat",
    "tertip_part_sunnet_2": "Sünnet (2 Rekat)",
    "tertip_part_farz_2": "Farz (2 Rekat)",
    "tertip_part_ilk_sunnet_4": "İlk Sünnet (4 Rekat)",
    "tertip_part_farz_4": "Farz (4 Rekat)",
    "tertip_part_son_sunnet_2": "Son Sünnet (2 Rekat)",
    "tertip_part_sunnet_4": "Sünnet (4 Rekat)",
    "tertip_part_farz_3": "Farz (3 Rekat)",
    "tertip_part_vitr_3": "Vitr (3 Rekat)",
    "tertip_note_sabah_sunnet": "Sabah sünnetinin 2 rekatında da zamm-ı sûre okunur; 1. rekattan sonra {{k00109}}, 2. rekattan sonra {{k00112}} okumak sünnettir.",
    "tertip_note_sabah_farz": "Sabah farzının her iki rekatında da {{k00001}}'dan sonra zamm-ı sûre okunur; aynı sûreyi tekrarlamak mekruhtur.",
    "tertip_note_4_sunnet": "4 rekatlık sünnetin tüm rekatlarında zamm-ı sûre okunur. Nafilelerde her 2 rekat müstakil sayıldığından 3. rekatta sıraya devam edebilir veya baştan başlayabilirsiniz.",
    "tertip_note_farz_4": "4 rekatlık farzların yalnız 1. ve 2. rekatında zamm-ı sûre okunur; 3. ve 4. rekatlarda yalnızca {{k00001}} okunur.",
    "tertip_note_2_sunnet": "2 rekat sünnetin her iki rekatında da zamm-ı sûre okunur.",
    "tertip_note_gayri_4": "Gayr-i müekkede 4 rekat sünnette tüm rekatlarda zamm-ı sûre okunur. 3. rekat yeni bir 2 rekat hükmündedir; dilerseniz baştan başlayabilirsiniz.",
    "tertip_note_farz_3": "Akşam farzının yalnız 1. ve 2. rekatında zamm-ı sûre okunur; 3. rekatta yalnızca {{k00001}} okunur.",
    "tertip_note_vitr": "Vitr namazının 3 rekatında da zamm-ı sûre okunur; 3. rekatta zamm-ı sûre sonrası tekbir alınıp vitir duaları okunur.",
    "tertip_third_rakat": "3. Rekat",
    "tertip_fourth_rakat": "4. Rekat",
    "tertip_pick_prompt": "Sûre seçin",
    "tertip_only_k00001": "Yalnızca {{k00001}}",
    "tertip_sure_no": "{n}. Sûre",
    "tertip_summary_title": "Namaz Planınız",
    "tertip_plan_3_4_btn": "3. ve 4. Rekatı da Planla →",
    "tertip_clear_plan_btn": "Seçimi Temizle",
    "tertip_restart_r3_label": "3. rekatta baştan başla (2+2 oturuşlu sünnet)",
    "tertip_repeat_sunnah_label": "Tekrar",
    "tertip_no_strict_farz": "Bildiğiniz sûreler arasında ileriye dönük uygun seçenek kalmadığı için aynı sûre tekrar edilebilir.",
    "tertip_skipped_note": "Atlanan:",
    "tertip_reason_skip_one": "tek sûre atlama",
    "tertip_reason_too_long": "3+ ayet uzun",
    "tertip_tab_planner": "🧭 Adım Adım Planla",
    "tertip_tab_matrix": "📊 Okunur / Okunmaz Tablosu",
    "tertip_cell_ok": "Okunur",
    "tertip_cell_no": "Okunmaz",
    "tertip_none_after": "Bu sûreden sonra tertibe uygun sûre kalmıyor; önceki rekatta daha erken bir sûre seçin.",
    "tertip_son_sure_note": "Son sûre olduğu için ardından başka bir sûre okunmaz.",
    "tertip_r1_filtered_hint": "Devamı kalmadığı için bu rekatta gizlenenler:",
    "tertip_auto_restart_r3_note": "Sünnetlerde her 2 rekat müstakil bir namaz sayıldığı için 3. rekatta baştan başlayabilirsiniz.",
    "tertip_single_known_note": "Ezberinizde yalnızca 1 sûre olduğu için tüm rekatlarda bu sûreyi okumanız caizdir (mekruh olmaz).",
    "tertip_no_valid_chain": "Seçtiğiniz sûrelerle bu namaz için tertibe uygun bir sıralama oluşturulamıyor; lütfen Sûreleri Düzenle bölümünden daha fazla sûre ekleyin.",
    "tertip_rule_4": "Arada {{k00096}} gibi uzun bir sûre atlanabilir. Ezberinde 2+ sûre olan aynı sûreyi tekrarlamaz; sünnetlerde her 2 rekat müstakildir, Vitr'de 1→2→3 kesintisiz okunur.",
    "tertip_note_ogle_ilk_sunnet": "Öğle ilk sünnetinde 4 rekatın tamamında zamm-ı sûre okunur; 3. rekat müstakil sayıldığı için 2. rekattan 3+ ayet uzun okunabilir. Dört Kul ({{k00109}}, {{k00112}}, {{k00113}}, {{k00114}}) okumak sünnettir.",
    "tertip_note_son_sunnet": "Son 2 rekat sünnetin her iki rekatında da zamm-ı sûre okunur; {{k00113}} ve {{k00114}} sûrelerini okumak sünnettir.",
    "tertip_note_aksam_sunnet": "Akşam sünnetinin her iki rekatında da zamm-ı sûre okunur; {{k00109}} ve {{k00112}} sûrelerini okumak sünnettir.",
    "tertip_apply_sunnah_rec": "Sünnet Önerisini Uygula",
    "tertip_rule_5": "Aynı namazlarda hep aynı sûreleri okumayı âdet edinmemeli, ara sıra değiştirmelidir. Selam verip yeni namaza geçince önceki sıraya uymak gerekmez; unutarak okumak mekruh olmaz.",
    "kaza_title": "Kaza Namazı Borcu",
    "kaza_intro": "Büluğdan bu yana kılmadığınız farz namazların (kaza) borcunu hesaplayın ve kıldıkça takip edin.",
    "kaza_mode_age": "Yaş bilgisiyle",
    "kaza_mode_years": "Yıl sayısıyla",
    "kaza_buluk_label": "Büluğ yaşı (namazla yükümlü olunan yaş)",
    "kaza_baslangic_label": "Düzenli namaza başlama tarihi — varsa",
    "kaza_baslangic_desc": "Bu tarihten sonra borç otomatik artmaz.",
    "kaza_growth_hint": "Hesap tarihinden beri otomatik artış: +{days} gün (günde +{per} namaz)",
    "kaza_current_age_label": "Güncel yaşınız",
    "kaza_prayed_years_label": "Bu arada namaz kıldığınız yıllar (varsa)",
    "kaza_years_label": "Kaç yıldır namaz kılmıyorsunuz?",
    "kaza_vitr_label": "Vitr namazı dahil edilsin",
    "kaza_gender_label": "Cinsiyet",
    "kaza_dogum_label": "Doğum tarihiniz",
    "kaza_rakat_unit": "rekât",
    "kaza_gender_erkek": "Erkek",
    "kaza_gender_kadin": "Kadın",
    "kaza_vitr_desc": "Hanefilere göre vacip, Şafiilere göre bu namaz sünnettir.",
    "kaza_disclaimer": "Bu hesap yaklaşık sonuç verir. Seyahat, hastalık vb. durumlar dahil değildir.",
    "kaza_lohusa_label": "Lohusalık süresi (toplam gün)",
    "kaza_lohusa_desc": "Doğum sonrası kılınmayan günler borçtan düşülür (Hanefi üst sınır 40 gün).",
    "kaza_adet_label": "Aylık adet gün sayısı",
    "kaza_adet_desc": "Adetli geçirdiğiniz ortalama günler borçtan düşülür.",
    "kaza_menopoz_label": "Adetten kesilme (menopoz) tarihi — varsa",
    "kaza_menopoz_desc": "Bu tarihten sonra adet kesintisi uygulanmaz.",
    "kaza_deduction_hint": "Kesinti: {days} gün (adet/lohusalık)",
    "kaza_result_title": "Hesaplama Sonucu",
    "kaza_invalid": "Lütfen geçerli değerler girin (borç yılı en az 1 olmalı).",
    "kaza_save_btn": "Borcu Kaydet ve Takibe Başla",
    "kaza_saved": "Kaza borcu kaydedildi. Kolay gelsin! 🌿",
    "kaza_remaining": "Kalan",
    "kaza_completed": "Kılınan",
    "kaza_debt_total": "Toplam Borç",
    "kaza_progress_label": "İlerleme",
    "kaza_one_day_btn": "1 Günlük Kaza Tamamla",
    "kaza_day_done": "Bir günlük kaza borcu tamamlandı",
    "kaza_recalc_btn": "Yeniden Hesapla",
    "kaza_reset_btn": "Takibi Sıfırla",
    "kaza_reset_confirm": "Emin misiniz? Tekrar dokunun",
    "kaza_edit_debt": "Borcu düzenle",
    "kaza_years_hint": "{years} yıl × 365 gün × {count} namaz",
    "kaza_prayer_sabah": "Sabah",
    "kaza_prayer_ogle": "Öğle",
    "kaza_prayer_ikindi": "İkindi",
    "kaza_prayer_aksam": "Akşam",
    "kaza_prayer_yatsi": "Yatsı",
    "kaza_prayer_vitr": "Vitr",
    "toast_text_copied": "Metin panoya kopyalandı 📋",
    "toast_report_copied": "Hata raporu kopyalandı 📋",
    "toast_feedback_empty": "Lütfen bir açıklama yazın",
    "prayer_memory_cleared": "Dua metinleri hafızadan temizlendi. Sayaç ve ilerlemeniz korundu.",
    "quran_memory_warning": "Kur’an-ı Kerim hafızada yüklü. Abdestsiz tutulmaz.",
    "wudu_reminder": "Kur’an-ı Kerim ve namaz surelerini okumadan önce abdestli olmayı unutmayınız.",
    "loading": "Yükleniyor...",
    "btn_add_dua": "+ Dua Ekle",
    "toast_all_counters_restored": "Tüm sayaçlar geri getirildi!",
    "toast_list_name_empty": "Liste adı boş olamaz",
    "toast_action_cancelled": "İşlem iptal edildi",
    "toast_list_added_active": "Liste eklendi ve aktif edildi",
    "toast_list_copied_named": "{name} kopyalandı",
    "toast_prayer_deleted": "Dua silindi",
    "toast_prayer_name_empty": "Dua adı boş olamaz",
    "toast_prayer_text_empty": "Dua metni boş olamaz",
    "toast_select_prayer_first": "Önce dua seçin",
    "toast_target_list_not_found": "Hedef liste bulunamadı",
    "toast_prayers_added_to_list": "{count} dua \"{list}\" listesine eklendi 🌿",
    "toast_stats_deleted": "İstatistikler silindi",
    "toast_tilt_scroll_off": "Eğim kaydırma kapatıldı",
    "toast_tilt_scroll_on": "Eğim kaydırma açılıyor...",
    "toast_auto_backup_off": "Otomatik yedekleme kapalı",
    "toast_auto_backup_on": "Otomatik yedekleme açık",
    "toast_cloud_backup_off": "Bulut yedekleme kapalı",
    "toast_cloud_backup_on": "Bulut yedekleme açık (kendi Drive hesabınız)",
    "prompt_copy_list_title": "Listeyi Kopyala",
    "prompt_copy_list_msg": "Kopya liste adını girin:",
    "copy_suffix": "(Kopyam)",
    "state_on": "AÇIK",
    "state_off": "KAPALI",
    "bg_counter_label": "Arka Plan Sayacı",
    "theme_dark_on": "Koyu Tema: AÇIK 🌙",
    "theme_light_on": "Açık Tema: AÇIK ☀️",
    "reader_mode_title": "Tam Ekran Okuma Modu",
    "toast_name_and_goal_required": "Ad ve hedef gerekli",
    "hatim_resuming_from": "📌 Hatim — kaldığınız yerden: {name}",
    "resuming_session": "Kaldığınız yerden devam ediliyor 🌿",
    "resuming_session_with_time": "Kaldığınız yerden devam ediliyor ({time}) 🌿",
    "tap_to_close": "Kapatmak için tekrar dokunun",
    "meaning_not_found": "Meal bulunmuyor.",
    "arabic_not_found": "Arapça metin bulunmuyor.",
    "source_not_found": "Kaynak bilgisi bulunmuyor.",
    "prayer_not_found": "Dua bulunamadı",
    "btn_preview": "👀 İncele",
    "btn_add_to_personal": "⬇️ Kişisel Listeme Ekle",
    "sec_personal_lists": "👤 Kişisel Listeleriniz",
    "sec_ready_lists": "☁️ Hazır Listeler",
    "btn_start_with_list": "Bu listeyle başla",
    "list_default_name": "Genel Liste",
    "placeholder_eg_num": "Örn: 33",
    "purge_banner_title_prefix": "🕓 Uygulama",
    "purge_banner_title_suffix": "saniye içinde uyku moduna geçecek",
    "purge_banner_sub": "Kaldığınız yer ve sayacınız kaydedildi. Devam etmek için iptal edebilir veya ekrana dokunabilirsiniz.",
    "purge_cancel_btn": "✋ Devam Et",
    "menu_linked": "Bağlı",
    "menu_unlinked": "Bağlı değil",
    "stats_day_start": "İstatistik gün başlangıcı",
    "stats_day_info": "Bu saatten önceki zikirler önceki güne yazılır. Geçmiş kayıtlar değişmez.",
    "tv_listen": "Kur’an-ı Kerim|Sureleri aç|Sayaç|Duraklat|Tekrar dene|Önceki sayfa|Sonraki sayfa|Bağlantıyı kontrol edin",
    "tv_learn": "Kısa sureler|Tüm sureler|Kaldığınız yer|Devam et|Önceki ayet|Sonraki ayet|Ayet tekrarı|Okuma hızı|Görünüm|Kâri|Hepsi|Yalnız Arapça|Arapça ve okunuş|Arapça ve meal|Ezber: metin gizli|Sureyi sürekli çal|Sıra sizde|Açık|Kapalı|Ayarlar|Her ayetten sonra tekrar etmeniz için beklenir",
    "tv_effects": "Efektler",
    "tv_delete": "Dua silme",
    "chart_labels": "Halka|Eğri|Takvim|7 gün|30 gün|1 yıl|Tümü|Günlük hedef|Aktif gün|Liste sıralaması|Liste dağılımı|Dönem grafiği|Diğer|Tüm liste ayrıntıları|Bu dönemde kayıt yok|Günlük hedef (0 ile kapat)|Tercih kaydedilemedi",
    "menu_tools": "Araçlar",
    "menu_preferences": "Ayarlar ve hesap",
    "menu_title": "Menü",
    "btn_toggle_top_title": "Üst kısmı gizle/göster",
    "firebase_conn_tooltip": "Firebase bağlantısı — yenilemek için dokun",
    "btn_tilt_scroll_title": "Eğim ile Otomatik Kaydırma (Aç/Kapat)",
    "btn_listen": "Dinle",
    "btn_select_qari": "Kâri ve kalite seç",
    "app_title": "Zikirmatik",
    "app_subtitle": "Dualarınız İçin Dijital Dostunuz",
    "auth_cloud_note": "🔒 Dualar telefona asla kaydedilmez, yalnızca bulut hesabınızda saklanır",
    "auth_checking": "Bağlantı kontrol ediliyor...",
    "auth_login_msg": "Kayıtlı dualarınıza ulaşmak için giriş yapın.",
    "auth_google_btn": "Google ile Giriş Yap",
    "auth_guest_msg": "Dilerseniz giriş yapmadan da devam edebilirsiniz — depodaki dualarla dilediğiniz listeyi oluşturabilir, zikir çekebilirsiniz.",
    "auth_guest_btn": "🌿 Giriş Yapmadan Devam Et",
    "auth_welcome_back": "Tekrar Hoş Geldiniz",
    "auth_start_btn": "BAŞLA",
    "menu_toggle_title": "Menü",
    "top_toggle_title": "Üst kısmı gizle/göster",
    "menu_home": "Ana Ekran",
    "menu_qibla": "Kıble Pusulası",
    "qibla_title": "Kıble Pusulası",
    "qibla_locating": "Konum alınıyor…",
    "qibla_bearing": "Kıble açısı",
    "qibla_target_angle": "Hedef: %d°",
    "qibla_current_angle": "Yön: %d°",
    "qibla_distance": "Kâbe-i Şerif'e uzaklık",
    "qibla_hold_flat": "Telefonu düz tutun; ok kıble yönünü gösterir. Pusula hatalı gösteriyorsa metal ve mıknatıslardan uzaklaşın.",
    "qibla_aligned": "Kıble bu yönde ✓",
    "qibla_turn_right": "Sağa %d° çevirin →",
    "qibla_turn_left": "← Sola %d° çevirin",
    "qibla_map_hint": "Yeşil hat bulunduğunuz konumdan Kâbe-i Şerif'e uzanır. Harita: OpenStreetMap / Esri",
    "qibla_map_btn": "Harita",
    "qibla_compass_btn": "Pusula",
    "qibla_map_fit": "Tüm Hat",
    "qibla_time": "Kıble saati",
    "qibla_time_hint": "Kıble saatinde yüzünüzü güneşe döndüğünüzde kıble yönündesiniz.",
    "qibla_time_hint_opp": "Kıble saatinde sırtınızı güneşe (gölge yönüne) dönün.",
    "qibla_time_opp_tag": "ters",
    "qibla_map_title": "Kıble Haritası",
    "qibla_locate_me": "Konumu Bul",
    "qibla_map_no_location": "Konum yok. \"Konumu Bul\" düğmesine dokunun.",
    "qibla_map_key_missing": "Harita anahtarı ayarlanmamış.",
    "qibla_map_kaaba": "Kâbe-i Şerif",
    "qibla_map_you": "Konumunuz",
    "qibla_map_unavailable": "Harita yüklenemedi. İnternet bağlantınızı kontrol edin.",
    "qibla_map_type_satellite": "Uydu",
    "qibla_map_type_roadmap": "Harita",
    "qibla_map_ray_note": "Yeşil çizgi konumunuz merkezdeyken Kâbe-i Şerif yönünü gösterir; haritayı kaydırırsanız Konumunuz ile ortalayın.",
    "qibla_denied": "Konum izni verilmedi. Aşağıdan şehir seçebilir veya koordinat girebilirsiniz.",
    "qibla_no_sensor": "Cihazda pusula sensörü yok; ok yalnızca kıble açısını gösterir.",
    "qibla_manual_title": "Manuel Konum",
    "qibla_city": "Şehir",
    "qibla_lat": "Enlem",
    "qibla_lon": "Boylam",
    "qibla_apply": "Uygula",
    "qibla_retry": "Konumu Yeniden Al",
    "qibla_unavailable": "Konum alınamadı. Manuel konum seçebilirsiniz.",
    "qibla_n": "K",
    "qibla_e": "D",
    "qibla_s": "G",
    "qibla_w": "B",
    "menu_my_prayers": "Dualarım",
    "menu_general_stats": "Genel İstatistik",
    "menu_appearance": "Görünüm Ayarları",
    "menu_settings": "Genel Ayarlar",
    "menu_guide": "Tanıtım",
    "menu_backup": "Yedek",
    "menu_user_account": "Kullanıcı Hesabı",
    "menu_sign_out": "Çıkış Yap",
    "menu_sign_in": "Giriş Yap",
    "my_lists": "Listelerim",
    "prayer_depot": "Dua Deposu",
    "prev_dhikr": "Önceki Zikir",
    "next_dhikr": "Sonraki Zikir",
    "reset": "Sıfırla",
    "auto_fit": "Ekrana Sığdır",
    "tab_pronunciation": "Okunuş",
    "tab_arabic": "Arapça",
    "tab_meaning": "Meal",
    "tab_source": "Kaynak",
    "listen": "Dinle",
    "reader_exit": "✖ Çık",
    "scroll_top": "En Başa Dön",
    "reading_more": "Devamı aşağıda",
    "target_options": "Hedef Seçenekleri",
    "select_target": "Hedef Seçin",
    "custom_target": "Kendi Hedefim",
    "custom_target_edit": "Kendi Hedefim ✎",
    "completed_text": "tamamlandı",
    "tap_btn_text": "ZİKİR ÇEK",
    "tilt_scroll_title": "Eğim ile Otomatik Kaydırma (Aç/Kapat)",
    "settings_title": "Kullanıcı Ayarları",
    "settings_sec_general": "Genel & Dil",
    "settings_language": "Uygulama Dili / Language",
    "lang_system": "🌐 Cihaz Dili (Otomatik)",
    "default_prayer_name": "Dua",
    "no_selection_yet": "Henüz seçim yapılmadı",
    "list_empty": "Liste boş",
    "free_counter_hint": "Kafanızdaki dua veya zikri okuyarak doğrudan sayaca basabilirsiniz.",
    "empty_list_hint": "Bu listede dua yok. Dua Deposu sekmesinden dua ekleyebilirsiniz.",
    "cloud_prayer_guest_lock": "🔒 Bu dua bulut hesabınızda saklanıyor. Metni görmek için 3 nokta menüden Google ile giriş yapın.",
    "cloud_prayer_offline": "☁️ Buluta şu an bağlanılamıyor. Bağlantı sizin için otomatik olarak izleniyor — internet geldiğinde dua metniniz kendiliğinden yüklenecek.",
    "backup_info_html": "Google girişi olmasa da <b>ayarlarınız, sayaç ilerlemeniz ve tüm istatistikleriniz bu telefonda otomatik saklanır</b>. <b>Dosya İndir</b> veya <b>Paylaş</b> ile manuel yedek alabilir, <b>Geri Yükle</b> ile başka telefona taşıyabilirsiniz. Dua metinleri yedeğe yazılmaz. Drive bağlıysa ayrıca otomatik eşitlenir.",
    "backup_auto_section": "Cihaz İçi Otomatik Yedekleme",
    "backup_off": "KAPALI",
    "backup_daily": "GÜNLÜK (Her Gün)",
    "backup_weekly": "HAFTALIK (7 Günde Bir)",
    "backup_cloud_section": "Bulut Yedeği — Google Drive (Kendi Hesabın)",
    "backup_drive_connected": "🟢 Bağlı",
    "backup_drive_connected_note": "— yedekler kendi Drive alanınıza yazılır.",
    "backup_drive_not_connected": "⚪ Bağlı değil — önce Google hesabınızı bağlayın.",
    "backup_now_btn": "☁️ Şimdi Yedekle",
    "backup_view_cloud_btn": "📋 Bulut Yedeklerini Görüntüle",
    "backup_restore_btn": "📥 Geri Yükle",
    "backup_share_btn": "📤 Paylaş",
    "toast_no_backup": "Yedek bulunamadı",
    "toast_backup_copied": "Yedek kopyalandı 📋",
    "toast_backup_downloaded": "Yedek dosyası indirildi 📤",
    "toast_listing_backups": "Yedekler listeleniyor…",
    "backups_list_failed": "Yedekler listelenemedi:\n\n{err}",
    "no_cloud_backups": "Bulutta henüz yedek yok.\n\n\"Şimdi Yedekle\" ile ilk yedeğinizi alın.",
    "cloud_backups_title": "📋 Bulut Yedekleri",
    "cloud_backups_hint": "👁 ile önce görüntüleyip sonra uygulayabilirsiniz. En yeni {n} yedek otomatik korunur.",
    "btn_close": "Kapat",
    "toast_reading_backup": "Yedek okunuyor…",
    "backup_read_failed": "Yedek okunamadı:\n\n{err}",
    "confirm_delete_cloud_backup": "Bu bulut yedeği silinsin mi?",
    "toast_backup_deleted": "Yedek silindi −",
    "delete_failed": "Silinemedi:\n\n{err}",
    "connect_first_toast": "Önce Google hesabınızı bağlayın.",
    "toast_web_firebase_login": "Web ortamında Drive yerine doğrudan Firebase girişi başlatılıyor...",
    "toast_backing_up": "Drive'a yedekleniyor…",
    "toast_cloud_backup_done": "Bulut yedeği alındı ✔ ({n})",
    "backup_failed": "Drive yedeği alınamadı:\n\n{err}",
    "preview_unrecognized": "Buluttaki yedek okundu ama biçimi tanınmadı.",
    "preview_title": "☁️ Bulut Yedeği Önizleme",
    "preview_date_label": "Tarih:",
    "preview_list_count": "Liste sayısı: {n}",
    "preview_list_line": "• {name} — {n} dua",
    "preview_more_lists": "• … ve {n} liste daha",
    "preview_time_stats": "Kronometre kayıtları: {n}",
    "preview_settings_yes": "Ayar yedeği: var",
    "preview_settings_no": "Ayar yedeği: yok",
    "preview_reminder_yes": "Hatırlatıcı yedeği: var",
    "preview_show_raw": "Ham yedek içeriğini göster",
    "btn_apply_backup": "📥 Uygula",
    "toast_drive_disconnected": "Drive bağlantısı kesildi.",
    "list_card_meta": "{n} Zikir • Kayıtlı Hedefli",
    "goal_prompt_for": "\"{name}\" için hedef adet:",
    "audio_loading": "yükleniyor…",
    "list_preview_title": "Liste Önizleme",
    "preview_shared_by": "Paylaşan: ",
    "settings_sec_interaction": "Kullanım ve Etkileşim",
    "stopwatch_title": "Kronometre (Süre Ölçer)",
    "stopwatch_desc": "Zikir süresini ekranda göster",
    "keep_awake_title": "Ekran Uyanık Kalsın (Zikir Sırasında)",
    "purge_stops_audio_title": "Telefon Bırakılınca Ses de Dursun",
    "purge_stops_audio_desc": "Dualar hafızadan temizlenirken tilavet de durdurulur ve ses baytları bırakılır",
    "morning_reminder_title": "🌅 Sabah Hatırlatıcısı",
    "evening_reminder_title": "🌙 Akşam Hatırlatıcısı",
    "reminder_time_label": "Saat:",
    "reminder_list_label": "Liste:",
    "reminder_no_list_opt": "Liste seçilmedi (her gün hatırlat)",
    "reminder_info": "Seçilen liste bu saate kadar tamamlanmazsa bildirim gelir; tamamlanırsa o gün çalmaz.",
    "page_transition_title": "Sayfa Geçiş Efekti (Dua Arası Geçiş)",
    "touch_effect_title": "Dokunuş Efekti",
    "settings_sec_sound": "Ses ve Titreşim",
    "sound_setting_title": "Ses Ayarı (seçince önizleme çalar)",
    "vibrate_tap_title": "Dua Arası Titreşim (Dokunuş, önizleme titretir)",
    "vibrate_finish_title": "Dua Geçiş Uyarısı (Bitiş, önizleme titretir)",
    "privacy_policy_btn": "🔒 Gizlilik Politikası",
    "delete_account_btn": "− Hesabımı ve Verilerimi Sil",
    "account_delete_confirm_title": "Hesabı ve Verileri Sil",
    "account_delete_confirm_desc": "Oturumunuz kapatılacak, bulut bağlantınız kesilecek ve bu cihazdaki tüm yerel sayaç ve ayar kayıtlarınız kalıcı olarak temizlenecektir. Devam edilsin mi?",
    "account_deleted_toast": "Hesabınız ve yerel verileriniz başarıyla silindi.",
    "version_label": "Zikirmatik Sürüm 1.037 (37) — Güncel",
    "target_is_set": "Hedef: {n} ✎",
    "effect_none": "Düz (Normal)",
    "effect_emboss": "3D Kabartma",
    "effect_depth": "3D Derinlik",
    "effect_engraved": "3D Oyuk",
    "trans_none": "Yok",
    "trans_slide": "Kaydırma (Slide)",
    "trans_fade": "Kararma (Fade)",
    "trans_zoom": "Yakınlaştırma (Zoom)",
    "trans_flip": "Dönme (Flip)",
    "trans_bounce": "Sıçrama (Bounce)",
    "fun_none": "🚫 Kapalı",
    "fun_confetti": "🎊 Konfeti",
    "fun_sparkle": "✨ Işıltı",
    "fun_hearts": "❤️ Kalpler",
    "fun_stars": "⭐ Yıldızlar",
    "fun_bubbles": "🫧 Baloncuklar",
    "fun_fireworks": "🎆 Havai Fişek",
    "fun_snow": "❄️ Kar Taneleri",
    "fun_emoji_rain": "😊 Emoji Yağmuru",
    "snd_none": "🔇 Kapalı",
    "snd_soft": "🎵 Yumuşak",
    "snd_click": "👆 Tık Sesi",
    "snd_beep": "📢 Bip Sesi",
    "snd_bell": "🔔 Zil (Ding)",
    "snd_chime": "🎶 İki Tonlu Melodi",
    "snd_drop": "💧 Su Damlası",
    "snd_bird": "🐦 Kuş Trili",
    "snd_marimba": "🪘 Marimba",
    "snd_twinkle": "✨ Yıldız Pırıltısı",
    "snd_rain": "🌧️ Yağmur Damlaları",
    "snd_zen": "🧘 Derin Zil",
    "font_modern": "Modern",
    "font_classic": "Klasik",
    "font_readable": "Okunaklı",
    "font_round": "Yuvarlak",
    "font_cheerful": "Neşeli",
    "font_hand": "El Yazısı",
    "sade_counter_opt": "🌱 Sade Sayaç (Dua Seçilmedi)",
    "personal_lists_group": "👤 Kişisel Listeleriniz",
    "system_lists_group": "📋 Hazır ve Sistem Listeleri",
    "prayers_suffix": "Dua",
    "account_guest_badge": "Misafir Profilindesiniz",
    "already_guest_toast": "Zaten misafir profilindesiniz 🌿",
    "account_connect": "Hesaba Bağla",
    "account_disconnect": "Bağlantıyı Kes",
    "unknown_user": "Bilinmiyor",
    "loading_user": "Yükleniyor...",
    "preview_text": "Önizleme Metni",
    "firebase_ok": "Firebase bağlı",
    "firebase_fail": "Firebase bağlantısı yok",
    "firebase_checking": "Firebase kontrol ediliyor...",
    "firebase_unknown": "Firebase durumu bilinmiyor",
    "language_changed": "Uygulama dili güncellendi 🌐",
    "appearance_presets": "Hazır stiller",
    "appearance_presets_hint": "Uyumlu bir görünüm seçin; renkleri aşağıdan özelleştirebilirsiniz.",
    "style_emerald": "Zümrüt",
    "style_midnight": "Gece Mavisi",
    "style_paper": "Parşömen",
    "style_rose": "Gül",
    "style_amber": "Kehribar",
    "style_amethyst": "Ametist",
    "style_custom": "Özel renkler",
    "style_default": "Varsayılan",
    "style_current": "Seçili stil",
    "find_prayer": "Dua Bul",
    "browse_hint": "Bir dua seçin. Okuyun veya listenize ekleyin.",
    "browse_read": "Oku",
    "browse_start": "Okumaya Başla",
    "browse_add": "Listeme Ekle",
    "browse_multiple": "Birden fazla dua ekle",
    "browse_done": "Seçimi Bitir",
    "browse_write": "Kendi Duamı Yaz",
    "browse_choose_list": "Hangi listeye eklensin?",
    "browse_categories": "Kategori",
    "browse_back": "Geri",
    "browse_morning": "Sabah",
    "browse_evening": "Akşam",
    "browse_all": "Tümü",
    "browse_new_list": "Yeni Liste Oluştur",
    "list_start": "Başla",
    "list_continue": "Devam Et",
    "list_completed_today": "✓ Bugün tamamlandı",
    "list_not_completed_today": "Bugün tamamlanmadı",
    "list_round_progress": "Bu tur: {done} / {total} dua tamamlandı",
    "list_empty_hint": "Başlamak için dua ekleyin",
    "list_restart": "Yeniden Başla",
    "appearance_title": "Görünüm ve Ekran Ayarları",
    "appearance_sec_layout": "Görüntü Düzeni",
    "panel_opacity_label": "Panel Opaklığı (Şeffaflık)",
    "bg_counter_mode_label": "Arka Plan Sayaç Modu",
    "bg_counter_opacity_label": "Arka Plan Sayacı Belirginliği",
    "bg_counter_subtle": "Hafif",
    "bg_counter_balanced": "Dengeli",
    "bg_counter_strong": "Belirgin",
    "auto_fit_mode_label": "Ekrana Sığdır (Oto Sığdırma)",
    "appearance_sec_typography": "Yazı Ayarları",
    "font_and_style_label": "Yazı Tipi & Stil",
    "title_size_label": "Başlık Boyutu",
    "counter_size_label": "Sayaç Boyutu",
    "dhikr_text_size_label": "Dua Metni Boyutu",
    "line_height_label": "Satır Aralığı (Dua Okuma)",
    "text_effect_3d_label": "Dua Metni Efekti (3D)",
    "arabic_font_label": "Arapça Yazı Tipi",
    "arabic_font_size_label": "Arapça Metin Boyutu",
    "appearance_sec_colors": "Renk Ayarları",
    "bg_color_label": "Arka Plan Rengi",
    "text_color_label": "Metin Rengi",
    "accent_color_label": "Zikirmatik Ana Rengi",
    "custom_color_label": "Kendi Rengini Seç",
    "stats_title": "İstatistikler",
    "stats_today": "Bugün",
    "stats_total": "Toplam",
    "stats_time_today": "Bugün Vakit",
    "stats_time_yesterday": "Dün Vakit",
    "stats_time_month": "Bu Ay Vakit",
    "stats_time_all": "Toplam Vakit",
    "stats_th_dhikr": "Zikir",
    "stats_th_today": "Bgn",
    "stats_th_month": "Ay",
    "stats_th_year": "Yıl",
    "stats_th_total": "Top.",
    "stats_reset_btn_title": "Tümünü Sıfırla",
    "stats_confirm_title": "Tüm istatistik verileri silinsin mi?",
    "stats_general_table_title": "Genel İstatistikler Tablosu",
    "tab_my_lists": "📋 Listelerim",
    "view_mode_list": "Liste Görünümü",
    "view_mode_card": "Kart Görünümü",
    "view_mode_table": "Tablo Görünümü",
    "stats_detail_title": "Zikir ve Dua Detayları",
    "sec_ready_templates": "Hazır Listelerden Ekle",
    "sec_my_active_lists": "Listelerim",
    "btn_reset_template": "↺ Orijinal Şablon Haline Sıfırla",
    "confirm_reset_template": "Bu liste orijinal şablon haline döndürülecektir. Sayaç istatistikleriniz korunacaktır. Devam edilsin mi?",
    "toast_template_reset": "Liste orijinal şablon haline döndürüldü 🌿",
    "source_official_template": "Resmi Şablon",
    "btn_card_add_template": "+ Ekle",
    "btn_preview_short": "👀 İncele",
    "tab_depot": "📚 Dua Deposu",
    "btn_add_prayer": "+ Dua Ekle",
    "how_to_add": "Nasıl dua eklemek istersiniz?",
    "btn_choose_from_depot": "📚 Depodan Seç",
    "btn_write_new_prayer": "✍️ Yazarak Ekle",
    "btn_rename_list": "✏️ Adını Değiştir",
    "btn_list_stats": "📊 İstatistik",
    "btn_delete_list": "− Listeyi Sil",
    "new_list_placeholder": "Yeni liste adı giriniz",
    "btn_create_list": "+ Oluştur",
    "depot_search_placeholder": "🔍 Dua adı veya metin ara...",
    "type_filter_label": "Tür Filtresi:",
    "filter_all": "Tümü",
    "target_list_label": "➕ Eklenecek liste:",
    "selected_count_label": "seçili",
    "btn_clear_selection": "✖ Temizle",
    "btn_select_all": "Tümünü Seç",
    "btn_add_selected_prayers": "duayı listesine ekle",
    "depot_add_header": "➕ Dua Ekle",
    "priv_name_placeholder": "Dua adı *",
    "priv_text_placeholder": "Okunuşu (Dua metni) *",
    "depot_advanced_toggle": "▸ Arapça, meal, hedef ve diğer detaylar",
    "priv_arabic_placeholder": "Arapçası (isteğe bağlı)",
    "priv_meaning_placeholder": "Meali (isteğe bağlı)",
    "priv_source_placeholder": "Kaynak (Örn: Tirmizi, Deavat 15)",
    "priv_goal_placeholder": "Hedef Sayı (Örn: 33)",
    "btn_save": "💾 Kaydet",
    "modal_goal_change_title": "Hedefi yükseltiyorsunuz. Mevcut sayıdan devam edilsin mi, yoksa sıfırdan mı başlansın?",
    "btn_continue_from_count": "Sayıdan Devam Et",
    "btn_start_from_zero": "0'dan Başla",
    "btn_cancel": "İptal",
    "modal_reset_confirm": "Zikri sıfırlamak istiyor musunuz?",
    "modal_delete_list_confirm": "Bu liste silinsin mi?",
    "modal_custom_goal_title": "Kendi hedefinizi yazın (Örn: 11):",
    "btn_confirm": "Tamam",
    "modal_picker_title": "Dua Deposundan Dua Seç",
    "modal_picker_search_placeholder": "🔍 Dua adı veya içerik ara...",
    "modal_picker_hide_added": "Sadece bu listede olmayan duaları göster",
    "modal_delete_dua_title": "Dua listeden çıkarılsın mı?",
    "btn_remove_from_list": "Çıkar",
    "modal_goal_review_title": "Hedefleri Belirleyin",
    "goal_review_batch_label": "Toplu Hedef:",
    "btn_apply_batch": "Tümüne Uygula",
    "btn_add_to_list": "LİSTEYE EKLE",
    "modal_resume_welcome": "Tekrar Hoş Geldiniz",
    "modal_resume_text": "Yarım kalmış bir zikir listeniz var. Kaldığınız yerden devam etmek ister misiniz?",
    "btn_resume_yes": "✅ Evet, Kaldığım Yerden Devam Et",
    "btn_resume_no": "Hayır, başlangıç sayfasına git",
    "modal_backup_title": "Yedek",
    "toast_target_completed": "Hedef tamamlandı!",
    "toast_counter_reset": "Sıfırlandı",
    "toast_undo": "Geri Al",
    "toast_undo_success": "Sıfırlama geri alındı!",
    "toast_list_created": "\"{name}\" oluşturuldu, duaları seçebilirsiniz 🌿",
    "toast_list_deleted": "Liste silindi",
    "toast_list_updated": "Liste güncellendi",
    "toast_prayer_updated": "Dua güncellendi",
    "toast_prayer_added": "Dua listeye eklendi",
    "toast_conn_error": "Bağlantı hatası",
    "toast_guest_welcome": "Misafir olarak devam ediliyor 🌿",
    "toast_welcome_back": "Kaldığınız yerden devam ediliyor 🌿",
    "cat_kuran": "Kur'an-ı Kerim",
    "cat_sureler": "Sureler ve Dualar",
    "cat_sabah": "Sabah Duaları",
    "cat_aksam": "Akşam Duaları",
    "cat_genel": "Genel Zikirler",
    "cat_99_isim": "99 İsim",
    "cat_diger": "Diğer",
    "cat_add_new": "+ Yeni Kategori Ekle...",
    "placeholder_custom_category": "Yeni kategori adı yazınız... (Örn: Şifa Duaları)",
    "cat_kisisel": "Kişisel Dualarım",
    "cat_evden_cikarken": "Evden Çıkarken",
    "cat_eve_girerken": "Eve Girerken",
    "cat_uyaninca": "Uyanınca",
    "cat_uyumadan_once": "Uyumadan Önce",
    "cat_yemek": "Yemek",
    "cat_sikinti": "Sıkıntı",
    "cat_yolculuk": "Yolculuk",
    "cat_hastalik": "Hastalık",
    "cat_cuma": "Cuma",
    "cat_kandil": "Kandil",
    "cat_ramazan": "Ramazan",
    "intro_skip": "Atla",
    "intro_next": "Devam Et",
    "intro_prev": "‹ Geri",
    "intro_start": "Zikre Başla",
    "intro_slides": [
      {
        "kicker": "Hoş Geldiniz",
        "emoji": "🌟",
        "title": "Zikirmatik'e Hoş Geldiniz",
        "text": "Eller serbest sesli zikir, <b>Kur'an-ı Kerim</b> tilaveti, Kıble pusulası ve Kaza takibi — hepsi tek uygulamada.<br><br>Bu kısa turda yenilikleri birlikte keşfedelim. Google hesabınızla ya da ücretsiz <b>misafir olarak</b> başlayabilirsiniz.",
        "chips": [
          "🎙️ Sesli Zikir",
          "🔁 Otomatik Zikir",
          "🕌 Kur'an",
          "🧭 Kıble",
          "🗓️ Kaza",
          "🗂️ Dua Deposu",
          "📋 Listelerim",
          "🎨 Görünüm",
          "☁️ Drive",
          "🌍 14 Dil"
        ]
      },
      {
        "kicker": "Gizlilik",
        "emoji": "🔒",
        "title": "Dualarınız telefonda değil, bulutta",
        "text": "Okuduğunuz duaları ve ses kayıtlarınızı <b>telefon hafızasına dosya yazmadan</b> kullanın.<br><br>• Kişisel dualar ve ses kayıtları yalnızca <b>kendi Google Drive</b> alanınızda saklanır<br>• Uygulama arka plana geçince bellek <b>anında temizlenir</b><br>• Telefon düz zemine bırakıldığında dua metinleri silinir, yalnızca sayaç korunur<br>• Hesapsız <b>misafir modunda</b> da tüm temel özellikler açıktır"
      },
      {
        "kicker": "Yeni • Eller Serbest",
        "emoji": "🎙️",
        "title": "Sesli Zikir: siz okuyun, cihaz saysın",
        "text": "Elinizde bir iş varken ekrana dokunmadan zikrinizi sesli çekin.<br><br>• <b>Kelime Tanıma:</b> o anki zikrinizi her okuduğunuzda +1 sayar, yan konuşmaları eler<br>• <b>Hızlı Ritim (İnternetsiz):</b> ses ritminizle gecikmesiz sayar, sıfır veri harcar<br>• Telefonu düz yere bırakınca <b>metinler silinir</b>, sayısal özetle dinleme kesintisiz sürer"
      },
      {
        "kicker": "Yeni • Otomatik Zikir",
        "emoji": "🔁",
        "title": "Otomatik Zikir ve Ses Ekleme",
        "text": "Zikri veya sureyi dinleyerek eller serbest sayım yapın.<br><br>• <b>Otomatik Zikir:</b> her okunuş tamamlandığında sayaç +1 ilerler, ses doğrudan <b>hoparlörden</b> gelir<br>• <b>Tekrar arası bekleme</b> (0–2 sn) ve <b>okuma hızını</b> (0.8x–1.25x) ayarlayın<br>• Ses kaydı olmayan zikirlere <b>mikrofondan veya dosyadan</b> kendi sesinizi ekleyin"
      },
      {
        "kicker": "Kur'an-ı Kerim",
        "emoji": "🕌",
        "title": "114 Sure, 7 Kâri ve Canlı Takip",
        "text": "Sureleri sade arayüzde <b>Arapça, okunuş ve meal</b> sekmeleriyle okuyun.<br><br>• <b>7 farklı kâri</b> ile ayet ayet tilavet ve anlık okunan ayet vurgusu<br>• <b>Hatim takibi:</b> kaldığınız sure ve ayetten devam edin<br>• Abdest hatırlatıcısı ve bellek göstergesi sizi güvende tutar"
      },
      {
        "kicker": "Pusula & Kaza",
        "emoji": "🧭",
        "title": "Kıble Pusulası ve Kaza Namazı",
        "text": "İbadet yardımcılarınız her an yanınızda:<br><br>• <b>Kıble Pusulası:</b> manyetik sapma düzeltmeli pusula ve hizalandığında yeşil doğrulama<br>• <b>Kaza Namazı:</b> vakit bazlı kaza borcu ve kılınan namaz takibi<br>• İki araç da üst menüden tek dokunuşla açılır"
      },
      {
        "kicker": "Dua Deposu & Listelerim",
        "emoji": "🗂️",
        "title": "Binlerce dua ve kişisel listeler",
        "text": "Sabah–akşam duaları, sureler, <b>99 İsim</b> ve özel listeleriniz hazır.<br><br>• Kategoriler, arama ve tür filtresiyle bulup <b>tek dokunuşla</b> ekleyin<br>• <b>Listelerim:</b> sürükleyerek sıralayın, her duaya ayrı hedef verin<br>• Kendi duanızı ekleyin veya <b>Dua Öner</b> ile toplulukla paylaşın"
      },
      {
        "kicker": "Sayaç & Okuma",
        "emoji": "📿",
        "title": "Sade Sayaç ve Tam Ekran Okuma",
        "text": "Hedefinizi seçin — <b>7, 10, 33, 50, 100</b> ya da <b>kendi hedefiniz</b> — ve zikre başlayın.<br><br>• Hedef dolunca otomatik sonraki duaya geçin veya kaydırarak gezinin<br>• <b>Okuma Modu:</b> telefonu eğerek otomatik kaydırma ve <b>Ekrana Sığdır</b><br>• Okurken arkada şeffaf <b>dev zikir sayacı</b> görünür kalır"
      },
      {
        "kicker": "Görünüm & Ayarlar",
        "emoji": "🎨",
        "title": "Her ayrıntı elinizde",
        "text": "Uygulamayı kendi zevkinize ve alışkanlıklarınıza göre ayarlayın:<br><br>• Hazır temalar, <b>6 yazı tipi</b>, 4 Arapça hat, <b>3D metin efektleri</b> ve renkler<br>• <b>🌅 Sabah / 🌙 Akşam</b> akıllı bildirim hatırlatıcıları<br>• <b>12 dokunuş sesi</b>, milisaniye titreşim, kronometre ve ekran açık kalsın"
      },
      {
        "kicker": "İstatistik & Yedek",
        "emoji": "📊",
        "title": "İlerlemenizi görün, güvenle eşitleyin",
        "text": "• <b>Genel İstatistik:</b> her dua ve liste için günlük, aylık, yıllık sayı ve süre dökümü<br>• <b>Google Drive Eşitleme:</b> tüm cihazlarınızda ilerleme, ayarlar ve sesleriniz senkron kalsın<br>• <b>Dosya Yedek:</b> misafir modunda da listelerinizi dışa/içe aktarın<br>• Yarım bıraktığınız yerden tek dokunuşla <b>devam edin</b>"
      },
      {
        "kicker": "Hazır",
        "emoji": "🤲",
        "title": "Her şey hazır, zikre başlayın!",
        "text": "Hemen <b>Sade Sayaç</b> ile başlayın, <b>🎙️ Sesli Zikir</b>'yi deneyin veya <b>Dua Deposu</b>'ndan ilk listenizi kurun.<br><br>• Beğendiyseniz menüden <b>Uygulamayı Tavsiye Et</b> ile paylaşın<br>• Bir öneriniz varsa <b>Hata / Sorun Bildir</b> ile bize yazın<br>• Bu turu menüdeki <b>Tanıtım</b>'dan istediğiniz zaman tekrar açabilirsiniz"
      }
    ],
    "goal_change_confirm_text": "Hedefi yükseltiyorsunuz. Mevcut sayıdan devam edilsin mi, yoksa sıfırdan mı başlansın?",
    "goal_change_continue": "Sayıdan Devam Et",
    "goal_change_reset": "0'dan Başla",
    "reset_confirm_text": "Zikri sıfırlamak istiyor musunuz?",
    "btn_yes": "Evet",
    "btn_no": "Hayır",
    "stats_confirm_text": "Tüm istatistik verileri silinsin mi?",
    "btn_delete": "Sil",
    "delete_list_confirm_text": "Bu liste silinsin mi?",
    "confirm_delete_list_msg": "\"{name}\" listesini silmek istediğinize emin misiniz?",
    "btn_delete_confirm": "Evet, Sil",
    "custom_goal_prompt": "Kendi hedefinizi yazın (Örn: 11):",
    "btn_ok": "Tamam",
    "btn_ok_caps": "TAMAM",
    "btn_cancel_caps": "VAZGEÇ",
    "btn_delete_caps": "− SİL",
    "btn_add_to_list_caps": "LİSTEYE EKLE",
    "btn_update_caps": "GÜNCELLE",
    "btn_stats_list": "📊 İstatistik",
    "placeholder_new_list_name": "Yeni liste adı giriniz",
    "btn_add_dua_header": "➕ Dua Ekle",
    "priv_add_guest_notice_1": "🔒 Kişisel dua eklemek için kendi Google Drive hesabınızı bağlamanız gerekir.",
    "priv_add_guest_notice_2": "ℹ️ Bu uygulamanın amacı: dualar telefonda hiçbir şekilde saklanmaz. Kişisel dualarınız yalnızca kendi Google Drive alanınızda tutulur, telefona asla yazılmaz.",
    "btn_connect_gdrive": "🔑 Google Drive'ı Bağla",
    "dont_show_again": "Bir daha gösterme",
    "placeholder_dua_name": "Dua adı *",
    "placeholder_dua_text": "Okunuşu (Dua metni) *",
    "depot_add_advanced_toggle": "▸ Arapça, meal, hedef, ses ve diğer detaylar",
    "placeholder_dua_arabic": "Arapçası (isteğe bağlı)",
    "placeholder_dua_meaning": "Meali (isteğe bağlı)",
    "placeholder_dua_source": "Kaynak (Örn: Tirmizi, Deavat 15)",
    "placeholder_dua_goal": "Hedef Sayı (Örn: 33)",
    "placeholder_search_dua": "🔍 Dua adı veya metin ara...",
    "filter_type_label": "Tür Filtresi:",
    "depot_target_label": "➕ Eklenecek liste:",
    "modal_prayer_picker_title": "Dua Deposundan Dua Seç",
    "only_unadded_prayers": "Sadece bu listede olmayan duaları göster",
    "confirm_delete_dua_default": "Bu dua listeden silinsin mi?",
    "confirm_delete_dua_named": "\"{name}\" duası bu listeden çıkarılacak. Dua deposunda kalmaya devam eder.",
    "modal_set_goals_title": "Hedefleri Belirleyin",
    "batch_goal_label": "Toplu Hedef:",
    "btn_apply_all": "Tümüne Uygula",
    "modal_general_stats_title": "📊 Genel İstatistik",
    "modal_goal_count_title": "Hedef Sayısı",
    "modal_new_name_title": "Yeni Ad",
    "placeholder_list_name": "Liste adı...",
    "modal_edit_dua_title": "Dua Düzenle",
    "placeholder_dhikr_name": "Zikir Adı",
    "label_goal_count": "Hedef Sayısı",
    "placeholder_goal": "Hedef",
    "placeholder_dhikr_text": "Zikir Metni",
    "placeholder_meaning": "Meali",
    "placeholder_arabic": "Arapça Metni",
    "placeholder_source_optional": "Kaynak (Opsiyonel)",
    "modal_startup_list_title": "Başlangıç Listesi Seçin",
    "modal_startup_list_desc": "Birden fazla zikir listeniz var. Bu oturumda hangi liste ile başlamak istersiniz?",
    "modal_resume_title": "Tekrar Hoş Geldiniz",
    "modal_resume_desc": "Yarım kalmış bir zikir listeniz var. Kaldığınız yerden devam etmek ister misiniz, yoksa baştan mı başlayalım?",
    "modal_resume_list_desc": "\"{name}\" listesinde ilerlemeniz var. Kaldığınız yerden devam etmek ister misiniz, yoksa baştan mı başlayalım?",
    "modal_resume_completed_desc": "\"{name}\" listesi tamamlanmış. Baştan başlamak ister misiniz?",
    "btn_resume_continue": "✅ Evet, Kaldığım Yerden Devam Et",
    "btn_resume_restart": "🔄 Baştan Başla (Sayaçlar 0)",
    "btn_resume_decline": "Hayır, başlangıç sayfasına git",
    "btn_resume_decline_confirm": "Emin misiniz? Onaylamak için tekrar dokunun",
    "toast_restarted_from_beginning": "Liste baştan başlatıldı (sayaçlar sıfırlandı) 🌿",
    "modal_list_preview_title": "Liste Önizleme",
    "preview_author_label": "Paylaşan:",
    "btn_approve": "✅ Onayla",
    "btn_reject": "❌ Reddet",
    "stats_completed_today": "bugün tamamlanan",
    "stats_completed_total": "toplam tamamlanan",
    "stats_time_today_card": "bugün vakit",
    "stats_no_lists_yet": "Henüz liste yok. \"Dualarım\" bölümünden liste oluşturabilirsiniz.",
    "stats_badge_today": "✅ Bugün:",
    "stats_badge_total": "🏆 Toplam:",
    "stats_badge_time_today": "⏱ Bugün:",
    "stats_badge_time_total": "⏳ Toplam:",
    "stats_th_order": "Sıra",
    "stats_th_list": "Liste",
    "stats_th_goal": "Hedef",
    "stats_no_data": "Henüz zikir çekilmemiş",
    "stats_list_title": "{name} İstatistikleri",
    "prompt_rename_list_title": "Liste Adını Değiştir",
    "prompt_rename_list_msg": "\"{name}\" için yeni liste adını girin:",
    "prompt_set_goal_title": "Hedef Belirle",
    "prompt_set_goal_msg": "\"{name}\" için yeni hedef adedini seçin veya girin:",
    "prompt_goal_review_msg": "\"{name}\" listesine eklenecek duaların hedeflerini düzenleyin:",
    "toast_goal_set": "Hedef {goal} olarak belirlendi",
    "toast_goal_reset": "Hedef {goal} olarak belirlendi — sayaç sıfırlandı",
    "toast_resuming": "Kaldığınız yerden devam ediliyor 🌿",
    "toast_resuming_when": "Kaldığınız yerden devam ediliyor ({when}) 🌿",
    "toast_list_selected": "Liste seçildi",
    "toast_list_name_updated": "Liste adı güncellendi",
    "toast_cannot_delete_last_list": "Son liste silinemez",
    "toast_dua_removed": "Dua listeden çıkarıldı",
    "toast_dua_updated": "\"{name}\" hedefi {goal} olarak güncellendi 🎯",
    "toast_reset_done": "Sıfırlandı",
    "undo_reset_btn": "Yanlışlıkla mı bastınız? Geri Al",
    "depot_all_added": "Dua deposundaki tüm dualar zaten bu listenize eklenmiş 🌿",
    "depot_uncheck_filter_hint": "(Tümünü görmek için yukarıdaki filtreyi kaldırabilirsiniz)",
    "depot_no_match": "Aradığınız kıstaslara uygun dua bulunamadı",
    "badge_added_to_list": "✓ Listenizde Ekli",
    "goal_label": "Hedef",
    "btn_add_again": "➕ Tekrar Ekle",
    "btn_add_to_my_list": "➕ Listeme Ekle",
    "empty_list_no_dua": "Bu listede dua yok.",
    "list_empty_no_dua": "Bu listede henüz dua yok.",
    "btn_add_from_depot_cta": "➕ Dua Deposundan Dua Ekle",
    "no_meaning_specified": "Meal belirtilmemiş",
    "no_text_specified": "Metin belirtilmemiş",
    "label_text": "Metin:",
    "label_meaning": "Meal:",
    "containing_lists_label": "📋 Bulunduğu Listeler",
    "no_containing_lists": "Bu dua henüz hiçbir listede bulunmuyor.",
    "no_lists_yet_prompt": "Henüz liste yok. Yukarıdan yeni liste oluşturabilirsiniz.",
    "badge_shared": "Paylaşımlı",
    "badge_active_dot": "● Aktif",
    "badge_active_check": "✓ Aktif",
    "badge_template": "📋 Şablon",
    "btn_inspect": "👀 İncele",
    "btn_select": "Seç",
    "tap_to_edit_list": "Listeyi düzenlemek için dokunun",
    "drag_to_reorder": "Basılı tutup sürükleyerek taşı",
    "tap_to_change_goal": "Hedefi değiştirmek için dokunun",
    "move_up": "Yukarı taşı",
    "move_down": "Aşağı taşı",
    "badge_personal": "kişisel",
    "btn_start_single": "▶ Tekli Başlat",
    "badge_pending": "⏳ bekliyor",
    "badge_approved_depot": "✅ onaylandı — duanızı Dua Deposu'nda görebilirsiniz",
    "badge_rejected": "❌ reddedildi",
    "btn_publish_to_community": "🤲 Dua Öner",
    "btn_edit": "Düzenle",
    "selected_suffix": "seçili",
    "btn_deselect_all": "Tümünün Seçimini Kaldır",
    "depot_prayers_listed": "({n} dua listeleniyor)",
    "depot_add_to_list_btn": "➕ {n} duayı \"{name}\" listesine ekle",
    "modal_backup_restore_title": "Yedek Yükle",
    "backup_restore_desc_html": "<b>Dosya Seç</b> butonuyla telefonunuzun dosyalarından (veya Google Drive'dan) yedeğinizi bulabilir ya da <b>Hızlı Bul</b> butonuyla otomatik yedeğinizi anında çekebilirsiniz.",
    "btn_choose_backup_file": "📁 Dosya Seç (Drive vb.)",
    "btn_quick_find_auto_backup": "⚡ Otomatik Yedeği Hızlı Bul",
    "placeholder_backup_import": "Yedek metni buraya yüklenecek...",
    "btn_apply_backup_now": "📥 Yedeği Şimdi Yükle",
    "sys_list_99_isim": "99 İsim",
    "sys_list_namaz": "Namaz Sure ve Duaları",
    "sys_list_kuran": "Kur'an-ı Kerim Hatmi",
    "sys_list_sabah": "Sabah",
    "sys_list_aksam": "Akşam",
    "sys_list_sayac": "Sade Sayaç",
    "action_expand": "Genişlet",
    "action_not_supported": "Bu işlem masaüstü yönetici aracından yapılır",
    "goal_invalid": "Geçerli bir hedef girin",
    "confirm_logout": "Oturumu kapatmak istediğinize emin misiniz?",
    "audio_auto_count": "Otomatik Zikir",
    "audio_needed_for_auto": "🔁 Otomatik zikir için bu duanın ses kaydı olmalı — kendi sesinizi ekleyin",
    "mode_label_manual": "Elle sayım",
    "mode_manual_sub": "Büyük düğmeye her basış +1",
    "mode_label_voice": "Sesli zikir",
    "mode_label_auto": "Otomatik zikir",
    "mode_auto_sub": "Her okunuşta sayaç +1",
    "mode_manual": "Elle",
    "mode_voice": "Sesle",
    "mode_auto": "Otomatik",
    "mode_sheet_title": "İlerleme Türü",
    "mode_sheet_hint": "Sayaç seçilen türe göre ilerler: büyük düğmeye basış, mikrofonun duyduğu zikir ya da ses kaydının her okunuşu.",
    "mode_auto_pick_source": "Kaynak / Kâri",
    "mode_auto_idle": "ses hazır değil",
    "mode_auto_no_gap": "ara yok",
    "voice_listening_status": "Dinliyor…",
    "audio_add_voice": "Kendi Sesini Ekle",
    "audio_add_voice_short": "Sesli Zikir Ekle (Eller Serbest)",
    "audio_my_voice": "Kendi Sesim",
    "audio_opts_title": "Otomatik Zikir Ayarları",
    "audio_pause_label": "Tekrar Arası Bekleme",
    "audio_speed_label": "Okuma Hızı",
    "audio_modal_title": "Otomatik Zikir için Ses Ekle",
    "audio_record_start": "Kayda Başla",
    "audio_record_stop": "Kaydı Durdur",
    "audio_pick_file": "Ses Dosyası Seç",
    "audio_save_voice": "Sesi Kaydet",
    "audio_delete_voice": "Kaydı Sil",
    "audio_storage_drive": "Kayıt kendi Google Drive alanınızda saklanır; telefon hafızasına yazılmaz.",
    "audio_storage_ram": "Google Drive bağlı değil — uygulamayı kapatınca bu ses silinir. Drive bağlantısı yapmazsanız bir dahaki sefer sesi tekrar eklemeniz gerekir.",
    "audio_auto_count_on": "🔁 Otomatik zikir açık",
    "audio_auto_count_off": "🔁 Otomatik zikir kapalı",
    "audio_no_voice_next": "Sıradaki duanın ses kaydı yok — otomatik zikir durduruldu.",
    "audio_file_too_large": "Ses dosyası en fazla 5 MB olabilir.",
    "audio_mic_denied": "Mikrofon izni verilmedi veya cihaz desteklemiyor.",
    "audio_saved_drive": "Ses kaydedildi — Otomatik Zikir kullanıma hazır.",
    "audio_saved_ram": "Ses bu oturum için eklendi. Google Drive bağlamazsanız bir dahaki sefer sesi tekrar eklemeniz gerekir.",
    "audio_deleted": "Ses kaydı silindi.",
    "audio_connect_drive_btn": "Google Drive Bağla",
    "voice_listen_btn": "Sesli Zikir",
    "voice_listen_stop": "Durdur",
    "voice_mode_word": "Kelime Tanıma",
    "voice_mode_rhythm": "Hızlı Ritim (İnternetsiz)",
    "voice_mode_word_short": "Kelime",
    "voice_mode_rhythm_short": "Ritim",
    "voice_settings_title": "Sesli Zikir Ayarları",
    "voice_mode_label": "Dinleme Modu",
    "voice_lang_label": "Konuşma Dili",
    "voice_sensitivity_label": "Mikrofon Hassasiyeti",
    "voice_sens_high": "Yüksek (Sessiz)",
    "voice_sens_medium": "Normal",
    "voice_sens_low": "Düşük (Gürültülü)",
    "voice_cooldown_label": "Sayım Arası En Az Süre",
    "voice_custom_word_label": "Hedef Kelime (isteğe bağlı, sadece RAM)",
    "voice_custom_word_placeholder": "Örn: saymak istediğiniz ifade...",
    "voice_privacy_note": "Mikrofon kaydı telefona yazılmaz. Kelime Tanıma cihazın konuşma servisini kullanır; Hızlı Ritim tamamen internetsizdir.",
    "voice_net_fallback": "İnternet/konuşma servisi hazır değil — Hızlı Ritim (İnternetsiz) moduna geçebilirsiniz.",
    "voice_unsupported_word": "Bu cihazda kelime tanıma desteklenmiyor; Hızlı Ritim (İnternetsiz) modu başlatıldı.",
    "voice_listen_hint": "Siz okuyun, cihaz saysın",
    "audio_no_source_title": "Bu zikrin ses verisi yok",
    "audio_no_source_desc": "Kendi sesinizle veya başka bir kaynaktan ekleyerek otomatik zikri açabilirsiniz.",
    "audio_add_record_btn": "Sesini Kaydet",
    "audio_add_file_btn": "Dosyadan Ekle",
    "audio_modal_desc": "Kendi sesinizi kaydedebilir veya başka bir kaynaktan ses dosyası seçebilirsiniz. Ses eklendiğinde Otomatik Zikir aktif olur.",
    "voice_transition_section": "Zikir Geçiş Bildirimi",
    "voice_transition_chime_label": "Geçiş Sinyali ve Bildirim",
    "voice_announce_next_label": "Yeni Zikri Sesli Söyle",
    "voice_next_toast": "🔔 Sıradaki zikir: {name}",
    "voice_next_toast_generic": "🔔 Sıradaki zikre geçildi",
    "voice_next_speak_prefix": "Sıradaki zikir: ",
    "voice_next_speak_generic": "Sıradaki zikir",
    "audio_add_compact_btn": "Ses Ekle",
    "terms_of_use_btn": "📜 Kullanım Koşulları",
    "terms_modal_title": "Kullanım Koşulları",
    "terms_implied_notice": "Uygulamayı kullanarak Kullanım Koşulları'nı kabul etmiş sayılırsınız.",
    "terms_meta_updated": "Son Güncelleme: 24 Aralık 2026",
    "terms_meta_developer": "Geliştirici: GaripZeka",
    "terms_meta_app": "Uygulama: Zikirmatik (app.garipzeka.zikirmatik)",
    "terms_meta_contact": "İletişim: garipzeka@gmail.com",
    "terms_doc": {
      "intro": "Zikirmatik mobil, web ve Android TV / Google TV uygulamasını indirerek, açarak veya kullanarak işbu Kullanım Koşulları'nı okumuş, anlamış ve kabul etmiş sayılırsınız. Bu koşulları kabul etmiyorsanız uygulamayı kullanmayınız.",
      "sections": [
        {
          "title": "1. Kapsam ve Kabul",
          "paragraphs": [
            "Bu Kullanım Koşulları, GaripZeka tarafından sunulan Zikirmatik uygulamasının tüm platformlardaki (Android, Android TV / Google TV ve Web) kullanımını düzenler. Uygulamanın kullanımı aynı zamanda Gizlilik Politikası kapsamında açıklanan veri işleme esaslarının bilindiği anlamına gelir."
          ]
        },
        {
          "title": "2. Ücretsiz Kullanım ve Hesapsız Erişim",
          "paragraphs": [
            "Zikirmatik ücretsiz ve reklamsız olarak sunulur. Uygulamayı misafir olarak herhangi bir hesap oluşturmadan kullanabilirsiniz. Google hesabı ile giriş ve Google Drive yedekleme/eşitleme tamamen isteğe bağlıdır."
          ]
        },
        {
          "title": "3. Dini İçerikler ve Kıble Pusulası Sorumluluk Reddi",
          "paragraphs": [
            "Uygulamada sunulan dua ve zikir metinleri, mealler, tilavet sesleri, namaz sure sıralaması rehberi ve kaza takibi araçları kolaylık ve bilgilendirme amacıyla hazırlanmıştır. Metin, meal veya ses kayıtlarında olabilecek yazım, okuma ya da aktarım hatalarına karşı kullanıcıların gerekli gördükleri durumlarda yetkin kaynaklardan teyit etmeleri önerilir.",
            "Kıble Pusulası ve Kıble Haritası özellikleri, cihazınızın GPS/konum servisi, manyetometre sensörü ve çevresel manyetik alanlardan etkilenir. Kalibrasyon eksikliği, metal/elektronik parazit veya cihaz sensör kısıtlamaları nedeniyle sapmalar oluşabilir; yön doğruluğu mutlak olarak garanti edilmez."
          ]
        },
        {
          "title": "4. Geçici Bellek, Cihaz Verileri ve Google Drive",
          "paragraphs": [
            "Uygulama mimarisi gereği dua ve Kur'an-ı Kerim metinleri telefonun kalıcı hafızasında saklanmaz; okuma sırasında geçici bellekte (RAM) işlenir ve uygulama arka plana geçtiğinde temizlenir. Cihazda yalnızca sayaç adetleri, liste kimlikleri, hedefler, istatistikler ve ayarlar tutulur.",
            "Kişisel dualarınız, ses kayıtlarınız ve bulut yedekleriniz yalnızca kendi Google Drive uygulamanıza özel gizli klasörde (appDataFolder) saklanır. Geliştiricinin kişisel Google Drive hesabınıza bağımsız erişimi yoktur. Cihaz sıfırlama, uygulama kaldırma, Drive bağlantısının kesilmesi veya bulut kesintileri nedeniyle oluşabilecek veri kayıplarından geliştirici sorumlu tutulamaz; önemli kayıtlarınızı düzenli yedeklemeniz önerilir."
          ]
        },
        {
          "title": "5. Sesli Zikir, Mikrofon ve Kişisel Ses Kayıtları",
          "paragraphs": [
            "Sesli Zikir ve kişisel ses kaydı özellikleri yalnızca sizin izniniz ve başlatmanızla çalışır. Kelime tanıma modu cihazın konuşma servisine ve ortam gürültüsüne bağlı olarak farklı doğruluk gösterebilir.",
            "Uygulamaya kendi kaydettiğiniz veya dosyadan eklediğiniz ses içeriklerinin hukuka ve telif haklarına uygunluğundan yalnızca kullanıcı sorumludur."
          ]
        },
        {
          "title": "6. \"Dua Öner\" ve Kullanıcı Tarafından Gönderilen İçerikler",
          "paragraphs": [
            "\"Dua Öner\" özelliğiyle incelemeye gönderdiğiniz içeriklerin başkalarının telif veya kişilik haklarını ihlal etmediğini, hukuka aykırı veya kişisel mahrem bilgi içermediğini kabul edersiniz.",
            "Öneri göndererek, içeriğin incelenmesi, gerekli görülürse düzenlenmesi ve onaylanması hâlinde Zikirmatik genel dua kütüphanesinde diğer kullanıcılara ücretsiz olarak sunulması için GaripZeka'ya dünya çapında, münhasır olmayan ve telifsiz kullanım izni vermiş olursunuz. Geliştirici gönderilen içerikleri gerekçe göstermeksizin reddetme veya yayından kaldırma hakkını saklı tutar."
          ]
        },
        {
          "title": "7. Üçüncü Taraf Hizmetler ve Erişilebilirlik",
          "paragraphs": [
            "Uygulama; Google Drive, Cloudflare Workers, GitHub, jsDelivr, Codeberg ve harici tilavet ses sağlayıcıları gibi üçüncü taraf hizmetlerden yararlanır. Bu hizmetlerdeki kesintiler, hız düşüşleri, erişim engelleri veya politika değişiklikleri geliştiricinin kontrolü dışındadır; kesintisiz veya hatasız hizmet garantisi verilmez."
          ]
        },
        {
          "title": "8. Fikri Mülkiyet ve Kabul Edilebilir Kullanım",
          "paragraphs": [
            "Kamuya açık dini metinler ve üçüncü taraf açık kaynak bileşenler hariç olmak üzere uygulamanın tasarımı, yazılım kodu, simgeleri ve marka unsurları GaripZeka'ya aittir.",
            "Uygulamayı tersine mühendislikle kötüye kullanmak, ses veya öneri servislerine otomatik/aşırı istek göndermek, hizmeti aksatmaya yönelik girişimlerde bulunmak yasaktır."
          ]
        },
        {
          "title": "9. Sorumluluğun Sınırlandırılması, Değişiklikler ve İletişim",
          "paragraphs": [
            "Uygulama \"olduğu gibi\" ve \"mevcut olduğu şekliyle\" sunulur. Uygulanabilir hukukun izin verdiği azami ölçüde GaripZeka; uygulamanın kullanımından veya kullanılamamasından doğabilecek doğrudan ya da dolaylı zararlardan, veri kayıplarından veya cihaz uyumsuzluklarından sorumlu tutulamaz.",
            "Bu Kullanım Koşulları yeni özellikler veya yasal gereklilikler doğrultusunda güncellenebilir. Güncelleme sonrası uygulamayı kullanmaya devam etmeniz güncel koşulları kabul ettiğiniz anlamına gelir.",
            "Soru, bildirim veya içerik kaldırma talepleriniz için garipzeka@gmail.com adresinden bizimle iletişime geçebilirsiniz."
          ]
        }
      ]
    }
  }
};
    const I18N = {
        currentLang: 'tr',
        selectedLangSetting: 'system',
        translations: TRANSLATIONS,
        _loadingLangs: {},

        _refreshAfterLoad: function () {
            if (this.currentLang !== "tr" && !TRANSLATIONS[this.currentLang]) {
                this.loadLanguage(this.currentLang);
            }
            this.applyLanguageToDocument();
            this.applyToDOM();
            this.updateIntroSlides();
            if (typeof updateUI === "function") { try { updateUI(); } catch (_) { } }
            if (typeof populateTypeFilters === "function") { try { populateTypeFilters(); } catch (_) { } }
            if (typeof renderCategoryTabs === "function") { try { renderCategoryTabs(); } catch (_) { } }
            if (typeof renderDepotByCategory === "function") { try { renderDepotByCategory(); } catch (_) { } }
            if (typeof renderListManager === "function") { try { renderListManager(); } catch (_) { } }
            if (typeof renderPrayerPickerRows === "function") {
                const pickerModal = document.getElementById("prayerPickerModal");
                if (pickerModal && pickerModal.style.display === "flex") { try { renderPrayerPickerRows(); } catch (_) { } }
            }
            if (typeof openGenelIstatistik === "function") {
                const genModal = document.getElementById("genelIstatistikModal");
                if (genModal && genModal.style.display === "flex") { try { openGenelIstatistik(); } catch (_) { } }
            }
            if (typeof openStats === "function") {
                const statsSh = document.getElementById("statsSheet");
                if (statsSh && (statsSh.classList.contains("active") || statsSh.style.display === "block")) { try { openStats(); } catch (_) { } }
            }
            if (typeof renderListEditorRows === "function" && typeof _editingListId !== "undefined" && _editingListId) {
                try { renderListEditorRows(_editingListId); } catch (_) { }
            }
            if (typeof updateDepotSelectionUI === "function") { try { updateDepotSelectionUI(); } catch (_) { } }
            if (typeof renderTermsModal === "function") {
                const termsModal = document.getElementById("termsModal");
                if (termsModal && termsModal.style.display === "flex") { try { renderTermsModal(); } catch (_) { } }
            }
        },

        registerLanguage: function (lang, dict) {
            if (!lang || !dict || typeof dict !== "object") return;
            TRANSLATIONS[lang] = dict;
            if (this.currentLang === lang) {
                this._refreshAfterLoad();
            }
        },

        loadLanguage: function (lang) {
            if (!lang || TRANSLATIONS[lang] || !SUPPORTED_LANGUAGES.includes(lang)) {
                return Promise.resolve(true);
            }
            if (this._loadingLangs[lang]) return this._loadingLangs[lang];
            if (typeof document === "undefined" || !document.createElement) {
                return Promise.resolve(false);
            }
            const parent = document.head || document.documentElement;
            if (!parent || typeof parent.appendChild !== "function") {
                return Promise.resolve(false);
            }
            const p = new Promise(function (resolve) {
                try {
                    const script = document.createElement("script");
                    script.src = "i18n/" + lang + ".js";
                    script.async = true;
                    script.onload = function () { resolve(!!TRANSLATIONS[lang]); };
                    script.onerror = function () { resolve(false); };
                    parent.appendChild(script);
                } catch (_) {
                    resolve(false);
                }
            });
            this._loadingLangs[lang] = p;
            return p;
        },

        getDeviceLanguage: function () {
            try {
                let navLang = (navigator.languages && navigator.languages.length)
                    ? navigator.languages[0]
                    : (navigator.language || navigator.userLanguage || 'tr');
                if (navLang) {
                    const code = navLang.toLowerCase().split(/[-_]/)[0];
                    if (SUPPORTED_LANGUAGES.includes(code)) {
                        return code;
                    }
                }
            } catch (e) {
                console.warn('Cihaz dili algılanamadı:', e);
            }
            return 'en';
        },

        getEffectiveLanguage: function (setting) {
            const langPref = setting || this.selectedLangSetting || 'system';
            if (langPref === 'system') {
                return this.getDeviceLanguage();
            }
            if (SUPPORTED_LANGUAGES.includes(langPref)) {
                return langPref;
            }
            return 'tr';
        },

        init: function (savedLang) {
            let pref = savedLang;
            if (!pref) {
                try {
                    const raw = localStorage.getItem('zikir_app_ui_settings');
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (parsed && parsed.language) {
                            pref = parsed.language;
                        }
                    }
                } catch (_) { }
            }
            this.selectedLangSetting = pref || 'system';
            this.currentLang = this.getEffectiveLanguage(this.selectedLangSetting);
            if (typeof window !== "undefined") window.currentLang = this.currentLang;
            this.applyLanguageToDocument();
            this.applyToDOM();
            if (this.currentLang !== "tr" && !TRANSLATIONS[this.currentLang]) {
                this.loadLanguage(this.currentLang);
            }
        },

        setLanguage: function (lang) {
            this.selectedLangSetting = lang || 'system';
            this.currentLang = this.getEffectiveLanguage(this.selectedLangSetting);
            if (typeof window !== "undefined") window.currentLang = this.currentLang;
            if (this.currentLang !== "tr" && !TRANSLATIONS[this.currentLang]) {
                this.loadLanguage(this.currentLang);
            }
            this.applyLanguageToDocument();
            this.applyToDOM();
            this.updateIntroSlides();
            if (typeof updateUI === 'function') {
                try { updateUI(); } catch (_) { }
            }
            if (typeof populateTypeFilters === 'function') {
                try { populateTypeFilters(); } catch (_) { }
            }
            if (typeof renderCategoryTabs === 'function') {
                try { renderCategoryTabs(); } catch (_) { }
            }
            if (typeof renderDepotByCategory === 'function') {
                try { renderDepotByCategory(); } catch (_) { }
            }
            if (typeof renderListManager === 'function') {
                try { renderListManager(); } catch (_) { }
            }
            if (typeof renderPrayerPickerRows === 'function') {
                const pickerModal = document.getElementById('prayerPickerModal');
                if (pickerModal && pickerModal.style.display === 'flex') {
                    try { renderPrayerPickerRows(); } catch (_) { }
                }
            }
            if (typeof openGenelIstatistik === 'function') {
                const genModal = document.getElementById('genelIstatistikModal');
                if (genModal && genModal.style.display === 'flex') {
                    try { openGenelIstatistik(); } catch (_) { }
                }
            }
            if (typeof openStats === 'function') {
                const statsSh = document.getElementById('statsSheet');
                if (statsSh && (statsSh.classList.contains('active') || statsSh.style.display === 'block')) {
                    try { openStats(); } catch (_) { }
                }
            }
            if (typeof renderListEditorRows === 'function' && typeof _editingListId !== 'undefined' && _editingListId) {
                try { renderListEditorRows(_editingListId); } catch (_) { }
            }
            if (typeof updateDepotSelectionUI === 'function') {
                try { updateDepotSelectionUI(); } catch (_) { }
            }
            if (typeof renderTermsModal === 'function') {
                const termsModal = document.getElementById('termsModal');
                if (termsModal && termsModal.style.display === 'flex') {
                    try { renderTermsModal(); } catch (_) { }
                }
            }
        },

        applyLanguageToDocument: function () {
            try {
                const html = document.documentElement;
                if (!html) return;
                html.setAttribute('lang', this.currentLang);
                if (this.currentLang === 'ar' || this.currentLang === 'ur') {
                    html.setAttribute('dir', 'rtl');
                    html.classList.add('lang-rtl');
                } else {
                    html.setAttribute('dir', 'ltr');
                    html.classList.remove('lang-rtl');
                }
            } catch (_) { }
        },

        t: function (key, params) {
            if (!key) return '';
            const dict = TRANSLATIONS[this.currentLang] || TRANSLATIONS['tr'];
            let str = dict[key];
            if (str === undefined && TRANSLATIONS['en']) {
                str = TRANSLATIONS['en'][key];
            }
            if (str === undefined && TRANSLATIONS['tr']) {
                str = TRANSLATIONS['tr'][key];
            }
            if (str === undefined) {
                return key;
            }

            if (params && typeof params === 'object') {
                for (const [k, v] of Object.entries(params)) {
                    str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), v);
                }
            }
            // ANA YASA: sûre adları çeviri metinlerinde {{k000NN}} belirteciyle durur,
            // buluttaki veriden bellekte çözülür.
            if (typeof str === 'string' && str.indexOf('{{') !== -1 && typeof window !== 'undefined' && typeof window.kutsalAdlariCoz === 'function') {
                str = window.kutsalAdlariCoz(str);
            }
            return str;
        },

        applyToDOM: function () {
            try {
                const elements = document.querySelectorAll('[data-i18n]');
                elements.forEach(el => {
                    const key = el.getAttribute('data-i18n');
                    if (key) {
                        const translation = this.t(key);
                        if (el.children.length === 0) {
                            el.textContent = translation;
                        } else {
                            const span = el.querySelector('span:not(.icon):not(.font-sample)');
                            // data-i18n taşıyan veya içinde data-i18n barındıran span'ların
                            // içeriğini ezme — yalnızca metin düğümlerini değiştir.
                            if (span && !span.hasAttribute('data-i18n') && !span.querySelector('[data-i18n]')) {
                                span.textContent = translation;
                            } else {
                                el.childNodes.forEach(node => {
                                    if (node.nodeType === Node.TEXT_NODE && node.nodeValue.trim().length > 0) {
                                        node.nodeValue = translation;
                                    }
                                });
                            }
                        }
                    }
                });

                const htmlElements = document.querySelectorAll('[data-i18n-html]');
                htmlElements.forEach(el => {
                    const key = el.getAttribute('data-i18n-html');
                    if (key) el.innerHTML = this.t(key);
                });

                const placeholders = document.querySelectorAll('[data-i18n-placeholder]');
                placeholders.forEach(el => {
                    const key = el.getAttribute('data-i18n-placeholder');
                    if (key) el.placeholder = this.t(key);
                });

                const titles = document.querySelectorAll('[data-i18n-title]');
                titles.forEach(el => {
                    const key = el.getAttribute('data-i18n-title');
                    if (key) el.title = this.t(key);
                });
            } catch (err) {
                console.error('DOM i18n uygulama hatası:', err);
            }
        },

        updateIntroSlides: function () {
            try {
                const slidesData = (TRANSLATIONS[this.currentLang] && TRANSLATIONS[this.currentLang].intro_slides)
                    || TRANSLATIONS['tr'].intro_slides;
                const container = document.getElementById('introSlides');
                if (!container || !Array.isArray(slidesData) || !slidesData.length) return;

                // Slayt başına vurgu rengi (kicker, ikon kartı ve madde işaretleri bu rengi kullanır)
                const ACCENTS = ['#34d399', '#38bdf8', '#fbbf24', '#a78bfa', '#60a5fa', '#f472b6', '#fb923c', '#e879f9', '#22d3ee', '#4ade80', '#10b981'];
                const toRgba = function (hex, a) {
                    const n = parseInt(String(hex).replace('#', ''), 16);
                    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
                };
                // Metni paragraf + madde listesine dönüştürür: "• " ile başlayan satırlar <li> olur
                const renderText = function (raw) {
                    if (!raw) return '';
                    const segs = String(raw).split('<br>');
                    const out = [];
                    let listItems = [];
                    const flush = function () {
                        if (!listItems.length) return;
                        out.push('<ul class="intro-list">' + listItems.join('') + '</ul>');
                        listItems = [];
                    };
                    segs.forEach(function (seg) {
                        const t = seg.trim();
                        if (!t) return;
                        if (t.indexOf('•') === 0) {
                            listItems.push('<li>' + t.replace(/^•\s*/, '') + '</li>');
                        } else {
                            flush();
                            out.push('<p>' + t + '</p>');
                        }
                    });
                    flush();
                    return out.join('');
                };

                const parts = [];
                slidesData.forEach(function (s, idx) {
                    const sa = ACCENTS[idx % ACCENTS.length];
                    const isFinal = idx === slidesData.length - 1;
                    const iconHtml = idx === 0
                        ? '<img src="icon-96.png" alt="Zikirmatik">'
                        : (s.emoji || '📿');
                    parts.push(
                        '<div class="intro-slide' + (isFinal ? ' final' : '') + '" style="--sa:' + sa + ';--sa-soft:' + toRgba(sa, 0.16) + ';--sa-glow:' + toRgba(sa, 0.38) + ';">' +
                            '<div class="intro-body">' +
                                '<div class="intro-icon">' + iconHtml + '</div>' +
                                (s.kicker ? '<div class="intro-kicker">' + s.kicker + '</div>' : '') +
                                '<div class="intro-title">' + (s.title || '') + '</div>' +
                                '<div class="intro-text">' + renderText(s.text) + '</div>' +
                                (Array.isArray(s.chips) && s.chips.length
                                    ? '<div class="intro-chips">' + s.chips.map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</div>'
                                    : '') +
                            '</div>' +
                        '</div>'
                    );
                });
                container.innerHTML = parts.join('');

                const skipBtn = document.getElementById('introSkipBtn');
                if (skipBtn) skipBtn.textContent = this.t('intro_skip');
                const prevBtn = document.getElementById('introPrevBtn');
                if (prevBtn) prevBtn.textContent = this.t('intro_prev');
                // Aktif slaytı (ve buna bağlı buton/sayaç/ilerleme durumunu) tazele
                if (typeof goToIntroSlide === 'function') {
                    goToIntroSlide(typeof _introIdx === 'number' ? Math.min(_introIdx, slidesData.length - 1) : 0);
                } else {
                    const nextBtn = document.getElementById('introNextBtn');
                    if (nextBtn) nextBtn.textContent = this.t('intro_next');
                }
            } catch (e) {
                console.warn('Intro slides güncelleme hatası:', e);
            }
        }
    };

    const root = typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this);
    root.I18N = I18N;
    root.t = function (key, params) {
        return I18N.t(key, params);
    };

    I18N.init();
})();
