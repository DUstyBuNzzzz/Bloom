/**
 * Bloom App — Authentication Logic
 * Manages Sign Up, Sign In, Session, and View transitions.
 */

'use strict';

// ══════════════════════════════════════════
//  GLOBAL CURRENCY CONFIGURATION
//  To switch currency app-wide, update
//  currency_symbol, currency_code, and locale.
//  All financial values read from this object.
// ══════════════════════════════════════════
const CURRENCY = {
    currency_symbol: '₹',   // ₹  — change to '$', '€', '£', etc. to switch globally
    currency_code: 'INR',      // ISO 4217 code used by Intl.NumberFormat
    locale: 'en-IN',    // Drives number grouping (en-IN = lakh system)
};

// ══════════════════════════════════════════
//  STORAGE KEYS
// ══════════════════════════════════════════
const STORAGE_USERS = 'bloom_users';
const STORAGE_SESSION = 'bloom_session';

// ══════════════════════════════════════════
//  CURRENCY UTILITIES
// ══════════════════════════════════════════
/**
 * Format a raw number using the global CURRENCY config.
 * Reads CURRENCY.currency_symbol and CURRENCY.locale.
 *
 * Examples (INR config):
 *   formatCurrency(450)     → "₹ 450"
 *   formatCurrency(286000)  → "₹ 2,86,000"
 *   formatCurrency(100000)  → "₹ 1,00,000"
 *
 * @param {number}  amount
 * @param {boolean} [showSymbol=true]
 * @returns {string}
 */
function formatCurrency(amount, showSymbol = true) {
    const isNegative = amount < 0;
    const formatted = new Intl.NumberFormat(CURRENCY.locale, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    }).format(Math.abs(amount));

    const prefix = isNegative ? '−' : '';
    return showSymbol
        ? `${prefix}${CURRENCY.currency_symbol} ${formatted}`
        : `${prefix}${formatted}`;
}

/** @deprecated Use formatCurrency() — kept for backwards compatibility */
const formatINR = formatCurrency;

/**
 * Build a mock SMS transaction alert string.
 * Reads CURRENCY config for symbol.
 *
 * @param {number}  amount    Amount (positive)
 * @param {string}  merchant  Merchant / payee name
 * @param {Date}    [date]    Defaults to today
 * @returns {string}  e.g. "₹ 450 spent at Starbucks on 02/03/2026"
 */
function buildSmsAlert(amount, merchant, date = new Date()) {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${formatCurrency(amount)} spent at ${merchant} on ${dd}/${mm}/${yyyy}`;
}

// ══════════════════════════════════════════
//  DASHBOARD DATA STORAGE
// ══════════════════════════════════════════
const STORAGE_DASHBOARD = 'bloom_dashboard_data';

function getDashboardData() {
    try {
        const data = localStorage.getItem(STORAGE_DASHBOARD);
        if (data) {
            const parsed = JSON.parse(data);
            if (!parsed.locationFrequency) {
                parsed.locationFrequency = {
                    "Indiranagar Cafe District": 0,
                    "Koramangala Shopping Area": 0,
                    "MG Road Commercial Street": 0,
                    "Brigade Road Entertainment Zone": 0,
                    "Jayanagar Food Street": 0
                };
            }
            if (!parsed.currentLocation) {
                parsed.currentLocation = "Detecting...";
            }
            if (!parsed.alertHistory) {
                parsed.alertHistory = [];
            }
            return parsed;
        }
    } catch { }

    // Default fallback
    return {
        balance: 10000,
        stats: {
            spent: 1240,
            savings: 800,
            aiScore: 92,
        },
        locationFrequency: {
            "Indiranagar Cafe District": 0,
            "Koramangala Shopping Area": 0,
            "MG Road Commercial Street": 0,
            "Brigade Road Entertainment Zone": 0,
            "Jayanagar Food Street": 0
        },
        currentLocation: "Detecting...",
        alertHistory: [],
        transactions: [
            { id: 'tx1', icon: '☕', name: 'Coffee Shop', datetime: '2026-03-02', dateLabel: 'Today, 08:30 AM', amount: -450, location: 'San Francisco, CA' },
            { id: 'tx2', icon: '🏢', name: 'Salary Deposit', datetime: '2026-03-01', dateLabel: 'Yesterday', amount: 286000, location: 'New York, NY' },
            { id: 'tx3', icon: '🛒', name: 'Supermarket', datetime: '2026-02-28', dateLabel: 'Feb 28, 2026', amount: -9350, location: 'Los Angeles, CA' },
            { id: 'tx4', icon: '🎬', name: 'Streaming Service', datetime: '2026-02-27', dateLabel: 'Feb 27, 2026', amount: -1299, location: 'Online' },
        ],
    };
}

function saveDashboardData() {
    localStorage.setItem(STORAGE_DASHBOARD, JSON.stringify(DASHBOARD_DATA));
}

let DASHBOARD_DATA = getDashboardData();

// ══════════════════════════════════════════
//  DASHBOARD RENDERER
//  Reads CURRENCY config + DASHBOARD_DATA
//  and populates all financial DOM elements.
// ══════════════════════════════════════════
function renderDashboard() {
    // Balance
    const balanceEl = document.getElementById('dash-balance');
    const balanceCard = document.querySelector('.balance-card');

    if (balanceEl) {
        const formatted = formatCurrency(DASHBOARD_DATA.balance);
        balanceEl.textContent = formatted;
        balanceEl.closest('.balance-card')
            ?.setAttribute('aria-label', `Total balance: ${formatted}`);

        // Toggle warning state if balance is under 2000
        if (balanceCard) {
            if (DASHBOARD_DATA.balance < 2000) {
                balanceCard.classList.add('balance-card--warning');
            } else {
                balanceCard.classList.remove('balance-card--warning');
            }
        }
    }

    // Stat cards
    const spentEl = document.getElementById('stat-spent');
    const savingsEl = document.getElementById('stat-savings');
    if (spentEl) spentEl.textContent = formatCurrency(DASHBOARD_DATA.stats.spent);
    if (savingsEl) savingsEl.textContent = formatCurrency(DASHBOARD_DATA.stats.savings);

    // Transaction lists
    const txList = document.getElementById('tx-list');
    const historyList = document.getElementById('history-list');

    // Reusable render function for a list of transactions
    const renderList = (transactions) => {
        return transactions.map(tx => {
            const isCredit = tx.amount > 0;
            const amountClass = isCredit ? 'tx-amount--in' : 'tx-amount--out';
            const ariaPrefix = isCredit ? 'Credit' : 'Debit';
            const display = formatCurrency(tx.amount);
            const ariaLabel = `${ariaPrefix}: ${formatCurrency(Math.abs(tx.amount))}`;
            return `
            <li class="transaction-item">
                <div class="tx-left">
                    <span class="tx-icon" aria-hidden="true">${tx.icon}</span>
                    <div class="tx-details">
                        <h3 class="tx-name">${tx.name}</h3>
                        <div class="tx-meta-row">
                            <time class="tx-time" datetime="${tx.datetime}">${tx.dateLabel}</time>
                            <span class="tx-location" aria-label="Location">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                    <circle cx="12" cy="10" r="3"></circle>
                                </svg>
                                ${tx.location || 'Unknown'}
                                ${tx.location && DASHBOARD_DATA.locationFrequency && DASHBOARD_DATA.locationFrequency[tx.location] > 3 ? '<span class="hotspot-badge" title="Frequent Spending Location">HOTSPOT</span>' : ''}
                            </span>
                        </div>
                    </div>
                </div>
                <span class="tx-amount ${amountClass}" aria-label="${ariaLabel}">${display}</span>
            </li>`.trim();
        }).join('\n');
    };

    // Render Recent Activity (cap at 3 newest)
    if (txList) {
        txList.innerHTML = renderList(DASHBOARD_DATA.transactions.slice(0, 3));
    }

    // Render Full History
    if (historyList) {
        historyList.innerHTML = renderList(DASHBOARD_DATA.transactions);
    }

    // Render Spending Hotspots
    const hotspotsList = document.getElementById('hotspots-list');
    const hotspotsEmpty = document.getElementById('hotspots-empty');

    if (hotspotsList && hotspotsEmpty) {
        // 1. Calculate amount spent per location
        const spentPerLocation = {};
        DASHBOARD_DATA.transactions.forEach(tx => {
            if (tx.amount < 0 && tx.location) { // Only count expenses
                spentPerLocation[tx.location] = (spentPerLocation[tx.location] || 0) + Math.abs(tx.amount);
            }
        });

        // 2. Identify hotspots (frequency > 3)
        const hotspots = [];
        if (DASHBOARD_DATA.locationFrequency) {
            for (const [loc, count] of Object.entries(DASHBOARD_DATA.locationFrequency)) {
                if (count > 3 && loc !== 'Unknown' && loc !== 'Manual Entry') {
                    hotspots.push({
                        name: loc,
                        visits: count,
                        spent: spentPerLocation[loc] || 0
                    });
                }
            }
        }

        // 3. Sort by number of visits (descending), then by spent amount
        hotspots.sort((a, b) => b.visits - a.visits || b.spent - a.spent);

        // 4. Render or show empty state
        if (hotspots.length > 0) {
            hotspotsEmpty.classList.add('view-hidden');
            hotspotsList.innerHTML = hotspots.map(spot => `
                <li class="hotspot-item">
                    <div class="hotspot-info">
                        <h4 class="hotspot-name">${spot.name}</h4>
                        <span class="hotspot-visits">${spot.visits} visits</span>
                    </div>
                    <span class="hotspot-amount">${formatCurrency(spot.spent)}</span>
                </li>
            `).join('');
            hotspotsList.style.display = 'block';
        } else {
            hotspotsList.innerHTML = '';
            hotspotsList.style.display = 'none';
            hotspotsEmpty.classList.remove('view-hidden');
        }
    }

    // Render Current Location & Proximity Warning
    const currentLocationText = document.getElementById('current-location-text');
    const proximityWarning = document.getElementById('proximity-warning');

    if (currentLocationText) {
        currentLocationText.textContent = DASHBOARD_DATA.currentLocation;
    }

    if (proximityWarning) {
        const currentLoc = DASHBOARD_DATA.currentLocation;
        const frequency = DASHBOARD_DATA.locationFrequency
            ? (DASHBOARD_DATA.locationFrequency[currentLoc] || 0)
            : 0;
        const isHotspot = frequency > 3;
        const isLowBalance = DASHBOARD_DATA.balance < 2000;

        // Amber: hotspot only
        if (isHotspot) {
            proximityWarning.classList.remove('view-hidden');
        } else {
            proximityWarning.classList.add('view-hidden');
        }

        // Red: hotspot + low balance
        const criticalAlert = document.getElementById('critical-alert');
        if (criticalAlert) {
            const shouldShow = isHotspot && isLowBalance;
            if (shouldShow) {
                // Only log once per unique combination (loc + minute)
                const now = new Date();
                const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
                const lastAlert = DASHBOARD_DATA.alertHistory[0];
                const isDuplicate = lastAlert &&
                    lastAlert.location === currentLoc &&
                    lastAlert.time === timeStr;

                if (!isDuplicate) {
                    DASHBOARD_DATA.alertHistory.unshift({
                        message: 'Warning: Low balance near hotspot',
                        time: timeStr,
                        location: currentLoc
                    });
                    // Cap history at 20 entries
                    if (DASHBOARD_DATA.alertHistory.length > 20) {
                        DASHBOARD_DATA.alertHistory.pop();
                    }
                    saveDashboardData();
                }
                criticalAlert.classList.remove('view-hidden');
            } else {
                criticalAlert.classList.add('view-hidden');
            }
        }
    }

    // Render Spending Analytics
    const txs = DASHBOARD_DATA.transactions || [];
    const expenseTxs = txs.filter(tx => tx.amount < 0);
    const totalSpent = expenseTxs.reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
    const totalCount = txs.length;

    // Highest single expense this month
    const now = new Date();
    const thisMonthExpenses = expenseTxs.filter(tx => {
        const d = new Date(tx.datetime);
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const highestSpend = thisMonthExpenses.length > 0
        ? Math.max(...thisMonthExpenses.map(tx => Math.abs(tx.amount)))
        : 0;

    // Most visited location from locationFrequency
    const freq = DASHBOARD_DATA.locationFrequency || {};
    const topLocation = Object.keys(freq).reduce(
        (best, loc) => (freq[loc] > (freq[best] || 0) ? loc : best),
        Object.keys(freq)[0] || null
    );
    const topLocationVisits = topLocation ? freq[topLocation] : 0;

    const analyticsCount = document.getElementById('analytics-tx-count');
    const analyticsTotalEl = document.getElementById('analytics-total-spent');
    const analyticsHighestEl = document.getElementById('analytics-highest-spend');
    const analyticsTopEl = document.getElementById('analytics-top-location');

    if (analyticsCount) analyticsCount.textContent = totalCount;
    if (analyticsTotalEl) analyticsTotalEl.textContent = formatCurrency(totalSpent);
    if (analyticsHighestEl) analyticsHighestEl.textContent = highestSpend > 0
        ? formatCurrency(highestSpend)
        : '—';
    if (analyticsTopEl) analyticsTopEl.textContent = topLocationVisits > 0
        ? `${topLocation} (${topLocationVisits} visits)`
        : '—';

    // Render Financial Weather
    renderFinancialWeather();

    // Render Alert History
    renderAlertHistory();

    // Render Location Spending Summary (if panel is open)
    if (document.getElementById('loc-breakdown')?.classList.contains('open')) {
        renderLocationSummary();
    }
}

// ══════════════════════════════════════════
//  ALERT HISTORY RENDERING
// ══════════════════════════════════════════
function renderAlertHistory() {
    const alertHistoryList = document.getElementById('alert-history-list');
    const alertHistoryEmpty = document.getElementById('alert-history-empty');
    const hasAlerts = DASHBOARD_DATA.alertHistory && DASHBOARD_DATA.alertHistory.length > 0;

    if (alertHistoryList) {
        if (hasAlerts) {
            alertHistoryList.innerHTML = DASHBOARD_DATA.alertHistory.map(alert => `
                <li class="alert-item">
                    <span class="alert-time">${alert.time}</span>
                    <span class="alert-message">${alert.message}</span>
                    <span class="alert-location">(${alert.location})</span>
                </li>
            `).join('');
            alertHistoryList.classList.remove('view-hidden');
        } else {
            alertHistoryList.innerHTML = '';
            alertHistoryList.classList.add('view-hidden');
        }
    }

    if (alertHistoryEmpty) {
        if (hasAlerts) {
            alertHistoryEmpty.classList.add('view-hidden');
        } else {
            alertHistoryEmpty.classList.remove('view-hidden');
        }
    }
}

// ══════════════════════════════════════════
//  FINANCIAL WEATHER RENDERING
// ══════════════════════════════════════════
function renderFinancialWeather() {
    const card = document.getElementById('weather-card');
    const iconEl = document.getElementById('weather-icon');
    const condEl = document.getElementById('weather-condition');
    const descEl = document.getElementById('weather-desc');
    if (!card || !condEl || !descEl) return;

    const balance = DASHBOARD_DATA.balance || 0;
    const freq = DASHBOARD_DATA.locationFrequency || {};
    const currentLoc = DASHBOARD_DATA.currentLocation;
    const locationVisits = freq[currentLoc] || 0;
    const isNearHotspot = locationVisits > 3;
    const txs = DASHBOARD_DATA.transactions || [];
    const recentExpenses = txs.filter(tx => tx.amount < 0);
    const isFrequentSpender = recentExpenses.length >= 5;

    // Evaluate in priority order (most severe first)
    let weather;
    if (balance < 2000 && isNearHotspot) {
        weather = {
            icon: '🌀',
            condition: 'Financial Risk Storm',
            desc: 'Critical: Your balance is very low and you are near a frequent spending location. Avoid unnecessary purchases.',
            theme: 'risk'
        };
    } else if (isNearHotspot) {
        weather = {
            icon: '⛈️',
            condition: 'Spending Storm Approaching',
            desc: 'You are near a frequent spending hotspot. Stay mindful of your spending decisions.',
            theme: 'storm'
        };
    } else if (isFrequentSpender && balance > 3000) {
        weather = {
            icon: '☁️',
            condition: 'Active Spending Weather',
            desc: 'You have been spending frequently, but your balance remains in a safe zone. Keep an eye on outflows.',
            theme: 'active'
        };
    } else {
        weather = {
            icon: '☀️',
            condition: 'Calm Financial Climate',
            desc: 'Your balance is healthy and no spending risks detected. Great financial weather today!',
            theme: 'calm'
        };
    }

    // Apply theme class
    card.className = `weather-card weather-card--${weather.theme}`;
    if (iconEl) iconEl.textContent = weather.icon;
    condEl.textContent = weather.condition;
    descEl.textContent = weather.desc;
}

// ══════════════════════════════════════════
//  LOCATION SPENDING SUMMARY RENDERING
// ══════════════════════════════════════════
function renderLocationSummary() {
    const summaryList = document.getElementById('loc-summary-list');
    const summaryEmpty = document.getElementById('loc-summary-empty');
    if (!summaryList) return;

    const freq = DASHBOARD_DATA.locationFrequency || {};
    const txs = DASHBOARD_DATA.transactions || [];
    const cityLocations = Object.keys(freq);

    // Build per-location totals from expense transactions
    const spentByLocation = {};
    txs.forEach(tx => {
        if (tx.amount < 0 && cityLocations.includes(tx.location)) {
            spentByLocation[tx.location] = (spentByLocation[tx.location] || 0) + Math.abs(tx.amount);
        }
    });

    // Only include locations that have at least 1 visit
    const active = cityLocations.filter(loc => freq[loc] > 0);

    if (active.length === 0) {
        summaryList.innerHTML = '';
        if (summaryEmpty) summaryEmpty.classList.remove('view-hidden');
        return;
    }

    if (summaryEmpty) summaryEmpty.classList.add('view-hidden');

    // Sort by visits descending
    active.sort((a, b) => freq[b] - freq[a]);

    summaryList.innerHTML = active.map(loc => {
        const visits = freq[loc];
        const spent = spentByLocation[loc] || 0;
        return `
        <li class="loc-summary-item">
            <span class="loc-summary-icon">📍</span>
            <div class="loc-summary-info">
                <div class="loc-summary-name">${loc}</div>
                <div class="loc-summary-meta">${visits} visit${visits !== 1 ? 's' : ''}</div>
            </div>
            <span class="loc-summary-spent">${formatCurrency(spent)}</span>
        </li>`;
    }).join('');
}

// ══════════════════════════════════════════
//  LOCATION BREAKDOWN TOGGLE
// ══════════════════════════════════════════
// ══════════════════════════════════════════
//  TOTAL TRANSACTIONS → SCROLL TO HISTORY
// ══════════════════════════════════════════
const txLinkBtn = document.getElementById('analytics-tx-link');
if (txLinkBtn) {
    function scrollToHistory() {
        // Navigate to the full Transaction History view using the existing button
        const historyBtn = document.getElementById('go-to-history');
        if (historyBtn) {
            historyBtn.click();
        }
    }
    txLinkBtn.addEventListener('click', scrollToHistory);
    txLinkBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            scrollToHistory();
        }
    });
}

// ══════════════════════════════════════════
//  LOCATION BREAKDOWN TOGGLE
// ══════════════════════════════════════════
const locToggleBtn = document.getElementById('analytics-loc-toggle');
const locBreakdown = document.getElementById('loc-breakdown');
const locChevron = document.getElementById('analytics-chevron');

if (locToggleBtn && locBreakdown) {
    function toggleLocBreakdown() {
        const isOpen = locBreakdown.classList.toggle('open');
        locBreakdown.setAttribute('aria-hidden', String(!isOpen));
        if (locChevron) locChevron.classList.toggle('open', isOpen);
        // Render location data when panel first opens
        if (isOpen) renderLocationSummary();
    }

    locToggleBtn.addEventListener('click', toggleLocBreakdown);
    locToggleBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleLocBreakdown();
        }
    });
}

// ══════════════════════════════════════════
//  CURRENT LOCATION UPDATER
// ══════════════════════════════════════════
const updateLocationBtn = document.getElementById('update-location-btn');
if (updateLocationBtn) {
    updateLocationBtn.addEventListener('click', () => {
        const cityLocations = [
            "Indiranagar Cafe District",
            "Koramangala Shopping Area",
            "MG Road Commercial Street",
            "Brigade Road Entertainment Zone",
            "Jayanagar Food Street"
        ];

        // Ensure we pick a *different* location if possible
        let randomLoc;
        do {
            randomLoc = cityLocations[Math.floor(Math.random() * cityLocations.length)];
        } while (randomLoc === DASHBOARD_DATA.currentLocation && cityLocations.length > 1);

        DASHBOARD_DATA.currentLocation = randomLoc;
        saveDashboardData();
        renderDashboard();
    });
}

// ══════════════════════════════════════════
//  DOM REFERENCES
// ══════════════════════════════════════════
const loginView = document.getElementById('login-view');
const signupView = document.getElementById('signup-view');
const permissionView = document.getElementById('permission-view');
const dashboardView = document.getElementById('dashboard-view');
const historyView = document.getElementById('history-view');

const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');

const loginError = document.getElementById('login-error');
const signupError = document.getElementById('signup-error');

const loginSubmitBtn = document.getElementById('login-submit-btn');
const signupSubmitBtn = document.getElementById('signup-submit-btn');

const goToSignup = document.getElementById('go-to-signup');
const goToLogin = document.getElementById('go-to-login');

const allowPermBtn = document.getElementById('allow-permissions-btn');
const skipPermBtn = document.getElementById('skip-permissions-btn');
const logoutBtn = document.getElementById('logout-btn');
const goToHistoryBtn = document.getElementById('go-to-history');
const backToDashBtn = document.getElementById('back-to-dash');

const userAvatar = document.getElementById('user-avatar');
const userDisplayName = document.getElementById('user-display-name');

// ══════════════════════════════════════════
//  LOCAL STORAGE HELPERS
// ══════════════════════════════════════════
function getUsers() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_USERS)) || [];
    } catch {
        return [];
    }
}

function saveUsers(users) {
    localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
}

function getSession() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_SESSION)) || null;
    } catch {
        return null;
    }
}

function setSession(user) {
    // Store only non-sensitive data in the session
    localStorage.setItem(STORAGE_SESSION, JSON.stringify({
        name: user.name,
        email: user.email
    }));
}

function clearSession() {
    localStorage.removeItem(STORAGE_SESSION);
}

// ══════════════════════════════════════════
//  VIEW MANAGER
// ══════════════════════════════════════════
const VIEWS = {
    login: loginView,
    signup: signupView,
    permission: permissionView,
    dashboard: dashboardView,
    history: historyView
};

let currentViewId = null;

function showView(id) {
    if (currentViewId === id) return;

    // Exit current view
    const prev = currentViewId ? VIEWS[currentViewId] : null;
    if (prev) {
        prev.classList.remove('view-active');
        prev.classList.add('view-exit');
        setTimeout(() => {
            prev.classList.add('view-hidden');
            prev.classList.remove('view-exit');
        }, 300);
    }

    // Enter new view
    const next = VIEWS[id];
    next.classList.remove('view-hidden');
    // Force reflow so animation triggers
    void next.offsetWidth;
    next.classList.add('view-active');

    currentViewId = id;

    // Scroll to top
    window.scrollTo({ top: 0 });
}

// ══════════════════════════════════════════
//  DASHBOARD POPULATION
// ══════════════════════════════════════════
function populateDashboard(session) {
    if (!session) return;
    const initial = (session.name || session.email || 'B').charAt(0).toUpperCase();
    if (userAvatar) userAvatar.textContent = initial;
    if (userDisplayName) userDisplayName.textContent = session.name || session.email;
    // Render all financial values using the global CURRENCY config
    renderDashboard();
}

// ══════════════════════════════════════════
//  SESSION CHECK ON LOAD
// ══════════════════════════════════════════
function checkSession() {
    const session = getSession();
    if (session) {
        populateDashboard(session);
        showView('dashboard');
    } else {
        showView('login');
    }
}

// ══════════════════════════════════════════
//  ERROR / SUCCESS DISPLAY
// ══════════════════════════════════════════
function showError(el, message) {
    el.textContent = message;
    el.classList.add('visible');
}

function clearError(el) {
    el.textContent = '';
    el.classList.remove('visible');
}

function setLoading(btn, labelEl, loading, text = 'Sign In') {
    btn.disabled = loading;
    labelEl.textContent = loading ? 'Please wait…' : text;
}

// ══════════════════════════════════════════
//  RIPPLE EFFECT
// ══════════════════════════════════════════
function addRipple(btn, e) {
    const existing = btn.querySelector('.ripple');
    if (existing) existing.remove();

    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;

    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px;`;
    btn.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
}

// Attach ripple to all primary buttons
document.querySelectorAll('.btn-primary').forEach(btn => {
    btn.addEventListener('click', (e) => addRipple(btn, e));
});

// ══════════════════════════════════════════
//  PASSWORD VISIBILITY TOGGLE
// ══════════════════════════════════════════
document.querySelectorAll('.toggle-pwd').forEach(btn => {
    btn.addEventListener('click', () => {
        const targetId = btn.dataset.target;
        const input = document.getElementById(targetId);
        if (!input) return;
        const isText = input.type === 'text';
        input.type = isText ? 'password' : 'text';
        btn.setAttribute('aria-label', isText ? 'Show password' : 'Hide password');
        // Swap eye icon opacity
        btn.style.opacity = isText ? '0.7' : '1';
    });
});

// ══════════════════════════════════════════
//  FORM VALIDATION HELPERS
// ══════════════════════════════════════════
function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validatePassword(pw) {
    return pw.length >= 8;
}

function sanitize(str) {
    return str.trim();
}

// ══════════════════════════════════════════
//  LOGIN
// ══════════════════════════════════════════
loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearError(loginError);

    const email = sanitize(document.getElementById('login-email').value);
    const password = document.getElementById('login-password').value;

    // Basic validation
    if (!email || !password) {
        showError(loginError, 'Please enter your email and password.');
        return;
    }
    if (!validateEmail(email)) {
        showError(loginError, 'Please enter a valid email address.');
        return;
    }

    const labelEl = loginSubmitBtn.querySelector('.btn-label');
    setLoading(loginSubmitBtn, labelEl, true);

    // Simulate async auth
    setTimeout(() => {
        let users = getUsers();
        let match = users.find(u => u.email === email && u.password === password);

        if (!match) {
            // Mock login fallback - create account seamlessly if valid format
            match = { name: email.split('@')[0], email, password };
            users.push(match);
            saveUsers(users);
        }

        if (match) {
            setSession(match);
            populateDashboard(match);
            loginForm.reset();
            setLoading(loginSubmitBtn, labelEl, false, 'Sign In');
            showView('dashboard');
        } else {
            showError(loginError, 'Invalid credentials. Please try again.');
            setLoading(loginSubmitBtn, labelEl, false, 'Sign In');
        }
    }, 750);
});

// ══════════════════════════════════════════
//  SIGN UP
// ══════════════════════════════════════════
signupForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearError(signupError);

    const name = sanitize(document.getElementById('signup-name').value);
    const email = sanitize(document.getElementById('signup-email').value);
    const password = document.getElementById('signup-password').value;
    const confirm = document.getElementById('signup-confirm').value;

    // Validation
    if (!name || !email || !password || !confirm) {
        showError(signupError, 'Please fill in all fields.');
        return;
    }
    if (name.length < 2) {
        showError(signupError, 'Please enter your full name.');
        return;
    }
    if (!validateEmail(email)) {
        showError(signupError, 'Please enter a valid email address.');
        return;
    }
    if (!validatePassword(password)) {
        showError(signupError, 'Password must be at least 8 characters.');
        return;
    }
    if (password !== confirm) {
        showError(signupError, 'Passwords do not match.');
        return;
    }

    const labelEl = signupSubmitBtn.querySelector('.btn-label');
    setLoading(signupSubmitBtn, labelEl, true);

    setTimeout(() => {
        const users = getUsers();
        const exists = users.find(u => u.email === email);

        if (exists) {
            showError(signupError, 'An account with this email already exists.');
            setLoading(signupSubmitBtn, labelEl, false, 'Create Account');
            return;
        }

        // Save new user
        const newUser = { name, email, password };
        users.push(newUser);
        saveUsers(users);

        // Set session and go to permissions screen
        setSession(newUser);
        populateDashboard(newUser);
        signupForm.reset();
        setLoading(signupSubmitBtn, labelEl, false, 'Create Account');
        showView('permission');
    }, 750);
});

// ══════════════════════════════════════════
//  SCREEN NAVIGATION
// ══════════════════════════════════════════
goToSignup.addEventListener('click', () => {
    clearError(loginError);
    showView('signup');
});

goToLogin.addEventListener('click', () => {
    clearError(signupError);
    showView('login');
});

allowPermBtn.addEventListener('click', () => {
    showView('dashboard');
});

skipPermBtn.addEventListener('click', () => {
    showView('dashboard');
});

if (goToHistoryBtn) goToHistoryBtn.addEventListener('click', () => showView('history'));
if (backToDashBtn) backToDashBtn.addEventListener('click', () => showView('dashboard'));

// ══════════════════════════════════════════
//  LOGOUT
// ══════════════════════════════════════════
logoutBtn.addEventListener('click', () => {
    clearSession();
    showView('login');
});

// ══════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════
checkSession();

// ══════════════════════════════════════════
//  SIMULATE NEW TRANSACTION
// ══════════════════════════════════════════
const simulateTxBtn = document.getElementById('simulate-tx-btn');
const nlpDialog = document.getElementById('nlp-dialog');
const nlpStatus = document.getElementById('nlp-dialog-title');
const nlpSpinner = document.getElementById('nlp-spinner');
const nlpExtracted = document.getElementById('nlp-extracted');
const nlpActions = document.getElementById('nlp-actions');
const nlpAmount = document.getElementById('nlp-detail-amount');
const nlpMerchant = document.getElementById('nlp-detail-merchant');
const nlpDate = document.getElementById('nlp-detail-date');
const nlpLocation = document.getElementById('nlp-detail-location');
const nlpLocationVal = document.getElementById('nlp-val-location');
const nlpConfirmBtn = document.getElementById('nlp-confirm-btn');
const nlpCancelBtn = document.getElementById('nlp-cancel-btn');
const nlpError = document.getElementById('nlp-error');

if (simulateTxBtn && nlpDialog) {
    let pendingTxData = null;

    simulateTxBtn.addEventListener('click', () => {
        const cityLocations = [
            "Indiranagar Cafe District",
            "Koramangala Shopping Area",
            "MG Road Commercial Street",
            "Brigade Road Entertainment Zone",
            "Jayanagar Food Street"
        ];
        const randomLocation = cityLocations[Math.floor(Math.random() * cityLocations.length)];
        nlpLocationVal.textContent = randomLocation;

        // Reset dialog text & UI
        nlpStatus.textContent = 'Bloom NLP Engine Processing...';
        nlpSpinner.style.display = 'block';
        nlpExtracted.classList.add('view-hidden');
        nlpActions.classList.add('view-hidden');
        nlpAmount.classList.remove('visible');
        nlpMerchant.classList.remove('visible');
        nlpLocation.classList.remove('visible');
        nlpDate.classList.remove('visible');

        // Show loading animation dialog
        nlpDialog.showModal();

        // Simulate NLP processing
        setTimeout(() => {
            nlpStatus.textContent = 'Extraction Complete';
            nlpSpinner.style.display = 'none';
            nlpExtracted.classList.remove('view-hidden');

            // Step-by-step reveal
            setTimeout(() => nlpAmount.classList.add('visible'), 300);
            setTimeout(() => nlpMerchant.classList.add('visible'), 900);
            setTimeout(() => nlpLocation.classList.add('visible'), 1500);
            setTimeout(() => nlpDate.classList.add('visible'), 2100);

            // Show actions at the end
            setTimeout(() => {
                nlpActions.classList.remove('view-hidden');

                // Store extraction locally for confirm handler
                pendingTxData = {
                    amount: -450,
                    merchant: 'Starbucks',
                    dateLabel: '02/03/2026',
                    datetime: '2026-03-02',
                    location: randomLocation
                };
            }, 2700);

        }, 1500);
    });

    nlpCancelBtn.addEventListener('click', () => {
        pendingTxData = null;
        nlpDialog.close();
    });

    nlpConfirmBtn.addEventListener('click', () => {
        if (!pendingTxData) return;

        const currentBalance = DASHBOARD_DATA.balance;
        const txAmt = Math.abs(pendingTxData.amount);

        // Balance gate: block if spending would exhaust the balance entirely in overdraft
        if (txAmt > currentBalance) {
            if (nlpError) {
                nlpError.textContent = 'Insufficient balance. Transaction cannot be completed.';
                nlpError.classList.remove('view-hidden');
            }
            return;
        }

        // Clear any prior error
        if (nlpError) nlpError.classList.add('view-hidden');

        // Formulate new transaction
        const newTx = {
            id: 'tx_sim_' + Date.now(),
            icon: '☕',
            name: pendingTxData.merchant,
            datetime: pendingTxData.datetime,
            dateLabel: pendingTxData.dateLabel,
            amount: -txAmt, // Always stored as negative for expenses
            location: pendingTxData.location
        };

        // Explicitly subtract from balance — never use += negative
        DASHBOARD_DATA.balance = currentBalance - txAmt;
        DASHBOARD_DATA.transactions.unshift(newTx);
        DASHBOARD_DATA.stats.spent += txAmt;

        // Update location frequency
        DASHBOARD_DATA.locationFrequency[newTx.location] = (DASHBOARD_DATA.locationFrequency[newTx.location] || 0) + 1;

        saveDashboardData();
        renderDashboard();

        pendingTxData = null;
        nlpDialog.close();
    });
}

// ══════════════════════════════════════════
//  MANUAL TRANSACTION INPUT
// ══════════════════════════════════════════
const manualTxBtn = document.getElementById('manual-tx-btn');
const manualDialog = document.getElementById('manual-dialog');
const manualCancelBtn = document.getElementById('manual-cancel-btn');
const manualForm = document.getElementById('manual-form');
const manualError = document.getElementById('manual-error');

if (manualTxBtn && manualDialog) {
    manualTxBtn.addEventListener('click', () => {
        manualForm.reset();
        clearError(manualError);

        // Auto-fill today's date and time
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const hh = String(now.getHours()).padStart(2, '0');
        const min = String(now.getMinutes()).padStart(2, '0');
        document.getElementById('manual-date').value = `${yyyy}-${mm}-${dd}T${hh}:${min}`;

        manualDialog.showModal();
    });

    manualCancelBtn.addEventListener('click', () => {
        manualDialog.close();
    });

    manualForm.addEventListener('submit', (e) => {
        e.preventDefault();
        clearError(manualError);

        const merchant = sanitize(document.getElementById('manual-merchant').value);
        const whereStr = sanitize(document.getElementById('manual-where').value) || null;
        const descStr = sanitize(document.getElementById('manual-desc').value);
        const amountStr = sanitize(document.getElementById('manual-amount').value);
        const type = document.getElementById('manual-type').value;
        const dateStr = document.getElementById('manual-date').value;

        // Validation
        if (!merchant || !amountStr || !dateStr) {
            showError(manualError, 'Please fill in required fields.');
            return;
        }

        const amountNum = parseFloat(amountStr);
        if (isNaN(amountNum) || amountNum <= 0) {
            showError(manualError, 'Please enter a valid positive amount.');
            return;
        }

        // Processing
        const isIncome = type === 'income';
        const finalAmount = isIncome ? amountNum : -amountNum;
        const icon = isIncome ? '🏢' : '🏷️';

        // Balance gate: block expenses that would exceed current balance
        if (!isIncome && amountNum > DASHBOARD_DATA.balance) {
            showError(manualError, 'Insufficient balance. Transaction cannot be completed.');
            return;
        }

        // Format Date for UI (dateStr is like "2026-03-03T02:00")
        const dateObj = new Date(dateStr);
        // Fallback robust date parsing just in case
        if (isNaN(dateObj.getTime())) {
            showError(manualError, 'Please enter a valid date and time.');
            return;
        }

        const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(dateObj);

        // Location tagging rule: if Where is specified, use it. Otherwise 'Unknown'
        const locationTag = whereStr ? whereStr : 'Unknown';

        // Let's combine the Merchant and Description into the Name field since the UI
        // design only natively supports a Name and a Location tag per row.
        let finalName = merchant;
        if (descStr) {
            finalName = `${merchant} (${descStr})`;
        }

        // Formulate new transaction
        const newTx = {
            id: 'tx_man_' + Date.now(),
            icon: icon,
            name: finalName,
            datetime: dateObj.toISOString().split('T')[0],
            dateLabel: dateLabel,
            amount: finalAmount,
            location: locationTag
        };

        // Explicitly update balance — never allow it to go negative via expense
        if (isIncome) {
            DASHBOARD_DATA.balance = DASHBOARD_DATA.balance + amountNum;
            DASHBOARD_DATA.stats.savings += amountNum;
        } else {
            DASHBOARD_DATA.balance = DASHBOARD_DATA.balance - amountNum;
            DASHBOARD_DATA.stats.spent += amountNum;
        }

        DASHBOARD_DATA.transactions.unshift(newTx);

        // Update location frequency
        DASHBOARD_DATA.locationFrequency[newTx.location] = (DASHBOARD_DATA.locationFrequency[newTx.location] || 0) + 1;

        saveDashboardData();
        renderDashboard();
        manualDialog.close();
    });
}

// ══════════════════════════════════════════
//  LOCATION AUTOCOMPLETE
// ══════════════════════════════════════════
(function setupLocationAutocomplete() {
    const cityLocations = [
        "Indiranagar Cafe District",
        "Koramangala Shopping Area",
        "MG Road Commercial Street",
        "Brigade Road Entertainment Zone",
        "Jayanagar Food Street"
    ];

    const input = document.getElementById('manual-where');
    const list = document.getElementById('manual-where-list');
    if (!input || !list) return;

    const PIN_SVG = `<svg class="ac-pin" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`;

    function renderSuggestions(query) {
        const q = query.toLowerCase();
        // Show all locations when input is empty, otherwise filter
        const matches = q
            ? cityLocations.filter(loc => loc.toLowerCase().includes(q))
            : cityLocations;

        if (!matches.length) {
            list.innerHTML = '';
            list.classList.remove('open');
            return;
        }

        list.innerHTML = matches.map(loc => {
            const highlighted = q
                ? loc.replace(new RegExp(`(${q})`, 'gi'), '<strong>$1</strong>')
                : loc;
            return `<li role="option" data-value="${loc}">${PIN_SVG}${highlighted}</li>`;
        }).join('');

        list.classList.add('open');
    }

    input.addEventListener('input', () => renderSuggestions(input.value.trim()));
    input.addEventListener('focus', () => renderSuggestions(input.value.trim()));

    list.addEventListener('mousedown', (e) => {
        const li = e.target.closest('li[data-value]');
        if (!li) return;
        e.preventDefault(); // prevent blur before click registers
        input.value = li.dataset.value;
        list.innerHTML = '';
        list.classList.remove('open');
        input.focus();
    });

    document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !list.contains(e.target)) {
            list.innerHTML = '';
            list.classList.remove('open');
        }
    });
})();
