/* Zikirmatik declarative event delegation (Z-01c / CSP script-src 'self').
 * Zero eval(), zero new Function(), closed action registries only. */
(function () {
    'use strict';

    var STATIC_ACTIONS = {
        "s001": function (el, event) { document.getElementById('authOverlay').style.display='none'; driveStartConnect(); },
        "s002": function (el, event) { loginAsGuest() },
        "s003": function (el, event) { startAppWithFullscreen() },
        "s004": function (el, event) { closeIntro() },
        "s005": function (el, event) { introPrev() },
        "s006": function (el, event) { introNext() },
        "s007": function (el, event) { cancelPendingPurge() },
        "s008": function (el, event) { showToast(window.t('quran_memory_warning'), 7000) },
        "s009": function (el, event) { toggleTiltScroll() },
        "s010": function (el, event) { toggleTopVisibility() },
        "s011": function (el, event) { toggleTopMenu(event, el) },
        "s012": function (el, event) { goToHomeScreen() },
        "s013": function (el, event) { closeTopMenu(); showList() },
        "s014": function (el, event) { closeTopMenu(); openDepotTab() },
        "s015": function (el, event) { closeTopMenu(); openKazaModal() },
        "s016": function (el, event) { closeTopMenu(); openNamazTertipModal() },
        "s017": function (el, event) { openQibla() },
        "s018": function (el, event) { openGenelIstatistik() },
        "s019": function (el, event) { openAppearance() },
        "s020": function (el, event) { openSettings() },
        "s021": function (el, event) { closeTopMenu(); showIntroFromMenu() },
        "s022": function (el, event) { exportListBackup() },
        "s023": function (el, event) { closeTopMenu(); openFeedbackModal() },
        "s024": function (el, event) { checkDriveConnection(true) },
        "s025": function (el, event) { topMenuAccountAction() },
        "s026": function (el, event) { closeAll() },
        "s027": function (el, event) { showList() },
        "s028": function (el, event) { openDepotTab() },
        "s029": function (el, event) { prevDua() },
        "s030": function (el, event) { nextDua() },
        "s031": function (el, event) { showResetConfirmModal() },
        "s032": function (el, event) { toggleAutoFit() },
        "s033": function (el, event) { setDuaView('okunus') },
        "s034": function (el, event) { setDuaView('arapca') },
        "s035": function (el, event) { setDuaView('meal') },
        "s036": function (el, event) { setDuaView('kaynak') },
        "s037": function (el, event) { openCurrentDuaStats() },
        "s038": function (el, event) { setProgressMode('manual') },
        "s039": function (el, event) { setProgressMode('voice') },
        "s040": function (el, event) { setProgressMode('auto') },
        "s041": function (el, event) { modeLeadAction() },
        "s042": function (el, event) { toggleModePanel('dua') },
        "s043": function (el, event) { toggleDuaAudio() },
        "s044": function (el, event) { openAudioLabelAction() },
        "s045": function (el, event) { seekDuaAudio(event, el) },
        "s046": function (el, event) { toggleAudioAutoCount() },
        "s047": function (el, event) { openAudioRepeatSettings() },
        "s048": function (el, event) { openCurrentUserAudioModal('record') },
        "s049": function (el, event) { openCurrentUserAudioModal('file') },
        "s050": function (el, event) { expandAudioAddPrompt() },
        "s051": function (el, event) { toggleVoiceListening() },
        "s052": function (el, event) { openVoiceListenSettings() },
        "s053": function (el, event) { toggleReaderMode(event) },
        "s054": function (el, event) { scrollDuaDown(event) },
        "s055": function (el, event) { setCustomTarget(7) },
        "s056": function (el, event) { setCustomTarget(10) },
        "s057": function (el, event) { setCustomTarget(33) },
        "s058": function (el, event) { setCustomTarget(50) },
        "s059": function (el, event) { setCustomTarget(100) },
        "s060": function (el, event) { promptCustomTarget() },
        "s061": function (el, event) { increment(el) },
        "s062": function (el, event) { toggleModePanel('sade') },
        "s063": function (el, event) { openUserAudioModal('sade_sayac', 'record') },
        "s064": function (el, event) { openUserAudioModal('sade_sayac', 'file') },
        "s065": function (el, event) { openUserAudioModal('sade_sayac') },
        "s066": function (el, event) { handleUserAudioFileSelected(event) },
        "s067": function (el, event) { executeGoalChange('continue') },
        "s068": function (el, event) { executeGoalChange('reset') },
        "s069": function (el, event) { hideGoalChangeConfirm() },
        "s070": function (el, event) { executeReset() },
        "s071": function (el, event) { hideResetConfirm() },
        "s072": function (el, event) { executeClearStats() },
        "s073": function (el, event) { hideStatsConfirm() },
        "s074": function (el, event) { executeDeleteList() },
        "s075": function (el, event) { hideDeleteListConfirm() },
        "s076": function (el, event) { executeResetTemplate() },
        "s077": function (el, event) { hideResetTemplateConfirm() },
        "s078": function (el, event) { if(event.key==='Enter'){event.preventDefault();confirmCustomGoal();} },
        "s079": function (el, event) { confirmCustomGoal() },
        "s080": function (el, event) { hideCustomGoalModal() },
        "s081": function (el, event) { executeDeleteAccountAndData() },
        "s082": function (el, event) { hideAccountDeleteModal() },
        "s083": function (el, event) { closeAppearance() },
        "s084": function (el, event) { applyOpacityLive(el.value) },
        "s085": function (el, event) { saveOpacity(el.value) },
        "s086": function (el, event) { toggleBgCounterMode() },
        "s087": function (el, event) { updateBgCounterOpacity(el.value) },
        "s088": function (el, event) { toggleAutoFit() },
        "s089": function (el, event) { pickFontFamily(el) },
        "s090": function (el, event) { toggleBold() },
        "s091": function (el, event) { toggleItalic() },
        "s092": function (el, event) { liveViewUpdate() },
        "s093": function (el, event) { updateDuaEffect() },
        "s094": function (el, event) { pickArabicFont(el) },
        "s095": function (el, event) { pickPaletteColor('bg',el.value) },
        "s096": function (el, event) { pickPaletteColor('text',el.value) },
        "s097": function (el, event) { pickPaletteColor('accent',el.value) },
        "s098": function (el, event) { closeQibla() },
        "s099": function (el, event) { qiblaOpenMap() },
        "s100": function (el, event) { qiblaRetry() },
        "s101": function (el, event) { qiblaCityChanged(el.value) },
        "s102": function (el, event) { qiblaApplyManual() },
        "s103": function (el, event) { closeQiblaMap() },
        "s104": function (el, event) { qiblaBackToCompass() },
        "s105": function (el, event) { qiblaLocateMapButton(false) },
        "s106": function (el, event) { qiblaFocusMapPoint('kaaba') },
        "s107": function (el, event) { qiblaFocusMapPoint('user') },
        "s108": function (el, event) { qiblaFocusMapPoint('route') },
        "s109": function (el, event) { qiblaToggleMapType() },
        "s110": function (el, event) { closeSettings() },
        "s111": function (el, event) { changeLanguageSetting(el.value) },
        "statsDayTime": function (el) { setStatsDayStart(el.value) },
        "statsDayPreset": function (el) { setStatsDayStart(el.dataset.dayStart) },
        "s112": function (el, event) { toggleStopwatch() },
        "s113": function (el, event) { toggleKeepAwake() },
        "s114": function (el, event) { togglePurgeStopsAudio() },
        "s115": function (el, event) { toggleReminderKey('reminderSabah') },
        "s116": function (el, event) { reminderAlanDegisti('reminderSabah') },
        "s117": function (el, event) { toggleReminderKey('reminderAksam') },
        "s118": function (el, event) { reminderAlanDegisti('reminderAksam') },
        "s119": function (el, event) { updateTransitionSettings() },
        "s120": function (el, event) { updateFunEffect() },
        "s121": function (el, event) { updateInteractionSettings() },
        "s122": function (el, event) { updateInteractionSettings(event) },
        "s123": function (el, event) { updateInteractionSettings(event) },
        "s124": function (el, event) { openPrivacyPolicy() },
        "s125": function (el, event) { showAccountDeleteModal() },
        "s126": function (el, event) { closeStats() },
        "s127": function (el, event) { showStatsConfirm() },
        "s128": function (el, event) { setStatsViewMode('cards') },
        "s129": function (el, event) { setStatsViewMode('table') },
        "s130": function (el, event) { closeList() },
        "s131": function (el, event) { switchListTab('listelerim') },
        "s132": function (el, event) { switchListTab('depo') },
        "s133": function (el, event) { closeListEditor() },
        "s134": function (el, event) { toggleEditorAddChooser() },
        "s135": function (el, event) { editorAddFromDepot() },
        "s136": function (el, event) { editorAddWriteNew() },
        "s137": function (el, event) { editListTitle() },
        "s138": function (el, event) { openEditorListStats() },
        "s139": function (el, event) { deleteActiveEditList() },
        "s140": function (el, event) { resetActiveEditListToTemplate() },
        "s141": function (el, event) { setTimeout(() => el.scrollIntoView({behavior:'smooth', block:'center'}), 300) },
        "s142": function (el, event) { createListFromInput() },
        "s143": function (el, event) { toggleListViewMode() },
        "s144": function (el, event) { if(typeof _depotCollapsedDuringSearch!=='undefined')_depotCollapsedDuringSearch.clear(); renderDepotByCategory() },
        "s145": function (el, event) { if(typeof _depotCollapsedDuringSearch!=='undefined')_depotCollapsedDuringSearch.clear(); renderDepotByCategory() },
        "s146": function (el, event) { toggleDepotAddForm() },
        "s147": function (el, event) { driveStartConnect() },
        "s148": function (el, event) { dismissPrivateAddGuestNotice() },
        "s149": function (el, event) { toggleDepotAddAdvanced() },
        "s150": function (el, event) { el.value=el.value.replace(/[^0-9]/g,'') },
        "s151": function (el, event) { onPrivCategoryChange() },
        "s152": function (el, event) { togglePrivAudioRecord() },
        "s153": function (el, event) { triggerPrivAudioFilePick() },
        "s154": function (el, event) { handlePrivAudioFileSelected(event) },
        "s155": function (el, event) { togglePrivAudioPreview() },
        "s156": function (el, event) { clearPrivAudioDraft() },
        "s157": function (el, event) { savePrivatePrayer() },
        "s158": function (el, event) { if(window._editingPrivId) { submitSinglePrivatePrayer(window._editingPrivId); } },
        "s159": function (el, event) { if(window._editingPrivId) { deletePrivatePrayer(window._editingPrivId); } },
        "s160": function (el, event) { updateDepotTargetUI() },
        "s161": function (el, event) { clearDepotSelection() },
        "s162": function (el, event) { selectAllDepotPrayers() },
        "s163": function (el, event) { addSelectedDepotPrayers() },
        "s164": function (el, event) { closeBackupModal() },
        "s165": function (el, event) { closePrayerPickerModal() },
        "s166": function (el, event) { renderPrayerPickerRows() },
        "s167": function (el, event) { renderPrayerPickerRows() },
        "s168": function (el, event) { closeDeleteDuaConfirm() },
        "s169": function (el, event) { confirmDeleteDua() },
        "s170": function (el, event) { closeGenelIstatistik() },
        "s171": function (el, event) { hedefHazirSec(7) },
        "s172": function (el, event) { hedefHazirSec(10) },
        "s173": function (el, event) { hedefHazirSec(33) },
        "s174": function (el, event) { hedefHazirSec(50) },
        "s175": function (el, event) { hedefHazirSec(100) },
        "s176": function (el, event) { if(event.key==='Enter'){event.preventDefault();saveGoalInput();} },
        "s177": function (el, event) { closeGoalInput() },
        "s178": function (el, event) { saveGoalInput() },
        "s179": function (el, event) { if(event.key==='Enter'){event.preventDefault();saveTextPrompt();} },
        "s180": function (el, event) { closeTextPrompt() },
        "s181": function (el, event) { saveTextPrompt() },
        "s182": function (el, event) { closeEditModal() },
        "s183": function (el, event) { saveEditModal() },
        "s184": function (el, event) { closeStartupListModal() },
        "s185": function (el, event) { continueFromLastSession() },
        "s186": function (el, event) { restartFromBeginning() },
        "s187": function (el, event) { declineResumeWithConfirm() },
        "s188": function (el, event) { closeListPreview() },
        "s189": function (el, event) { closeFeedbackModal() },
        "s190": function (el, event) { document.getElementById('feedbackImageInput').click(); },
        "s191": function (el, event) { feedbackResimKaldir() },
        "s192": function (el, event) { feedbackResimSecildi(el) },
        "s193": function (el, event) { submitFeedbackEmail() },
        "s194": function (el, event) { closeKazaModal() },
        "s195": function (el, event) { kazaUpdatePreview() },
        "s196": function (el, event) { kazaUpdatePreview() },
        "s197": function (el, event) { kazaSetGender('erkek') },
        "s198": function (el, event) { kazaSetGender('kadin') },
        "s199": function (el, event) { kazaApplyCalculation() },
        "s200": function (el, event) { kazaCompleteDay() },
        "s201": function (el, event) { kazaRecalculate() },
        "s202": function (el, event) { kazaResetConfirm() },
        "s203": function (el, event) { if(event.target===el)closeNamazTertipModal() },
        "s204": function (el, event) { closeNamazTertipModal() },
        "s205": function (el, event) { tertipSelectPreset('last10') },
        "s206": function (el, event) { tertipSelectPreset('all') },
        "s207": function (el, event) { tertipSelectPreset('clear') },
        "s208": function (el, event) { tertipConfirmKnown() },
        "s209": function (el, event) { tertipOpenSetup() },
        "s210": function (el, event) { tertipSetViewTab('steps') },
        "s211": function (el, event) { tertipSetViewTab('matrix') },
        "s212": function (el, event) { openTermsModal() },
        "s213": function (el, event) { closeTermsModal() },
        "s214": function (el, event) { if(event.target===el)closeTermsModal() },
        "s215": function (el, event) { closeTopMenu(); openTermsModal() }
    };

    var DYNAMIC_ACTIONS = {
        setVoiceListenMode: function (el) { if (typeof setVoiceListenMode === 'function') setVoiceListenMode(el.dataset.arg0); },
        openVoiceListenSettings: function () { if (typeof openVoiceListenSettings === 'function') openVoiceListenSettings(); },
        toggleModeAutoCount: function () { if (typeof toggleModeAutoCount === 'function') toggleModeAutoCount(); },
        openAudioLabelAction: function () { if (typeof openAudioLabelAction === 'function') openAudioLabelAction(); },
        setAudioRepeatPauseMs: function (el) { if (typeof setAudioRepeatPauseMs === 'function') setAudioRepeatPauseMs(Number(el.dataset.arg0)); },
        setAudioPlaybackRate: function (el) { if (typeof setAudioPlaybackRate === 'function') setAudioPlaybackRate(Number(el.dataset.arg0)); },
        modeCloseSetVoiceMode: function (el) {
            var ov = document.getElementById('modeSegSettingsOverlay');
            if (ov) ov.remove();
            if (typeof setVoiceListenMode === 'function') setVoiceListenMode(el.dataset.arg0);
        },
        modeCloseOpenVoiceSettings: function () {
            var ov = document.getElementById('modeSegSettingsOverlay');
            if (ov) ov.remove();
            if (typeof openVoiceListenSettings === 'function') openVoiceListenSettings();
        },
        modeSetAudioPause: function (el) {
            if (typeof setAudioRepeatPauseMs === 'function') setAudioRepeatPauseMs(Number(el.dataset.arg0));
            if (typeof openModeSegSettings === 'function') openModeSegSettings('auto');
        },
        modeSetAudioRate: function (el) {
            if (typeof setAudioPlaybackRate === 'function') setAudioPlaybackRate(Number(el.dataset.arg0));
            if (typeof openModeSegSettings === 'function') openModeSegSettings('auto');
        },
        modeCloseOpenAudioLabel: function () {
            var ov = document.getElementById('modeSegSettingsOverlay');
            if (ov) ov.remove();
            if (typeof openAudioLabelAction === 'function') openAudioLabelAction();
        },
        setProgressMode: function (el) { if (typeof setProgressMode === 'function') setProgressMode(el.dataset.arg0); },
        toggleAudioAutoAndRefresh: function () {
            if (typeof toggleAudioAutoCount === 'function') toggleAudioAutoCount();
            if (typeof openAudioRepeatSettings === 'function') openAudioRepeatSettings();
        },
        removeById: function (el) {
            var t = el.dataset.arg0 ? document.getElementById(el.dataset.arg0) : null;
            if (t) t.remove();
        },
        clickById: function (el) {
            var t = el.dataset.arg0 ? document.getElementById(el.dataset.arg0) : null;
            if (t) t.click();
        },
        closeUserAudioAndDriveConnect: function () {
            if (typeof closeUserAudioModal === 'function') closeUserAudioModal();
            if (typeof driveStartConnect === 'function') driveStartConnect();
        },
        toggleUserAudioRecord: function () { if (typeof toggleUserAudioRecord === 'function') toggleUserAudioRecord(); },
        triggerUserAudioFilePick: function () { if (typeof triggerUserAudioFilePick === 'function') triggerUserAudioFilePick(); },
        toggleUserAudioPreview: function () { if (typeof toggleUserAudioPreview === 'function') toggleUserAudioPreview(); },
        confirmSaveUserAudio: function () { if (typeof confirmSaveUserAudio === 'function') confirmSaveUserAudio(); },
        confirmDeleteUserAudio: function () { if (typeof confirmDeleteUserAudio === 'function') confirmDeleteUserAudio(); },
        closeUserAudioModal: function () { if (typeof closeUserAudioModal === 'function') closeUserAudioModal(); },
        setVoiceLang: function (el) { if (typeof setVoiceLang === 'function') setVoiceLang(el.dataset.arg0); },
        setVoiceCustomPhrase: function (el) { if (typeof setVoiceCustomPhrase === 'function') setVoiceCustomPhrase(el.value); },
        setVoiceSensitivity: function (el) { if (typeof setVoiceSensitivity === 'function') setVoiceSensitivity(el.dataset.arg0); },
        setVoiceCooldownMs: function (el) { if (typeof setVoiceCooldownMs === 'function') setVoiceCooldownMs(Number(el.dataset.arg0)); },
        toggleVoiceTransitionChime: function () { if (typeof toggleVoiceTransitionChime === 'function') toggleVoiceTransitionChime(); },
        toggleVoiceAnnounceNext: function () { if (typeof toggleVoiceAnnounceNext === 'function') toggleVoiceAnnounceNext(); },
        setAudioKari: function (el) { if (typeof setAudioKari === 'function') setAudioKari(el.dataset.arg0); },
        openPersonalListForReadingFromCard: function (el) {
            var card = el.closest('[data-list-id]');
            if (card && typeof openPersonalListForReading === 'function') openPersonalListForReading(card.dataset.listId);
        },
        openListEditorFromCard: function (el) {
            var card = el.closest('[data-list-id]');
            if (card && typeof openListEditor === 'function') openListEditor(card.dataset.listId);
        },
        toggleTemplatesSection: function () { if (typeof toggleTemplatesSection === 'function') toggleTemplatesSection(); },
        previewSharedList: function (el) { if (typeof previewSharedList === 'function') previewSharedList(el.dataset.arg0); },
        copyCloudListDirect: function (el) { if (typeof copyCloudListDirect === 'function') copyCloudListDirect(el.dataset.arg0); },
        pickStartupList: function (el) { if (typeof pickStartupList === 'function') pickStartupList(el.dataset.arg0); },
        applyAppearanceStyle: function (el) { if (typeof applyAppearanceStyle === 'function') applyAppearanceStyle(el.dataset.arg0); },
        pickPaletteColor: function (el) { if (typeof pickPaletteColor === 'function') pickPaletteColor(el.dataset.arg0, el.dataset.arg1); },
        ayettenCal: function (el) { if (typeof ayettenCal === 'function') ayettenCal(Number(el.dataset.arg0)); },
        undoResetAction: function () { if (typeof undoResetAction === 'function') undoResetAction(); },
        addPrayerFromPicker: function (el) { if (typeof addPrayerFromPicker === 'function') addPrayerFromPicker(el.dataset.arg0); },
        tertipToggleKnown: function (el) { if (typeof tertipToggleKnown === 'function') tertipToggleKnown(Number(el.dataset.arg0)); },
        tertipSelectVakit: function (el) { if (typeof tertipSelectVakit === 'function') tertipSelectVakit(el.dataset.arg0); },
        tertipSelectPart: function (el) { if (typeof tertipSelectPart === 'function') tertipSelectPart(el.dataset.arg0); },
        tertipApplyRecommended: function () { if (typeof tertipApplyRecommended === 'function') tertipApplyRecommended(); },
        tertipSelectRakat: function (el) { if (typeof tertipSelectRakat === 'function') tertipSelectRakat(Number(el.dataset.arg0), Number(el.dataset.arg1)); },
        tertipToggleRestartRakat3: function () { if (typeof tertipToggleRestartRakat3 === 'function') tertipToggleRestartRakat3(); },
        tertipContinueTo34: function () { if (typeof tertipContinueTo34 === 'function') tertipContinueTo34(); },
        tertipResetSelection: function () { if (typeof tertipResetSelection === 'function') tertipResetSelection(); },
        deleteDuaAt: function (el) { if (typeof deleteDuaAt === 'function') deleteDuaAt(Number(el.dataset.arg0)); },
        openPrayerPickerModal: function () { if (typeof openPrayerPickerModal === 'function') openPrayerPickerModal(); },
        previewLibraryPrayer: function (el) { if (typeof previewLibraryPrayer === 'function') previewLibraryPrayer(el.dataset.prayerId); },
        editPrivatePrayer: function (el) { if (typeof editPrivatePrayer === 'function') editPrivatePrayer(el.dataset.arg0); },
        submitSinglePrivatePrayer: function (el) { if (typeof submitSinglePrivatePrayer === 'function') submitSinglePrivatePrayer(el.dataset.arg0); },
        toggleDepotSelection: function (el) { if (typeof toggleDepotSelection === 'function') toggleDepotSelection(el.dataset.arg0); },
        updateDepotSelectedGoal: function (el) {
            el.value = el.value.replace(/[^0-9]/g, '');
            if (typeof updateDepotSelectedGoal === 'function') updateDepotSelectedGoal(el.dataset.arg0, el.value);
        },
        toggleDepotCategory: function (el) { if (typeof toggleDepotCategory === 'function') toggleDepotCategory(el.dataset.cat); },
        editorChangeGoal: function (el) { if (typeof editorChangeGoal === 'function') editorChangeGoal(el.dataset.arg0, Number(el.dataset.arg1)); },
        editorRemoveDua: function (el) { if (typeof editorRemoveDua === 'function') editorRemoveDua(el.dataset.arg0, Number(el.dataset.arg1)); },
        removeOverlay3: function (el) {
            var p = el.parentElement && el.parentElement.parentElement && el.parentElement.parentElement.parentElement;
            if (p) p.remove();
        },
        removeOverlay3AndSubmitPrivate: function (el) {
            var p = el.parentElement && el.parentElement.parentElement && el.parentElement.parentElement.parentElement;
            if (p) p.remove();
            if (typeof executeSubmitSinglePrivatePrayer === 'function') executeSubmitSinglePrivatePrayer(el.dataset.arg0);
        },
        removeOverlay3AndDeletePrivate: function (el) {
            var p = el.parentElement && el.parentElement.parentElement && el.parentElement.parentElement.parentElement;
            if (p) p.remove();
            if (typeof executeDeletePrivatePrayer === 'function') executeDeletePrivatePrayer(el.dataset.arg0);
        },
        verifyDriveArchive: function () { verifyDriveArchive(); },
        driveBackupNow: function () { if (typeof driveBackupNow === 'function') driveBackupNow(); },
        driveManageBackups: function () { if (typeof driveManageBackups === 'function') driveManageBackups(); },
        importListBackup: function () { if (typeof importListBackup === 'function') importListBackup(); },
        shareBackupFile: function () { if (typeof shareBackupFile === 'function') shareBackupFile(); },
        kazaAdjust: function (el) { if (typeof kazaAdjust === 'function') kazaAdjust(el.dataset.arg0, Number(el.dataset.arg1)); },
        kazaEditDebt: function (el) { if (typeof kazaEditDebt === 'function') kazaEditDebt(el.dataset.arg0); },
        loadAutoBackupDirectly: function () { if (typeof loadAutoBackupDirectly === 'function') loadAutoBackupDirectly(); },
        applyListBackup: function () { if (typeof applyListBackup === 'function') applyListBackup(); },
        removeAuthOverlay: function (el) {
            var ov = typeof el.closest === 'function' ? el.closest('.auth-overlay') : null;
            if (ov) ov.remove();
        }
    };

    function dispatch(evType, e) {
        var attr = 'data-on-' + evType;
        var target = e && e.target;
        if (!target || typeof target.closest !== 'function') return;
        var el = target.closest('[' + attr + ']');
        if (!el) return;
        if (evType === 'click') {
            var stopEl = target.closest('[data-stop="1"]');
            if (stopEl && stopEl !== el && typeof el.contains === 'function' && el.contains(stopEl)) {
                return;
            }
        }
        var key = el.getAttribute(attr);
        if (!key) return;
        var fn = Object.prototype.hasOwnProperty.call(STATIC_ACTIONS, key)
            ? STATIC_ACTIONS[key]
            : (Object.prototype.hasOwnProperty.call(DYNAMIC_ACTIONS, key) ? DYNAMIC_ACTIONS[key] : null);
        if (typeof fn === 'function') {
            fn(el, e);
        }
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('click', function (e) { dispatch('click', e); });
        document.addEventListener('change', function (e) { dispatch('change', e); });
        document.addEventListener('input', function (e) { dispatch('input', e); });
        document.addEventListener('keydown', function (e) { dispatch('keydown', e); });
        document.addEventListener('focusin', function (e) { dispatch('focus', e); });
    }

    if (typeof window !== 'undefined') {
        window.AppEvents = {
            dispatch: dispatch,
            hasAction: function (key) {
                return Object.prototype.hasOwnProperty.call(STATIC_ACTIONS, key) ||
                    Object.prototype.hasOwnProperty.call(DYNAMIC_ACTIONS, key);
            },
            STATIC_ACTIONS: STATIC_ACTIONS,
            DYNAMIC_ACTIONS: DYNAMIC_ACTIONS
        };
    }
})();
