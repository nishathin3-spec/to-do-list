let currentUser = localStorage.getItem("currentUser") || null;
let generatedOTP = null;

let reminders = [];
let alarm = null;
let alarmLoop = null;
let audioEnabled = false;

// prevent repeat alerts
let lastAlertKey = "";

/* ---------------- INIT ---------------- */
window.onload = function () {

    alarm = document.getElementById("alarm");

    if (currentUser) {
        loadUserData();
        loadSchedule();
        showDashboard();
    } else {
        showAuth();
    }

    document.addEventListener("click", () => {
        audioEnabled = true;

        if ("Notification" in window) {
            Notification.requestPermission();
        }
    }, { once: true });
};

/* ---------------- UI ---------------- */
function showAuth() {
    document.getElementById("authBox").style.display = "block";
    document.querySelector(".dashboard").style.display = "none";
}

function showDashboard() {
    document.getElementById("authBox").style.display = "none";
    document.querySelector(".dashboard").style.display = "block";
}

/* ---------------- NAV ---------------- */
function showSchedule() {
    document.getElementById("reminderSection").style.display = "none";
    document.getElementById("scheduleBox").style.display = "block";
    loadSchedule();
}

function showReminders() {
    document.getElementById("reminderSection").style.display = "block";
    document.getElementById("scheduleBox").style.display = "none";
    showRemindersList();
}

/* ---------------- AUTH ---------------- */
function sendOTP() {
    let phone = document.getElementById("regPhone").value.trim();

    if (!phone) return alert("Enter phone number");

    if (localStorage.getItem("user_" + phone)) {
        return alert("User already exists ❌");
    }

    generatedOTP = Math.floor(1000 + Math.random() * 9000);
    alert("OTP: " + generatedOTP);

    document.getElementById("otpBox").style.display = "block";
}

function verifyOTP() {
    let name = document.getElementById("regName").value.trim();
    let phone = document.getElementById("regPhone").value.trim();
    let otp = document.getElementById("regOTP").value.trim();

    if (!name || !phone || !otp) return alert("Fill all fields");

    if (parseInt(otp) === generatedOTP) {
        localStorage.setItem("user_" + phone, JSON.stringify({ name, phone }));
        alert("Registered Successfully ✅");
        showLogin();
    } else {
        alert("Wrong OTP ❌");
    }
}

function login() {
    let phone = document.getElementById("loginPhone").value.trim();

    if (!phone) return alert("Enter phone");

    let data = localStorage.getItem("user_" + phone);

    if (!data) return alert("User not found ❌");

    currentUser = phone;
    localStorage.setItem("currentUser", phone);

    showDashboard();
    loadUserData();
    loadSchedule();

    alert("Login Success ✅");
}

function logout() {
    localStorage.removeItem("currentUser");
    location.reload();
}

function showRegister() {
    document.getElementById("loginBox").style.display = "none";
    document.getElementById("registerBox").style.display = "block";
}

function showLogin() {
    document.getElementById("registerBox").style.display = "none";
    document.getElementById("loginBox").style.display = "block";
}

/* ---------------- REMINDERS ---------------- */
function loadUserData() {
    reminders = JSON.parse(localStorage.getItem("reminders_" + currentUser)) || [];
    showRemindersList();
}

function saveData() {
    localStorage.setItem("reminders_" + currentUser, JSON.stringify(reminders));
}

function showRemindersList() {

    let list = document.getElementById("list");
    list.innerHTML = "";

    reminders.forEach((r, i) => {

        let time = new Date(r.time);

        let li = document.createElement("li");

        li.innerHTML = `
            💊 ${r.name}<br>
            🔁 ${r.repeat}<br>
            📦 ${r.remaining}/${r.total}<br>
            ⏰ ${time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}<br>
            ${r.remaining === 0 ? "✅ Completed" : ""}<br><br>

            <button onclick="takeTablet(${i})">💊 Taken</button>
            <button onclick="markCompleted(${i})">✔ Completed</button>
            <button onclick="deleteReminder(${i})">❌ Delete</button>
        `;

        list.appendChild(li);
    });

    updateStats();
}

/* ADD REMINDER */
function addReminder() {

    let name = document.getElementById("medName").value;
    let time = document.getElementById("medTime").value;
    let count = document.getElementById("tabletCount").value;
    let repeat = document.getElementById("repeatType").value;

    if (!name || !time || !count) return alert("Fill all fields");

    reminders.push({
        name,
        time,
        total: parseInt(count),
        remaining: parseInt(count),
        repeat,
        lastAlert: null
    });

    saveData();
    showRemindersList();
}

/* ACTIONS */
function takeTablet(i) {
    if (reminders[i].remaining > 0) reminders[i].remaining--;
    stopAlarm();
    saveData();
    showRemindersList();
}

function markCompleted(i) {
    reminders[i].remaining = 0;
    stopAlarm();
    saveData();
    showRemindersList();
}

function deleteReminder(i) {
    reminders.splice(i, 1);
    saveData();
    showRemindersList();
}

/* ---------------- ALARM ---------------- */
function startAlarm() {

    // 🔥 DEBUG
    console.log("Alarm trying to play...");

    if (!alarm) {
        console.log("Alarm element missing ❌");
        return;
    }

    // 🔥 force enable (important)
    audioEnabled = true;

    stopAlarm();

    try {
        alarm.currentTime = 0;

        let playPromise = alarm.play();

        if (playPromise !== undefined) {
            playPromise
                .then(() => {
                    console.log("Alarm playing ✅");
                })
                .catch(err => {
                    console.log("Play blocked ❌", err);
                });
        }

        // loop
        alarmLoop = setInterval(() => {
            alarm.currentTime = 0;
            alarm.play().catch(() => { });
        }, 2000);

    } catch (e) {
        console.log("Error:", e);
    }
}

function stopAlarm() {
    if (alarmLoop) {
        clearInterval(alarmLoop);
        alarmLoop = null;
    }
    if (alarm) {
        alarm.pause();
        alarm.currentTime = 0;
    }
}

function notify(title, body) {
    if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, { body });
    } else {
        alert(title + "\n" + body);
    }
}

/* ---------------- MEDICINE ALERT ---------------- */
setInterval(() => {

    let now = new Date();

    reminders.forEach(r => {

        let rem = new Date(r.time);

        let key = rem.getHours() + ":" + rem.getMinutes() + r.name;

        if (
            r.remaining > 0 &&
            now.getHours() === rem.getHours() &&
            now.getMinutes() === rem.getMinutes() &&
            r.lastAlert !== key
        ) {

            notify("💊 Medicine Reminder", r.name);
            startAlarm();

            r.lastAlert = key;

            // DAILY RESET
            if (r.repeat === "daily") {
                let next = new Date(r.time);
                next.setDate(next.getDate() + 1);
                r.time = next.toISOString().slice(0, 16);
            }

            saveData();
        }

    });

}, 1000);

/* ---------------- SCHEDULE ---------------- */
function saveSchedule() {

    let data = {
        breakfast: document.getElementById("breakfast").value || "",
        breakfastTime: document.getElementById("breakfastTime").value || "",

        lunch: document.getElementById("lunch").value || "",
        lunchTime: document.getElementById("lunchTime").value || "",

        dinner: document.getElementById("dinner").value || "",
        dinnerTime: document.getElementById("dinnerTime").value || "",

        snacks: document.getElementById("snacks").value || "",
        snacksTime: document.getElementById("snacksTime").value || "",

        juice: document.getElementById("juice").value || "",
        juiceTime: document.getElementById("juiceTime").value || "",

        water: document.getElementById("water").value || ""
    };

    if (!data.breakfast && !data.lunch && !data.dinner &&
        !data.snacks && !data.juice) {
        return alert("Enter at least one item");
    }

    localStorage.setItem("schedule_" + currentUser, JSON.stringify(data));

    alert("Schedule Saved ✅");
    loadSchedule();
}

function loadSchedule() {

    let data = JSON.parse(localStorage.getItem("schedule_" + currentUser));
    if (!data) {
        document.getElementById("scheduleDisplay").innerHTML = "";
        return;
    }

    let html = "";

    // ✅ ONE LINE FORMAT
    if (data.breakfast)
        html += `🍳 ${data.breakfast} - ${data.breakfastTime || ""}<br>`;

    if (data.lunch)
        html += `🍛 ${data.lunch} - ${data.lunchTime || ""}<br>`;

    if (data.dinner)
        html += `🍽 ${data.dinner} - ${data.dinnerTime || ""}<br>`;

    if (data.snacks)
        html += `🍪 ${data.snacks} - ${data.snacksTime || ""}<br>`;

    if (data.juice)
        html += `🧃 ${data.juice} - ${data.juiceTime || ""}<br>`;

    if (data.water)
        html += `💧 Water: ${data.water}L<br>`;

    // 🔥 buttons
    html += `
        <br>
        <button onclick="scheduleTaken()">💊 Taken</button>
        <button onclick="scheduleCompleted()">✔ Completed</button>
        <button onclick="deleteSchedule()">❌ Delete</button>
    `;

    document.getElementById("scheduleDisplay").innerHTML = html;
}

function scheduleTaken() {
    stopAlarm();
}

function scheduleCompleted() {
    stopAlarm();
}

function deleteSchedule() {
    stopAlarm();
    localStorage.removeItem("schedule_" + currentUser);
    loadSchedule();
}

/* MULTI ALERT */
setInterval(() => {

    let data = JSON.parse(localStorage.getItem("schedule_" + currentUser));
    if (!data) return;

    checkTime(data.breakfastTime, "Breakfast: " + data.breakfast);
    checkTime(data.lunchTime, "Lunch: " + data.lunch);
    checkTime(data.dinnerTime, "Dinner: " + data.dinner);
    checkTime(data.snacksTime, "Snacks: " + data.snacks);
    checkTime(data.juiceTime, "Juice: " + data.juice);

}, 1000);

function checkTime(time, message) {

    if (!time) return;

    let now = new Date();
    let [h, m] = time.split(":");

    let key = h + ":" + m + message;

    if (
        now.getHours() == h &&
        now.getMinutes() == m &&
        lastAlertKey !== key
    ) {
        notify("⏰ Schedule Alert", message);
        startAlarm();

        lastAlertKey = key;
    }
}

/* STATS */
function updateStats() {
    let total = reminders.length;
    let taken = reminders.filter(r => r.remaining === 0).length;
    let pending = total - taken;

    let elTotal = document.getElementById("total");
    if (elTotal) elTotal.innerText = total;

    let elTaken = document.getElementById("taken");
    if (elTaken) elTaken.innerText = taken;

    let elPending = document.getElementById("pending");
    if (elPending) elPending.innerText = pending;
}