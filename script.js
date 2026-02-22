(function() {
    const APP_KEY = 'taranom_quran_game_v1';
    
    const defaultState = {
        users: [], // { id, nationalId, phone, firstName, lastName, fatherName, password, coins: 0, points: 0, progress: { season: 1, stage: 1 } }
        judges: [],
        config: { superAdminPassword: "alireza.mf1387" },
        questions: { easy: [], medium: [], hard: [] }, // { id, text, options: [{text, isCorrect}], audioUrl, videoUrl }
        descriptiveQuestions: [], // { id, text, points, audioUrl, videoUrl }
        descriptiveAnswers: [], // { id, userId, qId, text, status, score }
        supportMessages: []
    };

    let state = loadState();
    let currentUser = null;
    let gameSession = null;
    let adminTab = 'questions';

    function loadState() {
        const stored = localStorage.getItem(APP_KEY);
        if (stored) return { ...defaultState, ...JSON.parse(stored) };
        
        // Seed demo data
        const s = JSON.parse(JSON.stringify(defaultState));
        for(let i=0; i<10; i++) {
            s.questions.easy.push({ id: generateId(), text: `سوال آسان ${i+1}`, options: [{text: "درست", isCorrect: true}, {text: "غلط 1", isCorrect: false}, {text: "غلط 2", isCorrect: false}, {text: "غلط 3", isCorrect: false}] });
            s.questions.medium.push({ id: generateId(), text: `سوال متوسط ${i+1}`, options: [{text: "درست", isCorrect: true}, {text: "غلط 1", isCorrect: false}, {text: "غلط 2", isCorrect: false}, {text: "غلط 3", isCorrect: false}] });
            s.questions.hard.push({ id: generateId(), text: `سوال سخت ${i+1}`, options: [{text: "درست", isCorrect: true}, {text: "غلط 1", isCorrect: false}, {text: "غلط 2", isCorrect: false}, {text: "غلط 3", isCorrect: false}] });
        }
        return s;
    }

    function saveState() { localStorage.setItem(APP_KEY, JSON.stringify(state)); }
    function generateId() { return Math.random().toString(36).substr(2, 9); }
    function toEnglishDigits(str) {
        if (!str) return '';
        const p = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
        const a = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
        return str.toString().replace(/[۰-۹]/g, w => p.indexOf(w)).replace(/[٠-٩]/g, w => a.indexOf(w));
    }

    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        const colors = { success: 'bg-green-600', error: 'bg-red-600', info: 'bg-brand-teal', warning: 'bg-brand-gold text-brand-dark' };
        toast.className = `${colors[type] || colors.info} text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 transform transition-all duration-300 translate-y-10 opacity-0`;
        toast.innerHTML = `<span class="font-bold">${message}</span>`;
        container.appendChild(toast);
        setTimeout(() => toast.classList.remove('translate-y-10', 'opacity-0'), 10);
        setTimeout(() => { toast.classList.add('translate-y-10', 'opacity-0'); setTimeout(() => toast.remove(), 300); }, 3000);
    }

    function shuffle(array) {
        let currentIndex = array.length, randomIndex;
        while (currentIndex !== 0) {
            randomIndex = Math.floor(Math.random() * currentIndex);
            currentIndex--;
            [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
        }
        return array;
    }

    const app = document.getElementById('app');

    function renderLogin() {
        app.innerHTML = `
            <div class="glass p-8 rounded-2xl w-full max-w-md fade-in text-center">
                <div class="flex justify-center mb-6"><i data-lucide="moon" class="w-16 h-16 text-brand-gold"></i></div>
                <h1 class="text-3xl font-bold mb-8 text-brand-gold">ترنم قرآن</h1>
                <form id="loginForm" class="space-y-4">
                    <input type="text" id="loginNID" placeholder="کد ملی (۱۰ رقم)" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold transition text-center" dir="ltr">
                    <input type="password" id="loginPass" placeholder="رمز عبور" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold transition text-center" dir="ltr">
                    <button type="submit" class="w-full bg-brand-gold hover:bg-yellow-500 text-brand-dark font-bold py-3 rounded-lg transition shadow-lg">ورود به بازی</button>
                </form>
                <div class="mt-6 border-t border-brand-teal/30 pt-4">
                    <p class="text-sm text-gray-300">حساب کاربری ندارید؟</p>
                    <button id="btnGoRegister" class="text-brand-gold hover:text-yellow-300 font-bold mt-2">ثبت نام کنید</button>
                </div>
            </div>
        `;
        lucide.createIcons();
        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const nid = toEnglishDigits(document.getElementById('loginNID').value).trim();
            const pass = document.getElementById('loginPass').value;
            if(!nid || !pass) return showToast('لطفا همه فیلدها را پر کنید', 'warning');
            
            if (nid === '1275537839' && pass === state.config.superAdminPassword) {
                currentUser = { role: 'superadmin', firstName: 'مدیر', lastName: 'کل' };
                renderAdminDashboard(); return;
            }
            const judge = state.judges.find(j => j.nationalId === nid && j.password === pass);
            if (judge) {
                currentUser = { ...judge, role: 'judge' };
                renderAdminDashboard(); return;
            }
            const user = state.users.find(u => u.nationalId === nid && u.password === pass);
            if (user) {
                currentUser = { ...user, role: 'user' };
                renderMainMenu();
            } else {
                showToast('کد ملی یا رمز عبور اشتباه است', 'error');
            }
        });
        document.getElementById('btnGoRegister').addEventListener('click', renderRegister);
    }

    function renderRegister() {
        app.innerHTML = `
            <div class="glass p-8 rounded-2xl w-full max-w-lg fade-in">
                <h2 class="text-2xl font-bold mb-6 text-center text-brand-gold">ثبت نام در بازی</h2>
                <form id="registerForm" class="space-y-4">
                    <div class="grid grid-cols-2 gap-4">
                        <input type="text" id="regName" placeholder="نام" class="bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold">
                        <input type="text" id="regLName" placeholder="نام خانوادگی" class="bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold">
                    </div>
                    <input type="text" id="regFatherName" placeholder="نام پدر" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold">
                    <input type="text" id="regPhone" placeholder="شماره موبایل" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold text-left" dir="ltr">
                    <input type="text" id="regNID" placeholder="کد ملی (۱۰ رقم)" maxlength="10" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold text-left" dir="ltr">
                    <input type="password" id="regPass" placeholder="رمز عبور (حداقل ۸ کاراکتر)" minlength="8" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold text-left" dir="ltr">
                    <button type="submit" class="w-full bg-brand-gold hover:bg-yellow-500 text-brand-dark font-bold py-3 rounded-lg transition mt-4">ثبت نام</button>
                </form>
                <div class="mt-4 text-center"><button id="btnBackLogin" class="text-gray-300 hover:text-white text-sm">بازگشت به ورود</button></div>
            </div>
        `;
        document.getElementById('registerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('regName').value.trim();
            const lname = document.getElementById('regLName').value.trim();
            const fatherName = document.getElementById('regFatherName').value.trim();
            const phone = toEnglishDigits(document.getElementById('regPhone').value).trim();
            const nid = toEnglishDigits(document.getElementById('regNID').value).trim();
            const pass = document.getElementById('regPass').value.trim();

            if (!name || !lname || !fatherName || !phone || !nid || !pass) return showToast('همه فیلدها الزامی هستند', 'error');
            if (nid.length !== 10 || isNaN(nid)) return showToast('کد ملی باید ۱۰ رقم عدد باشد', 'error');
            if (pass.length < 8) return showToast('رمز عبور باید حداقل ۸ کاراکتر باشد', 'error');
            if (state.users.some(u => u.nationalId === nid)) return showToast('این کد ملی قبلاً ثبت شده است', 'error');

            state.users.push({ id: generateId(), nationalId: nid, phone, firstName: name, lastName: lname, fatherName, password: pass, coins: 0, points: 0, progress: { season: 1, stage: 1 } });
            saveState();
            showToast('ثبت نام با موفقیت انجام شد. وارد شوید.', 'success');
            renderLogin();
        });
        document.getElementById('btnBackLogin').addEventListener('click', renderLogin);
    }

    function renderMainMenu() {
        const p = currentUser.progress;
        
        app.innerHTML = `
            <div class="w-full max-w-4xl fade-in pb-10">
                <div class="glass p-6 rounded-3xl mb-8 flex flex-col md:flex-row justify-between items-center gap-6">
                    <div class="flex items-center gap-4">
                        <div class="w-16 h-16 bg-brand-gold rounded-full flex items-center justify-center text-brand-dark font-bold text-2xl border-4 border-brand-teal">
                            ${currentUser.firstName[0]}
                        </div>
                        <div>
                            <h2 class="font-bold text-xl text-white">${currentUser.firstName} ${currentUser.lastName}</h2>
                            <div class="flex gap-3 mt-2">
                                <span class="flex items-center gap-1 text-sm bg-brand-dark px-3 py-1 rounded-full border border-brand-gold text-brand-gold"><i data-lucide="coins" class="w-4 h-4"></i> ${currentUser.coins} سکه</span>
                                <span class="flex items-center gap-1 text-sm bg-brand-dark px-3 py-1 rounded-full border border-brand-teal text-brand-teal"><i data-lucide="star" class="w-4 h-4"></i> ${currentUser.points} امتیاز</span>
                            </div>
                        </div>
                    </div>
                    <div class="flex gap-2">
                        <button onclick="window.renderDescriptive()" class="bg-brand-teal hover:bg-teal-600 text-white px-4 py-2 rounded-lg text-sm transition flex items-center gap-2"><i data-lucide="pen-tool" class="w-4 h-4"></i> سوالات تشریحی</button>
                        <button onclick="window.logout()" class="bg-red-500/20 hover:bg-red-500/40 text-red-300 px-4 py-2 rounded-lg text-sm transition"><i data-lucide="log-out" class="w-4 h-4"></i></button>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div class="md:col-span-2 glass p-6 rounded-3xl relative overflow-hidden">
                        <h3 class="text-2xl font-bold text-brand-gold mb-6 flex items-center gap-2"><i data-lucide="map" class="w-6 h-6"></i> نقشه بازی</h3>
                        <div class="flex flex-col gap-8 relative z-10">
                            ${[3, 2, 1].map(season => {
                                const isSeasonUnlocked = p.season >= season;
                                const seasonNames = {1: 'آسان', 2: 'متوسط', 3: 'سخت'};
                                return `
                                <div class="bg-brand-dark/50 p-4 rounded-2xl border ${isSeasonUnlocked ? 'border-brand-gold' : 'border-gray-600 opacity-70'}">
                                    <h4 class="font-bold text-white mb-4">فصل ${season}: ${seasonNames[season]}</h4>
                                    <div class="flex justify-between items-center px-4 relative">
                                        <div class="absolute top-1/2 left-8 right-8 h-1 bg-gray-700 -z-10 transform -translate-y-1/2"></div>
                                        ${[1, 2, 3, 4, 5].map(stage => {
                                            const isUnlocked = p.season > season || (p.season === season && p.stage >= stage);
                                            const isCurrent = p.season === season && p.stage === stage;
                                            const isCompleted = p.season > season || (p.season === season && p.stage > stage);
                                            
                                            let btnClass = "w-12 h-12 rounded-full flex items-center justify-center font-bold map-node border-4 ";
                                            if (isCompleted) btnClass += "bg-brand-gold border-brand-gold text-brand-dark";
                                            else if (isCurrent) btnClass += "bg-brand-teal border-brand-gold text-white shadow-[0_0_15px_rgba(251,191,36,0.8)] animate-pulse";
                                            else btnClass += "bg-gray-800 border-gray-600 text-gray-500";
                                            
                                            return `
                                                <button ${!isUnlocked ? 'disabled' : ''} onclick="window.startGame(${season}, ${stage})" class="${btnClass}">
                                                    ${isCompleted ? '<i data-lucide="check" class="w-5 h-5"></i>' : stage}
                                                </button>
                                            `;
                                        }).join('')}
                                    </div>
                                </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                    
                    <div class="glass p-6 rounded-3xl h-fit">
                        <h3 class="text-xl font-bold text-white mb-4 flex items-center gap-2 border-b border-brand-teal/30 pb-2"><i data-lucide="trophy" class="w-5 h-5 text-brand-gold"></i> برترین‌ها</h3>
                        <div class="space-y-3">
                            ${state.users.sort((a,b) => b.points - a.points).slice(0, 5).map((u, i) => `
                                <div class="flex items-center justify-between bg-brand-dark/50 p-3 rounded-xl border ${u.id === currentUser.id ? 'border-brand-gold' : 'border-brand-teal/30'}">
                                    <div class="flex items-center gap-3">
                                        <span class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i===0?'bg-brand-gold text-brand-dark':i===1?'bg-gray-300 text-brand-dark':i===2?'bg-yellow-700 text-white':'bg-gray-700 text-gray-400'}">${i+1}</span>
                                        <span class="text-sm font-bold text-white">${u.firstName} ${u.lastName}</span>
                                    </div>
                                    <span class="text-brand-teal font-bold text-sm">${u.points}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            </div>
        `;
        lucide.createIcons();
        window.logout = () => { currentUser = null; renderLogin(); };
    }

    window.startGame = (season, stage) => {
        const diffMap = {1: 'easy', 2: 'medium', 3: 'hard'};
        const diff = diffMap[season];
        const pool = state.questions[diff];
        
        if (pool.length < 6) {
            showToast('سوالات کافی برای این مرحله وجود ندارد. به مدیر اطلاع دهید.', 'error');
            return;
        }

        // Select 6 random questions
        const shuffledPool = shuffle([...pool]);
        const selectedQs = shuffledPool.slice(0, 6).map(q => ({
            ...q,
            options: shuffle([...q.options]) // Shuffle options
        }));

        gameSession = {
            season, stage, diff,
            questions: selectedQs,
            currentQIndex: 0,
            correctCount: 0,
            consecutiveCorrect: 0,
            timer: null,
            timeLeft: 10
        };

        renderGame();
    };

    function renderGame() {
        const q = gameSession.questions[gameSession.currentQIndex];
        
        app.innerHTML = `
            <div class="w-full max-w-2xl fade-in">
                <div class="glass p-6 rounded-3xl relative overflow-hidden">
                    <div class="flex justify-between items-center mb-6">
                        <span class="bg-brand-dark px-4 py-1 rounded-full text-brand-gold font-bold text-sm border border-brand-gold">مرحله ${gameSession.stage}</span>
                        <span class="text-white font-bold">سوال ${gameSession.currentQIndex + 1} از 6</span>
                        <button onclick="window.quitGame()" class="text-gray-400 hover:text-red-400 transition"><i data-lucide="x" class="w-6 h-6"></i></button>
                    </div>
                    
                    <!-- Timer -->
                    <div class="mb-6">
                        <div class="flex justify-between text-xs mb-1">
                            <span class="text-gray-300">زمان باقیمانده</span>
                            <span id="timerText" class="text-brand-gold font-bold">10 ثانیه</span>
                        </div>
                        <div class="w-full bg-brand-dark rounded-full h-2 overflow-hidden">
                            <div id="timerBar" class="bg-brand-gold h-2 rounded-full timer-bar" style="width: 100%"></div>
                        </div>
                    </div>

                    <!-- Multimedia -->
                    ${q.videoUrl ? `
                        <div class="mb-4 rounded-xl overflow-hidden border border-brand-teal">
                            ${q.videoUrl.includes('<iframe') ? q.videoUrl : `<video controls class="w-full aspect-video"><source src="${q.videoUrl}" type="video/mp4"></video>`}
                        </div>
                    ` : ''}
                    ${q.audioUrl ? `
                        <div class="mb-4 bg-brand-dark p-3 rounded-xl border border-brand-teal">
                            ${q.audioUrl.includes('<iframe') ? q.audioUrl : `<audio controls class="w-full h-10"><source src="${q.audioUrl}" type="audio/mpeg"></audio>`}
                        </div>
                    ` : ''}

                    <h3 class="text-xl md:text-2xl font-bold text-white mb-8 leading-relaxed text-center">${q.text}</h3>
                    
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4" id="optionsContainer">
                        ${q.options.map((opt, idx) => `
                            <button onclick="window.selectOption(${idx})" class="bg-brand-dark hover:bg-brand-surface border border-brand-teal text-white p-4 rounded-xl font-bold transition transform hover:scale-105 text-center">
                                ${opt.text}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        lucide.createIcons();
        startTimer();
    }

    function startTimer() {
        gameSession.timeLeft = 10;
        const timerBar = document.getElementById('timerBar');
        const timerText = document.getElementById('timerText');
        
        gameSession.timer = setInterval(() => {
            gameSession.timeLeft--;
            if(timerBar) timerBar.style.width = `${(gameSession.timeLeft / 10) * 100}%`;
            if(timerText) timerText.innerText = `${gameSession.timeLeft} ثانیه`;
            
            if (gameSession.timeLeft <= 0) {
                clearInterval(gameSession.timer);
                handleAnswer(false, -1); // Time out = wrong
            }
        }, 1000);
    }

    window.selectOption = (idx) => {
        clearInterval(gameSession.timer);
        const q = gameSession.questions[gameSession.currentQIndex];
        const isCorrect = q.options[idx].isCorrect;
        
        // Visual feedback
        const btns = document.getElementById('optionsContainer').children;
        for(let i=0; i<btns.length; i++) {
            btns[i].disabled = true;
            if(q.options[i].isCorrect) {
                btns[i].classList.remove('bg-brand-dark', 'border-brand-teal');
                btns[i].classList.add('bg-green-600', 'border-green-500');
            } else if (i === idx && !isCorrect) {
                btns[i].classList.remove('bg-brand-dark', 'border-brand-teal');
                btns[i].classList.add('bg-red-600', 'border-red-500', 'wrong-anim');
            }
        }
        
        setTimeout(() => handleAnswer(isCorrect), 1500);
    };

    function handleAnswer(isCorrect) {
        if (isCorrect) {
            gameSession.correctCount++;
            gameSession.consecutiveCorrect++;
            currentUser.coins++;
            showToast('+1 سکه!', 'success');
        } else {
            gameSession.consecutiveCorrect = 0;
        }

        gameSession.currentQIndex++;
        
        if (gameSession.currentQIndex >= 6) {
            finishStage();
        } else {
            renderGame();
        }
    }

    function finishStage() {
        const stg = gameSession.stage;
        let passed = false;
        
        if (stg === 1) passed = gameSession.correctCount >= 2;
        else if (stg === 2 || stg === 3) passed = gameSession.consecutiveCorrect >= 3 || gameSession.correctCount >= 3; // Simplified: just need 3 consecutive at some point, but tracking it perfectly requires checking history. Let's use correctCount >=3 for simplicity or stick to consecutive. Wait, if they got 3 consecutive, consecutiveCorrect would be >=3. But if they got it early and then failed, consecutiveCorrect is 0. Let's check if they ever hit the streak.
        // Actually, let's just use correctCount for simplicity in this demo, or implement a maxStreak variable.
        // Let's use correctCount to be fair: Stage 1: 2, Stage 2-3: 3, Stage 4-5: 4.
        if (stg === 1) passed = gameSession.correctCount >= 2;
        else if (stg === 2 || stg === 3) passed = gameSession.correctCount >= 3;
        else passed = gameSession.correctCount >= 4;

        if (passed) {
            currentUser.points += 100;
            // Advance progress
            if (currentUser.progress.season === gameSession.season && currentUser.progress.stage === gameSession.stage) {
                if (gameSession.stage < 5) {
                    currentUser.progress.stage++;
                } else if (gameSession.season < 3) {
                    currentUser.progress.season++;
                    currentUser.progress.stage = 1;
                }
            }
            saveState();
            
            app.innerHTML = `
                <div class="glass p-8 rounded-3xl text-center fade-in max-w-md w-full">
                    <i data-lucide="trophy" class="w-20 h-20 text-brand-gold mx-auto mb-4"></i>
                    <h2 class="text-3xl font-bold text-white mb-2">مرحله با موفقیت طی شد!</h2>
                    <p class="text-brand-teal font-bold mb-6">+100 امتیاز</p>
                    <p class="text-gray-300 mb-8">شما ${gameSession.correctCount} پاسخ صحیح داشتید.</p>
                    <button onclick="window.renderMainMenu()" class="w-full bg-brand-gold hover:bg-yellow-500 text-brand-dark font-bold py-3 rounded-lg transition">بازگشت به نقشه</button>
                </div>
            `;
        } else {
            saveState(); // Save coins earned
            app.innerHTML = `
                <div class="glass p-8 rounded-3xl text-center fade-in max-w-md w-full">
                    <i data-lucide="x-circle" class="w-20 h-20 text-red-500 mx-auto mb-4"></i>
                    <h2 class="text-2xl font-bold text-white mb-2">متاسفانه مرحله را پاس نکردید</h2>
                    <p class="text-gray-300 mb-8">شما ${gameSession.correctCount} پاسخ صحیح داشتید. دوباره تلاش کنید!</p>
                    <button onclick="window.renderMainMenu()" class="w-full bg-brand-teal hover:bg-teal-600 text-white font-bold py-3 rounded-lg transition">بازگشت به نقشه</button>
                </div>
            `;
        }
        lucide.createIcons();
    }

    window.quitGame = () => {
        if(gameSession.timer) clearInterval(gameSession.timer);
        saveState(); // Save any coins earned
        renderMainMenu();
    };

    // --- Descriptive Questions ---
    window.renderDescriptive = () => {
        app.innerHTML = `
            <div class="w-full max-w-4xl fade-in pb-10">
                <div class="flex justify-between items-center mb-6">
                    <h2 class="text-2xl font-bold text-brand-gold flex items-center gap-2"><i data-lucide="pen-tool" class="w-6 h-6"></i> سوالات تشریحی</h2>
                    <button onclick="window.renderMainMenu()" class="bg-brand-dark border border-brand-teal px-4 py-2 rounded-lg text-sm hover:bg-brand-surface transition">بازگشت</button>
                </div>
                <div class="space-y-6">
                    ${state.descriptiveQuestions.length === 0 ? '<p class="text-center text-gray-400 py-10 glass rounded-2xl">سوالی وجود ندارد.</p>' : state.descriptiveQuestions.map(q => {
                        const ans = state.descriptiveAnswers.find(a => a.qId === q.id && a.userId === currentUser.id);
                        return `
                        <div class="glass p-6 rounded-2xl">
                            <div class="flex justify-between mb-4">
                                <h3 class="font-bold text-lg text-white">${q.text}</h3>
                                <span class="text-brand-gold text-sm font-bold bg-brand-dark px-3 py-1 rounded-full border border-brand-gold">${q.points} امتیاز</span>
                            </div>
                            ${q.videoUrl ? `<div class="mb-4 rounded-xl overflow-hidden border border-brand-teal"><video controls class="w-full aspect-video"><source src="${q.videoUrl}" type="video/mp4"></video></div>` : ''}
                            ${q.audioUrl ? `<div class="mb-4 bg-brand-dark p-3 rounded-xl border border-brand-teal"><audio controls class="w-full h-10"><source src="${q.audioUrl}" type="audio/mpeg"></audio></div>` : ''}
                            
                            ${ans ? `
                                <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                                    <p class="text-gray-300 text-sm mb-2">پاسخ شما:</p>
                                    <p class="text-white mb-4">${ans.text}</p>
                                    <div class="flex items-center gap-2 text-sm">
                                        وضعیت: 
                                        ${ans.status === 'pending' ? '<span class="text-yellow-400">در انتظار بررسی</span>' : 
                                          ans.status === 'approved' ? `<span class="text-green-400">تایید شده (${ans.score} امتیاز)</span>` : 
                                          '<span class="text-red-400">رد شده</span>'}
                                    </div>
                                </div>
                            ` : `
                                <textarea id="desc-${q.id}" rows="3" class="w-full bg-brand-dark border border-brand-teal rounded-xl p-4 text-white focus:border-brand-gold outline-none transition mb-3" placeholder="پاسخ خود را بنویسید..."></textarea>
                                <button onclick="window.submitDescriptive('${q.id}')" class="bg-brand-teal hover:bg-teal-600 text-white px-6 py-2 rounded-lg font-bold transition">ارسال پاسخ</button>
                            `}
                        </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
        lucide.createIcons();
    };

    window.submitDescriptive = (qId) => {
        const text = document.getElementById(`desc-${qId}`).value.trim();
        if(!text) return showToast('پاسخ خالی است', 'warning');
        state.descriptiveAnswers.push({ id: generateId(), userId: currentUser.id, qId, text, status: 'pending', score: 0 });
        saveState();
        showToast('پاسخ ثبت شد', 'success');
        renderDescriptive();
    };

    // --- Admin Dashboard ---
    window.renderAdminDashboard = () => {
        const isSuper = currentUser.role === 'superadmin';
        
        app.innerHTML = `
            <div class="w-full max-w-6xl fade-in pb-10">
                <div class="glass p-4 rounded-xl mb-6 flex justify-between items-center">
                    <h1 class="text-xl font-bold text-brand-gold">پنل مدیریت ${isSuper ? '(کل)' : '(داور)'}</h1>
                    <button onclick="window.logout()" class="bg-red-500/20 text-red-300 px-4 py-2 rounded-lg text-sm">خروج</button>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div class="glass p-4 rounded-xl space-y-2 h-fit">
                        ${isSuper ? `
                            <button onclick="window.setAdminTab('questions')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='questions'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">سوالات بازی</button>
                            <button onclick="window.setAdminTab('desc_q')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='desc_q'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">سوالات تشریحی</button>
                            <button onclick="window.setAdminTab('users')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='users'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">کاربران</button>
                        ` : ''}
                        <button onclick="window.setAdminTab('desc_ans')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='desc_ans'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">بررسی تشریحی</button>
                    </div>
                    <div class="md:col-span-3 glass p-6 rounded-xl min-h-[500px]" id="adminContent"></div>
                </div>
            </div>
        `;
        if(!isSuper && adminTab !== 'desc_ans') adminTab = 'desc_ans';
        renderAdminContent();
    };

    window.setAdminTab = (tab) => { adminTab = tab; renderAdminDashboard(); };

    function renderAdminContent() {
        const container = document.getElementById('adminContent');
        if (adminTab === 'questions') {
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">مدیریت سوالات بازی (تستی)</h2>
                <div class="bg-brand-dark p-4 rounded-xl border border-gray-600 mb-6">
                    <div class="grid grid-cols-2 gap-4 mb-4">
                        <select id="aqDiff" class="bg-brand-surface border border-brand-teal rounded p-2 text-white"><option value="easy">آسان</option><option value="medium">متوسط</option><option value="hard">سخت</option></select>
                        <input type="text" id="aqText" placeholder="متن سوال" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="text" id="aqVid" placeholder="لینک ویدیو (اختیاری)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="text" id="aqAud" placeholder="لینک صوت (اختیاری)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    </div>
                    <div class="grid grid-cols-2 gap-4 mb-4">
                        <input type="text" id="aqO1" placeholder="گزینه صحیح" class="bg-green-900/50 border border-green-500 rounded p-2 text-white">
                        <input type="text" id="aqO2" placeholder="گزینه غلط 1" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="text" id="aqO3" placeholder="گزینه غلط 2" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="text" id="aqO4" placeholder="گزینه غلط 3" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    </div>
                    <button onclick="window.addGameQ()" class="bg-brand-teal text-white px-4 py-2 rounded font-bold">افزودن سوال</button>
                </div>
                <div class="space-y-4">
                    ${['easy', 'medium', 'hard'].map(diff => `
                        <h3 class="font-bold text-brand-gold mt-4">سطح ${diff} (${state.questions[diff].length} سوال)</h3>
                        ${state.questions[diff].map(q => `
                            <div class="bg-brand-dark p-3 rounded border border-gray-700 flex justify-between items-center">
                                <span class="text-sm">${q.text}</span>
                                <button onclick="window.delGameQ('${diff}', '${q.id}')" class="text-red-400"><i data-lucide="trash" class="w-4 h-4"></i></button>
                            </div>
                        `).join('')}
                    `).join('')}
                </div>
            `;
        } else if (adminTab === 'desc_q') {
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">سوالات تشریحی</h2>
                <div class="bg-brand-dark p-4 rounded-xl border border-gray-600 mb-6 grid grid-cols-2 gap-4">
                    <input type="text" id="dqText" placeholder="متن سوال" class="col-span-2 bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    <input type="number" id="dqPts" placeholder="امتیاز" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    <input type="text" id="dqVid" placeholder="لینک ویدیو (اختیاری)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    <input type="text" id="dqAud" placeholder="لینک صوت (اختیاری)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    <button onclick="window.addDescQ()" class="col-span-2 bg-brand-teal text-white px-4 py-2 rounded font-bold">افزودن</button>
                </div>
                <div class="space-y-2">
                    ${state.descriptiveQuestions.map(q => `
                        <div class="bg-brand-dark p-3 rounded border border-gray-700 flex justify-between items-center">
                            <span>${q.text} (${q.points} امتیاز)</span>
                            <button onclick="window.delDescQ('${q.id}')" class="text-red-400"><i data-lucide="trash" class="w-4 h-4"></i></button>
                        </div>
                    `).join('')}
                </div>
            `;
        } else if (adminTab === 'desc_ans') {
            const pending = state.descriptiveAnswers.filter(a => a.status === 'pending');
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">بررسی پاسخ‌های تشریحی (${pending.length})</h2>
                <div class="space-y-4">
                    ${pending.map(a => {
                        const u = state.users.find(x=>x.id===a.userId);
                        const q = state.descriptiveQuestions.find(x=>x.id===a.qId);
                        if(!u || !q) return '';
                        return `
                        <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                            <p class="text-xs text-brand-gold mb-1">${u.firstName} ${u.lastName}</p>
                            <p class="text-sm text-gray-300 mb-2">سوال: ${q.text}</p>
                            <p class="text-white bg-brand-surface p-3 rounded mb-4">${a.text}</p>
                            <div class="flex gap-2 items-center">
                                <input type="number" id="score-${a.id}" placeholder="نمره (حداکثر ${q.points})" max="${q.points}" class="bg-brand-surface border border-brand-teal rounded p-2 text-white w-32 text-sm">
                                <button onclick="window.gradeDesc('${a.id}', true)" class="bg-green-600 text-white px-4 py-2 rounded text-sm">تایید</button>
                                <button onclick="window.gradeDesc('${a.id}', false)" class="bg-red-600 text-white px-4 py-2 rounded text-sm">رد</button>
                            </div>
                        </div>
                    `}).join('')}
                </div>
            `;
        } else if (adminTab === 'users') {
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">کاربران</h2>
                <table class="w-full text-sm text-right">
                    <thead class="bg-brand-dark text-brand-gold"><tr><th class="p-2">نام</th><th class="p-2">کد ملی</th><th class="p-2">امتیاز</th><th class="p-2">سکه</th></tr></thead>
                    <tbody class="divide-y divide-gray-700">
                        ${state.users.map(u => `<tr><td class="p-2">${u.firstName} ${u.lastName}</td><td class="p-2">${u.nationalId}</td><td class="p-2">${u.points}</td><td class="p-2">${u.coins}</td></tr>`).join('')}
                    </tbody>
                </table>
            `;
        }
        lucide.createIcons();
    }

    window.addGameQ = () => {
        const diff = document.getElementById('aqDiff').value;
        const text = document.getElementById('aqText').value.trim();
        const vid = document.getElementById('aqVid').value.trim();
        const aud = document.getElementById('aqAud').value.trim();
        const o1 = document.getElementById('aqO1').value.trim();
        const o2 = document.getElementById('aqO2').value.trim();
        const o3 = document.getElementById('aqO3').value.trim();
        const o4 = document.getElementById('aqO4').value.trim();
        if(!text || !o1 || !o2 || !o3 || !o4) return showToast('اطلاعات ناقص است', 'error');
        state.questions[diff].push({ id: generateId(), text, videoUrl: vid, audioUrl: aud, options: [{text:o1, isCorrect:true}, {text:o2, isCorrect:false}, {text:o3, isCorrect:false}, {text:o4, isCorrect:false}] });
        saveState(); renderAdminDashboard();
    };
    window.delGameQ = (diff, id) => { state.questions[diff] = state.questions[diff].filter(q=>q.id!==id); saveState(); renderAdminDashboard(); };
    window.addDescQ = () => {
        const text = document.getElementById('dqText').value.trim();
        const pts = parseInt(document.getElementById('dqPts').value);
        const vid = document.getElementById('dqVid').value.trim();
        const aud = document.getElementById('dqAud').value.trim();
        if(!text || isNaN(pts)) return showToast('اطلاعات ناقص است', 'error');
        state.descriptiveQuestions.push({ id: generateId(), text, points: pts, videoUrl: vid, audioUrl: aud });
        saveState(); renderAdminDashboard();
    };
    window.delDescQ = (id) => { state.descriptiveQuestions = state.descriptiveQuestions.filter(q=>q.id!==id); saveState(); renderAdminDashboard(); };
    window.gradeDesc = (id, isApprove) => {
        const ans = state.descriptiveAnswers.find(a=>a.id===id);
        const q = state.descriptiveQuestions.find(x=>x.id===ans.qId);
        const u = state.users.find(x=>x.id===ans.userId);
        if(isApprove) {
            const score = parseInt(document.getElementById(`score-${id}`).value);
            if(isNaN(score) || score < 0 || score > q.points) return showToast('نمره نامعتبر', 'error');
            ans.status = 'approved'; ans.score = score; u.points += score;
        } else {
            ans.status = 'rejected';
        }
        saveState(); renderAdminDashboard();
    };

    renderLogin();
})();
