        // ─── METİN GİRİŞ MODALI (native prompt yerine uygulama içi) ─────────────
        let _textPromptCb = null;
        function openTextPrompt(title, message, currentValue, onSave) {
            const m = document.getElementById('textInputModal');
            if (!m) return onSave && onSave(null);
            const t = document.getElementById('textInputTitle');
            if (t) t.textContent = title || '';
            const msg = document.getElementById('textInputMsg');
            if (msg) msg.textContent = message || '';
            const inp = document.getElementById('textInputValue');
            inp.value = currentValue || '';
            _textPromptCb = onSave;
            m.style.display = 'flex';
            setTimeout(() => { inp.focus(); inp.select(); }, 80);
        }
        function closeTextPrompt() {
            const cb = _textPromptCb;
            _textPromptCb = null;
            const m = document.getElementById('textInputModal');
            if (m) m.style.display = 'none';
            if (cb) cb(null); // iptal → null (bekleyen Promise'lar da çözülür)
        }
        function saveTextPrompt() {
            const inp = document.getElementById('textInputValue');
            const val = String(inp ? inp.value : '').trim();
            const cb = _textPromptCb;
            _textPromptCb = null;
            const m = document.getElementById('textInputModal');
            if (m) m.style.display = 'none';
            if (cb) cb(val || null);
        }
        function openTextPromptAsync(title, message, currentValue) {
            return new Promise(resolve => openTextPrompt(title, message, currentValue, resolve));
        }

        // ─── HEDEF GİRİŞ MODALI (yalnızca rakam) ───────────────────────────────
        let _goalCb = null;
        function openGoalInput(title, message, currentValue, onSave) {
            const m = document.getElementById('goalInputModal');
            if (!m) return onSave && onSave(null);
            const t = document.getElementById('goalInputTitle');
            if (t) t.textContent = title || 'Hedef Sayısı';
            const msg = document.getElementById('goalInputMsg');
            if (msg) msg.textContent = message || '';
            const inp = document.getElementById('goalInputValue');
            inp.value = (currentValue && currentValue > 0) ? String(currentValue) : '';
            _goalCb = onSave;
            m.style.display = 'flex';
            setTimeout(() => { inp.focus(); inp.select(); }, 80);
        }
        function closeGoalInput() {
            const cb = _goalCb;
            _goalCb = null;
            const m = document.getElementById('goalInputModal');
            if (m) m.style.display = 'none';
            if (cb) cb(null); // iptal → null (bekleyen Promise'lar da çözülür)
        }
        function saveGoalInput() {
            const inp = document.getElementById('goalInputValue');
            const v = parseInt(String(inp ? inp.value : '').replace(/\D/g, ''), 10);
            const cb = _goalCb;
            _goalCb = null;
            const m = document.getElementById('goalInputModal');
            if (m) m.style.display = 'none';
            if (cb) cb((!Number.isNaN(v) && v > 0) ? Math.min(v, MAX_GOAL) : null);
        }
        function askGoalInput(title, message, currentValue) {
            return new Promise(resolve => openGoalInput(title, message, currentValue, resolve));
        }

        // Hedef penceresindeki hazır hedef butonları (7/10/33/50/100): tek dokunuşla seç ve onayla
        function hedefHazirSec(n) {
            const inp = document.getElementById('goalInputValue');
            if (inp) inp.value = String(n);
            saveGoalInput();
        }

        
        function normalizeListIdentityName(name) {
            if (!name) return '';
            return String(name)
                .toLowerCase()
                .replace(/’/g, "'")
                .replace(/[\-_'\s]/g, '')
                .replace(/ü/g, 'u')
                .replace(/ı/g, 'i')
                .replace(/ö/g, 'o')
                .replace(/ç/g, 'c')
                .replace(/ş/g, 's')
                .replace(/ğ/g, 'g')
                .trim();
        }
        window.normalizeListIdentityName = normalizeListIdentityName;

        function getLocalizedListName(listOrName) {
            if (!listOrName) return '';
            const _t = (k, fallback) => (typeof window !== 'undefined' && window.t) ? window.t(k) : (fallback || k);
            let id = '';
            let rawName = '';
            let resolvedTemplateId = '';
            let isGenericName = false;
            if (typeof listOrName === 'object') {
                id = String(listOrName.id || listOrName.list_id || '').trim();
                rawName = String(listOrName.name || listOrName.list_name || '').trim();
                // Phone records carry IDs only. Resolve display names from live
                // cloud metadata without writing those names back to storage.
                isGenericName = !rawName || /^(?:Liste \d+|Yedek Liste|Şablon Liste|Bulut Liste)$/.test(rawName);
                if (isGenericName) {
                    const key = value => String(value || '').replace(/^(?:(?:list_template_|cloud_))+/, '');
                    const identities = new Set([
                        listOrName.templateSourceId, listOrName.copiedFromSharedListId, id
                    ].filter(Boolean).map(key));
                    if (typeof templateListGroupKey === 'function') {
                        const groupKey = templateListGroupKey(listOrName);
                        if (typeof groupKey === 'string' && groupKey.startsWith('template:')) {
                            try {
                                const canonicalId = JSON.parse(groupKey.slice(9))[0];
                                if (canonicalId) {
                                    identities.add(key(canonicalId));
                                    resolvedTemplateId = key(canonicalId);
                                }
                            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                        }
                    }
                    const sources = [
                        ...(Array.isArray(window._serverSharedLists) ? window._serverSharedLists : []),
                        ...(window._kuranVeri?.lists || []),
                        ...(typeof KURAN_TEMPLATE_HEADERS !== 'undefined' ? KURAN_TEMPLATE_HEADERS : []),
                        ...(typeof sharedLists !== 'undefined' && Array.isArray(sharedLists) ? sharedLists : [])
                    ];
                    const template = sources.find(source => source &&
                        identities.has(key(source.id || source.list_id)) &&
                        String(source.name || source.list_name || '').trim());
                    if (template) rawName = String(template.name || template.list_name).trim();
                }
            } else {
                rawName = String(listOrName).trim();
            }

            const idLower = (typeof listOrName === 'object'
                ? String(listOrName.templateSourceId || listOrName.copiedFromSharedListId || resolvedTemplateId || id).replace(/^(?:(?:list_template_|cloud_))+/, '')
                : id).toLowerCase();
            const nameLower = rawName.toLowerCase()
                .replace(/’/g, "'")
                .replace(/[\-_]/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();

            const isKnownDefaultName = (
                isGenericName ||
                !nameLower ||
                nameLower === 'sabah' || nameLower === 'sabah duaları' || nameLower === 'sabah dualari' || nameLower === 'morning' || nameLower === 'morning prayers' ||
                nameLower === 'akşam' || nameLower === 'aksam' || nameLower === 'akşam duaları' || nameLower === 'aksam dualari' || nameLower === 'evening' || nameLower === 'evening prayers' ||
                (typeof isimListesiAdiMi === 'function' && isimListesiAdiMi(nameLower)) ||
                nameLower === 'namaz sure ve duaları' || nameLower === 'namaz sure ve dualari' || nameLower === 'prayer surahs & supplications' || nameLower === 'prayer surahs & duas' ||
                nameLower === "kur'an-ı kerim hatmi" || nameLower === "kur'an ı kerim hatmi" || nameLower === "kuran-i kerim hatmi" || nameLower === "kuran i kerim hatmi" || nameLower === "kuran hatmi" || nameLower === "kur'an hatmi" || nameLower === "holy quran (complete hatim)" || nameLower === "quran khatm"
            );

            if (isKnownDefaultName) {
                if (idLower === 'namaz_sureleri' || idLower === 'cloud_namaz_sureleri') return _t('sys_list_namaz', 'Namaz Sure ve Duaları');
                if (idLower === 'kuran_hatmi' || idLower === 'cloud_kuran_hatmi') return _t('sys_list_kuran', "Kur'an-ı Kerim Hatmi");
                if (idLower === 'list_84c3f871' || idLower === 'cloud_list_84c3f871') return (typeof isimListesiAdi === 'function' && isimListesiAdi()) || _t('sys_list_99_isim');
                if (idLower === 'list_1cec4488' || idLower === 'cloud_list_1cec4488') return _t('sys_list_sabah', 'Sabah');
                if (idLower === 'default' || idLower === 'cloud_default') return _t('sys_list_aksam', 'Akşam');
            }
            if (idLower === 'list_sayac') return _t('sys_list_sayac', 'Sade Sayaç');

            if (typeof isimListesiAdiMi === 'function' && isimListesiAdiMi(nameLower)) {
                return (typeof isimListesiAdi === 'function' && isimListesiAdi()) || _t('sys_list_99_isim');
            }
            if (nameLower === 'namaz sure ve duaları' || nameLower === 'namaz sure ve dualari' || nameLower === 'prayer surahs & supplications' || nameLower === 'prayer surahs & duas') {
                return _t('sys_list_namaz', 'Namaz Sure ve Duaları');
            }
            if (nameLower === "kur'an-ı kerim hatmi" || nameLower === "kur'an ı kerim hatmi" || nameLower === "kuran-i kerim hatmi" || nameLower === "kuran i kerim hatmi" || nameLower === "kuran hatmi" || nameLower === "kur'an hatmi" || nameLower === "holy quran (complete hatim)" || nameLower === "quran khatm") {
                return _t('sys_list_kuran', "Kur'an-ı Kerim Hatmi");
            }
            if (nameLower === 'sabah' || nameLower === 'sabah duaları' || nameLower === 'sabah dualari' || nameLower === 'morning' || nameLower === 'morning prayers') {
                return _t('sys_list_sabah', 'Sabah');
            }
            if (nameLower === 'akşam' || nameLower === 'aksam' || nameLower === 'akşam duaları' || nameLower === 'aksam dualari' || nameLower === 'evening' || nameLower === 'evening prayers') {
                return _t('sys_list_aksam', 'Akşam');
            }
            if (nameLower === 'sade sayaç' || nameLower === 'sade sayac' || nameLower === 'simple counter') {
                return _t('sys_list_sayac', 'Sade Sayaç');
            }
            if (nameLower === 'genel liste' || nameLower === 'tüm dualar (genel liste)' || nameLower === 'general list') {
                return _t('list_default_name', 'Genel Liste');
            }

            return rawName || id;
        }
        window.getLocalizedListName = getLocalizedListName;

        // ─── GENEL İSTATİSTİK (liste bazlı: kaç kez tamamlandı, ne kadar vakit) ───
        // Dates are civil days. UTC indices avoid shifts when daylight saving changes.
        function statsTimeline(rows, seconds, today) {
            const DAY = 86400000;
            const toDay = date => /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date + 'T00:00:00Z') / DAY : NaN;
            const end = toDay(today);
            const days = new Map();
            function add(day, field, value) {
                const n = Number(value);
                if (!Number.isFinite(day) || day > end || !Number.isFinite(n) || n <= 0) return;
                if (!days.has(day)) days.set(day, {count:0, seconds:0, completed:0, times:0});
                days.get(day)[field] += n;
            }
            const lists = rows.map(row => {
                const counts = new Map();
                const {stats = {}, itemStats = {}} = row.lst;
                for (const date of new Set([...Object.keys(stats), ...Object.keys(itemStats)])) {
                    const day = toDay(date);
                    // A list total and its breakdown describe the same taps.
                    const count = Number(stats[date]) || Object.values(itemStats[date] || {}).reduce((n,v)=>n+(Number(v)||0),0);
                    if (count > 0 && Number.isFinite(count) && day <= end) {
                        counts.set(day,count);
                        add(day,'count',count);
                    }
                }
                for (const [date,n] of Object.entries(row.tams || {})) add(toDay(date),'completed',n);
                for (const [date,n] of Object.entries(row.vakitler || {})) add(toDay(date),'times',n);
                return {list:row.lst, counts};
            });
            for (const [date,n] of Object.entries(seconds || {})) add(toDay(date),'seconds',n);
            let first = end;
            for (const [day,v] of days) {
                first = Math.min(first,day);
                if (!v.seconds) v.seconds = v.times;
            }
            function sum(start, finish) {
                const result = {count:0,seconds:0,completed:0,active:0,peak:0};
                for (const [day,v] of days) {
                    if (day < start || day > finish) continue;
                    result.count += v.count;
                    result.seconds += v.seconds;
                    result.completed += v.completed;
                    result.peak = Math.max(result.peak,v.count);
                    if (v.count || v.seconds || v.completed) result.active++;
                }
                return result;
            }
            return {end, first, days, lists, sum, date:day=>new Date(day*DAY), index:(y,m,d)=>Date.UTC(y,m,d)/DAY};
        }

        function mountDurationChart(box, rows = [], prayer = null) {
            const history = statsTimeline(rows,prayer ? {} : state.timeStats,localTodayStr());
            const {end, first, days, lists, sum, date, index} = history;
            const lang = window.I18N?.currentLang || 'tr';
            const words = window.t('chart_labels').split('|');
            const [,,,week,month,year,all,goal,active,rank,distribution,periodLabel,other,more,empty,goalHelp,notSaved] = words;
            const countLabel = window.t('stats_th_dhikr'), timeLabel = window.t('stats_time_all');
            const num = n => Math.round(n).toLocaleString(lang);
            const stamp = (day,options={day:'numeric',month:'short'}) => date(day).toLocaleDateString(lang,{...options,timeZone:'UTC'});
            const safe = v=>escapeHtml(String(v));
            const read = key=>{try{return localStorage.getItem(key);}catch(_){return null;}};
            const write = (key,value)=>{try{localStorage.setItem(key,String(value));}catch(_){showToast(notSaved);}};
            const modes = ['ring','curve','calendar'];
            const viewKey = prayer ? 'zikir_item_chart_view' : 'zikir_chart_view';
            const saved = read(viewKey);
            let view = modes.includes(saved) ? saved : 'ring';
            let target = Number(read('zikir_chart_daily_goal')) || 0;
            let period = 7, selected = end, measure = 'count';
            const panel = document.createElement('section');
            panel.className='history-panel';
            const modal = box.closest(prayer ? '#statsSheet' : '#genelIstatistikModal');
            const original = document.createElement('details');
            original.className='history-previous';
            const summary = document.createElement('summary');
            summary.textContent=more;
            original.append(summary,...Array.from(box.childNodes));
            if (prayer) box.replaceChildren(panel);
            else box.replaceChildren(panel,original);
            const icons = {
                ring:'M20 12a8 8 0 1 1-8-8M16 4l4 0 0 4M12 12l8-8M15 12a3 3 0 1 1-3-3',
                curve:'M3 4v16h18M6 15l5-6 4 3 6-8',
                calendar:'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',
                clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
                check:'M21 10v2a9 9 0 1 1-5-8M9 11l3 3 9-10',
                pulse:'M2 12h5l3-8 4 16 3-8h5',
                edit:'M4 16l12-12 4 4-12 12H4ZM14 6l4 4'
            };
            const icon = k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
            const button = (act,value,title,pressed)=>'<button type="button" data-'+act+'="'+value+'"'+(pressed===undefined?'':' aria-pressed="'+pressed+'"')+'>'+title+'</button>';
            const heading = (title,extra='')=>'<div class="hs-heading"><strong>'+safe(title)+'</strong>'+extra+'</div>';
            const cell = (symbol,title,value)=>'<div class="hs-cell">'+icon(symbol)+'<div><small>'+safe(title)+'</small><b>'+safe(value)+'</b></div></div>';
            const format = n=>measure==='count'?num(n)+' '+countLabel:formatTime(n);
            const range = (a,b)=>a===b?stamp(a):stamp(a)+' – '+stamp(b);
            const dateRange = (a,b)=>a===b?stamp(a,{dateStyle:'long'}):stamp(a,{dateStyle:'medium'})+' – '+stamp(b,{dateStyle:'medium'});
            const startDay = ()=>period===0?first:end-period+1;

            function drawPlot(start) {
                const size = end-start+1;
                const span = size<=7?1:size<=30?5:Math.ceil(size/12);
                const points = [];
                for(let a=start;a<=end;a+=span){
                    const b=Math.min(end,a+span-1);
                    points.push({a,b,value:sum(a,b)[measure],label:size<=7?stamp(a,{weekday:'short'}):size<=30?stamp(a,{day:'numeric'}):size<=365?stamp(a,{month:'short'}):stamp(a,{month:'numeric',year:'2-digit'})});
                }
                const max = Math.max(1,...points.map(p=>p.value));
                const width = 310/points.length;
                for (const [i,p] of points.entries()) {
                    p.x=(i+.5)*width;
                    p.y=100-92*p.value/max;
                }
                let paths='';
                if(view==='curve' && points.length>1) {
                    let line='M'+points[0].x+' '+points[0].y;
                    points.slice(1).forEach((p,i)=>{
                        const prev=points[i], mid=(p.x+prev.x)/2;
                        line+=' C'+mid+' '+prev.y+' '+mid+' '+p.y+' '+p.x+' '+p.y;
                    });
                    paths='<defs><linearGradient id="hsFade" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs><path fill="url(#hsFade)" d="'+line+' V100 H'+points[0].x+'Z"/><path stroke="currentColor" stroke-width="3" fill="none" d="'+line+'"/>';
                }
                const current=points.find(p=>p.a<=selected && p.b>=selected) || points[points.length-1];
                const bw=Math.min(27,width*.56);
                const lineMode=view==='curve' && points.length>1;
                for(const p of points){
                    paths+=lineMode?'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+(current===p?5:3.5)+'" stroke="currentColor" stroke-width="2.3" fill="'+(p===current?'currentColor':'var(--hs-card)')+'"/>':
                        '<rect x="'+(p.x-bw/2)+'" y="'+p.y+'" width="'+bw+'" height="'+(100-p.y)+'" rx="4" opacity="'+(p===current?1:.6)+'" fill="currentColor"/>';
                }
                const labels=points.map((p,i)=>button('point',p.b,'<span>'+safe(points.length>7&&i%2?'':p.label)+'</span><i>'+safe(range(p.a,p.b)+' '+format(p.value))+'</i>',p===current)).join('');
                return '<div class="hs-card">'+heading(periodLabel,prayer?'':button('measure','swap',safe(measure==='count'?countLabel:timeLabel)+' ⇄'))+
                    '<div class="hs-plot" dir="ltr"><svg viewBox="0 0 310 105" preserveAspectRatio="none" aria-hidden="true">'+paths+'</svg><div class="bars">'+labels+'</div></div>'+
                    '<div class="hs-bottom" aria-live="polite">'+safe(range(current.a,current.b))+'<b>'+safe(format(current.value))+'</b></div></div>';
            }

            function drawCalendar(start) {
                const y=date(selected).getUTCFullYear(), m=date(selected).getUTCMonth();
                const a=index(y,m,1), b=index(y,m+1,1)-1;
                const back=a>start?button('point',a-1,'‹'):'<span></span>';
                const next=b<end?button('point',b+1,'›'):'<span></span>';
                let grid='';
                for(let i=4;i<11;i++) grid+='<small>'+safe(stamp(i,{weekday:'short'}))+'</small>';
                grid+='<span></span>'.repeat((date(a).getUTCDay()+6)%7);
                const max=Math.max(1,sum(Math.max(a,start),Math.min(b,end)).peak);
                for(let d=a;d<=b;d++){
                    const day=num(d-a+1), n=days.get(d)?.count||0;
                    grid+=d<start||d>end?'<span>'+day+'</span>':button('point',d,'<span style="--heat:'+(n ? .14+.53*n/max:0)+'">'+day+'</span><i>'+safe(stamp(d)+' · '+num(n))+'</i>',d===selected);
                }
                return '<div class="hs-card"><div class="hs-nav" dir="ltr">'+back+'<strong>'+safe(stamp(selected,{month:'long',year:'numeric'}))+'</strong>'+next+'</div><div class="hs-grid" dir="ltr">'+grid+'</div><div class="hs-bottom" aria-live="polite">'+safe(stamp(selected))+'<b>'+safe(num(days.get(selected)?.count||0)+' '+countLabel+(prayer?'':' · '+formatTime(days.get(selected)?.seconds||0)))+'</b></div></div>';
            }

            function breakdown(start,total) {
                if(!total) return '<div class="hs-card">'+safe(empty)+'</div>';
                const colors=['var(--hs-accent)','#529bef','#c383e5','#e99552'];
                const top=lists.map(({list,counts})=>{
                    let n=0;
                    for(const [day,value] of counts) if(day>=start) n+=value;
                    return {list,n};
                }).filter(r=>r.n).sort((a,b)=>b.n-a.n);
                if(top.length>3) top.push({n:top.splice(3).reduce((s,r)=>s+r.n,0)});
                let offset=0;
                const stops=[];
                const legend=top.map(({list,n},i)=>{
                    const share=100*n/total;
                    stops.push(colors[i]+' '+offset+'% '+(offset+share)+'%');
                    offset+=share;
                    const label=list?getLocalizedListName(list):other;
                    return '<div class="hs-row" style="--ink:'+colors[i]+'"><div><span>'+safe(label)+'</span><b>'+num(n)+'</b></div><div class="hs-track"><div style="width:'+share+'%"></div></div></div>';
                }).join('');
                const donut=view==='curve'?'<div class="hs-donut" style="background:conic-gradient('+stops.join(',')+')"></div>':'';
                return '<div class="hs-card">'+heading(donut?distribution:rank)+'<div class="hs-flex">'+donut+'<div class="hs-legend">'+legend+'</div></div></div>';
            }

            function render(){
                if(modal) modal.dataset.view=view;
                const start=startDay(), totals=sum(start,end), today=days.get(end)?.count||0;
                const progress=target?Math.min(100,100*today/target):0;
                const tabs=modes.map((id,i)=>button('mode',id,icon(id)+safe(words[i]),view===id)).join('');
                const ranges=[1,7,30,365,0].map((n,i)=>button('days',n,safe([window.t('stats_today'),week,month,year,all][i]),period===n)).join('');
                const controls='<div class="hs-tabs">'+tabs+'</div><div class="hs-period">'+ranges+'</div>';
                if (prayer) {
                    const length=end-start+1;
                    const activeDays=num(totals.active)+' / '+num(length);
                    const ringHtml='<div class="hs-dial" style="--done:'+(100*totals.active/length)+'%"><div><small>'+safe(active)+'</small><strong>'+num(totals.active)+'</strong><small>/ '+num(length)+'</small></div></div>';
                    const cells=cell('pulse',window.t('stats_today'),num(prayer.today))+
                        cell('calendar',stamp(end,{month:'long'}),num(prayer.month))+
                        cell('calendar',stamp(end,{year:'numeric'}),num(prayer.year))+
                        cell('check',window.t('stats_total'),num(prayer.total));
                    const title='<strong class="hs-total">'+num(totals.count)+' <small>'+safe(countLabel)+'</small></strong>';
                    const activity=view==='ring'?'':'<b>'+safe(active)+' · '+activeDays+'</b>';
                    panel.innerHTML=controls+'<div class="hs-card"><small>'+safe(dateRange(start,end))+'</small><div class="hs-heading">'+title+activity+'</div>'+
                        '<div class="hs-flex">'+(view==='ring'?ringHtml:'')+'<div class="hs-stack">'+cells+'</div></div></div>'+
                        (view==='calendar'?drawCalendar(start):drawPlot(start));
                    return;
                }
                const cells=cell('clock',timeLabel,formatTime(totals.seconds))+cell('pulse',active,num(totals.active))+cell('check',window.t('stats_completed_total'),num(totals.completed));
                const edit=button('edit',1,icon('edit')+safe(goal)+(target?' · '+num(target):''));
                const dial='<div class="hs-dial" style="--done:'+progress+'%"><div><small>'+safe(window.t('stats_today'))+'</small><strong>'+num(today)+'</strong><small>'+safe(target?Math.floor(100*today/target)+'%':countLabel)+'</small></div></div>';
                const total='<div class="hs-heading"><strong class="hs-total">'+num(totals.count)+' <small>'+safe(countLabel)+'</small></strong>'+edit+'</div>';
                const form='<form hidden><label>'+safe(goalHelp)+'<input type="number" inputmode="numeric" required min="0" max="999999999" step="1" value="'+target+'"></label><button type="submit">'+safe(window.t('btn_save'))+'</button>'+button('cancel',1,safe(window.t('btn_cancel')))+'</form>';
                const intro='<div class="hs-card"><small>'+safe(dateRange(start,end))+'</small>'+total+form+
                    (view==='ring'?'<div class="hs-flex">'+dial+'<div class="hs-stack">'+cells+'</div></div>':
                    (view==='calendar'&&target?'<div class="hs-track"><div style="width:'+progress+'%"></div></div><small>'+safe(window.t('stats_today'))+' · '+num(today)+' / '+num(target)+'</small>':''))+'</div>';
                panel.innerHTML=controls+intro+
                    (view==='calendar'?drawCalendar(start):drawPlot(start))+
                    (view==='ring'?'':'<div class="hs-card hs-metrics">'+cells+'</div>')+breakdown(start,totals.count);
            }
            panel.addEventListener('submit',e=>{
                e.preventDefault();
                target=e.target.querySelector('input').valueAsNumber;
                write('zikir_chart_daily_goal',target);
                render();
                panel.querySelector('[data-edit]').focus({preventScroll:true});
            });
            panel.addEventListener('click',e=>{
                const btn=e.target.closest('button[type="button"]');
                if(!btn) return;
                const d=btn.dataset;
                if(d.mode){view=d.mode;write(viewKey,view);}
                else if(d.days){period=Number(d.days);selected=end;}
                else if(d.point) selected=Number(d.point);
                else if(d.measure) measure=measure==='count'?'seconds':'count';
                else if(d.edit||d.cancel){
                    const form=panel.querySelector('form');
                    form.hidden=!!d.cancel;
                    if(d.edit){form.querySelector('input').focus();form.querySelector('input').select();}
                    else panel.querySelector('[data-edit]').focus();
                    return;
                } else return;
                const key=Object.keys(d)[0];
                render();
                panel.querySelector('[data-'+key+'="'+d[key]+'"]')?.focus({preventScroll:true});
            });
            render();
        }

        function openGenelIstatistik() {
            closeTopMenu();
            closeList();
            try {
                const box = document.getElementById('genelIstatistikRows');
                const modal = document.getElementById('genelIstatistikModal');
                if (!box || !modal) return;
                const _t = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
                const titleEl = modal.querySelector('h3[data-i18n="modal_general_stats_title"]') || modal.querySelector('h3');
                if (titleEl) titleEl.textContent = _t('modal_general_stats_title', '📊 Genel İstatistik');
                const today = localTodayStr();
                const groups = personalListGroups().filter(g => g.list.id !== 'list_default' && !g.list.autoSingleList && !g.list.virtualSharedList);
                const tamStat = (state.listCompletionStats && typeof state.listCompletionStats === 'object') ? state.listCompletionStats : {};
                const vakitStat = (state.listTimeStats && typeof state.listTimeStats === 'object') ? state.listTimeStats : {};
                const _coveredIds = new Set();

                const satirlar = groups.map(group => {
                    const lst = groupedHistoryList(group);
                    const memberExtras = [...group.members];
                    const tplId = (typeof templateIdentity === 'function') ? templateIdentity(group.list) : '';
                    if (tplId) {
                        const cloudId = 'cloud_' + tplId;
                        if (!memberExtras.some(m => m && m.id === cloudId)) {
                            memberExtras.push({ id: cloudId });
                        }
                    }
                    memberExtras.forEach(m => { if (m && m.id) _coveredIds.add(String(m.id)); });
                    const tams = sumListGroupHistory(memberExtras, 'listCompletionStats');
                    let bugun = Number(tams[today]) || 0, toplam = 0;
                    Object.keys(tams).forEach(k => { toplam += Number(tams[k]) || 0; });
                    // Sade Sayaç için tams boşsa lst.stats kontrolü
                    if (lst.id === 'list_sayac' && toplam === 0 && lst.stats) {
                        bugun = Number(lst.stats[today]) || 0;
                        Object.keys(lst.stats).forEach(k => { toplam += Number(lst.stats[k]) || 0; });
                    }
                    const vakitler = sumListGroupHistory(memberExtras, 'listTimeStats');
                    let vakitBugun = Number(vakitler[today]) || 0, vakitToplam = 0;
                    Object.keys(vakitler).forEach(k => { vakitToplam += Number(vakitler[k]) || 0; });
                    return { lst, tams, vakitler, bugun, toplam, vakitBugun, vakitToplam, adet: (lst.items || []).length };
                });
                // Bulut/şablon listelerde (cloud_*) birikmiş tamamlama/vakit geçmişi varsa onu da göster
                if (typeof sharedLists !== 'undefined' && Array.isArray(sharedLists)) {
                    sharedLists.forEach(sl => {
                        if (!sl || !sl.id || _coveredIds.has(String(sl.id))) return;
                        const tams = tamStat[sl.id] || {};
                        const vakitler = vakitStat[sl.id] || {};
                        let bugun = Number(tams[today]) || 0, toplam = 0;
                        Object.keys(tams).forEach(k => { toplam += Number(tams[k]) || 0; });
                        let vakitBugun = Number(vakitler[today]) || 0, vakitToplam = 0;
                        Object.keys(vakitler).forEach(k => { vakitToplam += Number(vakitler[k]) || 0; });
                        if (toplam > 0 || vakitToplam > 0 || Object.keys(sl.stats || {}).length || Object.keys(sl.itemStats || {}).length) {
                            _coveredIds.add(String(sl.id));
                            satirlar.push({ lst: sl, tams, vakitler, bugun, toplam, vakitBugun, vakitToplam, adet: (sl.items || []).length });
                        }
                    });
                }
                satirlar.sort((a, b) => (b.bugun - a.bugun) || (b.toplam - a.toplam));

                let html = '';
                if (!satirlar.length) {
                    html = `<div style="opacity:0.7;padding:16px;text-align:center;">${_t('stats_no_lists_yet')}</div>`;
                } else {
                    // Üst özet kartları
                    const gBugun = satirlar.reduce((a, s) => a + s.bugun, 0);
                    const gToplam = satirlar.reduce((a, s) => a + s.toplam, 0);
                    const gVakitB = satirlar.reduce((a, s) => a + s.vakitBugun, 0);
                    html = `<div style="display:flex; gap:8px; margin-bottom:10px;">
                            <div style="flex:1; text-align:center; border-radius:12px; padding:10px; background:rgba(46,204,113,0.12);"><div style="font-size:1.25rem; font-weight:800; color:var(--accent);">${gBugun}</div><div style="font-size:0.68rem; opacity:0.75;">${_t('stats_completed_today')}</div></div>
                            <div style="flex:1; text-align:center; border-radius:12px; padding:10px; background:rgba(255,255,255,0.05);"><div style="font-size:1.25rem; font-weight:800;">${gToplam}</div><div style="font-size:0.68rem; opacity:0.75;">${_t('stats_completed_total')}</div></div>
                            <div style="flex:1; text-align:center; border-radius:12px; padding:10px; background:rgba(255,255,255,0.05);"><div style="font-size:1.25rem; font-weight:800;">${typeof formatTime === 'function' ? formatTime(gVakitB) : gVakitB + 's'}</div><div style="font-size:0.68rem; opacity:0.75;">${_t('stats_time_today_card')}</div></div>
                        </div>`;
                    html += satirlar.map(s => `
                        <div style="border:1px solid rgba(255,255,255,0.1); border-radius:14px; padding:12px 14px; margin-bottom:8px; background:rgba(255,255,255,0.04);">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                <div style="font-weight:800; font-size:0.95rem;">${escapeHtml(getLocalizedListName(s.lst))}</div>
                                <span class="list-badge">${s.adet} ${_t('prayers_suffix')}</span>
                            </div>
                            <div style="display:flex; gap:14px; margin-top:8px; flex-wrap:wrap; font-size:0.8rem;">
                                <span>${_t('stats_badge_today')} <b style="color:var(--accent);">${s.bugun}</b></span>
                                <span>${_t('stats_badge_total')} <b>${s.toplam}</b></span>
                                <span>${_t('stats_badge_time_today')} <b>${typeof formatTime === 'function' ? formatTime(s.vakitBugun) : s.vakitBugun + 's'}</b></span>
                                <span>${_t('stats_badge_time_total')} <b>${typeof formatTime === 'function' ? formatTime(s.vakitToplam) : s.vakitToplam + 's'}</b></span>
                            </div>
                        </div>`).join('');
                }
                box.innerHTML = html;
                if (typeof mountDurationChart === 'function') mountDurationChart(box,satirlar);
                modal.style.display = 'flex';
            } catch (err) {
                console.error("Genel istatistik açma hatası:", err);
                const m = document.getElementById('genelIstatistikModal');
                if (m) m.style.display = 'flex';
            }
        }
        function closeGenelIstatistik() {
            const m = document.getElementById('genelIstatistikModal');
            if (m) m.style.display = 'none';
        }

        // "Tekli Başlat" ile açılan liste, dua hedefe ulaştığında otomatik temizlenir.
        // Silmeden önce sayım istatistiği, aynı duayı içeren kalıcı kişisel listeye aktarılır
        // (istatistikler listeye bağlı kaydedildiği için yok olmasın).
        function otomatikTekliListeyiBitir(liste) {
            setTimeout(() => {
                const current = (state.lists || []).find(l => l.id === liste.id);
                if (!current || !current.autoSingleList || current.completedSingleList) return;
                const item = current.items && current.items[0];
                if (!item || Number(item.count) < Number(item.goal)) return;
                // Geçmişi aynı listede koru; başka bir zikrin listesine aktarma.
                current.completedSingleList = true;
                if (state.activeListId === current.id) goToHomeScreen();
                save(true);
                showToast('Tekli dua tamamlandı — istatistikleri korundu 🌿');
            }, 1800);
        }

        async function ensureActiveListEditable(actionLabel = 'değişiklik') {
            ensureStateLists();
            const selected = getActiveList();
            
            const isShared = selected.virtualSharedList;
            
            if (!isShared) return true;

            const copyTitle = window.t ? window.t('prompt_copy_list_title') : 'Listeyi Kopyala';
            const copyMsg = window.t ? window.t('prompt_copy_list_msg') : `Bu liste ortak ve salt okunur. ${actionLabel} yapmak için listeyi farklı isimle kaydedin:`;
            const suffix = window.t ? (' ' + window.t('copy_suffix')) : ' - Kopyam';
            const suggestedName = `${selected.name || 'Liste'}${suffix}`;
            const newName = await openTextPromptAsync(copyTitle, copyMsg, suggestedName);
            if (!newName) {
                showToast(window.t ? window.t('toast_action_cancelled') : 'İşlem iptal edildi: liste adı gerekli');
                return false;
            }

            const personalCopy = {
                id: 'list_' + generateId(),
                name: newName,
                items: (Array.isArray(selected.items) ? selected.items : []).map(cloneDuaItemForPersonalList),
                active: Math.max(0, Math.min(Number(selected.active) || 0, Math.max(0, (selected.items || []).length - 1))),
                stats: {},
                itemStats: {},
                copiedFromSharedListId: selected.copiedFromSharedListId || selected.id,
                copiedFromSharedListName: selected.name || 'Genel Liste',
                copiedAt: new Date().toISOString()
            };

            state.lists.unshift(personalCopy); // yeni kişisel kopya en üstte görünsün
            state.selectedSharedList = null;
            state.activeListId = personalCopy.id;
            syncActiveListIntoState();
            save(true);
            showToast(window.t ? window.t('toast_list_copied_named', { name: selected.name }) : `${selected.name} kopyalandı; değişiklikler bu özel listede yapılacak`);
            return true;
        }

        // Bulut listelerini inşa et: yalnızca sunucuda (GitHub dualar.json) yayınlanmış
        // GERÇEK listeler gösterilir; dua havuzundan ad/metin bilgileri eşlenir.
        // (Eskiden dualar tür/kategoriye göre gruplanıp "X Duaları" sanal listeleri
        // üretiliyordu — sunucuda böyle listeler olmadığı için kaldırıldı.)
        // Sunucu (GitHub) listelerine ÖZEL, kişisel listelerle asla çakışmayan id üretir.
        // Kişisel listeler "list_*" ile başlar; sunucu listeleri "cloud_" öneki alır.
        // Böylece kişisel bir listenin id'si bir sunucu listesinin id'siyle eşleşip
        // removeServerListsFromPersonal tarafından YANLIŞLIKLA SİLİNEMEZ veya
        // restoreListsFromPhoneBackup tarafından geri yüklenmekten alıkonamaz.
        function serverListSafeId(sl) {
            return 'cloud_' + String((sl && (sl.id || sl.list_id)) || '');
        }

        // 📖 Kur'an öğeleri, ana dua verisi tazelendiğinde (prayerPool yeniden atanınca)
        // silinmesin diye havuza geri konur. Hızlı yol: havuza zaten uygulandıysa
        // (aynı dizi nesnesi) anında çıkar; böylece her çağrıda maliyet yoktur.
        function kuranHavuzunuUygula() {
            const kv = window._kuranVeri;
            if (!kv || !Array.isArray(kv.items) || kv.items.length === 0) return;
            if (window._kuranIsaret === prayerPool) return;   // zaten uygulanmış
            const idler = new Map((prayerPool || []).map(p => [String(p && p.id), p]));
            const eklenecek = [];
            kv.items.forEach(p => {
                if (!p || !p.id) return;
                if (String(p.id).startsWith('kd')) {
                    p.tur = 'sureler';
                }
                const varOlan = idler.get(String(p.id));
                if (!varOlan) { eklenecek.push(p); return; }
                if (String(varOlan.id).startsWith('kd')) {
                    varOlan.tur = 'sureler';
                }
                // Çok dilli verileri (names, meanings, texts) her zaman aktar
                if (p.meanings) varOlan.meanings = p.meanings;
                if (p.names) varOlan.names = p.names;
                if (p.texts) varOlan.texts = p.texts;
                if (!varOlan.text && p.text) varOlan.text = p.text;
                if (!varOlan.meaning && p.meaning) varOlan.meaning = p.meaning;
                if (!varOlan.arabic && p.arabic) varOlan.arabic = p.arabic;
            });
            if (eklenecek.length > 0) prayerPool = (prayerPool || []).concat(eklenecek);
            if (Array.isArray(kv.lists) && kv.lists.length > 0) {
                const varOlan = new Set((window._serverSharedLists || []).map(l => String((l && (l.id || l.list_id)) || '')));
                const yeni = kv.lists.filter(l => l && !varOlan.has(String(l.id || l.list_id || '')));
                if (yeni.length > 0) window._serverSharedLists = (window._serverSharedLists || []).concat(yeni);
            }
            window._kuranIsaret = prayerPool;
        }

        const KURAN_TEMPLATE_HEADERS = [{"id": "namaz_sureleri", "name": "Namaz Sure ve Dualar\u0131", "items": [], "lazyKuran": true}, {"id": "kuran_hatmi", "name": "Kur'an-\u0131 Kerim Hatmi", "items": [], "lazyKuran": true}];

        function buildSharedListsFromServer(serverLists, pool) {
            kuranHavuzunuUygula();
            const out = [];
            // 📖 Kur'an hazır listeleri (Namaz Sureleri / Kur'an Hatmi) her yeniden
            // kurulumda eklenir; ana veri tazelemesi bunları sıfırlayamaz.
            const kaynaklar = Array.isArray(serverLists) ? serverLists.slice() : [];
            const kuranListeleri = (window._kuranVeri && Array.isArray(window._kuranVeri.lists)) ? window._kuranVeri.lists : KURAN_TEMPLATE_HEADERS;
            const varOlanKimlik = new Set(kaynaklar.map(l => String((l && (l.id || l.list_id)) || '')));
            kuranListeleri.forEach(l => {
                if (l && !varOlanKimlik.has(String(l.id || l.list_id || ''))) kaynaklar.push(l);
            });
            // Havuz olarak güncel prayerPool kullanılır (Kur'an öğeleri az önce eklendi).
            const poolArr = Array.isArray(prayerPool) ? prayerPool : (Array.isArray(pool) ? pool : []);
            kaynaklar.forEach(sl => {
                if (!sl) return;
                const items = (Array.isArray(sl.items) ? sl.items : []).map(it => {
                    const base = poolArr.find(p => p && (p.id === it.prayerId || p.id === it.id));
                    if (!base) return null;
                    return { ...base, count: 0, goal: Number(it.goal) || Number(base.goal) || 33 };
                }).filter(x => x);
                out.push({
                    id: serverListSafeId(sl),
                    name: sl.name || sl.list_name || 'Bulut Liste',
                    lazyKuran: !!sl.lazyKuran,
                    items,
                    isSystem: false,
                    createdBy: 'Sistem'
                });
            });
            return out;
        }

        // Bulut (sunucu) listeleri kişisel "Listelerim" bölümüne karışmasın:
        // yalnızca bulut bölümünde görünsünler. Sunucu listeleri "cloud_" önekiyle
        // saklandığı için bu önek kişisel liste id'lerinde ("list_*") asla bulunmaz;
        // yalnızca gerçek eski bulut kopyaları temizlenir, kullanıcının kişisel
        // listeleri (id'si sunucu listesiyle aynı olsa bile) ASLA silinmez.
        function removeServerListsFromPersonal() {
            if (!Array.isArray(state.lists)) return null;
            const serverLists = window._serverSharedLists;
            if (!serverLists || serverLists.length === 0) return null;
            const serverIds = new Set(serverLists.map(serverListSafeId).filter(Boolean));
            if (serverIds.size === 0) return null;

            // Taşınan istatistik/sayaç bilgisi: sharedLists yeniden kurulduğunda
            // (dua/şablon güncellemesi) bu veri YENİ listeye geri yazılır.
            // Aksi hâlde şablon listelerinin geçmişi her yenilemede silinirdi.
            const tasinan = {};

            // Stats ve sayaç bilgilerini sharedLists'e aktar
            if (typeof sharedLists !== 'undefined' && Array.isArray(sharedLists)) {
                state.lists.forEach(l => {
                    const lId = String(l.id);
                    if (serverIds.has(lId)) {
                        const shared = sharedLists.find(sl => sl.id === lId);
                        if (shared) {
                            if (l.active !== undefined) shared.active = l.active;
                            shared.stats = mergeMax(shared.stats || {}, l.stats || {});
                            shared.itemStats = shared.itemStats || {};
                            if (l.itemStats) {
                                Object.keys(l.itemStats).forEach(date => {
                                    shared.itemStats[date] = mergeMax(shared.itemStats[date] || {}, l.itemStats[date]);
                                });
                            }
                            if (Array.isArray(l.items) && Array.isArray(shared.items)) {
                                const lMap = new Map(l.items.filter(it => it && it.prayerId).map(it => [String(it.prayerId), it]));
                                shared.items.forEach(sharedIt => {
                                    const match = lMap.get(String(sharedIt.prayerId || sharedIt.id));
                                    if (match) {
                                        sharedIt.count = Math.max(Number(sharedIt.count) || 0, Number(match.count) || 0);
                                    }
                                });
                            }
                        }
                        tasinan[lId] = {
                            active: l.active,
                            stats: { ...(l.stats || {}) },
                            itemStats: JSON.parse(JSON.stringify(l.itemStats || {})),
                            items: (Array.isArray(l.items) ? l.items : []).map(it => ({
                                id: String(it.id || it.prayerId || ''),
                                prayerId: String(it.prayerId || it.id || ''),
                                count: Math.max(0, Number(it.count) || 0),
                                goal: normalizeGoal(it.goal)
                            })).filter(it => it.prayerId)
                        };
                    }
                });
            }

            state.lists = state.lists.filter(l => !serverIds.has(String(l.id)));
            return tasinan;
        }

        // Taşınan şablon istatistiklerini yeniden kurulan sharedLists'e geri yazar.
        function tasinanIstatistikleriGeriYaz(tasinan) {
            if (!tasinan || typeof tasinan !== 'object') return false;
            let degisti = false;
            Object.keys(tasinan).forEach(id => {
                const kayit = tasinan[id];
                const hedef = (Array.isArray(sharedLists) ? sharedLists : []).find(sl => sl && String(sl.id) === String(id));
                if (!hedef || !kayit) return;
                const yeniStats = mergeMax(hedef.stats || {}, kayit.stats || {});
                hedef.stats = yeniStats;
                const itemStats = { ...(hedef.itemStats || {}) };
                Object.keys(kayit.itemStats || {}).forEach(date => {
                    itemStats[date] = mergeMax(itemStats[date] || {}, kayit.itemStats[date]);
                });
                hedef.itemStats = itemStats;
                if (kayit.active !== undefined) hedef.active = kayit.active;
                if (Array.isArray(kayit.items) && Array.isArray(hedef.items)) {
                    const lMap = new Map(kayit.items.map(it => [String(it.prayerId || it.id), it]));
                    hedef.items.forEach(hedefIt => {
                        const match = lMap.get(String(hedefIt.prayerId || hedefIt.id));
                        if (match) hedefIt.count = Math.max(Number(hedefIt.count) || 0, Number(match.count) || 0);
                    });
                }
                degisti = true;
            });
            return degisti;
        }

        function templateListGroupKey(list) {
            if (!list || list.autoSingleList) return 'id:' + (list && list.id);
            const shape = l => JSON.stringify((l.items || []).map(it =>
                [String(it.prayerId || it.id || ''), Number(it.goal) || 33]));
            const canonical = id => String(id || '').replace(/^(?:(?:list_template_|cloud_))+/, '');
            const source = l => canonical(l.templateSourceId || l.copiedFromSharedListId ||
                (/^(cloud_|list_template_)/.test(String(l.id)) ? l.id : ''));
            let sourceId = source(list);
            // Older explicit copies have random list_* IDs and may carry
            // userModified even when their ordered contents still match.
            // Source metadata is authoritative regardless of the instance ID.
            const legacyCandidate = list.autoImportedTemplate || /^list_/.test(String(list.id));
            if (!sourceId && legacyCandidate && (list.items || []).length) {
                const raw = typeof window !== 'undefined' && Array.isArray(window._serverSharedLists)
                    ? window._serverSharedLists.map(l => ({...l, id: 'cloud_' + (l.id || l.list_id || '')})) : [];
                const allPublished = [...(state.lists || []), ...(typeof sharedLists !== 'undefined' ? sharedLists : []), ...raw]
                    .filter(l => l && String(l.id).startsWith('cloud_'));
                const exactPublished = allPublished.filter(l => shape(l) === shape(list));
                const sources = [...new Set(exactPublished.map(source).filter(Boolean))];
                if (sources.length === 1) sourceId = sources[0];
                else if (sources.length === 0) {
                    // Şablon yayın güncellenince (yeni dua eklenince vb.) birebir
                    // şekil eşleşmeyebilir. Liste adları değişebileceğinden eşleme
                    // AD üzerinden değil, yalnızca dua ID kesişimi üzerinden yapılır.
                    const ownIds = [...new Set((list.items || []).map(it => String(it.prayerId || it.id || '')).filter(Boolean))];
                    if (ownIds.length >= 3) {
                        const bySource = new Map();
                        allPublished.forEach(l => {
                            const sk = source(l);
                            if (!sk || bySource.has(sk)) return;
                            const tplIds = new Set((l.items || []).map(it => String(it.prayerId || it.id || '')).filter(Boolean));
                            if (tplIds.size < 3) return;
                            const overlap = ownIds.filter(id => tplIds.has(id)).length;
                            const ownRatio = overlap / ownIds.length;
                            const tplRatio = overlap / tplIds.size;
                            if (ownRatio >= 0.7 && tplRatio >= 0.6) bySource.set(sk, Math.min(ownRatio, tplRatio));
                        });
                        if (bySource.size === 1) sourceId = [...bySource.keys()][0];
                    }
                    if (!sourceId && ownIds.length > 0) {
                        const _norm = n => (typeof normalizeListIdentityName === 'function')
                            ? normalizeListIdentityName(n) : String(n || '').toLowerCase().trim();
                        const _loc = l => { try { return (typeof getLocalizedListName === 'function') ? getLocalizedListName(l) : (l && l.name); } catch (e) { return l && l.name; } };
                        const ownName = _norm(list.name);
                        if (ownName) {
                            const catalogPublished = [...(typeof sharedLists !== 'undefined' ? sharedLists : []), ...raw]
                                .filter(l => l && String(l.id).startsWith('cloud_'));
                            const candidates = catalogPublished.filter(l =>
                                _norm(l.name) === ownName || _norm(_loc(l)) === ownName);
                            const tplKeys = [...new Set(candidates.map(source).filter(Boolean))];
                            if (tplKeys.length === 1) {
                                const tplIds = new Set(candidates
                                    .filter(l => source(l) === tplKeys[0])
                                    .flatMap(l => (l.items || []).map(it => String(it.prayerId || it.id || '')).filter(Boolean)));
                                const overlap = ownIds.filter(id => tplIds.has(id)).length;
                                if (overlap / ownIds.length >= 0.6) sourceId = tplKeys[0];
                            }
                        }
                    }
                }
            }
            return sourceId ? 'template:' + JSON.stringify([sourceId]) : 'id:' + list.id;
        }
        function personalListGroups(lists = state.lists || []) {
            const groups = new Map();
            lists.filter(Boolean).forEach(list => {
                const key = templateListGroupKey(list);
                if (!groups.has(key)) groups.set(key, []);
                if (!groups.get(key).some(l => l.id === list.id)) groups.get(key).push(list);
            });
            return [...groups.values()].map(members => {
                const score = l => (l.items || []).reduce((sum, it) => sum + (Number(it.count) || 0), 0);
                const list = [...members].sort((a, b) => Number(String(a.id).startsWith('cloud_')) - Number(String(b.id).startsWith('cloud_')) || score(b) - score(a) || String(a.id).localeCompare(String(b.id)))[0];
                return {list, members};
            });
        }
        function visiblePersonalLists(lists = state.lists || []) {
            return personalListGroups(lists).map(group => group.list);
        }
        function removePersonalListGroup(list) {
            const key = templateListGroupKey(list);
            const members = (state.lists || []).filter(l => templateListGroupKey(l) === key);
            const ids = new Set(members.map(l => l.id));
            state.deletedListIds = [...new Set([...(state.deletedListIds || []), ...ids])];
            state.lists = (state.lists || []).filter(l => !ids.has(l.id));
            if (ids.has(state.activeListId)) state.activeListId = state.lists[0]?.id || 'list_sayac';
        }
        function sumListGroupHistory(members, field) {
            const out = {};
            members.forEach(list => Object.entries(state[field]?.[list.id] || {}).forEach(([date, n]) => {
                out[date] = (out[date] || 0) + (Number(n) || 0);
            }));
            return out;
        }
        function groupedHistoryList(group) {
            const result = {...group.list, stats: {}, itemStats: {}};
            group.members.forEach(list => {
                Object.entries(list.stats || {}).forEach(([date, n]) => { result.stats[date] = (result.stats[date] || 0) + (Number(n) || 0); });
                Object.entries(list.itemStats || {}).forEach(([date, values]) => {
                    const day = result.itemStats[date] ||= {};
                    Object.entries(values).forEach(([id, n]) => {
                        const index = (list.items || []).findIndex(it => String(it.id) === id);
                        const item = index >= 0 ? list.items[index] : null;
                        const prayerId = item && String(item.prayerId || item.id);
                        const occurrence = item ? list.items.slice(0, index).filter(it => String(it.prayerId || it.id) === prayerId).length : -1;
                        const matching = item ? result.items.filter(it => String(it.prayerId || it.id) === prayerId)[occurrence] : null;
                        const target = matching ? matching.id : id;
                        day[target] = (day[target] || 0) + (Number(n) || 0);
                    });
                });
            });
            return result;
        }

        function ensureStateLists() {
            if (!state || typeof state !== 'object') state = {};

            if (!Array.isArray(state.lists)) {
                state.lists = [];
            }

            // Kullanıcının bilerek sildiği listeler burada da temizlenir:
            // başka bir cihazın eski kopyası (örn. telefon yedeğinden geri yazılan)
            // gelse bile silinen ID'ler asla gösterilmez ve bir sonraki kayıtta buluta gitmez.
            const deletedIds = new Set(Array.isArray(state.deletedListIds) ? state.deletedListIds.map(String) : []);
            if (deletedIds.size > 0) {
                state.lists = state.lists.filter(l => !deletedIds.has(String((l && (l.id || l.list_id)) || '')));
            }

            // Sade Sayaç sanal listesini state içine güvenlice yerleştir (yoksa)
            if (!state.lists.find(l => l.id === 'list_sayac')) {
                state.lists.unshift({
                    id: 'list_sayac',
                    name: 'Sade Sayaç',
                    items: [{ id: 'sayac_default', name: 'Sade Sayaç', count: 0, goal: getLastCustomGoalFromStorage() || 33, meaning: '', text: '' }],
                    active: 0,
                    stats: {}, itemStats: {}
                });
            }

            // Not: "Genel Liste" (list_default) artık özel korumalı değildir;
            // kullanıcı isterse silebilir/adını değiştirebilir. Silinirse otomatik geri getirilmez.

            state.lists = state.lists.map((lst, idx) => {
                    const src = lst && typeof lst === 'object' ? lst : {};
                    // "Sade Sayaç" maddesi yalnızca list_sayac listesinde bulunabilir;
                    // diğer listelere bulaşmış otomatik enjekte edilmiş sayac maddelerini
                    // (sayac_default*) temizle — yeni listeler boş kalır, eskileri de temizlenir.
                    const items = Array.isArray(src.items)
                        ? src.items.map(sanitizeDuaItem).filter(it => String(src.id) === 'list_sayac' || !String(it.id || '').startsWith('sayac_default'))
                        : [];
                    let active = Math.max(0, Math.min(Number(src.active) || 0, Math.max(0, items.length - 1)));
                    if (active > 0 && active === items.length - 1 && items.length > 1 && !items.some(it => Number(it.count || 0) > 0)) {
                        active = 0;
                    }
                    // ...src ÖNCE: autoSingleList gibi özel işaretler kaybolmasın.
                    // (Tekli Başlat listelerinin "dua bitince otomatik silinmesi" bu işarete bağlı.)
                    return {
                        ...src,
                        id: src.id || ('list_' + idx + '_' + generateId()),
                        name: String(src.name || `Liste ${idx + 1}`),
                        items,
                        active,
                        stats: (src.stats && typeof src.stats === 'object') ? src.stats : {},
                        itemStats: (src.itemStats && typeof src.itemStats === 'object') ? src.itemStats : {}
                    };
                });
            // Liste kimliği ID'dir. Aynı adlı farklı cihaz listelerinin ayrı
            // sayaç ve geçmişleri olabilir; ada göre silmek veri kaybettirir.
            if (state.selectedSharedList && state.activeListId === state.selectedSharedList.id) {
                state.selectedSharedList.virtualSharedList = true;
            } else if (!state.activeListId || !state.lists.some(l => l && l.id === state.activeListId)) {
                // Kullanıcının hiç listesi kalmamışsa (örn. yönetici silmiş / bulut temizlenmiş)
                // ÇÖKME: "Sade Sayaç" sanal listesine dönülür; updateUI gerektiğinde onu yeniden kurar.
                state.activeListId = state.lists.length > 0 ? state.lists[0].id : 'list_sayac';
            }
            syncActiveListIntoState();
        }

        function getActiveList() {
            ensureStateLists();
            let activeList = null;
            if (state.activeListId === 'list_single_prayer') {
                activeList = { id: 'list_single_prayer', name: 'Tekli Dua', items: state.items || [], active: state.active || 0, stats: state.stats || {}, itemStats: state.itemStats || {} };
            } else if (state.selectedSharedList && state.selectedSharedList.id === state.activeListId) {
                activeList = state.selectedSharedList;
            } else {
                activeList = state.lists.find(l => l && l.id === state.activeListId);
            }
            if (!activeList) {
                activeList = state.selectedSharedList || state.lists[0];
                if (activeList) {
                    state.activeListId = activeList.id;
                } else {
                    state.activeListId = 'list_sayac';
                }
            }
            return activeList;
        }

        function syncActiveListIntoState() {
            if (state.activeListId === 'list_single_prayer') return;
            const list = (state.selectedSharedList && state.selectedSharedList.id === state.activeListId)
                ? state.selectedSharedList
                : (state.lists?.find(l => l.id === state.activeListId) || state.lists?.[0]);
            if (!list) return;
            state.activeListId = list.id;
            state.items = list.items;
            state.active = Math.max(0, Math.min(Number(list.active) || 0, Math.max(0, list.items.length - 1)));
            if (state.active > 0 && state.active === state.items.length - 1 && state.items.length > 1 && !state.items.some(it => Number(it.count || 0) > 0)) {
                state.active = 0;
            }
            list.active = state.active;
            state.stats = list.stats;
            state.itemStats = list.itemStats;
        }

        function syncStateBackToActiveList() {
            const pendingItems = Array.isArray(state.items) ? state.items : [];
            const pendingActive = Number(state.active) || 0;
            const pendingStats = (state.stats && typeof state.stats === 'object') ? state.stats : {};
            const pendingItemStats = (state.itemStats && typeof state.itemStats === 'object') ? state.itemStats : {};

            const list = getActiveList();
            if (!list) return;

            list.items = pendingItems;
            list.active = Math.max(0, Math.min(pendingActive, Math.max(0, pendingItems.length - 1)));
            list.stats = pendingStats;
            list.itemStats = pendingItemStats;

            state.items = list.items;
            state.active = list.active;
            state.stats = list.stats;
            state.itemStats = list.itemStats;
        }

        function setActiveSharedList(sharedListId) {
            copyCloudListDirect(sharedListId);
        }

        function templateIdentity(list) {
            if (list && typeof list === 'object' && !list.templateSourceId && !list.copiedFromSharedListId) {
                const group = templateListGroupKey(list);
                if (group.startsWith('template:')) return JSON.parse(group.slice(9))[0];
            }
            const id = typeof list === 'string' ? list :
                (list && (list.templateSourceId || list.copiedFromSharedListId || list.id || list.list_id));
            return String(id || '').replace(/^(?:(?:list_template_|cloud_))+/, '');
        }
        function availableTemplateLists() {
            const occupied = new Set((state.lists || []).filter(Boolean).map(templateIdentity));
            const unique = new Map();
            (Array.isArray(sharedLists) ? sharedLists : []).forEach(list => {
                const key = templateIdentity(list);
                if (key && !occupied.has(key) && !unique.has(key)) unique.set(key, list);
            });
            return [...unique.values()];
        }

        // Şablon listesini kullanıcının listelerine doğrudan aynı isimle ekler ve aktif eder
        async function copyCloudListDirect(sharedListId) {
            if (!await ensureKuranTemplateReady(sharedListId)) return;
            const sl = (Array.isArray(sharedLists) ? sharedLists : []).find(l => l.id === sharedListId);
            if (!sl) return showToast('Şablon listesi bulunamadı');
            ensureStateLists();

            const sourceId = templateIdentity(sl);
            const existing = state.lists.find(list => templateIdentity(list) === sourceId);
            if (existing) {
                state.selectedSharedList = null;
                state.activeListId = existing.id;
                syncActiveListIntoState();
                renderListManager();
                updateUI();
                closeList();
                return;
            }
            const targetName = String(sl.name || 'Şablon Liste').trim();
            // Keep old personal-instance tombstones; a re-add gets a new ID.
            state.deletedListIds = (state.deletedListIds || []).filter(id =>
                String(id).startsWith('list_template_') || templateIdentity(String(id)) !== sourceId);

            const newList = {
                id: 'list_' + generateId(),
                templateSourceId: sl.id,
                name: targetName,
                items: (Array.isArray(sl.items) ? sl.items : []).map(cloneDuaItemForPersonalList),
                active: 0,
                stats: {},
                itemStats: {},
                copiedFromSharedListId: sl.id,
                copiedFromSharedListName: sl.name || '',
                userModified: false,
                createdAt: new Date().toISOString()
            };
            state.lists.unshift(newList); // yeni liste en üstte görünsün
            state.selectedSharedList = null;
            state.activeListId = newList.id;
            syncActiveListIntoState();
            save(true);
            if (typeof renderListManager === 'function') renderListManager();
            if (typeof renderZikirlerimModalRows === 'function') renderZikirlerimModalRows();
            updateUI();
            showToast(`"${targetName}" listelerinize eklendi ve seçildi 🌿`);
            closeList(); // Modal'ı kapat ve ana ekrana dön
        }

        function copyCloudList(sharedListId) {
            copyCloudListDirect(sharedListId);
        }

        // Refresh legacy links only. Unselected templates stay in the catalogue.
        function refreshPersonalTemplateLinks(cloudLists) {
            const sources = Array.isArray(cloudLists) ? cloudLists : [];
            let changed = false;
            (state.lists || []).forEach(list => {
                if (!list || list.templateSourceId || list.copiedFromSharedListId) return;
                const lid = String(list.id || '');
                let source = null;
                if (/^(list_template_|cloud_)/.test(lid)) {
                    source = sources.find(sl => templateIdentity(sl) === templateIdentity(list));
                } else if (/^list_tpl_/.test(lid) && typeof templateListGroupKey === 'function') {
                    const gKey = templateListGroupKey(list);
                    if (typeof gKey === 'string' && gKey.startsWith('template:')) {
                        try {
                            const canonicalId = JSON.parse(gKey.slice(9))[0];
                            if (canonicalId) source = sources.find(sl => templateIdentity(sl) === canonicalId);
                        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    }
                }
                if (source) {
                    list.templateSourceId = source.id;
                    list.copiedFromSharedListId = source.id;
                    changed = true;
                }
            });
            return changed;
        }

        // Şablon listesini (Akşam, Sabah, Esma vb.) yalnızca ID ve dua-ID kimliği ile bulur
        function findOriginalTemplateForList(lst) {
            if (!lst) return null;
            let pool = Array.isArray(sharedLists) ? sharedLists : [];
            if (pool.length === 0 && Array.isArray(window._serverSharedLists) && typeof buildSharedListsFromServer === 'function') {
                pool = buildSharedListsFromServer(window._serverSharedLists, prayerPool);
                sharedLists = pool;
            }
            const canonical = id => String(id || '').replace(/^(?:(?:list_template_|cloud_))+/, '').trim();
            const keyCandidates = new Set(
                [lst.templateSourceId, lst.copiedFromSharedListId, lst.id]
                    .map(canonical)
                    .filter(Boolean)
            );
            if (typeof templateListGroupKey === 'function') {
                const gKey = templateListGroupKey(lst);
                if (typeof gKey === 'string' && gKey.startsWith('template:')) {
                    try {
                        const cid = canonical(JSON.parse(gKey.slice(9))[0]);
                        if (cid) keyCandidates.add(cid);
                    } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
            }

            if (keyCandidates.size > 0) {
                const byId = pool.find(l => {
                    if (!l) return false;
                    const lids = [l.id, l.list_id, typeof serverListSafeId === 'function' ? serverListSafeId(l) : '']
                        .map(canonical)
                        .filter(Boolean);
                    return lids.some(cid => keyCandidates.has(cid));
                });
                if (byId) return byId;
            }
            return null;
        }
        window.findOriginalTemplateForList = findOriginalTemplateForList;

        // Düzenlenmiş bir şablon listesini orijinal dualar.json şablon içeriğine döndürür
        function resetActiveEditListToTemplate() {
            if (!_editingListId) return;
            const lst = (state.lists || []).find(l => l.id === _editingListId);
            if (!lst) return;
            const sl = findOriginalTemplateForList(lst);
            if (!sl) return showToast(window.t ? window.t('toast_target_list_not_found') : 'Orijinal şablon verisi bulunamadı');

            const pMsg = window.t ? window.t('confirm_reset_template') : `"${lst.name}" listesi orijinal şablon (${getLocalizedListName(sl)}) haline döndürülecektir.\n\nSayaç istatistikleriniz korunacaktır. Devam edilsin mi?`;
            const descEl = document.getElementById('resetTemplateConfirmText');
            if (descEl) descEl.textContent = pMsg;
            const modal = document.getElementById('resetTemplateConfirmModal');
            if (modal) {
                modal.style.display = 'flex';
            } else {
                if (!confirm(pMsg)) return;
                executeResetTemplate();
            }
        }

        function hideResetTemplateConfirm() {
            const modal = document.getElementById('resetTemplateConfirmModal');
            if (modal) modal.style.display = 'none';
        }

        function executeResetTemplate() {
            hideResetTemplateConfirm();
            if (!_editingListId) return;
            const lst = (state.lists || []).find(l => l.id === _editingListId);
            if (!lst) return;
            const sl = findOriginalTemplateForList(lst);
            if (!sl) return showToast(window.t ? window.t('toast_target_list_not_found') : 'Orijinal şablon verisi bulunamadı');

            lst.name = sl.name || lst.name;
            lst.templateSourceId = sl.id;
            lst.copiedFromSharedListId = sl.id;
            lst.items = (Array.isArray(sl.items) ? sl.items : []).map(cloneDuaItemForPersonalList);
            lst.userModified = false;
            lst.active = 0;
            if (typeof resetListProgressGroup === 'function') {
                resetListProgressGroup(lst, { bumpGen: true });
            } else {
                lst.progressGen = Math.max(0, Math.floor(Number(lst.progressGen) || 0)) + 1;
            }
            if (lst.id === state.activeListId) syncActiveListIntoState();
            save(true);
            const titleEl = document.getElementById('listEditorTitle');
            if (titleEl) titleEl.textContent = getLocalizedListName(lst);
            renderListEditorRows(_editingListId);
            if (typeof renderListManager === 'function') renderListManager();
            if (typeof renderZikirlerimModalRows === 'function') renderZikirlerimModalRows();
            if (lst.id === state.activeListId) updateUI();
            showToast(window.t ? window.t('toast_template_reset') : `"${getLocalizedListName(lst)}" orijinal şablon haline döndürüldü 🌿`);
        }

        // ═══ KUR'AN HATMİ — KONUM TAKİBİ ═══
        // Hatim çok uzun bir ibadettir: kalınan sure/ayet, listeler arasında
        // dolaşılsa ve uygulama kapanıp açılsa bile kaybolmayacak şekilde, veri
        // tazelemelerinden bağımsız ayrı bir kayıtta tutulur. (Paylaşılan hatim
        // listesi kopyalanmadan okunursa veri tazelemesi sayıları sıfırlayabiliyor;
        // bu bağımsız kayıt konumu garantiler.)
        const HATIM_KAYNAK_ID = 'kuran_hatmi';
        const HATIM_KAYNAK_ID_GUVENLI = 'cloud_kuran_hatmi';   // serverListSafeId önekli biçim
        const HATIM_KONUM_KEY = 'kuran_hatim_konum';
        let _hatimKonumImza = '';

        function hatimListeIdleri() {
            const idler = new Set([HATIM_KAYNAK_ID, HATIM_KAYNAK_ID_GUVENLI]);
            (state.lists || []).forEach(l => {
                if (!l) return;
                const lid = String(l.id || '');
                const kopyaKaynak = String(l.copiedFromSharedListId || '');
                if (lid === HATIM_KAYNAK_ID || lid.startsWith(HATIM_KAYNAK_ID_GUVENLI) ||
                    kopyaKaynak === HATIM_KAYNAK_ID || kopyaKaynak.startsWith(HATIM_KAYNAK_ID_GUVENLI) ||
                    kopyaKaynak === HATIM_KAYNAK_ID) idler.add(lid);
            });
            return idler;
        }
        function aktifListeHatimMi() {
            return !!(state && state.lists && hatimListeIdleri().has(String(state.activeListId || '')));
        }
        function hatimKonumuKaydet() {
            if (!aktifListeHatimMi()) return;
            const items = Array.isArray(state.items) ? state.items : [];
            if (!items.length) return;
            const imza = String(state.activeListId || '') + '|' + (Number(state.active) || 0) + '|' +
                (typeof duaAudioAyet === 'number' ? duaAudioAyet : 0);
            if (imza === _hatimKonumImza) return;   // değişiklik yok: diske dokunma
            _hatimKonumImza = imza;
            const idx = Math.max(0, Math.min(Number(state.active) || 0, items.length - 1));
            const kayit = {
                listeId: String(state.activeListId || ''),
                active: idx,
                ayet: (typeof duaAudioAyet === 'number' && duaAudioAyet > 0) ? duaAudioAyet : 0,
                updatedAt: new Date().toISOString()
            };
            const bayt = JSON.stringify(kayit);
            try { localStorage.setItem(HATIM_KONUM_KEY, bayt); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            try {
                const Fs = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem;
                if (Fs) Fs.writeFile({ path: 'hatim_konum.json', directory: 'DATA', encoding: 'utf8', data: bayt, recursive: true }).catch(() => { });
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }
        // Listeye dönüşte kayıtlı konumu uygular; uygulanan kaydı döndürür (yoksa null).
        function hatimKonumunuUygula(listId) {
            let kayit = null;
            try { kayit = JSON.parse(localStorage.getItem(HATIM_KONUM_KEY) || 'null'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            if (!kayit || String(kayit.listeId || '') !== String(listId || '')) return null;
            const lst = (state.lists || []).find(l => l.id === listId)
                || (state.selectedSharedList && state.selectedSharedList.id === listId ? state.selectedSharedList : null);
            if (!lst || !Array.isArray(lst.items) || !lst.items.length) return null;
            const idx = Math.max(0, Math.min(Number(kayit.active) || 0, lst.items.length - 1));
            if ((Number(lst.active) || 0) !== idx) {
                lst.active = idx;
                if (String(state.activeListId) === String(listId)) state.active = idx;
            }
            try {
                const curItem = resolveDuaItem(lst.items[idx]);
                kayit.sureAd = (curItem && (typeof getDuaNameValue === 'function' ? getDuaNameValue(curItem) : curItem.name)) || kayit.sureAd || '';
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            return kayit;
        }

        function listeTamamlandiMi(items) {
            if (!Array.isArray(items) || items.length === 0) return false;
            return items.every(it => Number(it && it.count || 0) >= Math.max(1, Number(it && it.goal) || 33));
        }

        function resetListProgressGroup(listOrId, options = {}) {
            const bumpGen = options.bumpGen !== false;
            const target = (typeof listOrId === 'string')
                ? ((state.lists || []).find(l => l && l.id === listOrId)
                    || (state.selectedSharedList && state.selectedSharedList.id === listOrId ? state.selectedSharedList : null)
                    || (typeof sharedLists !== 'undefined' && Array.isArray(sharedLists) ? sharedLists.find(l => l && l.id === listOrId) : null))
                : listOrId;
            if (!target) return false;

            const key = typeof templateListGroupKey === 'function' ? templateListGroupKey(target) : ('id:' + target.id);
            const isTemplateGroup = typeof key === 'string' && key.startsWith('template:');
            const pool = [
                ...(Array.isArray(state.lists) ? state.lists : []),
                ...(typeof sharedLists !== 'undefined' && Array.isArray(sharedLists) ? sharedLists : []),
                ...(state.selectedSharedList ? [state.selectedSharedList] : [])
            ].filter(Boolean);

            const seen = new Set();
            const groupMembers = [];
            pool.forEach(l => {
                if (seen.has(l)) return;
                if (l.id === target.id || (isTemplateGroup && typeof templateListGroupKey === 'function' && templateListGroupKey(l) === key)) {
                    seen.add(l);
                    groupMembers.push(l);
                }
            });
            if (!seen.has(target)) groupMembers.push(target);

            const maxGen = groupMembers.reduce((m, l) => Math.max(m, Math.max(0, Math.floor(Number(l.progressGen) || 0))), 0);
            const nextGen = bumpGen ? (maxGen + 1) : maxGen;
            const memberIds = new Set(groupMembers.map(l => String(l.id || '')));

            groupMembers.forEach(l => {
                if (Array.isArray(l.items)) {
                    l.items.forEach(it => { if (it && typeof it === 'object') it.count = 0; });
                }
                l.active = 0;
                if (bumpGen) l.progressGen = nextGen;
            });

            if (memberIds.has(String(state.activeListId || ''))) {
                if (Array.isArray(state.items)) {
                    state.items.forEach(it => { if (it && typeof it === 'object') it.count = 0; });
                }
                state.active = 0;
            }

            try {
                if (typeof HATIM_KONUM_KEY !== 'undefined') {
                    const hKey = localStorage.getItem(HATIM_KONUM_KEY);
                    if (hKey && memberIds.has(String(JSON.parse(hKey)?.listeId || ''))) {
                        localStorage.removeItem(HATIM_KONUM_KEY);
                    }
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            return true;
        }

        function cleanupCompletedAndDuplicateListProgress() {
            let changed = false;
            const lists = Array.isArray(state.lists) ? state.lists : [];
            const hasListCompletionRecord = (list) => {
                const statsMap = state && state.listCompletionStats && typeof state.listCompletionStats === 'object'
                    ? state.listCompletionStats : null;
                if (!statsMap || !list) return false;
                const checkId = (id) => {
                    const entry = statsMap[id];
                    return !!(entry && typeof entry === 'object' && Object.values(entry).some(v => Number(v) > 0));
                };
                if (checkId(list.id)) return true;
                if (typeof personalListGroups === 'function') {
                    const grp = personalListGroups(lists).find(g => g.members.some(m => m.id === list.id));
                    if (grp && grp.members.some(m => checkId(m.id))) return true;
                }
                return false;
            };
            const isStaleSyncResurrection = (l) => {
                if (!l || !Array.isArray(l.items) || l.items.length < 2) return false;
                if ((Number(l.active) || 0) !== 0) return false;
                const last = l.items[l.items.length - 1];
                if (Number(last && last.count || 0) !== 0) return false;
                const prevAllDone = l.items.slice(0, -1).every(it => Number(it && it.count || 0) >= Math.max(1, Number(it && it.goal) || 33));
                return prevAllDone && hasListCompletionRecord(l);
            };
            lists.forEach(l => {
                if (!l || l.id === 'list_sayac' || l.id === 'list_default' || l.autoSingleList) return;
                if (listeTamamlandiMi(l.items) || isStaleSyncResurrection(l)) {
                    resetListProgressGroup(l, { bumpGen: true });
                    changed = true;
                }
            });
            if (state.selectedSharedList && (listeTamamlandiMi(state.selectedSharedList.items) || isStaleSyncResurrection(state.selectedSharedList))) {
                resetListProgressGroup(state.selectedSharedList, { bumpGen: true });
                changed = true;
            }
            if (typeof personalListGroups === 'function') {
                personalListGroups(lists).forEach(group => {
                    if (!group || !Array.isArray(group.members) || group.members.length < 2) return;
                    const maxGen = group.members.reduce((m, l) => Math.max(m, Math.max(0, Math.floor(Number(l.progressGen) || 0))), 0);
                    group.members.forEach(m => {
                        const mGen = Math.max(0, Math.floor(Number(m.progressGen) || 0));
                        if (maxGen > 0 && mGen < maxGen) {
                            (m.items || []).forEach(it => { if (it && typeof it === 'object') it.count = 0; });
                            m.active = 0;
                            m.progressGen = maxGen;
                            changed = true;
                        } else if (m !== group.list && (Number(m.active) || 0) > 0 && !(m.items || []).some(it => Number(it && it.count || 0) > 0)) {
                            m.active = 0;
                            changed = true;
                        }
                    });
                });
            }
            return changed;
        }

        // ─── YARIM KALMIŞ LİSTE TESPİTİ ───
        // Listede gerçekten devam edilecek ilerleme var mı?
        // Sayaçların hepsi 0 iken konumun SON duada kalması, tamamlanıp sıfırlanmış bir
        // listenin kalıntısıdır; ilerleme sayılmaz. Aksi halde uygulama her açılışta
        // "kaldığınız yerden devam edeyim mi?" diye sorup son duayı gösterir.
        function listeIlerlemesiVarMi(items, activeIdx) {
            if (!Array.isArray(items) || items.length === 0) return false;
            if (listeTamamlandiMi(items)) return false;
            if (items.some(it => Number(it.count || 0) > 0)) return true;
            const idx = Number(activeIdx) || 0;
            return idx > 0 && idx < items.length - 1;
        }

        function setActiveListById(listId, options = {}) {
            ensureStateLists();
            const target = (state.selectedSharedList && state.selectedSharedList.id === listId)
                ? state.selectedSharedList
                : state.lists.find(l => l.id === listId);
            if (!target) return false;
            // Kişisel dualar telefonda değil, kullanıcının kendi Drive hesabında saklanır.
            if (listContainsPrivatePrayers(target) && !driveIsConnected() && !(currentUser && currentUser !== 'guest_user')) {
                promptLogin('🔒 Bu listede kişisel dualar var.<br><br>Kişisel dualarınız telefonunuzda saklanmaz, yalnızca kendi Google Drive alanınızda tutulur. Devam etmek için giriş yapın.');
                return false;
            }
            if (listContainsPrivatePrayers(target) && driveIsConnected()) {
                fetchPrivatePrayersFromDrive().catch(() => { });
            }

            // ─── BAŞTAN BAŞLA / KALDIĞIN YERDEN DEVAM KONTROLÜ ───
            const isSystemList = target.id === 'list_sayac' || target.id === 'list_default' || target.id === 'list_single_prayer';
            const hasItems = Array.isArray(target.items) && target.items.length > 0;
            const hasProgress = listeIlerlemesiVarMi(target.items, target.active);
            const isCompleted = hasItems && target.items.every(it => Number(it.count || 0) >= Number(it.goal || 33));

            if (!options.forceResume && !options.forceRestart && !options.skipPrompt && !isSystemList && (hasProgress || isCompleted)) {
                // Kullanıcıya sor: Kaldığı yerden mi devam etsin, baştan mı başlasın?
                window._pendingResumeListId = target.id;
                const modal = document.getElementById('resumeModeModal');
                const titleEl = document.getElementById('resumeModalTitle');
                const descEl = document.getElementById('resumeModalDesc');

                const listDisplayName = (typeof getLocalizedListName === 'function' ? getLocalizedListName(target) : target.name) || '';
                if (titleEl) {
                    titleEl.textContent = listDisplayName || (window.t ? window.t('modal_resume_title') : 'Tekrar Hoş Geldiniz');
                }
                if (descEl) {
                    if (isCompleted) {
                        descEl.textContent = window.t
                            ? window.t('modal_resume_completed_desc', { name: listDisplayName })
                            : `"${listDisplayName}" listesi tamamlanmış. Baştan başlamak ister misiniz?`;
                    } else {
                        descEl.textContent = window.t
                            ? window.t('modal_resume_list_desc', { name: listDisplayName })
                            : `"${listDisplayName}" listesinde ilerlemeniz var. Kaldığınız yerden devam etmek ister misiniz, yoksa baştan mı başlayalım?`;
                    }
                }
                if (modal) {
                    modal.style.display = 'flex';
                    modal.style.zIndex = '7500';
                    return false; // Kullanıcı seçim yapana kadar bekle
                }
            }

            if (options.forceRestart) {
                resetListProgressGroup(target, { bumpGen: true });
            }

            // Kişisel bir listeye geçilirken eski bulut (sanal) liste seçimini temizle
            if (target !== state.selectedSharedList) state.selectedSharedList = null;
            const prevActiveListId = state.activeListId;
            state.activeListId = target.id;
            state.isSinglePrayerMode = false;
            syncActiveListIntoState();
            // 📖 Hatim: kaldığı yerden devam
            let hatimDevamKaydi = null;
            if (!options.forceRestart) {
                try { hatimDevamKaydi = hatimKonumunuUygula(target.id); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            }
            if (!options.silentUI) {
                updateUI();
                if (target.id !== 'list_sayac' && typeof ensureVoiceListeningOnItemChange === 'function') {
                    try { ensureVoiceListeningOnItemChange(); } catch (_) {}
                }
                renderListManager();
                renderActiveListRows();
                if (state.autoFitEnabled) setTimeout(fitTextToScreen, 50);
                if (hatimDevamKaydi) {
                    const sureAdResolved = hatimDevamKaydi.sureAd || (window.t ? window.t('default_prayer_name') : 'sure');
                    const toastMsg = window.t
                        ? window.t('hatim_resuming_from', { name: sureAdResolved })
                        : ('📌 Hatim — kaldığınız yerden: ' + sureAdResolved);
                    showToast(toastMsg);
                    if (Number(hatimDevamKaydi.ayet) > 0) {
                        setTimeout(() => { try { ayetVurgula(Number(hatimDevamKaydi.ayet)); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }, 400);
                    }
                }
            }
            if (!options.skipSave) save(!!options.forceRestart);
            return true;
        }

        let _listViewMode = 'card';
        try {
            _listViewMode = localStorage.getItem('zikir_list_view_mode') || 'card';
        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        window._listViewMode = _listViewMode;

        function toggleListViewMode() {
            _listViewMode = _listViewMode === 'list' ? 'card' : 'list';
            window._listViewMode = _listViewMode;
            try {
                localStorage.setItem('zikir_list_view_mode', _listViewMode);
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            renderListManager();
        }
        window.toggleListViewMode = toggleListViewMode;

        let _templatesSectionOpen = false;

        function toggleTemplatesSection() {
            _templatesSectionOpen = !_templatesSectionOpen;
            const content = document.getElementById('templatesSectionContent');
            const chevron = document.getElementById('templatesChevron');
            if (content) content.style.display = _templatesSectionOpen ? 'block' : 'none';
            if (chevron) chevron.style.transform = _templatesSectionOpen ? 'rotate(180deg)' : 'rotate(0deg)';
        }
        window.toggleTemplatesSection = toggleTemplatesSection;

        function personalListCardProgress(lst) {
            const items = Array.isArray(lst.items) ? lst.items : [];
            const active = Math.max(0, Math.min(Number(lst.active) || 0, Math.max(0, items.length - 1)));
            const started = listeIlerlemesiVarMi(items, active);
            const done = items.filter(it => Number(it.count || 0) >= Math.max(1, Number(it.goal) || 33)).length;
            const fraction = items.reduce((sum, it) => sum + Math.min(1, Math.max(0, Number(it.count) || 0) / Math.max(1, Number(it.goal) || 33)), 0);
            return { total: items.length, done, started, complete: items.length > 0 && done === items.length, percent: items.length ? Math.round(fraction / items.length * 100) : 0 };
        }
        function renderPersonalListCard(lst, i) {
            const p = personalListCardProgress(lst);
            const t = (key, params) => window.t ? window.t(key, params) : key;
            const action = !p.total ? 'btn_add_dua' : p.complete ? 'list_restart' : p.started ? 'list_continue' : 'list_start';
            const id = escapeHtml(String(lst.id));
            return `<div class="list-card reading-list-card ${lst.id === state.activeListId ? 'active' : ''}" data-list-idx="${i}" data-list-id="${escapeHtml(id)}">
                <div class="reading-list-heading"><h3>${escapeHtml(getLocalizedListName(lst))} ${p.total && listeBugunTamamlandi(lst.id) ? `<span class="reading-list-done" role="img" aria-label="${escapeHtml(t('list_completed_today'))}" title="${escapeHtml(t('list_completed_today'))}">✓</span>` : ''}</h3><span class="drag-grip card-drag-handle" title="${t('drag_to_reorder')}" aria-hidden="true"></span></div>
                <p class="reading-list-count">${p.total} ${t('prayers_suffix')} <b aria-hidden="true">${(p.percent / 100).toLocaleString(window.I18N?.currentLang || 'tr', {style:'percent'})}</b></p>
                <div class="reading-list-progress" role="progressbar" aria-label="${escapeHtml(getLocalizedListName(lst))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.percent}"><span style="width:${p.percent}%"></span></div>
                <div class="reading-list-actions"><button type="button" class="btn-primary" data-on-click="openPersonalListForReadingFromCard">${t(action)}</button><button type="button" class="mini-btn" data-on-click="openListEditorFromCard">${t('btn_edit')}</button></div>
            </div>`;
        }
        function openPersonalListForReading(id) {

            const list = (state.lists || []).find(l => l.id === id);
            if (!list) return;
            const needsKuran = (list.items || []).some(it => /^k(?:d)?\d+$/.test(String(it.prayerId || it.id || '')));
            if (needsKuran && !window._kuranYuklendi) {
                return requestKuranSection(false).then(() => {
                    if (window._kuranYuklendi) return openPersonalListForReading(id);
                    showToast(window.t ? window.t('cloud_prayer_offline') : 'Veri yüklenemedi. İnternet bağlantınızı kontrol ediniz.', 5000);
                });
            }
            remindWuduForList(list);
            const p = personalListCardProgress(list);
            if (!p.total) { openListEditor(id); return; }
            const opened = setActiveListById(id, p.complete ? { forceRestart: true } : { forceResume: true });
            if (opened) closeList();
        }

        function renderListManager() {
            syncActiveListIntoState();
            ensureStateLists();
            if (document.documentElement.hasAttribute('data-tv-home')) return; // TV öğrenme ekranı açıkken gizli liste çizilmez
            const box = document.getElementById('listManagerRows');
            if (!box) return;

            // Görünüm düğmesini güncelle
            const toggleIcon = document.getElementById('listViewIcon');
            const toggleText = document.getElementById('listViewText');
            if (toggleIcon && toggleText) {
                if (_listViewMode === 'card') {
                    toggleIcon.textContent = '📋';
                    toggleText.textContent = (window.t ? window.t('view_mode_list') : 'Liste Görünümü');
                } else {
                    toggleIcon.textContent = '🎴';
                    toggleText.textContent = (window.t ? window.t('view_mode_card') : 'Kart Görünümü');
                }
            }
            // "Sade Sayaç" sanal listesi listede gösterilmez: uygulama zaten onunla açılır,
            // ana ekran (🏠) butonuyla geri dönülür.
            // "Genel Liste" (list_default) de kullanıcının listelerinde gösterilmez:
            // kullanıcı istemiyor, otomatik oluşturulan bu liste her zaman gizlenir.
            // "Tekli Başlat" ile açılan geçici listeler (autoSingleList) de gizlenir.
            const allLists = visiblePersonalLists().filter(l => l.id !== 'list_sayac' && l.id !== 'list_default' && !l.autoSingleList);
            const personalLists = allLists;
            // A template has one catalogue entry per source ID and appears
            // here only while no personal instance of that ID is present.
            const cloudLists = availableTemplateLists();
            let html = '';
            const _tMgr = (k, fallback) => (typeof window !== 'undefined' && window.t) ? window.t(k, fallback) : (fallback || k);

            if (personalLists.length === 0 && cloudLists.length === 0) {
                html = `<div style="opacity:0.7;padding:16px;text-align:center;font-size:0.85rem;border:1px dashed rgba(255,255,255,.15);border-radius:12px;">${_tMgr('no_lists_yet_prompt')}</div>`;
                box.innerHTML = html;
                return;
            }

            if (_listViewMode === 'card') {
                // ═══════════════ KART GÖRÜNÜMÜ ═══════════════
                if (personalLists.length > 0) {
                    html += `<div class="list-card-grid" id="personalCardsGrid">`;
                    html += personalLists.map(renderPersonalListCard).join('');
                    html += `</div>`;
                }

                // En alta hazır şablonlar bölümü (Varsayılan olarak KAPALI, tıklandığında aşağı açılır)
                if (cloudLists.length > 0) {
                    html += `<div style="margin:20px 0 10px;border-top:1px solid rgba(255,255,255,0.1);padding-top:12px;">
                        <button type="button" id="toggleTemplatesBtn" data-on-click="toggleTemplatesSection" style="width:100%;display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:11px 14px;color:var(--text);cursor:pointer;font-weight:700;font-size:0.88rem;transition:all 0.2s;">
                            <span style="display:inline-flex;align-items:center;gap:8px;color:var(--accent);">
                                <span>📋</span>
                                <span>${_tMgr('sec_ready_templates', 'Hazır Listelerden Ekle')}</span>
                                <span style="font-size:0.75rem;opacity:0.65;font-weight:normal;">(${cloudLists.length})</span>
                            </span>
                            <span id="templatesChevron" style="font-size:0.85rem;opacity:0.7;transition:transform 0.25s ease;display:inline-block;transform:${_templatesSectionOpen ? 'rotate(180deg)' : 'rotate(0deg)'};">▾</span>
                        </button>
                        <div id="templatesSectionContent" style="display:${_templatesSectionOpen ? 'block' : 'none'};margin-top:12px;">
                            <div class="list-card-grid">
                                ${cloudLists.map(lst => `
                                    <div class="list-card template-card" style="opacity:0.95;" data-on-click="previewSharedList" data-arg0="${escapeHtml(lst.id)}" title="${_tMgr('btn_preview', '👀 İncele')}">
                                        <div class="list-card-header">
                                            <span class="list-badge-chip shared">📋</span>
                                            <span class="list-card-count-chip">📿 ${lst.items.length} ${_tMgr('prayers_suffix', 'Dua')}</span>
                                        </div>
                                        <div class="list-card-body">
                                            <div class="list-card-title">${escapeHtml(getLocalizedListName(lst))}</div>
                                        </div>
                                        <div class="list-card-actions template-actions" data-stop="1">
                                            <button class="mini-btn list-card-preview-btn" data-on-click="previewSharedList" data-arg0="${escapeHtml(lst.id)}" title="${_tMgr('btn_preview', '👀 İncele')}">👀</button>
                                            <button class="mini-btn list-card-select-btn" data-on-click="copyCloudListDirect" data-arg0="${escapeHtml(lst.id)}" title="${_tMgr('btn_add_to_personal', 'Listelerime Ekle')}">${_tMgr('btn_card_add_template', '+ Ekle')}</button>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>`;
                }
            } else {
                // ═══════════════ LİSTE GÖRÜNÜMÜ (VARSAYILAN) ═══════════════
                if (personalLists.length > 0) {
                    html += personalLists.map(renderPersonalListCard).join('');
                }

                // En alta hazır şablonlar bölümü (Varsayılan olarak KAPALI, tıklandığında aşağı açılır)
                if (cloudLists.length > 0) {
                    html += `<div style="margin:20px 0 10px;border-top:1px solid rgba(255,255,255,0.1);padding-top:12px;">
                        <button type="button" id="toggleTemplatesBtn" data-on-click="toggleTemplatesSection" style="width:100%;display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:11px 14px;color:var(--text);cursor:pointer;font-weight:700;font-size:0.88rem;transition:all 0.2s;">
                            <span style="display:inline-flex;align-items:center;gap:8px;color:var(--accent);">
                                <span>📋</span>
                                <span>${_tMgr('sec_ready_templates', 'Hazır Listelerden Ekle')}</span>
                                <span style="font-size:0.75rem;opacity:0.65;font-weight:normal;">(${cloudLists.length})</span>
                            </span>
                            <span id="templatesChevron" style="font-size:0.85rem;opacity:0.7;transition:transform 0.25s ease;display:inline-block;transform:${_templatesSectionOpen ? 'rotate(180deg)' : 'rotate(0deg)'};">▾</span>
                        </button>
                        <div id="templatesSectionContent" style="display:${_templatesSectionOpen ? 'block' : 'none'};margin-top:12px;">
                            ${cloudLists.map(lst => `
                                <div class="list-item" style="opacity:0.92; margin-bottom:8px;">
                                    <div class="list-info">
                                        <div class="list-info-title">${escapeHtml(getLocalizedListName(lst))}</div>
                                        <div class="list-info-meta"><span class="list-badge">${lst.items.length} ${_tMgr('prayers_suffix', 'dua')}</span></div>
                                    </div>
                                    <div class="list-actions" style="width:auto; display:flex; flex-wrap:nowrap; gap:6px; align-items:center;">
                                        <button class="mini-btn" data-on-click="previewSharedList" data-arg0="${escapeHtml(lst.id)}">${_tMgr('btn_preview_short', '👀 İncele')}</button>
                                        <button class="mini-btn" style="background:var(--accent); color:white; border:none; font-weight:700;" data-on-click="copyCloudListDirect" data-arg0="${escapeHtml(lst.id)}">${_tMgr('btn_card_add_template', '+ Ekle')}</button>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>`;
                }
            }

            box.innerHTML = html;
            if (typeof initDragReorder === 'function') initDragReorder();
        }
        function createListFromInput() {
            ensureStateLists();
            const input = document.getElementById('newListName');
            const name = String(input?.value || '').trim() || `Liste ${state.lists.length + 1}`;
            const list = createEmptyList(name);
            state.lists.unshift(list); // yeni liste her zaman en üstte görünsün
            if (input) input.value = '';
            setActiveListById(list.id, { skipSave: true, silentUI: true, skipPrompt: true });
            save(true);
            openListEditor(list.id);
            toggleEditorAddChooser();
        }

        function renameList(listId) {
            ensureStateLists();
            const list = state.lists.find(l => l.id === listId);
            if (!list) return;
            const pTitle = window.t ? window.t('prompt_rename_list_title') : 'Liste Adını Değiştir';
            const pMsg = window.t ? window.t('prompt_rename_list_msg', { name: list.name || '' }) : 'Yeni liste adını girin:';
            openTextPrompt(pTitle, pMsg, list.name || '', (trimmed) => {
                if (!trimmed) return showToast(window.t ? window.t('toast_list_name_empty') : 'Liste adı boş olamaz');
                list.name = trimmed;
                renderListManager();
                save(true);
                showToast(window.t ? window.t('toast_list_name_updated') : 'Liste adı güncellendi');
            });
        }

        function deleteList(listId) {
            if (window.__TV_SILME_KAPALI__) return; // TV'de dua silme varsayılan olarak kapalı
            ensureStateLists();
            if (state.lists.length <= 1) return showToast(window.t ? window.t('toast_cannot_delete_last_list') : 'Son liste silinemez');
            const list = state.lists.find(l => l.id === listId);
            if (!list) return;
            if (!confirm(window.t ? window.t('confirm_delete_list_msg', { name: list.name }) : `"${list.name}" listesi silinsin mi?`)) return;
            if (typeof protectProgress === 'function' && !protectProgress('list', list.id)) return;
            removePersonalListGroup(list);
            if (!Array.isArray(state.deletedListIds)) state.deletedListIds = [];
            if (!state.deletedListIds.includes(listId)) state.deletedListIds.push(listId);
            if (list.templateSourceId && !state.deletedListIds.includes(list.templateSourceId)) {
                state.deletedListIds.push(list.templateSourceId);
            }
            if (list.copiedFromSharedListId && !state.deletedListIds.includes(list.copiedFromSharedListId)) {
                state.deletedListIds.push(list.copiedFromSharedListId);
            }
            if (state.activeListId === listId) {
                state.activeListId = state.lists.length > 0 ? state.lists[0].id : 'list_sayac';
            }
            syncActiveListIntoState();
            renderListManager();
            showList();
            save(true);
            showToast(window.t ? window.t('toast_list_deleted') : 'Liste silindi');
        }

        function renderStartupListRows() {
            ensureStateLists();
            const rows = document.getElementById('startupListRows');
            if (!rows) return;
            
            let html = '';
            // "Sade Sayaç" sanal listesi başlangıç listesi seçiminde gösterilmez
            // "Genel Liste" (list_default) de gösterilmez: kullanıcı istemiyor.
            const visibleLists = visiblePersonalLists().filter(l => l.id !== 'list_sayac' && l.id !== 'list_default');
            const _tS = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
            if (visibleLists.length > 0) {
                html += `<div style="margin: 10px 0 5px 0; font-size: 0.85rem; font-weight: bold; color: var(--accent); opacity: 0.8;">${_tS('sec_personal_lists', '👤 Kişisel Listeleriniz')}</div>`;
                html += visibleLists.map((lst) => `
                    <div class="list-item">
                        <div class="list-info"><b>${escapeHtml(getLocalizedListName(lst))}</b><br><span style="font-size:0.75rem;opacity:0.7;">${_tS('prayers_suffix', 'Dua')}: ${(lst.items||[]).length}</span></div>
                        <div class="list-actions"><button class="mini-btn" data-on-click="pickStartupList" data-arg0="${escapeHtml(lst.id)}">${_tS('btn_start_with_list', 'Bu listeyle başla')}</button></div>
                    </div>
                `).join('');
            }
            
            if (typeof sharedLists !== 'undefined' && sharedLists.length > 0) {
                html += `<div style="margin: 15px 0 5px 0; font-size: 0.85rem; font-weight: bold; color: var(--accent); opacity: 0.8;">${_tS('sec_ready_lists', '☁️ Hazır Listeler')}</div>`;
                html += availableTemplateLists().map((lst) => `
                    <div class="list-item" style="border-left: 3px solid var(--accent);">
                        <div class="list-info"><b>${escapeHtml(getLocalizedListName(lst))}</b><br><span style="font-size:0.75rem;opacity:0.7;">${_tS('prayers_suffix', 'Dua')}: ${(lst.items||[]).length}</span></div>
                        <div class="list-actions"><button class="mini-btn" data-on-click="pickStartupList" data-arg0="${escapeHtml(lst.id)}">${_tS('btn_start_with_list', 'Bu listeyle başla')}</button></div>
                    </div>
                `).join('');
            }
            
            rows.innerHTML = html;
        }

        function maybeAskStartupListSelection() {
            ensureStateLists();
            setActiveListById('list_sayac', { skipSave: true, skipPrompt: true });
        }

        function closeStartupListModal() {
            const modal = document.getElementById('startupListModal');
            if (modal) modal.style.display = 'none';
        }

        function pickStartupList(listId) {
            const sl = (typeof sharedLists !== 'undefined' ? sharedLists : []).find(l => l.id === listId);
            if (sl) {
                setActiveSharedList(sl.id);
            } else {
                setActiveListById(listId, { skipSave: false });
            }
            closeStartupListModal();
            showToast(window.t ? window.t('toast_list_selected') : 'Liste seçildi');
        }

        function saveCustomGoalToStorage(val) {
            const num = parseInt(val, 10);
            if (!isNaN(num) && num > 0) {
                try {
                    localStorage.setItem('zikir_last_custom_goal', String(num));
                    state.lastCustomGoal = num;
                } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
            }
        }


        function getLastCustomGoalFromStorage() {
            try {
                const saved = localStorage.getItem('zikir_last_custom_goal');
                if (saved && !isNaN(parseInt(saved, 10)) && parseInt(saved, 10) > 0) {
                    return parseInt(saved, 10);
                }
            } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
            return null;
        }

        function changeListFromSelect(listId) {
            state.isSinglePrayerMode = false;
            if (listId === 'list_sayac') {
                setActiveListById('list_sayac', { skipSave: false, skipPrompt: true });
            } else {
                const sl = (sharedLists || []).find(l => l.id === listId);
                if (sl) {
                    setActiveSharedList(sl.id);
                } else {
                    setActiveListById(listId, { skipSave: false });
                }
            }
            
            
            save();
            updateUI();
        }

        let _pendingGoal = null;

        function setCustomTarget(val) {
            const num = parseInt(val, 10);
            if (isNaN(num) || num < 1) return;
            saveCustomGoalToStorage(num);
            ensureStateLists();
            const it = (state.items && state.items.length > 0) ? state.items[state.active || 0] : null;
            const currentCount = it ? (Number(it.count) || 0) : 0;
            // Sayaç 0'da değilse sor; 0'daysa veya item yoksa direkt uygula
            if (currentCount > 0) {
                _pendingGoal = num;
                document.getElementById('goalChangeConfirmModal').style.display = 'flex';
                return;
            }
            _applyGoal(num, false);
        }

        function _applyGoal(num, keepCount) {
            ensureStateLists();
            if (!state.items || state.items.length === 0) {
                state.items = [{ id: 'sayac_default', name: 'Sade Sayaç', count: 0, goal: num, meaning: '', text: '' }];
            } else {
                const it = state.items[state.active || 0];
                if (it) {
                    it.goal = num;
                    if (!keepCount) it.count = 0;
                }
            }
            syncStateBackToActiveList();
            save();
            updateUI();
            showToast(window.t(keepCount ? 'toast_goal_set' : 'toast_goal_reset', { goal: num }));
        }

        function executeGoalChange(choice) {
            hideGoalChangeConfirm();
            if (_pendingGoal === null) return;
            _applyGoal(_pendingGoal, choice === 'continue');
            _pendingGoal = null;
        }

        function hideGoalChangeConfirm() {
            const m = document.getElementById('goalChangeConfirmModal');
            if (m) m.style.display = 'none';
        }

        function promptCustomTarget() {
            const currentGoal = (state.items && state.items.length > 0 ? state.items[state.active || 0].goal : null) || getLastCustomGoalFromStorage() || 33;
            const input = document.getElementById('customGoalInput');
            input.value = currentGoal;
            document.getElementById('customGoalModal').style.display = 'flex';
            setTimeout(() => { input.focus(); input.select(); }, 100);
        }

        function confirmCustomGoal() {
            const val = document.getElementById('customGoalInput').value;
            hideCustomGoalModal();
            if (val !== null && val.trim() !== '' && !isNaN(val)) {
                setCustomTarget(val);
            }
        }

        function hideCustomGoalModal() {
            document.getElementById('customGoalModal').style.display = 'none';
        }

        // ─── YARIM KALAN LİSTE UYARISI HATIRLAMA ───
        // Kullanıcı "Başlangıç Sayfasına Git" veya "Bu liste için bir daha sorma" derse
        // bu liste id'si saklanır ve her açılışta tekrar sorulmaz.
        function getDismissedResumeLists() {
            try {
                const raw = localStorage.getItem('zikir_dismissed_resume_lists');
                const arr = raw ? JSON.parse(raw) : [];
                return Array.isArray(arr) ? arr : [];
            } catch (e) { return []; }
        }

        function dismissResumeList(listId) {
            if (!listId) return;
            try {
                const arr = getDismissedResumeLists();
                if (!arr.includes(listId)) {
                    arr.push(listId);
                    localStorage.setItem('zikir_dismissed_resume_lists', JSON.stringify(arr));
                }
            } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
        }

        function dismissResumeForList() {
            // "Bu liste için bir daha sorma": uyarıyı kapat ve başlangıç sayfasına dön
            try {
                const saved = loadProgressFromPhone();
                if (saved && saved.activeListId) dismissResumeList(saved.activeListId);
            } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
            declineResumeAndGoHome();
        }

        // ── Yanlış dokunuş koruması (iki aşamalı onay) ──
        // Olumsuz seçenekler ("Hayır" / "bir daha sorma") ilk dokunuşta işlem YAPMAZ;
        // buton "Emin misiniz?" durumuna geçer, 4 sn içindeki ikinci dokunuş onaylar.
        let _resumeArmTimer = null;
        function disarmResumeConfirm() {
            if (_resumeArmTimer) { clearTimeout(_resumeArmTimer); _resumeArmTimer = null; }
            const b = document.getElementById('resumeDeclineBtn');
            if (b && b.dataset.armed === '1') {
                b.dataset.armed = '0';
                if (b.dataset.originalText) b.textContent = b.dataset.originalText;
                if (b.dataset.originalStyle !== undefined) b.setAttribute('style', b.dataset.originalStyle);
            }
        }
        function armResumeConfirm(btnId, confirmText, action) {
            const btn = document.getElementById(btnId);
            if (!btn) { action(); return; }
            if (btn.dataset.armed === '1') { // ikinci dokunuş: onaylandı
                disarmResumeConfirm();
                action();
                return;
            }
            disarmResumeConfirm();
            btn.dataset.armed = '1';
            btn.dataset.originalText = btn.textContent;
            btn.dataset.originalStyle = btn.getAttribute('style') || '';
            btn.textContent = confirmText;
            btn.setAttribute('style', btn.dataset.originalStyle + '; opacity:1; color:#e74c3c; font-weight:700;');
            _resumeArmTimer = setTimeout(disarmResumeConfirm, 4000);
        }
        function declineResumeWithConfirm() {
            const msg = (window.t ? window.t('btn_resume_decline_confirm') : 'Emin misiniz? Onaylamak için tekrar dokunun');
            armResumeConfirm('resumeDeclineBtn', msg, declineResumeAndGoHome);
        }

        function updateResumeModalText(targetList) {
            const titleEl = document.getElementById('resumeModalTitle');
            const descEl = document.getElementById('resumeModalDesc');
            const listDisplayName = (targetList && (typeof getLocalizedListName === 'function' ? getLocalizedListName(targetList) : targetList.name)) || '';
            const isGenericPlaceholder = /^(?:Liste \d+|Yedek Liste|Şablon Liste|Bulut Liste)$/.test(listDisplayName);
            const displayLabel = isGenericPlaceholder ? '' : listDisplayName;

            if (titleEl) {
                titleEl.textContent = window.t ? window.t('modal_resume_title') : 'Tekrar Hoş Geldiniz';
            }
            if (descEl) {
                if (displayLabel) {
                    descEl.textContent = window.t
                        ? window.t('modal_resume_list_desc', { name: displayLabel })
                        : `"${displayLabel}" listesinde ilerlemeniz var. Kaldığınız yerden devam etmek ister misiniz, yoksa baştan mı başlayalım?`;
                } else {
                    descEl.textContent = window.t ? window.t('modal_resume_desc') : 'Yarım kalmış bir zikir listeniz var. Kaldığınız yerden devam etmek ister misiniz, yoksa baştan mı başlayalım?';
                }
            }
        }

        function refreshResumeModalIfOpen() {
            const cleaned = typeof cleanupCompletedAndDuplicateListProgress === 'function'
                ? cleanupCompletedAndDuplicateListProgress()
                : false;
            const modal = document.getElementById('resumeModeModal');
            if (!modal || modal.style.display !== 'flex') {
                if (cleaned && typeof save === 'function') save(true);
                return;
            }
            const pendingId = window._pendingResumeListId;
            const deletedIds = new Set(Array.isArray(state.deletedListIds) ? state.deletedListIds.map(String) : []);
            const target = pendingId && !deletedIds.has(String(pendingId))
                ? ((state.lists || []).find(l => l && l.id === pendingId)
                    || (state.selectedSharedList && state.selectedSharedList.id === pendingId ? state.selectedSharedList : null))
                : null;
            const stillInProgress = !!(target && !target.autoSingleList && !target.completedSingleList
                && !listeTamamlandiMi(target.items)
                && listeIlerlemesiVarMi(target.items, target.active));
            if (!stillInProgress) {
                modal.style.display = 'none';
                window._pendingResumeListId = null;
                disarmResumeConfirm();
                if (state.activeListId === pendingId) maybeAskStartupListSelection();
                if (cleaned && typeof save === 'function') save(true);
                return;
            }
            updateResumeModalText(target);
            if (cleaned && typeof save === 'function') save(true);
        }

        function maybeAskSessionStartChoice() {
            if (!window.shouldAskSessionStartChoice) {
                maybeAskStartupListSelection();
                return;
            }
            window.shouldAskSessionStartChoice = false;

            try { localStorage.removeItem('zikir_dismissed_resume_lists'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }

            ensureStateLists();
            const cleaned = cleanupCompletedAndDuplicateListProgress();
            const savedProgress = loadProgressFromPhone();
            const deletedIds = new Set(Array.isArray(state.deletedListIds) ? state.deletedListIds.map(String) : []);

            const isEligible = (l) => !!(l && l.id && l.id !== 'list_sayac' && l.id !== 'list_default'
                && !l.autoSingleList && !l.completedSingleList && !deletedIds.has(String(l.id))
                && Array.isArray(l.items) && l.items.length > 0);

            const visibleLists = (typeof visiblePersonalLists === 'function' ? visiblePersonalLists(state.lists || []) : (state.lists || []))
                .filter(isEligible);
            const candidates = [...visibleLists];
            if (state.selectedSharedList && isEligible(state.selectedSharedList)) {
                const sKey = typeof templateListGroupKey === 'function' ? templateListGroupKey(state.selectedSharedList) : ('id:' + state.selectedSharedList.id);
                if (!candidates.some(c => c.id === state.selectedSharedList.id || (typeof templateListGroupKey === 'function' && templateListGroupKey(c) === sKey))) {
                    candidates.push(state.selectedSharedList);
                }
            }

            // Aktif liste varsa önce onun grubunu kontrol et, yoksa görünür listeler arasında yarım kalanı ara
            const preferredId = (state && state.activeListId && state.activeListId !== 'list_sayac')
                ? state.activeListId
                : (savedProgress && savedProgress.activeListId && savedProgress.activeListId !== 'list_sayac' ? savedProgress.activeListId : null);

            let targetList = null;
            if (preferredId && !deletedIds.has(String(preferredId))) {
                const direct = candidates.find(l => l.id === preferredId);
                if (direct) {
                    if (listeIlerlemesiVarMi(direct.items, direct.active) && !listeTamamlandiMi(direct.items)) {
                        targetList = direct;
                    }
                } else if (typeof personalListGroups === 'function') {
                    const grp = personalListGroups(state.lists || []).find(g => g.members.some(m => m.id === preferredId));
                    if (grp && isEligible(grp.list) && listeIlerlemesiVarMi(grp.list.items, grp.list.active) && !listeTamamlandiMi(grp.list.items)) {
                        targetList = grp.list;
                    }
                }
            }

            if (!targetList) {
                targetList = candidates.find(l => listeIlerlemesiVarMi(l.items, l.active) && !listeTamamlandiMi(l.items)) || null;
            }

            if (cleaned) {
                if (!targetList && state.activeListId !== 'list_sayac') {
                    state.activeListId = 'list_sayac';
                    syncActiveListIntoState();
                }
                if (typeof save === 'function') save(true);
            }

            if (targetList) {
                window._pendingResumeListId = targetList.id;
                const modal = document.getElementById('resumeModeModal');
                updateResumeModalText(targetList);

                if (modal) {
                    modal.style.display = 'flex';
                    modal.style.zIndex = '7500';
                } else {
                    continueFromLastSession();
                }
            } else {
                maybeAskStartupListSelection();
            }
        }

        function continueFromLastSession() {
            const modal = document.getElementById('resumeModeModal');
            if (modal) modal.style.display = 'none';
            disarmResumeConfirm();

            ensureStateLists();
            const targetId = window._pendingResumeListId;
            window._pendingResumeListId = null;

            if (targetId) {
                setActiveListById(targetId, { forceResume: true });
                const listModal = document.getElementById('listModal');
                if (listModal) listModal.style.display = 'none';
                showToast(window.t ? window.t('resuming_session') : 'Kaldığınız yerden devam ediliyor 🌿');
                return;
            }

            // Telefondan kaydedilen ilerlemeyi yükle ve uygula
            const savedProgress = loadProgressFromPhone();
            if (savedProgress) {
                if (savedProgress.lists) {
                    const sayac = savedProgress.lists.find(l => l.id === 'list_sayac');
                    if (sayac && Array.isArray(sayac.items)) {
                        sayac.items.forEach(it => it.count = 0);
                    }
                }
                applyProgressToState(savedProgress);
                syncActiveListIntoState();
                updateUI();
                const when = savedProgress.savedAt
                    ? new Date(savedProgress.savedAt).toLocaleTimeString(window.I18N && window.I18N.currentLang ? window.I18N.currentLang : undefined, { hour: '2-digit', minute: '2-digit' })
                    : '';
                const resumeMsg = when
                    ? (window.t ? window.t('resuming_session_with_time', { time: when }) : ('Kaldığınız yerden devam ediliyor (' + when + ') 🌿'))
                    : (window.t ? window.t('resuming_session') : 'Kaldığınız yerden devam ediliyor 🌿');
                showToast(resumeMsg);
            } else {
                showToast(window.t ? window.t('resuming_session') : 'Kaldığınız yerden devam ediliyor 🌿');
                maybeAskStartupListSelection();
            }
        }

        function restartFromBeginning() {
            const modal = document.getElementById('resumeModeModal');
            if (modal) modal.style.display = 'none';
            disarmResumeConfirm();
            window.shouldAskSessionStartChoice = false;

            ensureStateLists();
            const listId = window._pendingResumeListId || state.activeListId;
            window._pendingResumeListId = null;

            if (listId && listId !== 'list_sayac') {
                setActiveListById(listId, { forceRestart: true });
                const listModal = document.getElementById('listModal');
                if (listModal) listModal.style.display = 'none';
                showToast(window.t ? window.t('toast_restarted_from_beginning') : 'Liste baştan başlatıldı (sayaçlar sıfırlandı) 🌿');
                return;
            }

            // Genel sıfırlama (tüm listeler ve sayaçlar)
            if (Array.isArray(state.lists)) {
                state.lists.forEach(lst => {
                    if (lst && Array.isArray(lst.items)) {
                        lst.items.forEach(it => { it.count = 0; });
                        lst.active = 0;
                        lst.progressGen = Math.max(0, Math.floor(Number(lst.progressGen) || 0)) + 1;
                    }
                });
            }
            if (state.selectedSharedList && Array.isArray(state.selectedSharedList.items)) {
                state.selectedSharedList.items.forEach(it => { it.count = 0; });
                state.selectedSharedList.active = 0;
                state.selectedSharedList.progressGen = Math.max(0, Math.floor(Number(state.selectedSharedList.progressGen) || 0)) + 1;
            }
            state.active = 0;
            if (Array.isArray(state.items)) {
                state.items.forEach(it => { it.count = 0; });
            }
            try { localStorage.removeItem(HATIM_KONUM_KEY); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            syncActiveListIntoState();
            updateUI();
            saveProgressToPhone();
            save(true);
            const listModal = document.getElementById('listModal');
            if (listModal) listModal.style.display = 'none';
            showToast(window.t ? window.t('toast_restarted_from_beginning') : 'Liste baştan başlatıldı (sayaçlar sıfırlandı) 🌿');
        }

        function declineResumeAndGoHome() {
            const modal = document.getElementById('resumeModeModal');
            if (modal) modal.style.display = 'none';
            window._pendingResumeListId = null;
            disarmResumeConfirm();
            window.shouldAskSessionStartChoice = false;

            maybeAskStartupListSelection();
            showToast(window.t ? window.t('btn_resume_decline') : 'Başlangıç sayfasına yönlendirildi');
        }

        const IS_LIVE_SERVER = (location.port === '5500');

        function isMobileClient() {
            const ua = navigator.userAgent || '';
            return /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua);
        }

        function isPrivateLanHost(hostname) {
            if (!hostname) return false;
            if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return true;
            if (hostname === '192.168.1.17') return true;
            return /^10\./.test(hostname)
                || /^192\.168\./.test(hostname)
                || /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname);
        }

        

        

        function clearLocalStateCache() {
            // GİZLİLİK: GitHub'dan indirilen dualar telefonda KALICI olarak
            // saklanamaz. Eski sürümlerin GITHUB_CACHE önbelleği (tam dua
            // metinleri içerir) açılışta silinir; dualar artık yalnızca RAM'de
            // tutulur ve her açılışta ağdan yüklenir.
            try { localStorage.removeItem('GITHUB_CACHE'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        // İki istatistik objesini birleştirir: her anahtar için büyük değer kazanır.
        function mergeMax(a, b) {
            const out = (a && typeof a === 'object') ? { ...a } : {};
            if (b && typeof b === 'object') {
                Object.keys(b).forEach(k => {
                    out[k] = Math.max(Number(out[k]) || 0, Number(b[k]) || 0);
                });
            }
            return out;
        }

        // ─── İSTATİSTİK KASASI ──────────────────────────────────────────────
        // Günlük sayaç geçmişi, dua bazlı geçmiş, vakit ve tamamlama sayaçları
        // kendi kalıcı deposunda tutulur. Şablon/dua yenilemesi, bulut
        // uygulaması veya sürüm güncellemesi sırasında durum yeniden kurulsa
        // bile kasa biriktirilmiş değerleri geri yükler. Kasa YALNIZCA büyür;
        // "Tümünü Sıfırla" ile temizlenir. İçerik yalnızca sayısal.
        const STATS_VAULT_KEY = 'zikir_stats_vault_v1';
        function statsVaultBos() {
            return { lists: {}, timeStats: {}, listCompletionStats: {}, listTimeStats: {} };
        }
        function statsVaultOku() {
            try {
                const raw = localStorage.getItem(STATS_VAULT_KEY);
                const data = raw ? JSON.parse(raw) : null;
                if (!data || typeof data !== 'object') return statsVaultBos();
                return {
                    lists: (data.lists && typeof data.lists === 'object') ? data.lists : {},
                    timeStats: (data.timeStats && typeof data.timeStats === 'object') ? data.timeStats : {},
                    listCompletionStats: (data.listCompletionStats && typeof data.listCompletionStats === 'object') ? data.listCompletionStats : {},
                    listTimeStats: (data.listTimeStats && typeof data.listTimeStats === 'object') ? data.listTimeStats : {}
                };
            } catch (_) { return statsVaultBos(); }
        }
        // Tarih → sayaç haritasını birleştirir (büyük değer kazanır).
        function statsHaritaBirlestir(hedef, gelen) {
            const out = (hedef && typeof hedef === 'object') ? { ...hedef } : {};
            if (!gelen || typeof gelen !== 'object') return out;
            Object.keys(gelen).forEach(k => {
                out[k] = Math.max(Number(out[k]) || 0, Number(gelen[k]) || 0);
            });
            return out;
        }
        // itemStats: tarih → { duaId: sayaç } — gün gün birleştirilir.
        function itemStatsBirlestir(hedef, gelen) {
            const out = (hedef && typeof hedef === 'object') ? { ...hedef } : {};
            if (!gelen || typeof gelen !== 'object') return out;
            Object.keys(gelen).forEach(date => {
                const gun = (out[date] && typeof out[date] === 'object') ? out[date] : {};
                out[date] = statsHaritaBirlestir(gun, gelen[date]);
            });
            return out;
        }
        // Kasadaki değerleri duruma geri yükler (yalnızca büyüterek).
        function statsVaultUygula(kasa) {
            try {
                const vault = kasa || statsVaultOku();
                if (!vault || typeof vault !== 'object') return false;
                let degisti = false;
                const listeler = [...(state.lists || [])];
                if (typeof sharedLists !== 'undefined' && Array.isArray(sharedLists)) listeler.push(...sharedLists);
                if (state.selectedSharedList) listeler.push(state.selectedSharedList);
                Object.keys(vault.lists || {}).forEach(id => {
                    const kayit = vault.lists[id];
                    if (!kayit || typeof kayit !== 'object') return;
                    const liste = listeler.find(l => l && String(l.id) === String(id));
                    // Liste yoksa kasa kaydı saklanır; liste geri geldiğinde
                    // istatistikleriyle birlikte döner.
                    if (!liste) return;
                    const yeniStats = statsHaritaBirlestir(liste.stats || {}, kayit.stats || {});
                    const yeniItem = itemStatsBirlestir(liste.itemStats || {}, kayit.itemStats || {});
                    if (JSON.stringify(yeniStats) !== JSON.stringify(liste.stats || {})) degisti = true;
                    if (JSON.stringify(yeniItem) !== JSON.stringify(liste.itemStats || {})) degisti = true;
                    liste.stats = yeniStats;
                    liste.itemStats = yeniItem;
                });
                // timeStats: tarih → saniye (düz harita)
                const yeniZaman = statsHaritaBirlestir(state.timeStats || {}, vault.timeStats || {});
                if (JSON.stringify(yeniZaman) !== JSON.stringify(state.timeStats || {})) degisti = true;
                state.timeStats = yeniZaman;
                // listCompletionStats / listTimeStats: listeId → tarih → sayaç
                ['listCompletionStats', 'listTimeStats'].forEach(ad => {
                    const kasaHarita = vault[ad] || {};
                    if (!state[ad] || typeof state[ad] !== 'object') state[ad] = {};
                    Object.keys(kasaHarita).forEach(lid => {
                        const yeni = statsHaritaBirlestir(state[ad][lid] || {}, kasaHarita[lid] || {});
                        if (JSON.stringify(yeni) !== JSON.stringify(state[ad][lid] || {})) degisti = true;
                        state[ad][lid] = yeni;
                    });
                });
                return degisti;
            } catch (_) { return false; }
        }
        // Durumdaki istatistikleri kasaya yazar (yalnızca büyüterek).
        function statsVaultKaydet() {
            try {
                const kasa = statsVaultOku();
                const listeler = [...(state.lists || [])];
                if (typeof sharedLists !== 'undefined' && Array.isArray(sharedLists)) listeler.push(...sharedLists);
                if (state.selectedSharedList) listeler.push(state.selectedSharedList);
                listeler.forEach(l => {
                    if (!l || !l.id) return;
                    const id = String(l.id);
                    const mevcut = (kasa.lists[id] && typeof kasa.lists[id] === 'object') ? kasa.lists[id] : {};
                    kasa.lists[id] = {
                        stats: statsHaritaBirlestir(mevcut.stats || {}, l.stats || {}),
                        itemStats: itemStatsBirlestir(mevcut.itemStats || {}, l.itemStats || {})
                    };
                });
                const yeniZaman = statsHaritaBirlestir(kasa.timeStats || {}, state.timeStats || {});
                kasa.timeStats = yeniZaman;
                ['listCompletionStats', 'listTimeStats'].forEach(ad => {
                    const kaynak = (state[ad] && typeof state[ad] === 'object') ? state[ad] : {};
                    const hedef = (kasa[ad] && typeof kasa[ad] === 'object') ? kasa[ad] : {};
                    Object.keys(kaynak).forEach(lid => {
                        hedef[lid] = statsHaritaBirlestir(hedef[lid] || {}, kaynak[lid] || {});
                    });
                    kasa[ad] = hedef;
                });
                localStorage.setItem(STATS_VAULT_KEY, JSON.stringify(kasa));
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }
        function statsVaultTemizle() {
            try { localStorage.removeItem(STATS_VAULT_KEY); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        // İLERLEME KAYIT SİSTEMİ (sadece dua ID + sayaç, metin asla kaydedilmez)
        const PROGRESS_KEY = 'zikir_progress_v2';

        // --- NATIVE STORAGE YEDEKLERİ ---
        const NATIVE_PROGRESS_FILE = "zikir_progress_v2_auto.json";
        const NATIVE_SETTINGS_FILE = "zikir_settings_v2_auto.json";
        let _lastNativeSaveStr = "";
        let _lastNativeSettingsSaveStr = "";

        async function restoreSettingsFromNativeStorage() {
            try {
                const isNative = window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform();
                if (!isNative) return;
                const { Filesystem } = window.Capacitor.Plugins;
                if (!Filesystem) return;

                const readPromise = Filesystem.readFile({
                    path: NATIVE_SETTINGS_FILE,
                    directory: "DATA",
                    encoding: "utf8"
                });
                const result = await Promise.race([readPromise, new Promise((_, r) => setTimeout(() => r(new Error("timeout")), 4000))]);
                
                if (result && result.data) {
                    // Native yedek SADECE yereldekinden daha yeniyse uygulanır.
                    // Damgasız/bayat native kopya, telefonda saklanan güncel
                    // ayarları (renk, tema, font vb.) EZMEMELİ.
                    let nativeSettings = null;
                    try { nativeSettings = JSON.parse(result.data); } catch (_) { nativeSettings = null; }
                    const localRaw = localStorage.getItem('zikir_app_ui_settings');
                    let shouldApply = false;
                    if (nativeSettings && nativeSettings.savedAt) {
                        if (!localRaw) {
                            shouldApply = true;
                        } else {
                            try {
                                const localSettings = JSON.parse(localRaw);
                                if (!localSettings || !localSettings.savedAt || new Date(localSettings.savedAt) < new Date(nativeSettings.savedAt)) {
                                    shouldApply = true;
                                }
                            } catch (_) { shouldApply = true; }
                        }
                    }
                    if (shouldApply) {
                        let dataToStore = result.data;
                        if (nativeSettings && nativeSettings.driveRefreshToken) {
                            try {
                                if (typeof state !== 'undefined' && state && !state.driveRefreshToken) {
                                    state.driveRefreshToken = nativeSettings.driveRefreshToken;
                                }
                                if (typeof saveDriveRefreshTokenSecurely === 'function') {
                                    saveDriveRefreshTokenSecurely(nativeSettings.driveRefreshToken);
                                }
                                delete nativeSettings.driveRefreshToken;
                                dataToStore = JSON.stringify(nativeSettings);
                            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                        }
                        localStorage.setItem('zikir_app_ui_settings', dataToStore);
                        _lastNativeSettingsSaveStr = dataToStore;
                        window.__debugLog && window.__debugLog("Kalıcı hafızadaki ayarlar yüklendi.");
                    }
                }
            } catch (err) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(err); }
        }

        async function saveSettingsToNativeStorage() {
            try {
                const isNative = window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform();
                if (!isNative) return;
                const { Filesystem } = window.Capacitor.Plugins;
                if (!Filesystem) return;

                const raw = localStorage.getItem('zikir_app_ui_settings');
                if (!raw) return;
                
                if (raw === _lastNativeSettingsSaveStr) return;

                await Filesystem.writeFile({
                    path: NATIVE_SETTINGS_FILE,
                    data: raw,
                    directory: 'DATA',
                    encoding: 'utf8'
                });
                _lastNativeSettingsSaveStr = raw;
            } catch (err) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(err); }
        }

        async function restoreProgressFromNativeStorage() {
            try {
                const isNative = window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform();
                if (!isNative) return;
                const { Filesystem } = window.Capacitor.Plugins;
                if (!Filesystem) return;

                const readPromise = Filesystem.readFile({
                    path: NATIVE_PROGRESS_FILE,
                    directory: "DATA",
                    encoding: "utf8"
                });
                const result = await Promise.race([readPromise, new Promise((_, r) => setTimeout(() => r(new Error("timeout")), 4000))]);
                
                if (result && result.data) {
                    const cleaned = PhonePrivacy.cleanRaw(result.data);
                    if (cleaned !== result.data) {
                        await Filesystem.writeFile({ path: NATIVE_PROGRESS_FILE, directory: "DATA", encoding: "utf8", data: cleaned });
                    }
                    result.data = cleaned;
                    let nativeData = null;
                    try { nativeData = JSON.parse(result.data); } catch (_) { nativeData = null; }
                    const localRaw = localStorage.getItem(PROGRESS_KEY);
                    // Native yedek SADECE zaman damgası yereldekinden daha yeniyse
                    // (veya yerelde hiç kayıt yoksa) uygulanır. Damgasız eski yedek,
                    // telefondaki güncel istatistikleri/sayaçları ASLA ezmemeli.
                    let shouldOverwriteLocal = false;
                    if (nativeData && nativeData.savedAt) {
                        if (!localRaw) {
                            shouldOverwriteLocal = true;
                        } else {
                            try {
                                const localData = JSON.parse(localRaw);
                                if (!localData || !localData.savedAt || new Date(localData.savedAt) < new Date(nativeData.savedAt)) {
                                    shouldOverwriteLocal = true;
                                }
                            } catch (_) { shouldOverwriteLocal = true; }
                        }
                    }
                    if (shouldOverwriteLocal) {
                        localStorage.setItem(PROGRESS_KEY, result.data);
                        _lastNativeSaveStr = result.data;
                        window.__debugLog && window.__debugLog("Kalıcı hafızadaki istatistikler yüklendi.");
                    }
                }
            } catch (err) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(err); }
        }

        async function saveProgressToNativeStorage() {
            try {
                const isNative = window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform();
                if (!isNative) return;
                const { Filesystem } = window.Capacitor.Plugins;
                if (!Filesystem) return;

                const storedRaw = localStorage.getItem(PROGRESS_KEY);
                if (!storedRaw) return;
                const raw = PhonePrivacy.cleanRaw(storedRaw);
                
                if (raw === _lastNativeSaveStr) return;

                await Filesystem.writeFile({
                    path: NATIVE_PROGRESS_FILE,
                    data: raw,
                    directory: 'DATA',
                    encoding: 'utf8'
                });
                _lastNativeSaveStr = raw;
            } catch (err) {
                notifyStorageFailure(err);
            }
        }
        
        function startNativeAutoSaveInterval() {
            setInterval(() => {
                saveProgressToNativeStorage();
                saveSettingsToNativeStorage();
            }, 10000);
        }
        // --- NATIVE STORAGE YEDEKLERİ SONU ---

        function saveProgressToPhone() {
            try {
                if (!state || !Array.isArray(state.lists)) return;
                // Sadece ID tabanlı ilerleme bilgisi kaydet, metin/anlam asla kaydedilmez
                const listsToSave = [...state.lists];
                if (typeof sharedLists !== 'undefined' && Array.isArray(sharedLists)) {
                    sharedLists.forEach(sl => {
                        if (!listsToSave.some(l => l.id === sl.id)) {
                            listsToSave.push(sl);
                        }
                    });
                }
                if (state.selectedSharedList && !listsToSave.some(l => l.id === state.selectedSharedList.id)) {
                    listsToSave.push(state.selectedSharedList);
                }

                const progressData = {
                    activeListId: state.activeListId || '',
                    savedAt: new Date().toISOString(),
                    deletedListIds: [...(state.deletedListIds || [])],
                    pendingStatsReset: !!state.pendingStatsReset,
                    pendingStatsResetAt: state.pendingStatsResetAt || '',
                    pendingAbsoluteImport: !!state.pendingAbsoluteImport,
                    lists: listsToSave.map(lst => ({
                        id: lst.id,
                        // List names remain in memory/cloud only.
                        templateSourceId: lst.templateSourceId || lst.copiedFromSharedListId || '',
                        copiedFromSharedListId: lst.copiedFromSharedListId || lst.templateSourceId || '',
                        autoImportedTemplate: !!lst.autoImportedTemplate,
                        userModified: !!lst.userModified,
                        autoSingleList: !!lst.autoSingleList,
                        completedSingleList: !!lst.completedSingleList,
                        progressGen: Math.max(0, Math.floor(Number(lst.progressGen) || 0)),
                        active: Math.max(0, Number(lst.active) || 0),
                        items: Array.isArray(lst.items) ? lst.items.map(it => ({
                            id: it.id || it.prayerId || '',
                            prayerId: it.prayerId || it.id || '',
                            count: Math.max(0, Number(it.count) || 0),
                            goal: normalizeGoal(it.goal)
                        })) : [],
                        stats: (lst.stats && typeof lst.stats === 'object') ? lst.stats : {},
                        itemStats: (lst.itemStats && typeof lst.itemStats === 'object') ? lst.itemStats : {}
                    })),
                    timeStats: (state.timeStats && typeof state.timeStats === 'object') ? state.timeStats : {},
                    listCompletionStats: (state.listCompletionStats && typeof state.listCompletionStats === 'object') ? state.listCompletionStats : {},
                    listTimeStats: (state.listTimeStats && typeof state.listTimeStats === 'object') ? state.listTimeStats : {},
                    // Kaza namazı takibi: yalnızca sayısal alanlar (gizlilik ilkesi)
                    kazaDebt: normalizeKazaData(state.kazaDebt)
                };
                localStorage.setItem(PROGRESS_KEY, JSON.stringify(progressData));
                // Verinin kaydedildiği an bellekte de tutulur (eşitleme damgası).
                state.savedAt = progressData.savedAt;
                // İstatistik kasanı güncelle: durum yeniden kurulsa bile
                // geçmiş burada birikir.
                statsVaultKaydet();
            } catch (e) { notifyStorageFailure(e); }
        }

        function loadProgressFromPhone() {
            try {
                const raw = localStorage.getItem(PROGRESS_KEY);
                if (!raw) return null;
                const data = JSON.parse(raw);
                if (!data || typeof data !== 'object' || !Array.isArray(data.lists)) return null;
                return data;
            } catch (_) { return null; }
        }

        // Telefon yedeğinden (yalnızca liste id + liste adı + dua idleri) kaybolan
        // kişisel listeleri yeniden kurar. Dua adları/metinleri telefonda ASLA
        // saklanmaz; isimler havuzdan (GitHub/custom_prayers) eşlenerek doldurulur.
        function restoreListsFromPhoneBackup() {
            try {
                const backup = loadProgressFromPhone();
                if (!backup || !Array.isArray(backup.lists) || backup.lists.length === 0) return 0;
                if (!state || !Array.isArray(state.lists)) return 0;
                state.deletedListIds = [...new Set([...(state.deletedListIds || []), ...(backup.deletedListIds || [])])];
                if (backup.pendingStatsReset) state.pendingStatsReset = true;
                if (backup.pendingStatsResetAt) state.pendingStatsResetAt = backup.pendingStatsResetAt;
                // Telefon yedeğinden geri yüklenen istatistikler mutlaktır.
                if (backup.pendingAbsoluteImport) state.pendingAbsoluteImport = true;
                state.lists = state.lists.filter(l => !state.deletedListIds.includes(l.id));
                const existingIds = new Set(state.lists.map(l => String(l.id || '')));
                const poolMap = new Map((Array.isArray(prayerPool) ? prayerPool : []).map(p => [String(p.id || ''), p]));
                // Kullanıcının bilerek sildiği listeler asla geri getirilmez:
                // deletedListIds, silme anında state'e işlenip buluta da yazılır;
                // böylece başka cihazın telefon yedeğindeki eski kopya bile geri yüklenmez.
                const deletedIds = new Set(Array.isArray(state.deletedListIds) ? state.deletedListIds.map(String) : []);
                let restored = 0;
                backup.lists.forEach(sl => {
                    const id = String(sl.id || '');
                    if (!id || id === 'list_sayac' || existingIds.has(id) || deletedIds.has(id)) return;
                    const items = (Array.isArray(sl.items) ? sl.items : []).filter(it => it && typeof it === 'object').map(it => {
                        const pId = String(it.prayerId || it.id || '');
                        const poolItem = poolMap.get(pId);
                        const base = {
                            id: String(it.id || pId || generateId()),
                            prayerId: pId,
                            name: poolItem?.name || '',
                            goal: Math.max(1, Number(it.goal) || Number(poolItem?.goal) || 33),
                            count: Math.max(0, Number(it.count) || 0)
                        };
                        if (poolItem) {
                            if (poolItem.text !== undefined) base.text = poolItem.text;
                            if (poolItem.meaning !== undefined) base.meaning = poolItem.meaning;
                            if (poolItem.arabic !== undefined) base.arabic = poolItem.arabic;
                            if (poolItem.source !== undefined) base.source = poolItem.source;
                            if (poolItem.names) base.names = poolItem.names;
                            if (poolItem.texts) base.texts = poolItem.texts;
                            if (poolItem.meanings) base.meanings = poolItem.meanings;
                        }
                        return base;
                    });
                    state.lists.push({
                        id,
                        name: String(sl.name || 'Yedek Liste'),
                        templateSourceId: sl.templateSourceId || sl.copiedFromSharedListId || '',
                        copiedFromSharedListId: sl.copiedFromSharedListId || sl.templateSourceId || '',
                        items,
                        active: Math.max(0, Math.min(Number(sl.active) || 0, Math.max(0, items.length - 1))),
                        stats: (sl.stats && typeof sl.stats === 'object') ? sl.stats : {},
                        itemStats: (sl.itemStats && typeof sl.itemStats === 'object') ? sl.itemStats : {},
                        autoSingleList: !!sl.autoSingleList,
                        completedSingleList: !!sl.completedSingleList,
                        progressGen: Math.max(0, Math.floor(Number(sl.progressGen) || 0)),
                        restoredFromPhone: true
                    });
                    existingIds.add(id);
                    restored++;
                });
                if (restored > 0 && (!state.activeListId || !state.lists.some(l => l.id === state.activeListId))) {
                    const first = state.lists.find(l => l.id !== 'list_default' && l.id !== 'list_sayac');
                    if (first) state.activeListId = first.id;
                }
                // Kaza namazı takibi (sayısal veri; mevcut kayıt yoksa uygula)
                if (backup.kazaDebt && !state.kazaDebt) {
                    state.kazaDebt = normalizeKazaData(backup.kazaDebt);
                }
                return restored;
            } catch (_) { return 0; }
        }

        function applyProgressToState(progressData) {
            // Mevcut state'deki listelere sadece sayaç/indeks bilgilerini uygula
            // Dua metinleri GitHub'dan gelir, buradan asla okunmaz
            if (!progressData || !Array.isArray(progressData.lists)) return false;
            if (!state || !Array.isArray(state.lists)) return false;

            progressData.lists.forEach(savedList => {
                let stateList = state.lists.find(l => l.id === savedList.id);
                if (!stateList && typeof sharedLists !== 'undefined') {
                    stateList = sharedLists.find(l => l.id === savedList.id);
                }
                if (!stateList) return;

                // Aktif dua indeksini restore et
                stateList.active = Math.max(0, Math.min(
                    Number(savedList.active) || 0,
                    Math.max(0, (stateList.items || []).length - 1)
                ));
                if (stateList.active > 0 && stateList.active === stateList.items.length - 1 && stateList.items.length > 1 && !(stateList.items || []).some(it => Number(it.count || 0) > 0)) {
                    stateList.active = 0;
                }

                // Her dua için count'u restore et (ID bazlı eşleştirme)
                if (Array.isArray(savedList.items) && Array.isArray(stateList.items)) {
                    // Yedekte bozuk (null) kayıt varsa atla — geri yükleme asla çökmesin.
                    const savedMap = new Map(savedList.items
                        .filter(it => it && typeof it === 'object')
                        .map(it => [String(it.prayerId || it.id), it]));
                    stateList.items.forEach(it => {
                        if (!it || typeof it !== 'object') return;
                        const savedItem = savedMap.get(String(it.prayerId || it.id)) ||
                                         savedMap.get(String(it.id));
                        if (savedItem) {
                            it.count = Math.max(0, Number(savedItem.count) || 0);
                            it.goal = Math.max(1, Number(savedItem.goal) || it.goal || 33);
                        }
                    });
                }

                // İstatistikleri restore et (Eski değeri ezmek yerine daha yüksek olanı koru)
                stateList.stats = mergeMax(stateList.stats, savedList.stats);
                const fsItemStats = (stateList.itemStats && typeof stateList.itemStats === 'object') ? stateList.itemStats : {};
                if (savedList.itemStats && typeof savedList.itemStats === 'object') {
                    Object.keys(savedList.itemStats).forEach(date => {
                        fsItemStats[date] = mergeMax(fsItemStats[date], savedList.itemStats[date]);
                    });
                }
                stateList.itemStats = fsItemStats;
            });

            // Aktif listeyi restore et
            if (progressData.activeListId) {
                if (state.lists.some(l => l && l.id === progressData.activeListId)) {
                    state.activeListId = progressData.activeListId;
                } else if (Array.isArray(sharedLists) && sharedLists.some(l => l.id === progressData.activeListId)) {
                    const sl = sharedLists.find(l => l.id === progressData.activeListId);
                    sl.virtualSharedList = true;
                    state.selectedSharedList = sl;
                    state.activeListId = progressData.activeListId;
                }
            }

            // Kronometre süre istatistiğini restore et (birleştirerek)
            if (progressData.timeStats && typeof progressData.timeStats === 'object') {
                if (!state.timeStats || typeof state.timeStats !== 'object') state.timeStats = {};
                Object.keys(progressData.timeStats).forEach(k => {
                    state.timeStats[k] = Math.max(Number(state.timeStats[k]) || 0, Number(progressData.timeStats[k]) || 0);
                });
            }
            // Liste bazlı tamamlama + vakit istatistikleri (tarih anahtarlı, max ile birleştir)
            const _birlestirTarihli = (hedefAlan, gelenAlan) => {
                if (!gelenAlan || typeof gelenAlan !== 'object') return;
                if (!state[hedefAlan] || typeof state[hedefAlan] !== 'object') state[hedefAlan] = {};
                Object.keys(gelenAlan).forEach(lid => {
                    const gelen = gelenAlan[lid];
                    if (!gelen || typeof gelen !== 'object') return;
                    state[hedefAlan][lid] = state[hedefAlan][lid] && typeof state[hedefAlan][lid] === 'object' ? state[hedefAlan][lid] : {};
                    Object.keys(gelen).forEach(d => {
                        state[hedefAlan][lid][d] = Math.max(Number(state[hedefAlan][lid][d]) || 0, Number(gelen[d]) || 0);
                    });
                });
            };
            _birlestirTarihli('listCompletionStats', progressData.listCompletionStats);
            _birlestirTarihli('listTimeStats', progressData.listTimeStats);

            // Kaza namazı takibini restore et (sayısal veri; mevcut kayıt yoksa uygula)
            if (progressData.kazaDebt && !state.kazaDebt) {
                state.kazaDebt = normalizeKazaData(progressData.kazaDebt);
            }

            syncActiveListIntoState();
            return true;
        }

        function loadFromLocal() {
            return null; // tam durum localStorage'dan okunmaz; ilerleme loadProgressFromPhone ile gelir
        }

        function saveToLocal() {
            try {
                if (typeof state !== 'undefined' && state) {
                    const minimalState = PhonePrivacy.sanitize(prepareMinimalStateForSaving(state));
                    localStorage.setItem("zikir_app_data", JSON.stringify(minimalState));
                }
            } catch (e) {
                notifyStorageFailure(e);
            }
        }

        const UI_SETTINGS_KEY = 'zikir_app_ui_settings';

        
        function changeLanguageSetting(val) {
            state.language = val;
            saveAppSettingsToPhone();
            if (typeof saveSettingsToNativeStorage === 'function') saveSettingsToNativeStorage();
            if (window.I18N) {
                window.I18N.setLanguage(val);
            }
            window.currentLang = (window.I18N && window.I18N.currentLang) || val;
            const langSel = document.getElementById('languageSelect');
            if (langSel) langSel.value = val;
            if (typeof kuranHavuzunuUygula === 'function') { try { kuranHavuzunuUygula(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            if (typeof syncInputs === 'function') { try { syncInputs(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            if (typeof updateUI === 'function') { try { updateUI(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            if (typeof renderDepotByCategory === 'function') { try { renderDepotByCategory(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            if (typeof renderListManager === 'function') { try { renderListManager(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            if (typeof populateTypeFilters === 'function') { try { populateTypeFilters(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            if (typeof qiblaBuildDial === 'function') { try { qiblaBuildDial(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            save();
            showToast(t('language_changed'));
        }

        function saveAppSettingsToPhone() {
            try {
                if (typeof state === 'undefined' || !state) return;
                const settings = {
                    theme: state.theme,
                    duaColor: state.duaColor,
                    accent: state.accent,
                    sheetOpacity: state.sheetOpacity,
                    duaFontSize: state.duaFontSize,
                    titleFontSize: state.titleFontSize,
                    countFontSize: state.countFontSize,
                    duaFontFamily: state.duaFontFamily,
                    duaFontWeight: state.duaFontWeight,
                    duaFontStyle: state.duaFontStyle,
                    duaLineHeight: state.duaLineHeight,
                    duaTextEffect: state.duaTextEffect || 'none',
                    soundMode: state.soundMode,
                    vibrateDuration: state.vibrateDuration,
                    endDuaVibrate: state.endDuaVibrate,
                    funMode: state.funMode,
                    funEffect: state.funEffect || 'confetti',
                    autoFitEnabled: state.autoFitEnabled,
                    language: state.language || 'system',
                    listViewMode: (typeof _listViewMode !== 'undefined' ? _listViewMode : (typeof localStorage !== 'undefined' && localStorage.getItem ? (localStorage.getItem('zikir_list_view_mode') || 'card') : 'card')),
                    lastCustomGoal: Number(state.lastCustomGoal || (typeof getLastCustomGoalFromStorage === 'function' ? getLastCustomGoalFromStorage() : 0)) || 0,
                    bgCounterMode: state.bgCounterMode,
                    bgCounterOpacity: normalizeBgCounterOpacity(state.bgCounterOpacity),
                    arabicFontSize: state.arabicFontSize,
                    arabicFontFamily: state.arabicFontFamily,
                    statsViewMode: state.statsViewMode || 'cards',
                    autoAdvance: !!state.autoAdvance,
                    autoBackupMode: state.autoBackupMode,
                    lastBackupDate: state.lastBackupDate,
                    driveBackupMode: state.driveBackupMode || 'off',
                    driveLastBackupDate: state.driveLastBackupDate || 0,
                    driveLastSyncDate: state.driveLastSyncDate || 0,
                    driveAccountEmail: state.driveAccountEmail || '',
                    drivePrivMigratedFor: state.drivePrivMigratedFor || '',
                    keepAwake: state.keepAwake,
                    purgeStopsAudio: state.purgeStopsAudio !== false,
                    audioAutoCount: !!state.audioAutoCount,
                    audioRepeatPauseMs: [0, 500, 1000, 2000].includes(Number(state.audioRepeatPauseMs)) ? Number(state.audioRepeatPauseMs) : 500,
                    audioPlaybackRate: [0.8, 1, 1.25].includes(Number(state.audioPlaybackRate)) ? Number(state.audioPlaybackRate) : 1,
                    voiceListenMode: state.voiceListenMode === 'rhythm' ? 'rhythm' : 'word',
                    progressMode: ['manual', 'voice', 'auto'].includes(state.progressMode) ? state.progressMode : 'manual',
                    voiceSensitivity: ['high', 'medium', 'low'].includes(state.voiceSensitivity) ? state.voiceSensitivity : 'medium',
                    voiceCooldownMs: [600, 800, 1200, 1800].includes(Number(state.voiceCooldownMs)) ? Number(state.voiceCooldownMs) : 800,
                    voiceLang: ['tr-TR', 'ar-SA', 'en-US', 'auto'].includes(String(state.voiceLang)) ? String(state.voiceLang) : 'tr-TR',
                    voiceTransitionChime: state.voiceTransitionChime !== false,
                    voiceAnnounceNext: !!state.voiceAnnounceNext,
                    showStopwatch: state.showStopwatch,
                    readerMode: !!state.readerMode,
                    reminderEnabled: !!state.reminderEnabled,
                    reminderTime: state.reminderTime || '20:00',
                    reminderSabah: (state.reminderSabah && typeof state.reminderSabah === 'object')
                        ? { enabled: !!state.reminderSabah.enabled, time: String(state.reminderSabah.time || '09:00'), listId: String(state.reminderSabah.listId || '') } : null,
                    reminderAksam: (state.reminderAksam && typeof state.reminderAksam === 'object')
                        ? { enabled: !!state.reminderAksam.enabled, time: String(state.reminderAksam.time || '20:00'), listId: String(state.reminderAksam.listId || '') } : null,
                    pageTransition: state.pageTransition || 'slide',
                    bgColor: state.bgColor || '',
                    // Çakışma çözümü için damga: native/local kopyalardan hangisi
                    // daha yeniyse o kazanır (restore*FromNativeStorage kullanır).
                    savedAt: new Date().toISOString()
                };
                if (typeof saveDriveRefreshTokenSecurely === 'function') {
                    saveDriveRefreshTokenSecurely(state.driveRefreshToken || '');
                }
                const previousRaw = localStorage.getItem(UI_SETTINGS_KEY);
                if (previousRaw) {
                    try {
                        const previous = JSON.parse(previousRaw);
                        delete previous.savedAt;
                        const comparable = {...settings}; delete comparable.savedAt;
                        if (JSON.stringify(previous) === JSON.stringify(comparable)) return;
                    } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
                localStorage.setItem(UI_SETTINGS_KEY, JSON.stringify(settings));
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        function loadAppSettingsFromPhone() {
            try {
                if (typeof state === 'undefined' || !state) return;
                const secureToken = typeof loadDriveRefreshTokenSecurely === 'function' ? loadDriveRefreshTokenSecurely() : '';
                if (secureToken) state.driveRefreshToken = secureToken;
                const raw = localStorage.getItem(UI_SETTINGS_KEY);
                if (!raw) return;
                const p = JSON.parse(raw);
                if (!p || typeof p !== 'object') return;

                if (p.statsViewMode !== undefined) state.statsViewMode = p.statsViewMode === 'table' ? 'table' : 'cards';
                if (p.theme !== undefined) state.theme = p.theme;
                if (p.duaColor !== undefined) state.duaColor = p.duaColor;
                if (p.accent !== undefined) state.accent = p.accent;
                if (p.sheetOpacity !== undefined) state.sheetOpacity = p.sheetOpacity;
                if (p.duaFontSize !== undefined) state.duaFontSize = p.duaFontSize;
                if (p.titleFontSize !== undefined) state.titleFontSize = p.titleFontSize;
                if (p.countFontSize !== undefined) state.countFontSize = p.countFontSize;
                if (p.duaFontFamily !== undefined) state.duaFontFamily = p.duaFontFamily;
                if (p.duaFontWeight !== undefined) state.duaFontWeight = p.duaFontWeight;
                if (p.duaFontStyle !== undefined) state.duaFontStyle = p.duaFontStyle;
                if (p.duaLineHeight !== undefined) state.duaLineHeight = (Number(p.duaLineHeight) === 1.6 ? 1.4 : p.duaLineHeight);
                if (p.duaTextEffect !== undefined) state.duaTextEffect = ['none', 'emboss', 'depth', 'engraved'].includes(p.duaTextEffect) ? p.duaTextEffect : 'none';
                if (p.soundMode !== undefined) state.soundMode = p.soundMode;
                if (p.vibrateDuration !== undefined) state.vibrateDuration = p.vibrateDuration;
                if (p.autoBackupMode !== undefined) state.autoBackupMode = p.autoBackupMode;
                if (p.lastBackupDate !== undefined) state.lastBackupDate = p.lastBackupDate;
                if (p.driveBackupMode !== undefined) state.driveBackupMode = p.driveBackupMode;
                if (p.driveLastSyncDate !== undefined) state.driveLastSyncDate = Number(p.driveLastSyncDate) || 0;
                if (p.driveLastBackupDate !== undefined) state.driveLastBackupDate = Number(p.driveLastBackupDate) || 0;
                if (p.driveRefreshToken) {
                    if (!state.driveRefreshToken) state.driveRefreshToken = p.driveRefreshToken;
                    if (typeof saveDriveRefreshTokenSecurely === 'function') saveDriveRefreshTokenSecurely(state.driveRefreshToken);
                    delete p.driveRefreshToken;
                    try { localStorage.setItem(UI_SETTINGS_KEY, JSON.stringify(p)); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
                if (p.driveAccountEmail) state.driveAccountEmail = p.driveAccountEmail;
                if (p.drivePrivMigratedFor !== undefined) state.drivePrivMigratedFor = p.drivePrivMigratedFor;
                if (p.endDuaVibrate !== undefined) state.endDuaVibrate = p.endDuaVibrate;
                if (p.funMode !== undefined) state.funMode = p.funMode;
                if (p.funEffect !== undefined) state.funEffect = String(p.funEffect || 'confetti');
                if (p.autoFitEnabled !== undefined) state.autoFitEnabled = p.autoFitEnabled;
                if (p.language !== undefined) state.language = p.language;
                if (p.listViewMode === 'list' || p.listViewMode === 'card') {
                    _listViewMode = p.listViewMode;
                    window._listViewMode = p.listViewMode;
                    try { localStorage.setItem('zikir_list_view_mode', p.listViewMode); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
                if (Number(p.lastCustomGoal) > 0) {
                    state.lastCustomGoal = Number(p.lastCustomGoal);
                    try { localStorage.setItem('zikir_last_custom_goal', String(state.lastCustomGoal)); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
                if (p.bgCounterMode !== undefined) state.bgCounterMode = p.bgCounterMode;
                if (p.bgCounterOpacity !== undefined) state.bgCounterOpacity = normalizeBgCounterOpacity(p.bgCounterOpacity);
                if (p.arabicFontSize !== undefined) state.arabicFontSize = p.arabicFontSize;
                if (p.arabicFontFamily !== undefined) state.arabicFontFamily = p.arabicFontFamily;
                if (p.autoAdvance !== undefined) state.autoAdvance = p.autoAdvance;
                if (p.keepAwake !== undefined) state.keepAwake = p.keepAwake;
                if (p.purgeStopsAudio !== undefined) state.purgeStopsAudio = !!p.purgeStopsAudio;
                if (p.audioAutoCount !== undefined) state.audioAutoCount = !!p.audioAutoCount;
                if (p.audioRepeatPauseMs !== undefined) state.audioRepeatPauseMs = [0, 500, 1000, 2000].includes(Number(p.audioRepeatPauseMs)) ? Number(p.audioRepeatPauseMs) : 500;
                if (p.audioPlaybackRate !== undefined) state.audioPlaybackRate = [0.8, 1, 1.25].includes(Number(p.audioPlaybackRate)) ? Number(p.audioPlaybackRate) : 1;
                if (p.voiceListenMode !== undefined) state.voiceListenMode = p.voiceListenMode === 'rhythm' ? 'rhythm' : 'word';
                if (p.progressMode !== undefined) state.progressMode = ['manual', 'voice', 'auto'].includes(p.progressMode) ? p.progressMode : 'manual';
                if (p.voiceSensitivity !== undefined) state.voiceSensitivity = ['high', 'medium', 'low'].includes(p.voiceSensitivity) ? p.voiceSensitivity : 'medium';
                if (p.voiceCooldownMs !== undefined) state.voiceCooldownMs = [600, 800, 1200, 1800].includes(Number(p.voiceCooldownMs)) ? Number(p.voiceCooldownMs) : 800;
                if (p.voiceLang !== undefined) state.voiceLang = ['tr-TR', 'ar-SA', 'en-US', 'auto'].includes(String(p.voiceLang)) ? String(p.voiceLang) : 'tr-TR';
                if (p.voiceTransitionChime !== undefined) state.voiceTransitionChime = !!p.voiceTransitionChime;
                if (p.voiceAnnounceNext !== undefined) state.voiceAnnounceNext = !!p.voiceAnnounceNext;
                if (p.pageTransition !== undefined) state.pageTransition = p.pageTransition;
                if (p.showStopwatch !== undefined) state.showStopwatch = p.showStopwatch;
                if (p.readerMode !== undefined) state.readerMode = !!p.readerMode;
                if (p.reminderEnabled !== undefined) state.reminderEnabled = !!p.reminderEnabled;
                if (p.reminderTime) state.reminderTime = String(p.reminderTime);
                // Yeni nesil hatırlatıcılar (sabah + akşam, listeye bağlı)
                if (p.reminderSabah && typeof p.reminderSabah === 'object') {
                    state.reminderSabah = { enabled: !!p.reminderSabah.enabled, time: String(p.reminderSabah.time || '09:00'), listId: String(p.reminderSabah.listId || '') };
                }
                if (p.reminderAksam && typeof p.reminderAksam === 'object') {
                    state.reminderAksam = { enabled: !!p.reminderAksam.enabled, time: String(p.reminderAksam.time || '20:00'), listId: String(p.reminderAksam.listId || '') };
                }
                // Eski tek hatırlatıcıdan geçiş: akşam hatırlatıcısına taşınır
                if (p.reminderEnabled && !(p.reminderAksam && typeof p.reminderAksam === 'object')) {
                    state.reminderAksam = { enabled: !!p.reminderEnabled, time: String(p.reminderTime || '20:00'), listId: '' };
                }
                if (p.bgColor) {
                    state.bgColor = p.bgColor;
                    document.documentElement.style.setProperty('--bg-color', p.bgColor);
                    document.body.style.background = p.bgColor;
                    const mc = document.querySelector('.main-container');
                    if (mc) mc.style.background = p.bgColor;
                }
                // Eski "Comic Sans" seçimi artık Android'de bulunmuyor; yerine Comfortaa'ya taşı
                if (p.duaFontFamily !== undefined && typeof p.duaFontFamily === 'string' && p.duaFontFamily.indexOf('Comic Sans') !== -1) {
                    state.duaFontFamily = "'Comfortaa', cursive";
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        function showSyncError(msg) {
            try { showToast(msg || 'Bulut kayıt hatası'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        function showSyncStatus(saved) {
            // Kaydediliyor bildirimi bilinçli olarak gizli tutulur; yalnızca hatalar gösterilir.
        }

        // YÜKLEME
        // GİRİŞ (misafir / Google hesabı)
        function loginAsGuest() {
            try { localStorage.setItem('isGuestMode', 'true'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            currentUser = 'guest_user';
            currentEmail = 'Misafir';
            window._pendingOpenAddForm = false;
            startAppWithFullscreen();
            showToast(window.t ? window.t('toast_guest_welcome') : "Misafir olarak devam ediliyor 🌿");
            load();
        }

        async function loginWithGoogle() {
            try {
                const isNative = window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform();
                if (isNative) {
                    showToast("Google ile giriş yapılıyor...");
                    await driveStartConnect();
                    return;
                }
                // Web / masaüstü önizleme ortamı (localhost:5500):
                let email = prompt("Masaüstü Web Testi: Test hesabı e-postanızı girin:", state.driveAccountEmail || "test@gmail.com");
                if (!email) {
                    return loginAsGuest();
                }
                currentUser = email.trim();
                currentEmail = email.trim();
                state.driveAccountEmail = currentEmail;
                try { localStorage.removeItem('isGuestMode'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                save();
                startAppWithFullscreen();
                showToast("Web test girişi başarılı: " + currentEmail + " 🌿");
                load();
            } catch (error) {
                console.error("Google Auth Error:", error);
                const msg = error.message || error.code || 'Giriş tamamlanamadı';
                showToast("Giriş Yapılamadı: " + msg);
            }
        }
        let authAutoAdvanceTimer = null;
        function switchAuthState(stateId) {
            // Başka bir duruma geçerken önceki otomatik ilerleme zamanlayıcısını iptal et;
            // aksi halde eski timer giriş ekranını (authOptions) 2 sn sonra kendiliğinden kapatır.
            if (authAutoAdvanceTimer) { clearTimeout(authAutoAdvanceTimer); authAutoAdvanceTimer = null; }
            document.querySelectorAll('.auth-state').forEach(el => el.classList.remove('active'));
            const state = document.getElementById(stateId);
            if (state) state.classList.add('active');
            
            if (stateId === 'authContinue') {
                // Buton metnini depodan canlı çek
                const btnStart = document.getElementById('btnStartPrayer');
                if (btnStart && typeof prayerPool !== 'undefined') {
                    const startPrayer = prayerPool.find(p => p.id === 'd00045');
                    if (startPrayer && startPrayer.text) {
                        btnStart.textContent = startPrayer.text;
                    }
                }
                
                authAutoAdvanceTimer = setTimeout(() => {
                    const overlay = document.getElementById('authOverlay');
                    if (overlay && overlay.style.display !== 'none' && overlay.style.opacity !== '0') {
                        startAppWithFullscreen();
                    }
                }, 2000);
            }
        }

        function promptLogin(msg) {
            // Giriş ekranı açılırken eski otomatik ilerleme zamanlayıcısını iptal et,
            // böylece ekran kullanıcı giriş yapana kadar açık kalır.
            if (authAutoAdvanceTimer) { clearTimeout(authAutoAdvanceTimer); authAutoAdvanceTimer = null; }
            const defaultMsg = '🔒 Dualar telefona hiçbir şekilde saklanmaz. Kişisel dualarınızı kaydetmek ve bulut özelliklerini kullanmak için giriş yapın.';
            const msgEl = document.getElementById('authOptionsMessage');
            if (msgEl) msgEl.innerHTML = msg || defaultMsg;
            
            const overlay = document.getElementById('authOverlay');
            if (overlay) {
                overlay.style.display = 'flex';
                overlay.style.opacity = '1';
            }
            switchAuthState('authOptions');
        }

        async function ensureLoggedIn() {
            return new Promise((resolve) => {
                const isGuest = localStorage.getItem('isGuestMode') === 'true';
                if (state && state.driveRefreshToken) {
                    currentUser = state.driveAccountEmail || 'google_user';
                    currentEmail = state.driveAccountEmail || 'Google Hesabı';
                    try { localStorage.removeItem('isGuestMode'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    startAppWithFullscreen();
                    resolve({ uid: currentUser, email: currentEmail });
                } else if (!isGuest && currentUser && currentUser !== 'guest_user') {
                    startAppWithFullscreen();
                    resolve({ uid: currentUser, email: currentEmail });
                } else {
                    currentUser = 'guest_user';
                    currentEmail = 'Misafir';
                    startAppWithFullscreen();
                    resolve({ uid: 'guest_user', email: 'guest' });
                }
            });
        }
        
        function logoutUser() {
            if (presenceInterval) { clearInterval(presenceInterval); presenceInterval = null; }
            if (typeof driveDisconnect === 'function') {
                driveDisconnect().catch(() => {});
            } else {
                currentUser = 'guest_user';
                currentEmail = '';
                if (typeof updateTopMenuAccount === 'function') updateTopMenuAccount();
            }
        }
        function setTextIfEl(id, value) {
            const el = document.getElementById(id);
            if (el) el.textContent = String(value);
        }

        

        

        function applyRoleBasedUI() {
            if (typeof updatePrivateAddGuestNotice === 'function') updatePrivateAddGuestNotice();
        }


        let autoRetryTimer = null;

        function scheduleAutoRetry() {
            if (autoRetryTimer) clearTimeout(autoRetryTimer);
            autoRetryTimer = setTimeout(async () => {
                window.__debugLog && window.__debugLog("[AutoRetry] 10 saniye doldu, dualar tekrar indiriliyor...");
                await load(true);
            }, 10000);
        }

        window.addEventListener('online', () => {
            window.__debugLog && window.__debugLog("[AutoRetry] İnternet bağlantısı tespit edildi, dualar anında yükleniyor...");
            if (!prayerPool || prayerPool.length === 0) {
                if (autoRetryTimer) clearTimeout(autoRetryTimer);
                load(true);
            }
            // Bağlantı geri geldi: göstergeyi tazele + kişisel duaları (bayat olsalar da) yeniden çek
            if (currentUser && currentUser !== 'guest_user') {
                checkDriveConnection();
                fetchPrivatePrayersFromDrive().catch(() => {});
            }
        });
        window.addEventListener('offline', () => setDriveConnState('fail'));

        async function fetchPublicPrayersWithDriveCache() {
            let driveData = null;
            let driveVersion = -1;
            const CACHE_FILE = "zikirmatik_dualar_cache.json";
            const tokenOk = typeof getDriveAccessToken === 'function' && typeof state !== 'undefined' && state.driveRefreshToken;

            // Drive ve yayın kaynakları eşzamanlı başlar; ağ beklemeleri üst üste binmez.
            const driveCachePromise = (async () => {
            if (tokenOk && typeof driveDownloadJson === 'function') {
                try {
                    const jsonStr = await driveDownloadJson(CACHE_FILE);
                    if (jsonStr) {
                        driveData = JSON.parse(jsonStr);
                        driveVersion = (driveData && typeof driveData.version === 'number') ? driveData.version : 0;
                        window.__debugLog && window.__debugLog(`[Drive Önbellek] Google Drive'dan dua verisi okundu (Sürüm: v${driveVersion})`);
                    }
                } catch (e) {
                    window.__debugWarn && window.__debugWarn("[Drive Önbellek] Google Drive okunamadı:", e);
                }
            }

            })();

            // 2. Kaynak listesini al ve RASTGELE sırala (Load Balancing - her açılışta rastgele bir kaynaktan başlar)
            const rawSources = (Array.isArray(window.DUA_SOURCES) && window.DUA_SOURCES.length > 0)
                ? window.DUA_SOURCES
                : [window.GITHUB_PRAYERS_URL || "https://raw.githubusercontent.com/garipzeka/dualar/main/dualar.json"];

            // Yerel kaynak varsa (localhost / Capacitor yerel asset / relative json) önce onu dene, yoksa uzak kaynakları karıştır
            const isLocalSource = (s) => /^(https?:\/\/(localhost|127\.0\.0\.1)|\/|\.\/|dualar.*\.json$)/i.test(s) || !/^https?:\/\//i.test(s);
            const localSources = rawSources.filter(isLocalSource);
            const remoteSources = rawSources.filter(s => !isLocalSource(s));
            for (let i = remoteSources.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [remoteSources[i], remoteSources[j]] = [remoteSources[j], remoteSources[i]];
            }
            const shuffledSources = localSources.concat(remoteSources);

            const fetchSource = async (source) => {
                const url = source + (source.includes("?") ? "&" : "?") + "t=" + Date.now();
                const timeoutMs = isLocalSource(source) ? 2000 : 5000;
                try {
                    const res = await Promise.race([
                        fetch(url, { cache: "no-store" }),
                        new Promise((_, reject) => setTimeout(() => reject(new Error("Zaman aşımı")), timeoutMs))
                    ]);
                    if (res.ok) {
                        const parsed = await res.json();
                        if (typeof verifyDuaDatasetSignature === 'function' && !(await verifyDuaDatasetSignature(parsed))) {
                            if (typeof window !== 'undefined' && window.__debugWarn) window.__debugWarn('Dua kaynağı imza doğrulamasından geçemedi:', source);
                            return null;
                        }
                        return parsed;
                    }
                } catch (_) {
                    if (window.Capacitor?.Plugins?.CapacitorHttp) {
                        try {
                            const nativeRes = await Promise.race([
                                window.Capacitor.Plugins.CapacitorHttp.get({ url }),
                                new Promise((_, reject) => setTimeout(() => reject(new Error("Zaman aşımı")), timeoutMs))
                            ]);
                            if (nativeRes?.status === 200 && nativeRes.data) {
                                const parsed = typeof nativeRes.data === "string" ? JSON.parse(nativeRes.data) : nativeRes.data;
                                if (typeof verifyDuaDatasetSignature === 'function' && !(await verifyDuaDatasetSignature(parsed))) {
                                    if (typeof window !== 'undefined' && window.__debugWarn) window.__debugWarn('Dua kaynağı imza doğrulamasından geçemedi:', source);
                                    return null;
                                }
                                return parsed;
                            }
                        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    }
                }
                return null;
            };

            // 3. Rastgele seçilen kaynaktan başla; başarısız olursa sıradaki diğer kaynağa geç (Failover)
            let remoteData = null;
            let connectedSource = null;
            for (const src of shuffledSources) {
                try {
                    const resData = await fetchSource(src);
                    if (resData && (Array.isArray(resData.items) || Array.isArray(resData.lists) || Array.isArray(resData))) {
                        remoteData = resData;
                        connectedSource = src;
                        window.__debugLog && window.__debugLog(`[Yedekli Kaynak] Başarıyla bağlandı: ${src} (Sürüm: v${remoteData.version || 0})`);
                        break; // İlk başarılı kaynaktan veriyi aldık, diğer kaynakları sorgulama
                    }
                } catch (err) {
                    window.__debugWarn && window.__debugWarn(`[Yedekli Kaynak] ${src} yanıt vermedi, bir sonraki kaynağa geçiliyor...`);
                }
            }

            // Başarılı yayın yanıtı Drive'ın yavaşlığını beklemez. Drive daha yeni
            // olsa da sonraki açılışta kaynaklar yeniden kontrol edilir.
            if (!remoteData) await driveCachePromise;
            // 4. Versiyonları Karşılaştır ve Karar Ver
            if (remoteData) {
                const remoteVersion = Number(remoteData.version || 0);

                // Eğer kaynaklardaki versiyon Drive'dakinden DAHA GÜNCELSE:
                if (remoteVersion > driveVersion) {
                    window.__debugLog && window.__debugLog(`[Güncelleme] Kaynakta yeni sürüm var (Uzak: v${remoteVersion} > Drive: v${driveVersion}). Drive güncelleniyor...`);
                    // Google Drive önbelleğini yeni versiyonla arka planda güncelle
                    if (tokenOk && typeof driveUploadJson === 'function') {
                        (async () => {
                            try {
                                await driveCachePromise;
                                if (remoteVersion <= driveVersion) return;
                                await driveUploadJson(CACHE_FILE, JSON.stringify(remoteData));
                                window.__debugLog && window.__debugLog(`[Drive Güncellendi] Google Drive önbelleği v${remoteVersion} olarak kaydedildi.`);
                            } catch (e) {
                                window.__debugWarn && window.__debugWarn("[Drive Hata] Drive önbelleği güncellenemedi:", e);
                            }
                        })();
                    }
                    return { data: sanitizeDuaDataset(remoteData), fetchedOk: true, source: connectedSource, updated: true };
                } else {
                    // Versiyonlar eşitse veya Drive daha güncelse: Kullanıcının Google Drive'ı ile çalışmaya devam et
                    window.__debugLog && window.__debugLog(`[Drive Aktif] Versiyonlar eşit (v${driveVersion}). Kullanıcının kendi Google Drive önbelleği ile devam ediliyor.`);
                    return { data: sanitizeDuaDataset(driveData || remoteData), fetchedOk: true, source: "Google Drive", updated: false };
                }
            } else {
                // İnternet yoksa veya tüm kaynaklar başarısız olduysa: Google Drive'da veri varsa kesintisiz çalış
                if (driveData) {
                    window.__debugLog && window.__debugLog(`[Çevrimdışı] Kaynaklara ulaşılamadı, Google Drive önbelleği (v${driveVersion}) ile devam ediliyor.`);
                    return { data: sanitizeDuaDataset(driveData), fetchedOk: true, source: "Google Drive (Offline)", updated: false };
                }
            }

            return { data: null, fetchedOk: false };
        }

        async function load(isRetry = false) {
            const incomplete = await PhonePrivacy.migrateFiles(window.Capacitor?.Plugins?.Filesystem);
            let notificationError = false;
            try {
                await PhonePrivacy.migrateNotifications(window.Capacitor?.Plugins?.LocalNotifications);
            } catch (_) {
                notificationError = true;
            }
            if (!isRetry && (incomplete || notificationError) && typeof showToast === 'function') {
                showToast('Bazı eski kayıtların gizlilik temizliği tamamlanamadı. Uygulamayı yeniden açarak tekrar deneyin.', 8000);
            }
            if (autoRetryTimer) {
                clearTimeout(autoRetryTimer);
                autoRetryTimer = null;
            }
            
            // --- OFFLINE-FIRST: ANINDA AÇILIŞ ---
            const overlay = document.getElementById("authOverlay");
            if (overlay) {
                overlay.style.opacity = "0";
                overlay.style.display = "none";
            }
            

            try {
                // 1. GİZLİLİK: Dualar telefonda KALICI saklanamaz.
                // Dua metinleri yalnızca RAM'de tutulur; her açılışta ağdan
                // yüklenir (offline ise 10 sn'de bir otomatik yeniden dener).
            } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }

            let _preservedStartupActiveListId = '';
            try {
                // 2. State: İstatistikler ve listeler SADECE telefonun kalıcı hafızasından okunur.
                // TEKLİ DUA KORUMASI: Kalıcı kayıt gizlilik gereği dua metinlerini içermez ve
                // list_single_prayer'ı tutmaz. Arka planda tetiklenen load() bu yüzden aktif
                // tekli dua oturumunu Sade Sayaç'a düşürürdü; aktif oturum burada korunur.
                const aktifTekliListe = (typeof state === 'object' && state && state.activeListId === 'list_single_prayer')
                    ? JSON.parse(JSON.stringify((state.lists || []).find(l => l && l.id === 'list_single_prayer') || null))
                    : null;
                let localState = null;
                try {
                    const localRaw = localStorage.getItem("zikir_app_data");
                    if (localRaw) localState = JSON.parse(localRaw);
                } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
                if (localState) {
                    const preservedToken = (state && state.driveRefreshToken) || (localState && localState.driveRefreshToken) || '';
                    const preservedEmail = (state && state.driveAccountEmail) || (localState && localState.driveAccountEmail) || '';
                    state = localState;
                    if (preservedToken) state.driveRefreshToken = preservedToken;
                    if (preservedEmail) state.driveAccountEmail = preservedEmail;
                }
                if (aktifTekliListe && Array.isArray(aktifTekliListe.items) && aktifTekliListe.items.length > 0) {
                    state.lists = (state.lists || []).filter(l => !l || l.id !== 'list_single_prayer');
                    state.lists.push(aktifTekliListe);
                    state.activeListId = 'list_single_prayer';
                    state.items = aktifTekliListe.items;
                    state.active = 0;
                }
                
                _preservedStartupActiveListId = (state && state.activeListId) || '';
                ensureStateLists();
                
                const restoredCount = restoreListsFromPhoneBackup();
                if (restoredCount > 0) {
                    window.__debugLog && window.__debugLog(`Telefon yedeğinden ${restoredCount} kişisel liste geri yüklendi.`);
                }
                
                const localProgress = loadProgressFromPhone();
                if ((!_preservedStartupActiveListId || _preservedStartupActiveListId === 'list_sayac') && localProgress && localProgress.activeListId) {
                    _preservedStartupActiveListId = localProgress.activeListId;
                }
                const cloudSavedAt = "";
                const backupSavedAt = localProgress ? String(localProgress.savedAt || "") : "";
                const preferProgress = (Date.parse(backupSavedAt) || 0) > (Date.parse(localState && localState.savedAt) || 0);
                const progressHasNewerReset = !!(localProgress && localProgress.pendingStatsReset && (Date.parse(localProgress.pendingStatsResetAt || "") || 0) > (Date.parse(localState && localState.savedAt) || 0));
                
                if (localProgress && Array.isArray(localProgress.lists)) {
                    localProgress.lists.forEach(bkList => {
                        if ((state.deletedListIds || []).includes(bkList.id)) return;
                        const existing = state.lists.find(l => l.id === bkList.id);
                        if (!existing) {
                            state.lists.push(bkList);
                        } else {
                            existing.name = bkList.name || existing.name;
                            if (bkList.autoSingleList !== undefined) existing.autoSingleList = !!bkList.autoSingleList;
                            if (bkList.completedSingleList !== undefined) existing.completedSingleList = !!bkList.completedSingleList;
                            const exGen = Math.max(0, Math.floor(Number(existing.progressGen) || 0));
                            const bkGen = Math.max(0, Math.floor(Number(bkList.progressGen) || 0));
                            const useBkProgress = (bkGen > exGen) || (bkGen === exGen && preferProgress);
                            if (bkGen > exGen) existing.progressGen = bkGen;
                            if (useBkProgress) existing.active = bkList.active || 0;
                            if (existing.active === undefined) {
                                existing.active = bkList.active || 0;
                            }
                            
                            (bkList.items || []).forEach(bkItem => {
                                const extItem = existing.items.find(i => i.id === bkItem.id) || (!bkItem.id ? existing.items.find(i => i.prayerId === bkItem.prayerId) : null);
                                if (extItem) {
                                    if (useBkProgress || bkList.id === 'list_sayac' || extItem.count === undefined) extItem.count = bkItem.count || 0;
                                    if (bkItem.goal && (useBkProgress || bkList.id === 'list_sayac' || !extItem.goal)) extItem.goal = bkItem.goal;
                                } else {
                                    existing.items.push(bkItem);
                                }
                            });
                            existing.stats = progressHasNewerReset ? (bkList.stats || {}) : mergeMax(existing.stats, bkList.stats);
                            // KRİTİK: itemStats tarih bazında birleştirilir. Düz mergeMax
                            // kullanılırsa her günün {duaId: sayı} nesnesi Math.max ile
                            // 0'a indirilir ve günlük dua istatistikleri SİLİNİR.
                            const exItemStats = (existing.itemStats && typeof existing.itemStats === 'object') ? existing.itemStats : {};
                            const bkItemStats = (bkList.itemStats && typeof bkList.itemStats === 'object') ? bkList.itemStats : {};
                            Object.keys(bkItemStats).forEach(dateKey => {
                                exItemStats[dateKey] = mergeMax(exItemStats[dateKey] || {}, bkItemStats[dateKey]);
                            });
                            existing.itemStats = progressHasNewerReset ? bkItemStats : exItemStats;
                        }
                    });
                    state.timeStats = progressHasNewerReset ? (localProgress.timeStats || {}) : mergeMax(state.timeStats, localProgress.timeStats);
                    if (progressHasNewerReset) { state.listCompletionStats = localProgress.listCompletionStats || {}; state.listTimeStats = localProgress.listTimeStats || {}; }
                    // Liste bazlı tamamlama + vakit (tarih anahtarlı birleştirme)
                    if (localProgress.listCompletionStats && typeof localProgress.listCompletionStats === 'object') {
                        if (!state.listCompletionStats || typeof state.listCompletionStats !== 'object') state.listCompletionStats = {};
                        Object.keys(localProgress.listCompletionStats).forEach(lid => {
                            const gelen = localProgress.listCompletionStats[lid];
                            if (!gelen || typeof gelen !== 'object') return;
                            state.listCompletionStats[lid] = state.listCompletionStats[lid] && typeof state.listCompletionStats[lid] === 'object' ? state.listCompletionStats[lid] : {};
                            Object.keys(gelen).forEach(d => {
                                state.listCompletionStats[lid][d] = Math.max(Number(state.listCompletionStats[lid][d]) || 0, Number(gelen[d]) || 0);
                            });
                        });
                    }
                    if (localProgress.listTimeStats && typeof localProgress.listTimeStats === 'object') {
                        if (!state.listTimeStats || typeof state.listTimeStats !== 'object') state.listTimeStats = {};
                        Object.keys(localProgress.listTimeStats).forEach(lid => {
                            const gelen = localProgress.listTimeStats[lid];
                            if (!gelen || typeof gelen !== 'object') return;
                            state.listTimeStats[lid] = state.listTimeStats[lid] && typeof state.listTimeStats[lid] === 'object' ? state.listTimeStats[lid] : {};
                            Object.keys(gelen).forEach(d => {
                                state.listTimeStats[lid][d] = Math.max(Number(state.listTimeStats[lid][d]) || 0, Number(gelen[d]) || 0);
                            });
                        });
                    }
                    
                    if (!state.activeListId || state.activeListId === "list_sayac") {
                        if (localProgress.activeListId && state.lists.find(l => l.id === localProgress.activeListId)) {
                            state.activeListId = localProgress.activeListId;
                        }
                    }
                }
                
                if (!state.lists.find(l => l.id === "list_sayac")) {
                    state.lists.unshift({
                        id: "list_sayac",
                        name: "Sade Sayaç",
                        items: [{ id: "sayac_default", name: "Sade Sayaç", count: 0, goal: getLastCustomGoalFromStorage() || 33, meaning: "", text: "" }],
                        active: 0, stats: {}, itemStats: {}
                    });
                }
                
                if (typeof state.sheetOpacity === "undefined") state.sheetOpacity = 0.4;
                if (typeof state.autoFitEnabled === "undefined") state.autoFitEnabled = false;
                if (typeof state.funMode === "undefined") state.funMode = false;
                if (typeof state.bgCounterMode === "undefined") state.bgCounterMode = false;

                loadAppSettingsFromPhone();
                await ensureLoggedIn(); // Hesabı kayıtlı Drive ayarları yüklendikten sonra kur.
                applyTheme();
                applyViewSettingsToCSS();
                applyReaderMode();
                ensureStateLists();
                // İstatistik kasası: sürüm güncellemesi/şablon yenilemesi
                // sonrası düşen geçmiş buradan geri yüklenir.
                try { if (statsVaultUygula()) { syncActiveListIntoState(); } } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                setTimeout(() => maybeAskSessionStartChoice(), 50);
                updateUI();
                // Kayıtlı mod "Sesle" ise mikrofon açılışta otomatik açılır.
                try { maybeAutoStartVoiceForSavedMode(1200); } catch (_) {}
                if (state.autoFitEnabled) setTimeout(fitTextToScreen, 50);
                
            } catch(e) { console.error(e); }


            setTimeout(async () => {
                try {
                    const memoryGeneration = window._prayerMemoryGeneration || 0;
                    const { data, fetchedOk } = await fetchPublicPrayersWithDriveCache();
                    if (memoryGeneration !== (window._prayerMemoryGeneration || 0) || document.hidden) return;

                    if (fetchedOk && data) {
                        if (data && Array.isArray(data.items) && data.items.length > 0) {
                            prayerPool = data.items;
                            window.LEGACY_ID_MAP = data.legacyMap || {};
                            window.CONGRATS_TEXT = data.congratsText || "";
                            window._serverSharedLists = Array.isArray(data.lists) ? data.lists : null;
                        } else if (data && Array.isArray(data.lists)) {
                            prayerPool = data.lists.flatMap(lst => lst.items || []);
                        } else if (Array.isArray(data)) {
                            prayerPool = data;
                        }
                    }

                    // Onaylı dualar yalnızca GitHub'daki dualar.json havuzundan gelir.

                    // Ortak liste isimleri özel Drive içeriğinin indirilmesini beklemez.
                    if (prayerPool && prayerPool.length > 0) {
                        const seen = new Map();
                        prayerPool = prayerPool.filter(p => {
                            const key = String(p.id ?? p.name ?? "");
                            if (seen.has(key)) return false;
                            seen.set(key, true);
                            return true;
                        });
                    }

                    // Dua metinlerini ve isimlerini kayıtlı kişisel listelere geri uygula (ID + legacyMap bazlı)
                    if (prayerPool && prayerPool.length > 0 && Array.isArray(state.lists)) {
                        const poolMap = new Map(prayerPool.map(p => [String(p.id), p]));
                        const legacyMap = window.LEGACY_ID_MAP || {};
                        state.lists.forEach(list => {
                            if (!Array.isArray(list.items)) return;
                            list.items.forEach(it => {
                                const legacyRef = String(legacyMap[String(it.prayerId || it.id || '')] || '');
                                const fresh = poolMap.get(String(it.id))
                                    || poolMap.get(String(it.prayerId || ''))
                                    || (legacyRef ? (poolMap.get(legacyRef) || prayerPool.find(p => String(p.name || '').toLowerCase().trim() === legacyRef.toLowerCase().trim())) : null);
                                if (fresh) {
                                    if (!it.prayerId || legacyMap[String(it.prayerId)]) {
                                        it.prayerId = String(fresh.id || it.prayerId);
                                    }
                                    it.name = fresh.name || it.name;
                                    if (fresh.text !== undefined) it.text = fresh.text;
                                    if (fresh.meaning !== undefined) it.meaning = fresh.meaning;
                                    if (fresh.arabic !== undefined) it.arabic = fresh.arabic;
                                    if (fresh.source !== undefined) it.source = fresh.source;
                                    if (fresh.names) it.names = fresh.names;
                                    if (fresh.texts) it.texts = fresh.texts;
                                    if (fresh.meanings) it.meanings = fresh.meanings;
                                }
                            });
                        });
                    }

                    // Eğer telefonda kişisel liste eksik kalmışsa (minimal state'ten dolayı),
                    // artık prayerPool dolu olduğuna göre restoreListsFromPhoneBackup ile geri kur
                    const userListCount = (state.lists || []).filter(l => l.id !== 'list_sayac' && l.id !== 'list_default' && !l.autoSingleList).length;
                    if (userListCount === 0) {
                        restoreListsFromPhoneBackup();
                    }

                    // Bulut listeleri kur ve kayıtlı ilerleme/kasa istatistiklerini geri uygula
                    if (Array.isArray(window._serverSharedLists)) {
                        const oldSharedLists = Array.isArray(sharedLists) ? sharedLists : [];
                        sharedLists = buildSharedListsFromServer(window._serverSharedLists, prayerPool);
                        if (typeof refreshPersonalTemplateLinks === "function") {
                            refreshPersonalTemplateLinks(sharedLists);
                        }
                        if (oldSharedLists.length > 0 && Array.isArray(sharedLists)) {
                            sharedLists.forEach(newSl => {
                                const oldSl = oldSharedLists.find(l => l && l.id === newSl.id);
                                if (!oldSl) return;
                                if (oldSl.active !== undefined) newSl.active = oldSl.active;
                                if (Number(oldSl.progressGen) > 0) newSl.progressGen = Math.max(0, Math.floor(Number(oldSl.progressGen) || 0));
                                newSl.stats = mergeMax(newSl.stats || {}, oldSl.stats || {});
                                newSl.itemStats = itemStatsBirlestir(newSl.itemStats || {}, oldSl.itemStats || {});
                                if (Array.isArray(oldSl.items) && Array.isArray(newSl.items)) {
                                    const oldMap = new Map(oldSl.items.map(it => [String(it.prayerId || it.id), it]));
                                    newSl.items.forEach(newIt => {
                                        const m = oldMap.get(String(newIt.prayerId || newIt.id));
                                        if (m) newIt.count = Math.max(Number(newIt.count) || 0, Number(m.count) || 0);
                                    });
                                }
                            });
                        }
                        const savedProg = loadProgressFromPhone();
                        if (savedProg && Array.isArray(savedProg.lists) && Array.isArray(sharedLists)) {
                            savedProg.lists.forEach(bkList => {
                                const sl = sharedLists.find(l => l && l.id === bkList.id);
                                if (!sl) return;
                                sl.stats = mergeMax(sl.stats || {}, bkList.stats || {});
                                sl.itemStats = itemStatsBirlestir(sl.itemStats || {}, bkList.itemStats || {});
                                const slGen = Math.max(0, Math.floor(Number(sl.progressGen) || 0));
                                const bkGen = Math.max(0, Math.floor(Number(bkList.progressGen) || 0));
                                if (bkGen > slGen) sl.progressGen = bkGen;
                                if (bkGen >= slGen) {
                                    if (bkList.active !== undefined && (sl.active === undefined || bkGen > slGen)) sl.active = bkList.active;
                                    if (Array.isArray(bkList.items) && Array.isArray(sl.items)) {
                                        const bkMap = new Map(bkList.items.map(it => [String(it.prayerId || it.id), it]));
                                        sl.items.forEach(slIt => {
                                            const m = bkMap.get(String(slIt.prayerId || slIt.id));
                                            if (m) slIt.count = bkGen > slGen ? Math.max(0, Number(m.count) || 0) : Math.max(Number(slIt.count) || 0, Number(m.count) || 0);
                                        });
                                    }
                                }
                            });
                        }
                        try { if (typeof statsVaultUygula === "function") statsVaultUygula(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                        if (typeof _preservedStartupActiveListId === 'string' && _preservedStartupActiveListId.startsWith('cloud_') && (!state.activeListId || state.activeListId === 'list_sayac' || state.activeListId === (state.lists[0] && state.lists[0].id))) {
                            const restoredShared = sharedLists.find(l => l && l.id === _preservedStartupActiveListId);
                            if (restoredShared) {
                                restoredShared.virtualSharedList = true;
                                state.selectedSharedList = restoredShared;
                                state.activeListId = restoredShared.id;
                            }
                        }
                    }
                    syncActiveListIntoState();
                    if (typeof renderListManager === "function") renderListManager();

                    if (fetchedOk || (prayerPool && prayerPool.length > 0)) {
                        if (typeof renderDepotByCategory === "function") renderDepotByCategory();
                        updateUI();
                    } else {
                        // Ağ yavaşsa 10 sn sonra tekrar dene (mobil veri geçişleri)
                        scheduleAutoRetry();
                    }
                    if (typeof refreshResumeModalIfOpen === "function") refreshResumeModalIfOpen();

                    fetchPrivatePrayersFromDrive().catch(e => window.__debugWarn && window.__debugWarn('Özel dualar yüklenemedi', e));
                    // Kur’an verisi yalnızca kullanıcı bölümünü açtığında yüklenir.
                } catch(e) { window.__debugWarn && window.__debugWarn('Açılış verileri yüklenemedi', e); scheduleAutoRetry(); }
            }, 0);
        }

        function persistPendingState() {
            clearTimeout(saveTimeout); saveTimeout = null;
            saveAppSettingsToPhone();
            try { syncStateBackToActiveList(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            saveProgressToPhone();
            sendDataToServer();
            queueDriveSync();
        }
        function save(immediate = false) {
            if (immediate) {
                persistPendingState();
                try { saveSettingsToNativeStorage(); saveProgressToNativeStorage(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                return;
            }
            if (!saveTimeout) saveTimeout = setTimeout(persistPendingState, 350);
        }

        let _cloudSyncOk = false;
        function cloudSyncOk() { return false; }

        function sendDataToServer() {
            // users/{uid} artık kullanılmıyor; tüm veriler yalnızca telefon hafızasına kaydedilir.
            saveToLocal();
        }

        async function sendDataToServerAsync() {
            clearTimeout(saveTimeout);
            saveToLocal();
        }

        // Uygulama kapanırken/arka plana geçerken telefon yedeğini yaz.
        function flushPendingCloudSave() {
            persistPendingState();
            // KAPANMADAN ÖNCE ROOT STATE'İ AKTİF LİSTEYE KAYDET!
            // (Eğer bu yapılmazsa o gün çekilen son zikirler listeye geçmez ve kaybolur)
            try { syncStateBackToActiveList(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            try { saveProgressToPhone(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            try { saveAppSettingsToPhone(); saveSettingsToNativeStorage(); saveProgressToNativeStorage(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            if (_driveSyncReady) runDriveSync().catch(() => {});
            if (saveTimeout) {
                clearTimeout(saveTimeout);
                saveTimeout = null;
                saveToLocal();
            }
        }
        try {
            if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App && typeof window.Capacitor.Plugins.App.addListener === 'function') {
                window.Capacitor.Plugins.App.addListener('appStateChange', (s) => {
                    if (!s.isActive) {
                        try { flushPendingCloudSave(); } finally { purgePrayersFromMemory(); }
                    } else if (prayersPurged) {
                        restorePrayersIfPurged();
                    }
                }).catch(() => {});
            }
        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }

        // presence artık kullanılmıyor
        let presenceInterval = null;
        function startPresenceHeartbeat() { /* devre dışı */ }


        // FULLSCREEN & BAŞLATMA
        function startAppWithFullscreen() {
            try {
                // Tarayıcı konsolunda "API can only be initiated by a user gesture" hatası çıkmaması için kontrol ekliyoruz.
                // requestFullscreen yalnızca ANLIK kullanıcı hareketiyle (isActive) çalışır; hasBeenActive her zaman
                // true olduğundan koruma sağlamaz. Async çağrılarda (zamanlayıcı, giriş sonrası) tam ekran atlanır,
                // gerçek buton dokunuşunda çalışır.
                const canRequestFS = !navigator.userActivation || navigator.userActivation.isActive;
                
                if (canRequestFS) {
                    const docEl = document.documentElement;
                    if (docEl.requestFullscreen) { docEl.requestFullscreen().catch(()=>{}); }
                    else if (docEl.webkitRequestFullscreen) { docEl.webkitRequestFullscreen().catch(()=>{}); }
                }
            } catch (err) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(err); }

            const overlay = document.getElementById('authOverlay');
            if (overlay) {
                overlay.style.opacity = '0';
                overlay.style.display = 'none';
                setTimeout(() => overlay.style.display = 'none', 100);
            }

            try {
                if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            } catch(e) { console.error('AudioContext error:', e); }

            // Kayıtlı mod "Sesle" ise mikrofon kullanıcı dokunuşuyla hemen açılır.
            try { maybeAutoStartVoiceForSavedMode(0, true); } catch (_) {}

            // İlk açılışta tanıtım turunu bir kez göster
            maybeShowIntroFirstLaunch();
        }

        function toggleFullScreen() {
            try {
                if (!document.fullscreenElement && !document.webkitFullscreenElement) {
                    const el = document.documentElement;
                    if (el.requestFullscreen) { el.requestFullscreen().catch(()=>{}); }
                    else if (el.webkitRequestFullscreen) { el.webkitRequestFullscreen().catch(()=>{}); }
                } else {
                    if (document.exitFullscreen) { document.exitFullscreen().catch(()=>{}); }
                    else if (document.webkitExitFullscreen) { document.webkitExitFullscreen().catch(()=>{}); }
                }
            } catch (err) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(err); }
        }

        function generateId() { return Date.now().toString(36) + Math.random().toString(36).substring(2); }

        function syncInputs() {
            const ids = { 'transitionSelect': state.pageTransition || 'slide', 'duaColorPicker': state.duaColor, 'accentColorPicker': state.accent, 'fontSizeRange': state.duaFontSize, 'titleSizeRange': state.titleFontSize, 'countSizeRange': state.countFontSize, 'soundSelect': state.soundMode, 'vibrateRange': state.vibrateDuration, 'endVibrateRange': state.endDuaVibrate, 'opacityRange': state.sheetOpacity, 'lineHeightRange': state.duaLineHeight, 'arabicFontSizeRange': state.arabicFontSize, 'duaEffectSelect': state.duaTextEffect || 'none' };
            for (const [id, val] of Object.entries(ids)) { const el = document.getElementById(id); if (el) el.value = val; }
            updateSliderValueLabels();
            if (document.getElementById('vibrateValDisplay')) document.getElementById('vibrateValDisplay').textContent = state.vibrateDuration;
            if (document.getElementById('endVibrateValDisplay')) document.getElementById('endVibrateValDisplay').textContent = state.endDuaVibrate;

            const btnBold = document.getElementById('btnBold');
            if (btnBold) btnBold.classList.toggle('selected', state.duaFontWeight === '900' || state.duaFontWeight === 'bold');

            const btnItalic = document.getElementById('btnItalic');
            if (btnItalic) btnItalic.classList.toggle('selected', state.duaFontStyle === 'italic');

            const funEffectSel = document.getElementById('funEffectSelect');
            if (funEffectSel) funEffectSel.value = state.funEffect || 'none';

            const bgPicker = document.getElementById('bgColorPicker');
            if (bgPicker && state.bgColor) bgPicker.value = state.bgColor;
            document.querySelectorAll('.bg-swatch').forEach(el => {
                const elColor = el.getAttribute('onclick').match(/'(#[^']+)'/)?.[1];
                el.classList.toggle('active', !!state.bgColor && elColor === state.bgColor);
            });

            const autoFitCheck = document.getElementById('autoFitCheck');
            if (autoFitCheck) autoFitCheck.checked = state.autoFitEnabled;

            const bgCheck = document.getElementById('bgCounterCheck');
            if (bgCheck) bgCheck.checked = state.bgCounterMode;
            syncBgCounterVisibility();


            const keepAwakeCheck = document.getElementById('keepAwakeCheck');
            if (keepAwakeCheck) keepAwakeCheck.checked = state.keepAwake;
            const purgeStopsAudioCheck = document.getElementById('purgeStopsAudioCheck');
            if (purgeStopsAudioCheck) purgeStopsAudioCheck.checked = state.purgeStopsAudio !== false;

            // Zikir hatırlatıcıları (sabah + akşam)
            hatirlaticiVarsayilanla('reminderSabah');
            hatirlaticiVarsayilanla('reminderAksam');
            ['reminderSabah', 'reminderAksam'].forEach(anahtar => {
                const r = state[anahtar];
                const chk = document.getElementById(anahtar + 'Check');
                if (chk) chk.checked = !!r.enabled;
                const t = document.getElementById(anahtar + 'Time');
                if (t) t.value = r.time;
                const detay = document.getElementById(anahtar + 'Detay');
                if (detay) detay.style.display = r.enabled ? 'flex' : 'none';
                const sel = document.getElementById(anahtar + 'List');
                if (sel) {
                    const hatirListeleri = visiblePersonalLists().filter(l => l && l.id !== 'list_sayac' && l.id !== 'list_default' && !l.autoSingleList && !l.virtualSharedList);
                    sel.innerHTML = '<option value="">' + (window.t ? window.t('reminder_no_list_opt') : 'Liste seçilmedi (her gün hatırlat)') + '</option>' +
                        hatirListeleri.map(l => `<option value="${escapeHtml(l.id)}">${escapeHtml(getLocalizedListName(l))}</option>`).join('');
                    sel.value = hatirListeleri.some(l => l.id === r.listId) ? r.listId : '';
                }
            });

            const readerBtn = document.getElementById('readerModeBtn');
            if (readerBtn) readerBtn.classList.toggle('active', !!state.readerMode);

            
            const langSel = document.getElementById('languageSelect');
            if (langSel) langSel.value = state.language || 'system';
            const swCheck = document.getElementById('showStopwatchCheck');
            if (swCheck) swCheck.checked = !!state.showStopwatch;

            syncFontPickers();
            updateFontPreview();
            renderColorPalettes();
        }

        function updateSliderValueLabels() {
            const map = {
                fontSizeVal: 'fontSizeRange', titleSizeVal: 'titleSizeRange',
                countSizeVal: 'countSizeRange', opacityVal: 'opacityRange',
                lineHeightVal: 'lineHeightRange', arabicFontSizeVal: 'arabicFontSizeRange'
            };
            for (const [labelId, inputId] of Object.entries(map)) {
                const el = document.getElementById(labelId);
                const inp = document.getElementById(inputId);
                if (el && inp) el.textContent = inp.value;
            }
        }

        function applyTheme() { document.documentElement.setAttribute('data-theme', state.theme); document.body.setAttribute('data-theme', state.theme); }

        function applyViewSettingsToCSS() {
            document.documentElement.style.setProperty('--dua-font-size', state.duaFontSize + 'rem');
            document.documentElement.style.setProperty('--title-font-size', state.titleFontSize + 'rem');
            if (state.countFontSize) document.documentElement.style.setProperty('--count-font-size', state.countFontSize + 'rem');
            if (state.duaColor) document.documentElement.style.setProperty('--dua-color', state.duaColor);
            if (state.accent) document.documentElement.style.setProperty('--accent', state.accent);
            if (state.duaFontFamily) document.documentElement.style.setProperty('--dua-font-family', state.duaFontFamily);
            if (state.duaFontWeight) document.documentElement.style.setProperty('--dua-font-weight', state.duaFontWeight);
            if (state.duaFontStyle) document.documentElement.style.setProperty('--dua-font-style', state.duaFontStyle);
            if (state.duaLineHeight) document.documentElement.style.setProperty('--dua-line-height', state.duaLineHeight);
            if (state.sheetOpacity !== undefined) applySheetOpacityVisual(state.sheetOpacity);
            if (state.bgColor) {
                document.documentElement.style.setProperty('--bg-color', state.bgColor);
                document.body.style.background = state.bgColor;
                const mc = document.querySelector('.main-container');
                if (mc) mc.style.background = state.bgColor;
            }
            // Dua metni efekti (3D): gölge tonları metin renginden türetilir
            const fx = state.duaTextEffect || 'none';
            if (fx === 'none') {
                document.documentElement.removeAttribute('data-dua-fx');
            } else {
                const fxB = state.duaColor || '#f8fafc';
                document.documentElement.setAttribute('data-dua-fx', fx);
                document.documentElement.style.setProperty('--dua-fx-dark', shadeHexColor(fxB, -0.55));
                document.documentElement.style.setProperty('--dua-fx-darker', shadeHexColor(fxB, -0.75));
            }
        }

        // Hex rengi verilen oranda açar/koyar (negatif = koyu).
        function shadeHexColor(hex, percent) {
            try {
                let h = String(hex || '').replace('#', '');
                if (h.length === 3) h = h.split('').map(c => c + c).join('');
                if (!/^[0-9a-fA-F]{6}$/.test(h)) return hex;
                const n = parseInt(h, 16), t = percent < 0 ? 0 : 255, p = Math.abs(percent);
                const ch = v => Math.round((t - v) * p + v);
                return '#' + ((1 << 24) + (ch((n >> 16) & 255) << 16) + (ch((n >> 8) & 255) << 8) + ch(n & 255)).toString(16).slice(1);
            } catch (_) { return hex; }
        }
        const APPEARANCE_STYLES = {
            emerald: { theme: 'dark', bgColor: '#0b1916', duaColor: '#ecfdf5', accent: '#047857' },
            midnight: { theme: 'dark', bgColor: '#0f172a', duaColor: '#eff6ff', accent: '#2563eb' },
            paper: { theme: 'light', bgColor: '#faf6ec', duaColor: '#292524', accent: '#0f766e' },
            rose: { theme: 'dark', bgColor: '#241019', duaColor: '#fdf2f8', accent: '#be185d' },
            amber: { theme: 'dark', bgColor: '#1f1608', duaColor: '#fef3c7', accent: '#b45309' },
            amethyst: { theme: 'dark', bgColor: '#1d1533', duaColor: '#f5f3ff', accent: '#6d28d9' }
        };
        function renderAppearanceStyles() {
            const box = document.getElementById('appearanceStyleCards');
            if (!box) return;
            const label = key => window.t ? window.t(key) : key;
            let selected = '';
            box.innerHTML = Object.entries(APPEARANCE_STYLES).map(([id, style]) => {
                const active = Object.entries(style).every(([key, value]) => String(state[key] || '').toLowerCase() === value.toLowerCase());
                if (active) selected = id;
                return `<button type="button" class="appearance-style-card" aria-pressed="${active}" data-on-click="applyAppearanceStyle" data-arg0="${escapeHtml(id)}" style="--style-bg:${style.bgColor};--style-text:${style.duaColor};--style-accent:${style.accent}">
                    <span class="style-sample" aria-hidden="true"><span>33</span><i></i></span>
                    <strong>${label('style_' + id)}</strong>
                    <small>${active ? '✓ ' + label('style_current') : id === 'emerald' ? label('style_default') : ' '}</small>
                </button>`;
            }).join('');
            const status = document.getElementById('appearanceStyleStatus');
            if (status) status.textContent = selected ? label('style_' + selected) : label('style_custom');
        }
        function applyAppearanceStyle(id) {
            const style = APPEARANCE_STYLES[id];
            if (!style) return;
            Object.assign(state, style);
            applyTheme();
            applyViewSettingsToCSS();
            syncInputs();
            renderAppearanceStyles();
            save();
            updateUI();
        }

        const COLOR_PALETTE = [
            '#000000','#1a1a2e','#16213e','#0d1b2a','#1b4332','#14532d',
            '#3d0000','#7f1d1d','#991b1b','#2d1b69','#4c1d95','#5b21b6',
            '#78350f','#92400e','#b45309','#0f766e','#0e7490','#1e3a5f',
            '#be185d','#9d174d','#065f46','#1e40af','#1d4ed8','#374151',
            '#f8fafc','#fef3c7','#fce7f3','#ecfdf5','#eff6ff','#fff7ed',
            '#ffffff','#f97316','#eab308','#22c55e','#06b6d4','#8b5cf6',
            '#ec4899','#ef4444','#10b981','#3b82f6','#a855f7','#f59e0b'
        ];

        function renderColorPalettes() {
            renderAppearanceStyles();
            const used = {
                bg:     (state.bgColor   || '').toLowerCase(),
                text:   (state.duaColor  || '').toLowerCase(),
                accent: (state.accent    || '').toLowerCase()
            };
            ['bg','text','accent'].forEach(type => {
                const box = document.getElementById('paletteSwatches_' + type);
                if (!box) return;
                box.innerHTML = COLOR_PALETTE.map(c => {
                    const cl = c.toLowerCase();
                    const isSelected   = used[type] === cl;
                    const takenByOther = Object.entries(used).some(([k,v]) => k !== type && v === cl);
                    return `<div ${takenByOther ? '' : `data-on-click="pickPaletteColor" data-arg0="${escapeHtml(type)}" data-arg1="${escapeHtml(c)}"`}
                        title="${c}"
                        style="width:36px;height:36px;border-radius:50%;background:${c};cursor:${takenByOther?'not-allowed':'pointer'};
                               border:3px solid ${isSelected?'var(--accent)':'transparent'};
                               opacity:${takenByOther?'0.2':'1'};
                               box-shadow:${isSelected?'0 0 0 2px var(--accent)':'0 1px 4px rgba(0,0,0,0.4)'};
                               transition:all 0.15s;
                               position:relative;
                               flex-shrink:0;"></div>`;
                }).join('');
            });
            // picker value sync
            const bgP = document.getElementById('bgColorPicker');     if (bgP && state.bgColor)  bgP.value = state.bgColor;
            const txP = document.getElementById('duaColorPicker');    if (txP && state.duaColor) txP.value = state.duaColor;
            const acP = document.getElementById('accentColorPicker'); if (acP && state.accent)   acP.value = state.accent;
        }

        function pickPaletteColor(type, c) {
            if (type === 'bg') {
                state.bgColor = c;
                document.documentElement.style.setProperty('--bg-color', c);
                document.body.style.background = c;
                const mc = document.querySelector('.main-container');
                if (mc) mc.style.background = c;
                const ov = document.querySelector('#modernSayacContainer > div');
                if (ov) ov.style.background = c;
            } else if (type === 'text') {
                state.duaColor = c;
                document.documentElement.style.setProperty('--dua-color', c);
            } else if (type === 'accent') {
                state.accent = c;
                document.documentElement.style.setProperty('--accent', c);
            }
            // Metin rengi değiştiyse 3D efekt gölge tonlarını da tazele
            applyViewSettingsToCSS();
            renderColorPalettes();
            save();
            updateUI();
        }

        function setBgColor(c) { pickPaletteColor('bg', c); }
        function applySheetOpacityVisual(v) {
            const n = Math.max(0.05, Math.min(1, parseFloat(v) || 0.05));
            document.documentElement.style.setProperty('--sheet-opacity', n);
            document.documentElement.style.setProperty('--sheet-blur', n <= 0.2 ? '0px' : '16px');
            const lbl = document.getElementById('opacityVal');
            if (lbl) lbl.textContent = n.toFixed(2);
        }
        function applyOpacityLive(v) {
            // Sadece görünümü anında güncelle — save/updateUI yok, lag yok
            applySheetOpacityVisual(v);
        }
        function saveOpacity(v) {
            state.sheetOpacity = v;
            save();
        }

        function liveViewUpdate() {
            state.duaFontSize = document.getElementById('fontSizeRange').value;
            state.titleFontSize = document.getElementById('titleSizeRange').value;
            state.countFontSize = document.getElementById('countSizeRange').value;
            state.duaColor = document.getElementById('duaColorPicker').value;
            state.accent = document.getElementById('accentColorPicker').value;
            state.sheetOpacity = document.getElementById('opacityRange').value;
            state.duaLineHeight = parseFloat(document.getElementById('lineHeightRange').value) || 1.4;
            state.arabicFontSize = parseFloat(document.getElementById('arabicFontSizeRange').value) || 1.3;
            updateSliderValueLabels();
            updateFontPreview();
            applyViewSettingsToCSS(); save(); updateUI();
        }

        function updateFontPreview() {
            const pv = document.getElementById('fontPreview');
            if (!pv) return;
            pv.style.fontFamily = state.duaFontFamily || '';
            pv.style.fontWeight = (state.duaFontWeight === '900' || state.duaFontWeight === 'bold') ? '900' : '400';
            pv.style.fontStyle = state.duaFontStyle === 'italic' ? 'italic' : 'normal';
        }

        // Önizlemeli yazı tipi seçici: seçilen tipi kartlar arasında işaretle
        function syncFontPickers() {
            const sync = (pickerId, current) => {
                const picker = document.getElementById(pickerId);
                if (!picker) return;
                picker.querySelectorAll('.font-option').forEach(btn => {
                    btn.classList.toggle('selected', btn.getAttribute('data-font') === current);
                });
            };
            sync('fontPicker', state.duaFontFamily);
            sync('arabicFontPicker', state.arabicFontFamily);
        }
        function pickFontFamily(btn) {
            if (!btn) return;
            state.duaFontFamily = btn.getAttribute('data-font');
            syncFontPickers();
            updateFontPreview();
            applyViewSettingsToCSS(); save(); updateUI();
        }
        function pickArabicFont(btn) {
            if (!btn) return;
            state.arabicFontFamily = btn.getAttribute('data-font');
            syncFontPickers();
            applyViewSettingsToCSS(); save(); updateUI();
        }

        function toggleBold() { state.duaFontWeight = (state.duaFontWeight === '900' || state.duaFontWeight === 'bold') ? '400' : '900'; syncInputs(); applyViewSettingsToCSS(); save(); }
        function toggleItalic() { state.duaFontStyle = (state.duaFontStyle === 'italic') ? 'normal' : 'italic'; syncInputs(); applyViewSettingsToCSS(); save(); }
        function updateDuaEffect() {
            const sel = document.getElementById('duaEffectSelect');
            if (!sel) return;
            state.duaTextEffect = sel.value;
            applyViewSettingsToCSS();
            save();
        }
        // Konfeti kitaplığı varsayılan olarak blob: Worker açar; CSP (worker-src 'self')
        // bunu engellediği için efekt hiç çizilmez. CSP gevşetilmez, efekt Worker'sız çalıştırılır.
        function konfetiyiWorkersizKur() {
            if (typeof window === 'undefined' || !window.confetti || typeof window.confetti.create !== 'function') return;
            const create = window.confetti.create;
            const fire = create(null, { resize: true, useWorker: false });
            fire.create = create;
            window.confetti = fire;
        }
        konfetiyiWorkersizKur();

        // Dokunuş efektini (konfeti ailesi) verilen ekran konumunda çalar; count() ve ayar önizlemesi ortak kullanır.
        // fire verilmezse global confetti kullanılır (varsayılan tuval, z-index 100).
        function playFunEffect(eff, x, y, fire) {
            const fireFn = fire || (typeof confetti === 'function' ? confetti : null);
            if (!fireFn) return;
            const origin = { x, y };
            if (eff === 'confetti') {
                return fireFn({ particleCount: 15, spread: 60, origin, colors: ['#ff0','#0ff','#f0f','#2ecc71'], shapes: ['circle','star'], scalar: 0.8, startVelocity: 25, gravity: 0.8, ticks: 100 });
            } else if (eff === 'sparkle') {
                return fireFn({ particleCount: 20, spread: 50, origin, colors: ['#fff','#ffd700','#fffacd'], shapes: ['star'], scalar: 0.6, startVelocity: 20, gravity: 0.5, ticks: 80 });
            } else if (eff === 'hearts') {
                return fireFn({ particleCount: 12, spread: 55, origin, colors: ['#ff69b4','#ff1493','#ff6eb4'], shapes: ['circle'], scalar: 1.0, startVelocity: 22, gravity: 0.7, ticks: 90 });
            } else if (eff === 'stars') {
                return fireFn({ particleCount: 18, spread: 65, origin, colors: ['#ffd700','#ffa500','#fffacd'], shapes: ['star'], scalar: 0.9, startVelocity: 28, gravity: 0.6, ticks: 110 });
            } else if (eff === 'bubbles') {
                return fireFn({ particleCount: 25, spread: 70, origin, colors: ['#87ceeb','#add8e6','#b0e0e6'], shapes: ['circle'], scalar: 1.2, startVelocity: 15, gravity: 0.3, ticks: 120 });
            } else if (eff === 'fireworks') {
                return fireFn({ particleCount: 30, spread: 80, origin, colors: ['#ff0','#f00','#0f0','#00f','#f0f'], shapes: ['star','circle'], scalar: 0.7, startVelocity: 35, gravity: 1.0, ticks: 90 });
            } else if (eff === 'snow') {
                return fireFn({ particleCount: 20, spread: 60, origin, colors: ['#fff','#e0f0ff','#c8e8ff'], shapes: ['circle'], scalar: 0.5, startVelocity: 10, gravity: 0.2, ticks: 180, drift: 1 });
            } else if (eff === 'emoji') {
                const emojis = ['😊','🙏','⭐','💫','✨','🌸','💚','🤲'];
                const em = emojis[Math.floor(Math.random() * emojis.length)];
                return fireFn({ particleCount: 8, spread: 45, origin, shapes: ['text'], shapeOptions: { text: { value: em } }, scalar: 1.5, startVelocity: 18, gravity: 0.5, ticks: 100 });
            }
        }
        // Dokunuş efekti önizlemesi: Genel Ayarlar paneli (z-index 7500) global konfeti tuvalini
        // (z-index 100) gizleyebildiğinden örnek, yalnızca bu ana özgün geçici bir tuvalde
        // (z-index 8000) patlar ve biter bitmez kaldırılır. Kökeni Dokunuş Efekti satırının üstüdür.
        let funPreview = null;
        function previewFunEffect(eff, anchorEl) {
            if (typeof confetti !== 'function' || typeof confetti.create !== 'function') return;
            let cv = null, fx = null;
            try {
                if (funPreview) { // önceki örnek hâlâ oynuyorsa temizle
                    try { funPreview.fx.reset(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    if (funPreview.cv && funPreview.cv.parentNode) funPreview.cv.parentNode.removeChild(funPreview.cv);
                    funPreview = null;
                }
                const rect = anchorEl.getBoundingClientRect();
                cv = document.createElement('canvas');
                cv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:8000;';
                document.body.appendChild(cv);
                fx = confetti.create(cv, { resize: false, useWorker: false });
                const x = Math.min(1, Math.max(0, (rect.left + rect.width / 2) / window.innerWidth));
                const y = Math.min(1, Math.max(0, rect.top / window.innerHeight));
                const p = playFunEffect(eff, x, y, fx);
                funPreview = { cv, fx };
                const done = () => {
                    try { if (fx) fx.reset(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
                    if (funPreview && funPreview.cv === cv) funPreview = null;
                };
                if (p && typeof p.then === 'function') p.then(done, done);
                else setTimeout(done, 3000); // promise dönmezse güvenlik ağı
            } catch (_) {
                if (fx) { try { fx.reset(); } catch (_2) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_2); } }
                if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
            }
        }
        function updateFunEffect() {
            const sel = document.getElementById('funEffectSelect');
            if (!sel) return;
            state.funEffect = sel.value;
            state.funMode = (sel.value !== 'none');
            save();
            const labels = { none:'Efekt Kapalı', confetti:'🎊 Konfeti', sparkle:'✨ Işıltı', hearts:'❤️ Kalpler', stars:'⭐ Yıldızlar', bubbles:'🫧 Baloncuklar', fireworks:'🎆 Havai Fişek', snow:'❄️ Kar Taneleri', emoji:'😊 Emoji Yağmuru' };
            showToast(labels[sel.value] || 'Efekt güncellendi');
            // Önizleme: seçim her değiştiğinde efektin bir örneği Dokunuş Efekti satırının üzerinde patlar
            if (sel.value !== 'none') previewFunEffect(sel.value, sel);
        }
        function toggleFunMode() { const sel = document.getElementById('funEffectSelect'); if (sel) { state.funEffect = sel.value; state.funMode = sel.value !== 'none'; } save(); }
        function normalizeBgCounterOpacity(value) {
            const n = Number(value);
            return value === null || value === '' || !Number.isFinite(n) ? 0.15 : Math.max(0.05, Math.min(0.8, n));
        }
        function syncBgCounterVisibility() {
            const opacity = normalizeBgCounterOpacity(state.bgCounterOpacity);
            const group = document.getElementById('bgCounterOpacityGroup');
            if (group) group.hidden = !state.bgCounterMode;
            const input = document.getElementById('bgCounterOpacityRange');
            if (input) input.value = opacity;
            const output = document.getElementById('bgCounterOpacityValue');
            if (output) output.textContent = Math.round(opacity * 100) + '%';
            const counter = document.getElementById('bgCounterDisplay');
            if (counter) counter.style.opacity = opacity;
        }
        function updateBgCounterOpacity(value) {
            state.bgCounterOpacity = normalizeBgCounterOpacity(value);
            syncBgCounterVisibility();
            save();
        }

        function toggleBgCounterMode() {
            state.bgCounterMode = document.getElementById('bgCounterCheck').checked;
            syncBgCounterVisibility();
            save();
            updateUI();
            const lbl = window.t ? window.t('bg_counter_label') : "Arka Plan Sayacı";
            const st = state.bgCounterMode ? (window.t ? window.t('state_on') : "AÇIK") : (window.t ? window.t('state_off') : "KAPALI");
            showToast(`${lbl}: ${st}`);
        }
        function toggleAutoFit() {
            state.autoFitEnabled = !state.autoFitEnabled;
            syncInputs();
            save();
            updateUI();
            const lbl = window.t ? window.t('auto_fit') : "Oto Sığdırma";
            const st = state.autoFitEnabled ? (window.t ? window.t('state_on') : "AÇIK") : (window.t ? window.t('state_off') : "KAPALI");
            if (state.autoFitEnabled) fitTextToScreen();
            showToast(`${lbl}: ${st}`);
        }
        // (Eski toggleTheme burada ikinci kez tanımlıydı ve var olmayan #darkThemeCheck
        // kutusunu okuyordu; ikinci tanım onu eziyordu. Tema artık applyAppearanceStyle()
        // üzerinden yönetildiği için mükerrer tanım kaldırıldı — aşağıdaki tek tanım geçerlidir.)
