document.addEventListener("DOMContentLoaded", () => {
    // ==========================================
    // 1. Web Audio API サウンド＆BGMエンジン
    // ==========================================
    let audioCtx = null;
    let isBgmPlaying = false;
    let bgmInterval = null;
    let bgmStep = 0;

    // 明るく軽快な生活シミュレーション風ループメロディ（周波数 Hz）
    const bgmNotes = [
        392.00, 329.63, 261.63, 329.63, // G E C E
        392.00, 440.00, 392.00, 0,      // G A G 休
        349.23, 293.66, 246.94, 293.66, // F D B3 D
        349.23, 392.00, 329.63, 0       // F G E 休
    ];

    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume();
        }
    }

    function playSound(type) {
        try {
            initAudio();
            if (!audioCtx) return;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);

            let now = audioCtx.currentTime;
            if (type === "click") {
                osc.type = "sine";
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
                gain.gain.setValueAtTime(0.08, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                osc.start(now);
                osc.stop(now + 0.08);
            } else if (type === "tick") {
                osc.type = "triangle";
                osc.frequency.setValueAtTime(320, now);
                gain.gain.setValueAtTime(0.04, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
                osc.start(now);
                osc.stop(now + 0.04);
            } else if (type === "stop") {
                osc.type = "sine";
                osc.frequency.setValueAtTime(587.33, now);
                osc.frequency.setValueAtTime(1174.66, now + 0.1);
                gain.gain.setValueAtTime(0.12, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.start(now);
                osc.stop(now + 0.25);
            }
        } catch (e) {}
    }

    function startBgm() {
        initAudio();
        if (isBgmPlaying) return;
        const btn = document.getElementById("btnBgmToggle");
        isBgmPlaying = true;
        btn.innerText = "🎵 BGM: ON";
        btn.classList.add("active");
        bgmStep = 0;

        bgmInterval = setInterval(() => {
            if (!isBgmPlaying || !audioCtx) return;
            const freq = bgmNotes[bgmStep % bgmNotes.length];
            bgmStep++;
            if (freq > 0) {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = "triangle";
                osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
                gain.gain.setValueAtTime(0.035, audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.0008, audioCtx.currentTime + 0.32);
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start();
                osc.stop(audioCtx.currentTime + 0.32);
            }
        }, 380);
    }

    function stopBgm() {
        const btn = document.getElementById("btnBgmToggle");
        isBgmPlaying = false;
        if (bgmInterval) {
            clearInterval(bgmInterval);
            bgmInterval = null;
        }
        btn.innerText = "🔇 BGM: OFF";
        btn.classList.remove("active");
    }

    document.getElementById("btnBgmToggle").addEventListener("click", () => {
        if (isBgmPlaying) {
            stopBgm();
        } else {
            startBgm();
        }
    });

    // ==========================================
    // 2. ゲーム基本データ・状態管理
    // ==========================================
    let state = {
        money: 200000,
        health: 60,     // 初期値60
        happiness: 70,  // 初期値70
        monthIndex: 0,  // 0:4月 〜 11:3月
        propertyType: 1,
        rent: 80000,
        commuterPass: 0,
        monthlyIncome: 30000,   // 仕送り3万円
        fixedSocialCost: 20000  // 毎月の交際費2万円
    };

    const months = ["4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月", "1月", "2月", "3月"];

    const properties = {
        1: { name: "駅チカ・徒歩圏", rent: 80000, pass: 0, bikeCost: 15000, healthMod: 2, hapMod: 2, badge: "駅チカ物件" },
        2: { name: "標準アパート", rent: 60000, pass: 25000, bikeCost: 0, healthMod: 0, hapMod: 0, badge: "標準アパート" },
        3: { name: "郊外・格安物件", rent: 40000, pass: 50000, bikeCost: 0, healthMod: -2, hapMod: -2, badge: "郊外格安物件" }
    };

    const refreshOptions = {
        sleep:    { name: "おうちでしっかり睡眠・休息", cost: 0, health: 5, hap: 5 },
        run:      { name: "ランニング＆ストレッチ習慣", cost: 0, health: 10, hap: -2 },
        mealprep: { name: "週末の作り置き＆栄養バランス飯", cost: 3500, health: 12, hap: 4 },
        bath:     { name: "スーパー銭湯・サウナでリフレッシュ", cost: 4000, health: 10, hap: 7 },
        goodcook: { name: "ちょっと贅沢なこだわり自炊", cost: 5000, health: 8, hap: 8 },
        gym:      { name: "ジム・スポーツで本格トレーニング", cost: 6000, health: 10, hap: 8 },
        book:     { name: "興味のある本・雑誌の購入", cost: 1500, health: 0, hap: 4 },
        cafe:     { name: "リッチなカフェでケーキセット", cost: 2000, health: -1, hap: 6 },
        movie:    { name: "友達と映画鑑賞・カラオケ", cost: 3500, health: 0, hap: 10 },
        shopping: { name: "欲しかった服・小物の衝動買い", cost: 10000, health: 0, hap: 15 }
    };

    const fixedEvents = {
        9:  { title: "年末年始の帰省とお年玉（確定）", desc: "実家でゆっくり過ごし、親戚から「一人暮らし頑張れ」とお年玉をもらった！", money: 20000, health: 5, hap: 10 },
        11: { title: "1年間やりきった進級・卒業ボーナス（確定）", desc: "ついに3月を迎えた！無事に1年間を生き抜いた達成感で心身が満たされる。", money: 0, health: 10, hap: 10 }
    };

    const monthlyEvents = {
        0: [
            { title: "新生活でテンション上がりすぎた！？", desc: "少し浮かれてしまい服や雑貨などを衝動買いしてしまった！", money: -15000, health: 0, hap: 10 },
            { title: "サークル・部活の新歓おごり", desc: "先輩にご馳走してもらい、友達もできた！", money: 0, health: 0, hap: 10 },
            { title: "住民票の移し忘れや役所手続きの罠", desc: "諸手続きで休日に役所へ走る羽目に。時間のロスと細かい出費。", money: -3000, health: 0, hap: -3 }
        ],
        1: [
            { title: "満員電車・環境変化によるストレス", desc: "環境の変化でストレスが溜まり、なんとなく体がダルい。", money: 0, health: -5, hap: -5 },
            { title: "バイトの初給料日！", desc: "初めて自分で稼いだお金が口座に振り込まれた！", money: 0, health: 0, hap: 12 },
            { title: "実家からの仕送り（救援物資）", desc: "親から段ボールが届いた。食費が浮いて涙が出る。", money: 15000, health: 0, hap: 8 }
        ],
        2: [
            { title: "エアコン初稼働による電気代の暴力", desc: "暑すぎてエアコンをつけっぱなしにしたら、電気代の請求書を見て青ざめた。", money: -10000, health: 0, hap: 0 },
            { title: "深夜のネット通販の誘惑", desc: "寝る前にスマホを見ていて、ついポチってしまった。", money: -7000, health: 0, hap: 5 },
            { title: "実家からの仕送り（救援物資）", desc: "親から段ボールが届いた。食費が浮いて涙が出る。", money: 15000, health: 0, hap: 8 }
        ],
        3: [
            { title: "前期の期末テスト！", desc: "徹夜でテスト勉強。睡眠不足でボロボロになったが、無事に単位死守！", money: 0, health: -10, hap: -5 },
            { title: "エアコン稼働による電気代アップ", desc: "冷房代がかさみ、いつもの月より光熱費が高くなった。", money: -10000, health: 0, hap: 0 },
            { title: "夏風邪でダウン", desc: "冷房で冷えて高熱を出した。病院代と薬代が痛い。", money: -15000, health: -10, hap: 0 }
        ],
        4: [
            { title: "まとまった休みがきたし帰省しちゃう！", desc: "実家に帰るための交通費が高い……でも実家のご飯は最高！", money: -20000, health: 8, hap: 15 },
            { title: "バイト先の夏期講習・繁忙期シフト", desc: "人手不足でシフトを頼まれ、臨時収入を得た代わりに少し疲れた。", money: 25000, health: -8, hap: 0 }
        ],
        5: [
            { title: "まとまった休みがきたし帰省しちゃう！", desc: "実家に帰るための交通費が高い……でも実家のご飯は最高！", money: -20000, health: 8, hap: 15 },
            { title: "後期の教科書・教材追加購入", desc: "授業で使う専門書やテキスト代が飛んでいった。", money: -12000, health: 0, hap: -5 }
        ],
        6: [
            { title: "衣替えとコインランドリー代", desc: "急に寒くなり、冬服のクリーニングや乾燥機代がかさんだ。", money: -7000, health: 0, hap: 0 },
            { title: "学園祭（文化祭）の出店と打ち上げ", desc: "準備で忙しいけど、お祭りムードが楽しい！", money: -8000, health: -5, hap: 12 },
            { title: "スマホの画面バキバキ事件", desc: "アスファルトにスマホを落として液晶が割れた。修理代が重い……。", money: -15000, health: 0, hap: -10 }
        ],
        7: [
            { title: "学園祭（文化祭）の出店と打ち上げ", desc: "準備で忙しいけど、お祭りムードが楽しい！", money: -8000, health: -5, hap: 12 },
            { title: "インフルエンザの予防接種＆流行", desc: "予防接種の自費負担とビタミン剤購入で健康を守る。", money: -3000, health: 5, hap: 0 }
        ],
        8: [
            { title: "友達と鍋パ（おうちで節約パーティー）", desc: "食材を持ち寄ってキムチ鍋をしたのが一番楽しかった。", money: -2000, health: 5, hap: 12 },
            { title: "真冬のガス代・暖房費の爆発", desc: "寒さで光熱費が急増。お風呂を溜めるとお金が溶ける。", money: -12000, health: 0, hap: 0 },
            { title: "年末セールのネット通販誘惑", desc: "ついつい年末セールで買い物をしすぎてしまった。", money: -7000, health: 0, hap: 5 }
        ],
        10: [
            { title: "後期の期末テスト！", desc: "徹夜でテスト勉強。睡眠不足でボロボロになったが、無事に単位死守！", money: 0, health: -10, hap: -5 },
            { title: "SNSで見つけた「怪しい副業の誘い」", desc: "「簡単にスマホで稼げる」という先輩の誘い。どうする！？", type: "trap" },
            { title: "友達と鍋パ（おうちで節約パーティー）", desc: "食材を持ち寄って温かい鍋を囲んだ。", money: -2000, health: 5, hap: 12 }
        ]
    };

    let currentEvent = null;
    let trapResolved = false;
    let trapResultDelta = { money: 0, hap: 0 };
    let isGameOverFlag = false;
    let rouletteTimer = null;

    function clampStat(val) {
        return Math.min(100, val);
    }

    // ==========================================
    // 3. イベントリスナー＆リアルタイム増減表示
    // ==========================================
    document.getElementById("btnStart").addEventListener("click", () => {
        playSound("click");
        startBgm(); // スタート押下時にBGMを自動再生！
        startGame();
    });
    document.getElementById("btnStopRoulette").addEventListener("click", () => stopRoulette());
    document.getElementById("btnProcess").addEventListener("click", () => { playSound("click"); processMonth(); });
    document.getElementById("btnNext").addEventListener("click", () => { playSound("click"); nextMonth(); });
    document.getElementById("btnRestart").addEventListener("click", () => { playSound("click"); location.reload(); });

    document.querySelectorAll('input[name="meal"], input[name="job"], input[name="refresh"]').forEach(el => {
        el.addEventListener("change", () => {
            playSound("click");
            enforceCookingRestriction();
            updateTopStatusDelta(true);
        });
    });

    function enforceCookingRestriction() {
        const meal = document.querySelector('input[name="meal"]:checked').value;
        const intenseRadio = document.getElementById("radioJobIntense");
        const intenseLabel = document.getElementById("labelJobIntense");
        const warningSpan = document.getElementById("intenseWarning");

        if (meal === "cook") {
            if (intenseRadio.checked) {
                document.querySelector('input[name="job"][value="standard"]').checked = true;
            }
            intenseRadio.disabled = true;
            intenseLabel.classList.add("disabled-option");
            warningSpan.classList.remove("hidden");
        } else {
            intenseRadio.disabled = false;
            intenseLabel.classList.remove("disabled-option");
            warningSpan.classList.add("hidden");
        }
    }

    function calculateMonthlyDelta() {
        let dMoney = 0;
        let dHealth = 0;
        let dHap = 0;

        // 1. 定期収入・交際費・家賃
        dMoney += state.monthlyIncome;
        dMoney -= state.fixedSocialCost;
        dMoney -= state.rent;

        // 2. 定期券（4月・10月）
        if ((state.monthIndex === 0 || state.monthIndex === 6) && state.commuterPass > 0) {
            dMoney -= state.commuterPass;
        }

        // 3. 物件補正
        dHealth += properties[state.propertyType].healthMod;
        dHap += properties[state.propertyType].hapMod;

        // 4. 食事
        const meal = document.querySelector('input[name="meal"]:checked').value;
        if (meal === "cook") {
            dMoney -= 40000;
            dHealth += 3;
        } else {
            dMoney -= 66000;
            dHap += 3;
        }

        // 5. アルバイト
        const job = document.querySelector('input[name="job"]:checked').value;
        if (job === "none") {
            dHealth += 5; dHap += 5;
        } else if (job === "light") {
            dMoney += 40000; dHap -= 5;
        } else if (job === "standard") {
            dMoney += 80000; dHealth -= 10; dHap -= 10;
        } else if (job === "intense") {
            dMoney += 120000; dHealth -= 20; dHap -= 20;
        }

        // 6. リフレッシュ
        const refreshKey = document.querySelector('input[name="refresh"]:checked').value;
        const refObj = refreshOptions[refreshKey];
        if (refObj) {
            dMoney -= refObj.cost;
            dHealth += refObj.health;
            dHap += refObj.hap;
        }

        // 7. 出来事（trap以外）
        if (currentEvent && currentEvent.type !== "trap") {
            if (currentEvent.money) dMoney += currentEvent.money;
            if (currentEvent.health) dHealth += currentEvent.health;
            if (currentEvent.hap) dHap += currentEvent.hap;
        }

        return { dMoney, dHealth, dHap };
    }

    function formatInlineDelta(val, isMoney = false) {
        const prefix = val > 0 ? "+" : (val < 0 ? "-" : "±");
        const cls = val > 0 ? "val-plus" : (val < 0 ? "val-minus" : "val-zero");
        const absVal = Math.abs(val);
        const text = isMoney ? `(${prefix}¥${absVal.toLocaleString()})` : `(${prefix}${absVal})`;
        return `<span class="${cls}">${text}</span>`;
    }

    function formatSummarySpan(val, isMoney = false) {
        const prefix = val > 0 ? "+" : "";
        const cls = val > 0 ? "val-plus" : (val < 0 ? "val-minus" : "val-zero");
        const text = isMoney ? `${prefix}¥${val.toLocaleString()}` : `${prefix}${val}`;
        return `<span class="${cls}">${text}</span>`;
    }

    // 上部ステータスバーの横の（+ / -）表示切り替え
    function updateTopStatusDelta(isVisible) {
        const elM = document.getElementById("deltaMoney");
        const elH = document.getElementById("deltaHealth");
        const elP = document.getElementById("deltaHappiness");

        if (!isVisible) {
            elM.innerHTML = "";
            elH.innerHTML = "";
            elP.innerHTML = "";
            return;
        }

        const { dMoney, dHealth, dHap } = calculateMonthlyDelta();
        // 上限100キャップを考慮した実質増減値
        const actualDHealth = clampStat(state.health + dHealth) - state.health;
        const actualDHap = clampStat(state.happiness + dHap) - state.happiness;

        elM.innerHTML = formatInlineDelta(dMoney, true);
        elH.innerHTML = formatInlineDelta(actualDHealth, false);
        elP.innerHTML = formatInlineDelta(actualDHap, false);
    }

    // ==========================================
    // 4. ゲーム進行ロジック
    // ==========================================
    function startGame() {
        const selectedEl = document.querySelector('input[name="property"]:checked');
        state.propertyType = selectedEl ? parseInt(selectedEl.value) : 1;
        const prop = properties[state.propertyType];
        state.rent = prop.rent;
        state.commuterPass = prop.pass;

        if (prop.bikeCost > 0) {
            state.money -= prop.bikeCost;
        }

        document.getElementById('screenProperty').classList.add('hidden');
        document.getElementById('statusBar').classList.remove('hidden');
        
        updateStatusDisplay();
        startRoulettePhase();
    }

    function updateStatusDisplay() {
        document.getElementById('statMoney').innerText = "¥" + state.money.toLocaleString();
        document.getElementById('statHealth').innerText = state.health;
        document.getElementById('statHappiness').innerText = state.happiness;
    }

    function startRoulettePhase() {
        updateTopStatusDelta(false); // ルーレット中は増減予測を隠す
        const mStr = months[state.monthIndex];
        document.getElementById('rouletteMonthDisplay').innerText = mStr;
        document.getElementById('screenAction').classList.add('hidden');
        document.getElementById('screenRoulette').classList.remove('hidden');

        const stopBtn = document.getElementById('btnStopRoulette');
        const textEl = document.getElementById('rouletteText');
        const subTextEl = document.getElementById('rouletteSubText');

        if (fixedEvents[state.monthIndex]) {
            currentEvent = fixedEvents[state.monthIndex];
            subTextEl.innerText = "今月は季節の確定イベントが発生します！";
            textEl.innerText = "🎉 " + currentEvent.title;
            stopBtn.disabled = true;
            playSound("stop");

            setTimeout(() => {
                document.getElementById('screenRoulette').classList.add('hidden');
                document.getElementById('screenAction').classList.remove('hidden');
                setupActionScreen(currentEvent);
            }, 1400);
            return;
        }

        subTextEl.innerText = "今月はどんな出来事が起きるか……？ストップボタンを押して運命を決めよう！";
        const pool = monthlyEvents[state.monthIndex];

        if (!pool || pool.length === 0) {
            textEl.innerText = "今月は特にイベントはありません";
            stopBtn.disabled = true;
            setTimeout(() => {
                document.getElementById('screenRoulette').classList.add('hidden');
                document.getElementById('screenAction').classList.remove('hidden');
                setupActionScreen(null);
            }, 1200);
            return;
        }

        stopBtn.disabled = false;
        let tempPool = pool.concat();

        rouletteTimer = setInterval(() => {
            let randItem = tempPool[Math.floor(Math.random() * tempPool.length)];
            textEl.innerText = "🎲 " + randItem.title;
            playSound("tick");
        }, 80);
    }

    function stopRoulette() {
        if (!rouletteTimer) return;
        clearInterval(rouletteTimer);
        rouletteTimer = null;
        playSound("stop");

        const stopBtn = document.getElementById('btnStopRoulette');
        stopBtn.disabled = true;

        const pool = monthlyEvents[state.monthIndex];
        const randomIndex = Math.floor(Math.random() * pool.length);
        currentEvent = pool[randomIndex];
        pool.splice(randomIndex, 1);

        document.getElementById('rouletteText').innerText = "✨ 決定： " + currentEvent.title;

        setTimeout(() => {
            document.getElementById('screenRoulette').classList.add('hidden');
            document.getElementById('screenAction').classList.remove('hidden');
            setupActionScreen(currentEvent);
        }, 1200);
    }

    function setupActionScreen(eventObj) {
        const mStr = months[state.monthIndex];
        document.getElementById('displayMonth').innerText = mStr;
        document.getElementById('displayPropertyBadge').innerText = properties[state.propertyType].badge;

        trapResolved = false;
        trapResultDelta = { money: 0, hap: 0 };

        const box = document.getElementById('eventContainer');
        if (eventObj) {
            box.classList.remove('hidden');
            document.getElementById('eventTitle').innerText = "【今月の出来事】 " + eventObj.title;
            
            if (eventObj.type === "trap") {
                const descEl = document.getElementById('eventDesc');
                descEl.innerHTML = `${eventObj.desc}<br>`;
                
                const btnYes = document.createElement("button");
                btnYes.type = "button";
                btnYes.className = "btn btn-small btn-danger";
                btnYes.innerText = "話を聞いてみる (-50,000円)";
                btnYes.addEventListener("click", () => { playSound("click"); resolveTrap(true); });

                const btnNo = document.createElement("button");
                btnNo.type = "button";
                btnNo.className = "btn btn-small btn-success";
                btnNo.innerText = "きっぱり断る！";
                btnNo.addEventListener("click", () => { playSound("click"); resolveTrap(false); });

                descEl.appendChild(btnYes);
                descEl.appendChild(btnNo);
            } else {
                let effText = [];
                if (eventObj.money) effText.push(`所持金: ${eventObj.money > 0 ? '+' : ''}¥${eventObj.money.toLocaleString()}`);
                if (eventObj.health) effText.push(`健康度: ${eventObj.health > 0 ? '+' : ''}${eventObj.health}`);
                if (eventObj.hap) effText.push(`幸福度: ${eventObj.hap > 0 ? '+' : ''}${eventObj.hap}`);
                document.getElementById('eventDesc').innerText = eventObj.desc + " （影響: " + effText.join(' / ') + "）";
            }
        } else {
            box.classList.add('hidden');
        }

        enforceCookingRestriction();
        updateTopStatusDelta(true); // 選択画面に入ったので上部の（+ / -）表示をON！
    }

    function resolveTrap(isHooked) {
        if (trapResolved) return;
        trapResolved = true;
        const box = document.getElementById('eventContainer');
        if (isHooked) {
            state.money -= 50000;
            state.happiness = clampStat(state.happiness - 20);
            trapResultDelta = { money: -50000, hap: -20 };
            box.innerHTML = `<div class="event-title" style="color:#ef4444;">【消費者トラブル】マルチの勧誘に見事に引っかかった……！</div><div>怪しいセミナー代や初期費用で5万円が消え、精神的にも大ダメージ。 (-¥50,000 / 幸福度-20)</div>`;
        } else {
            state.happiness = clampStat(state.happiness + 5);
            trapResultDelta = { money: 0, hap: 5 };
            box.innerHTML = `<div class="event-title" style="color:#10b981;">【ナイス判断】きっぱりマルチを断った！</div><div>「怪しい話には乗らない！」と毅然と断り、トラブルを回避した。（幸福度+5）</div>`;
        }
        updateStatusDisplay();
        updateTopStatusDelta(true);
    }

    function processMonth() {
        updateTopStatusDelta(false); // 確定後は上の増減表示を消す
        const mStr = months[state.monthIndex];
        let log = [];
        const beforeMoney = state.money - trapResultDelta.money;
        const beforeHealth = state.health;
        const beforeHap = state.happiness - trapResultDelta.hap;

        if (state.monthIndex === 0 && properties[state.propertyType].bikeCost > 0) {
            log.push(`・🚲 初期費用（自転車購入代）: <span class="val-minus">-¥${properties[state.propertyType].bikeCost.toLocaleString()}</span>（※入居時に支払い済）`);
        }

        // 1. 定期収入
        state.money += state.monthlyIncome;
        log.push(`・仕送り振込: <span class="val-plus">+¥${state.monthlyIncome.toLocaleString()}</span>`);

        // 2. 交際費・雑費
        state.money -= state.fixedSocialCost;
        log.push(`・交際費・お小遣い（固定）: <span class="val-minus">-¥${state.fixedSocialCost.toLocaleString()}</span>`);

        // 3. 家賃
        state.money -= state.rent;
        log.push(`・家賃引き落とし（${properties[state.propertyType].name}）: <span class="val-minus">-¥${state.rent.toLocaleString()}</span>`);

        // 4. 定期券
        if ((state.monthIndex === 0 || state.monthIndex === 6) && state.commuterPass > 0) {
            state.money -= state.commuterPass;
            log.push(`・🎫 半年定期券の購入: <span class="val-minus">-¥${state.commuterPass.toLocaleString()}</span>`);
        }

        // 5. 物件補正
        const pMod = properties[state.propertyType];
        if (pMod.healthMod !== 0 || pMod.hapMod !== 0) {
            state.health = clampStat(state.health + pMod.healthMod);
            state.happiness = clampStat(state.happiness + pMod.hapMod);
            log.push(`・住環境補正（${pMod.name}）: 健康 ${pMod.healthMod >= 0 ? '+' : ''}${pMod.healthMod} / 幸福 ${pMod.hapMod >= 0 ? '+' : ''}${pMod.hapMod}`);
        }

        // 6. 食事
        const meal = document.querySelector('input[name="meal"]:checked').value;
        if (meal === 'cook') {
            state.money -= 40000;
            state.health = clampStat(state.health + 3);
            log.push(`・食事＆光熱通信（自炊コース）: 食費¥25,000 ＋ 光熱通信¥15,000 ＝ <span class="val-minus">-¥40,000</span>（健康 +3）`);
        } else {
            state.money -= 66000;
            state.happiness = clampStat(state.happiness + 3);
            log.push(`・食事＆光熱通信（外食コース）: 食費¥55,000 ＋ 光熱通信¥11,000 ＝ <span class="val-minus">-¥66,000</span>（幸福 +3）`);
        }

        // 7. アルバイト
        const job = document.querySelector('input[name="job"]:checked').value;
        if (job === 'none') {
            state.health = clampStat(state.health + 5);
            state.happiness = clampStat(state.happiness + 5);
            log.push(`・アルバイト（なし・休養専念）: 収入 ¥0 （健康 +5 / 幸福 +5）`);
        } else if (job === 'light') {
            state.money += 40000;
            state.happiness = clampStat(state.happiness - 5);
            log.push(`・アルバイト（軽め週2）: <span class="val-plus">+¥40,000</span>（幸福 -5）`);
        } else if (job === 'standard') {
            state.money += 80000;
            state.health = clampStat(state.health - 10);
            state.happiness = clampStat(state.happiness - 10);
            log.push(`・アルバイト（標準週4）: <span class="val-plus">+¥80,000</span>（健康 -10 / 幸福 -10）`);
        } else if (job === 'intense') {
            state.money += 120000;
            state.health = clampStat(state.health - 20);
            state.happiness = clampStat(state.happiness - 20);
            log.push(`・アルバイト（激務週6）: <span class="val-plus">+¥120,000</span>（健康 -20 / 幸福 -20）`);
        }

        // 8. リフレッシュ
        const refreshKey = document.querySelector('input[name="refresh"]:checked').value;
        const refObj = refreshOptions[refreshKey];
        if (refObj) {
            state.money -= refObj.cost;
            state.health = clampStat(state.health + refObj.health);
            state.happiness = clampStat(state.happiness + refObj.hap);
            const costStr = refObj.cost > 0 ? `<span class="val-minus">-¥${refObj.cost.toLocaleString()}</span>` : `¥0`;
            log.push(`・リフレッシュ（${refObj.name}）: ${costStr}（健康 ${refObj.health >= 0 ? '+' : ''}${refObj.health} / 幸福 ${refObj.hap >= 0 ? '+' : ''}${refObj.hap}）`);
        }

        // 9. イベント
        if (currentEvent) {
            if (currentEvent.type === "trap") {
                if (trapResolved) {
                    const tMoneyStr = trapResultDelta.money < 0 ? `<span class="val-minus">-¥50,000</span>` : `¥0`;
                    log.push(`・【出来事】${currentEvent.title}：${tMoneyStr}（幸福 ${trapResultDelta.hap >= 0 ? '+' : ''}${trapResultDelta.hap}）`);
                } else {
                    log.push(`・【出来事】${currentEvent.title}：スルーしてトラブル回避！（¥0）`);
                }
            } else {
                if (currentEvent.money) state.money += currentEvent.money;
                if (currentEvent.health) state.health = clampStat(state.health + currentEvent.health);
                if (currentEvent.hap) state.happiness = clampStat(state.happiness + currentEvent.hap);
                
                let evMoneyBadge = "金額変化なし";
                if (currentEvent.money > 0) evMoneyBadge = `<span class="val-plus">+¥${currentEvent.money.toLocaleString()}</span>`;
                if (currentEvent.money < 0) evMoneyBadge = `<span class="val-minus">-¥${Math.abs(currentEvent.money).toLocaleString()}</span>`;
                
                log.push(`・【出来事】<b>${currentEvent.title}</b>（${evMoneyBadge}）：${currentEvent.desc}`);
            }
        }

        updateStatusDisplay();

        const totalMoneyDiff = state.money - beforeMoney;
        const totalHealthDiff = state.health - beforeHealth;
        const totalHapDiff = state.happiness - beforeHap;

        document.getElementById('resultSummaryBanner').innerHTML = `
            今月のトータル変化：
            所持金 ${formatSummarySpan(totalMoneyDiff, true)} ／ 
            健康度 ${formatSummarySpan(totalHealthDiff, false)} ／ 
            幸福度 ${formatSummarySpan(totalHapDiff, false)}
        `;

        document.getElementById('screenAction').classList.add('hidden');
        document.getElementById('screenResult').classList.remove('hidden');
        document.getElementById('resultMonthTitle').innerText = mStr + "の収支と出来事結果";
        document.getElementById('resultLog').innerHTML = log.join('<br>');

        if (state.money <= 0 || state.health <= 0 || state.happiness <= 0) {
            isGameOverFlag = true;
            document.getElementById('btnNext').innerText = "結果を見る…";
        } else {
            isGameOverFlag = false;
            document.getElementById('btnNext').innerText = state.monthIndex === 11 ? "1年間の結果発表へ！" : "次の月へ進む";
        }
    }

    function nextMonth() {
        if (isGameOverFlag) {
            triggerGameOver();
            return;
        }

        state.monthIndex++;

        if (state.monthIndex > 11) {
            triggerClear();
            return;
        }

        document.getElementById('screenResult').classList.add('hidden');
        startRoulettePhase();
    }

    function triggerGameOver() {
        document.getElementById('screenResult').classList.add('hidden');
        document.getElementById('screenEnd').classList.remove('hidden');

        let title = "";
        let msg = "";

        if (state.money <= 0) {
            title = "💀 破産エンド（一文無し）";
            msg = "お金が完全に底をついた……！家賃が払えず、電気も止められ、親に泣きついて緊急送還。『だから最初から言ったでしょ！』とお母さんの説教が3時間続く。";
        } else if (state.health <= 0) {
            title = "🏥 過労・病院送りエンド";
            msg = "バイトを詰め込みすぎたり、不摂生がたたって高熱で倒れ、救急搬送……。親が新幹線で迎えに来て、強制的に実家で療養生活へ。";
        } else {
            title = "💔 メンタル崩壊エンド";
            msg = "楽しみも息抜きもゼロ、ストレスとプレッシャーだけで心が完全に折れました……。これ以上一人暮らしを続けるのは無理と判断し、無念のリタイア。";
        }

        document.getElementById('endTitle').innerText = title;
        document.getElementById('endMessage').innerHTML = `<b>【最終成績】</b> 所持金: ¥${state.money.toLocaleString()} / 健康度: ${state.health} / 幸福度: ${state.happiness}<br><br>${msg}`;
    }

    function triggerClear() {
        document.getElementById('screenResult').classList.add('hidden');
        document.getElementById('screenEnd').classList.remove('hidden');

        let title = "";
        let comment = "";

        if (state.money >= 250000) {
            title = "🏆 称号：「大富豪・節約マスター」";
            comment = "「お前は本当に高校生か！？将来は敏腕CFOか億り人間違いなしの完璧な資金管理。」";
        } else if (state.money >= 100000) {
            title = "⚖️ 称号：「バランス良き・堅実サバイバー」";
            comment = "「バイトと自炊、そして息抜きを完璧に両立させたプロの生活力。家庭科のテストは満点です。社会人になっても余裕で生きていける！」";
        } else {
            title = "💦 称号：「ギリギリ生還・ボロボロの戦士」";
            comment = "「何度も破産しかけながら何とか3月を突破……！生き延びただけで奇跡。来年はもう少し計画的に生きような！」";
        }

        document.getElementById('endTitle').innerText = "🎉 祝・3月突破！1年間の一人暮らしクリア！";
        document.getElementById('endMessage').innerHTML = `
            <div style="font-size:1.1rem; font-weight:bold; color:var(--primary); margin-bottom:10px;">${title}</div>
            <p style="font-style:italic; background:#f8fafc; padding:12px; border-radius:8px; border-left:4px solid var(--primary);">${comment}</p>
            <br>
            <b>【最終ステータス】</b><br>
            💰 最終所持金: ¥${state.money.toLocaleString()}<br>
            💪 最終健康度: ${state.health}<br>
            ✨ 最終幸福度: ${state.happiness}
        `;
    }
});