import { api, currentUser, getAuth, setAuth } from "./api.js";

const root = document.getElementById("app");

const statusLabel = {
    Created: "Создан",
    Scheduled: "Запланирован",
    InProgress: "Идёт",
    Finished: "Завершён",
    Cancelled: "Отменён"
};

function esc(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

function route() {
    const hash = location.hash.replace(/^#/, "") || "/";
    const parts = hash.split("/").filter(Boolean);
    return { path: `/${parts.join("/")}`, parts };
}

function go(path) {
    location.hash = path;
}

function defaultFightDate() {
    const date = new Date(Date.now() + 2 * 60 * 60 * 1000);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
}

function formatDate(value) {
    if (!value) {
        return "—";
    }
    return new Date(value).toLocaleString("ru-RU", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function layout(content) {
    const user = currentUser();
    if (!user) {
        return content;
    }

    const { path } = route();
    const link = (href, label) =>
        `<a href="#${href}" class="${path.startsWith(href) ? "active" : ""}">${label}</a>`;

    return `
        <div class="shell">
            <header class="topbar">
                <div class="brand">Fight <span>Club</span></div>
                <nav class="nav">
                    ${link("/boxers", "Боксёры")}
                    ${link("/trainers", "Тренеры")}
                    ${link("/fights", "Бои")}
                </nav>
                <div class="userbox">
                    ${esc(user.name)} · ${esc(user.roles.join(", ") || "User")}<br />
                    <button class="ghost" data-action="logout">Выйти</button>
                </div>
            </header>
            ${content}
        </div>`;
}

function field(id, label, type = "text", extra = "") {
    return `<label for="${id}">${label}</label><input id="${id}" type="${type}" ${extra} />`;
}

async function render() {
    const user = currentUser();
    const { path, parts } = route();

    if (!user && path !== "/register") {
        root.innerHTML = authView("login");
        return;
    }
    if (!user && path === "/register") {
        root.innerHTML = authView("register");
        return;
    }

    try {
        if (path.startsWith("/boxers")) {
            root.innerHTML = layout(await boxersView());
        } else if (path.startsWith("/trainers")) {
            root.innerHTML = layout(await trainersView());
        } else if (parts[0] === "fights" && parts[1]) {
            root.innerHTML = layout(await fightDetailsView(parts[1]));
        } else {
            root.innerHTML = layout(await fightsView());
        }
    } catch (error) {
        root.innerHTML = layout(`<div class="error">${esc(error.message)}</div>`);
    }
}

function authView(mode) {
    const isRegister = mode === "register";
    return `
        <div class="shell auth">
            <p class="poster">Fight Club</p>
            <p class="hint">${isRegister ? "Новый член клуба." : "Первое правило: войди в систему."}</p>
            <div class="card">
                ${isRegister ? field("userName", "Логин") : ""}
                ${field("email", "Email", "email", `value="${isRegister ? "" : "admin@fightclub.com"}"`)}
                ${field("password", "Пароль", "password", `value="${isRegister ? "" : "Admin123!"}"`)}
                <div id="auth-error"></div>
                <div class="actions" style="margin-top:16px">
                    <button class="btn primary" data-action="${isRegister ? "register" : "login"}">
                        ${isRegister ? "Регистрация" : "Войти"}
                    </button>
                </div>
                <p class="hint" style="margin:16px 0 0">
                    ${isRegister
        ? `<a href="#/login">Уже есть аккаунт</a>`
        : `Админ по умолчанию уже подставлен. <a href="#/register">Регистрация</a>`}
                </p>
            </div>
        </div>`;
}

async function boxersView() {
    const user = currentUser();
    const [boxers, trainers] = await Promise.all([
        api("/api/boxers?page=1&pageSize=50&sortBy=elo&sortOrder=Desc"),
        api("/api/trainers?page=1&pageSize=50")
    ]);

    const trainerName = (id) => trainers.items.find((t) => t.id === id)?.fullName ?? "—";
    const rows = boxers.items.map((b) => `
        <tr>
            <td>${esc(b.fullName)}</td>
            <td>${esc(b.age)}</td>
            <td>${esc(b.weight)} кг · ${esc(b.weightCategory)}</td>
            <td>${esc(b.eloRating)}</td>
            <td>${b.wins}-${b.losses}-${b.draws}</td>
            <td>${esc(trainerName(b.trainerId))}</td>
            ${user.canDelete ? `<td><button class="btn danger" data-action="delete-boxer" data-id="${b.id}">Удалить</button></td>` : ""}
        </tr>`).join("");

    return `
        <div class="grid two">
            <section class="card">
                <div class="toolbar">
                    <h2>Боксёры</h2>
                    <span class="muted">${boxers.totalCount}</span>
                </div>
                ${boxers.items.length === 0
        ? `<div class="empty">Пока никого. Добавь двух бойцов справа.</div>`
        : `<table>
                        <thead><tr>
                            <th>Имя</th><th>Возраст</th><th>Вес</th><th>ELO</th><th>W-L-D</th><th>Тренер</th>
                            ${user.canDelete ? "<th></th>" : ""}
                        </tr></thead>
                        <tbody>${rows}</tbody>
                    </table>`}
            </section>
            ${user.canManage ? boxerForm(trainers.items) : `<section class="card"><p class="muted">Создание доступно Admin и Manager.</p></section>`}
        </div>`;
}

function boxerForm(trainers) {
    const options = trainers.map((t) => `<option value="${t.id}">${esc(t.fullName)}</option>`).join("");
    return `
        <section class="card">
            <h2>Новый боксёр</h2>
            ${field("firstName", "Имя")}
            ${field("lastName", "Фамилия")}
            ${field("birthDate", "Дата рождения", "date", 'value="1998-05-12"')}
            ${field("weight", "Вес, кг", "number", 'min="30" max="200" value="80"')}
            <label for="trainerId">Тренер</label>
            <select id="trainerId">
                <option value="">Без тренера</option>
                ${options}
            </select>
            <div class="actions" style="margin-top:16px">
                <button class="btn primary" data-action="create-boxer">Добавить</button>
            </div>
        </section>`;
}

async function trainersView() {
    const user = currentUser();
    const data = await api("/api/trainers?page=1&pageSize=50&sortBy=lastname");
    const rows = data.items.map((t) => `
        <tr>
            <td>${esc(t.fullName)}</td>
            <td>${esc(t.age)}</td>
            ${user.canDelete ? `<td><button class="btn danger" data-action="delete-trainer" data-id="${t.id}">Удалить</button></td>` : ""}
        </tr>`).join("");

    return `
        <div class="grid two">
            <section class="card">
                <h2>Тренеры</h2>
                ${data.items.length === 0
        ? `<div class="empty">Тренеров нет.</div>`
        : `<table>
                        <thead><tr><th>Имя</th><th>Возраст</th>${user.canDelete ? "<th></th>" : ""}</tr></thead>
                        <tbody>${rows}</tbody>
                    </table>`}
            </section>
            ${user.canManage ? `
            <section class="card">
                <h2>Новый тренер</h2>
                ${field("firstName", "Имя")}
                ${field("lastName", "Фамилия")}
                ${field("birthDate", "Дата рождения", "date", 'value="1975-03-20"')}
                <div class="actions" style="margin-top:16px">
                    <button class="btn primary" data-action="create-trainer">Добавить</button>
                </div>
            </section>` : ""}
        </div>`;
}

async function fightsView() {
    const user = currentUser();
    const [fights, boxers] = await Promise.all([
        api("/api/fights?page=1&pageSize=50&sortBy=date&sortOrder=Desc"),
        api("/api/boxers?page=1&pageSize=100")
    ]);

    const nameOf = (id) => boxers.items.find((b) => b.id === id)?.fullName ?? id.slice(0, 8);
    const options = boxers.items.map((b) => `<option value="${b.id}">${esc(b.fullName)}</option>`).join("");
    const rows = fights.items.map((f) => `
        <tr class="clickable" data-action="open-fight" data-id="${f.id}">
            <td>${esc(nameOf(f.boxerAId))} <span class="vs">VS</span> ${esc(nameOf(f.boxerBId))}</td>
            <td><span class="badge ${esc(f.status)}">${esc(statusLabel[f.status] ?? f.status)}</span></td>
            <td>${esc(formatDate(f.fightDate))}</td>
            <td>${f.totalScoreA}:${f.totalScoreB}</td>
        </tr>`).join("");

    return `
        <div class="grid two">
            <section class="card">
                <h2>Карта боёв</h2>
                ${fights.items.length === 0
        ? `<div class="empty">Боёв нет. Нужны два боксёра и дата в будущем.</div>`
        : `<table>
                        <thead><tr><th>Бой</th><th>Статус</th><th>Дата</th><th>Счёт</th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>`}
            </section>
            ${user.canManage ? `
            <section class="card">
                <h2>Назначить бой</h2>
                <label for="boxerAId">Боксёр A</label>
                <select id="boxerAId">${options}</select>
                <label for="boxerBId">Боксёр B</label>
                <select id="boxerBId">${options}</select>
                ${field("rounds", "Раунды", "number", 'min="1" max="12" value="12"')}
                ${field("fightDate", "Дата боя", "datetime-local", `value="${defaultFightDate()}"`)}
                <p class="muted">Бой сразу планируется — иначе симуляцию не запустить.</p>
                <div class="actions" style="margin-top:16px">
                    <button class="btn gold" data-action="create-fight">Создать</button>
                </div>
            </section>` : ""}
        </div>`;
}

async function fightDetailsView(id) {
    const user = currentUser();
    const [fight, boxers] = await Promise.all([
        api(`/api/fights/${id}`),
        api("/api/boxers?page=1&pageSize=100")
    ]);
    const nameOf = (boxerId) => boxers.items.find((b) => b.id === boxerId)?.fullName ?? "Боксёр";
    const winner = fight.winnerId ? nameOf(fight.winnerId) : "Ничья";
    const rounds = [...(fight.rounds ?? [])].sort((a, b) => a.number - b.number);
    const roundRows = rounds.map((r) => `
        <tr>
            <td>R${r.number}</td>
            <td>${r.scoreA}</td>
            <td>${r.scoreB}</td>
        </tr>`).join("");

    const canRun = user.canManage && fight.status === "Scheduled";
    const canCancel = user.canManage && fight.status === "Scheduled";
    const canDelete = user.canDelete && (fight.status === "Created" || fight.status === "Scheduled" || fight.status === "Cancelled");

    return `
        <p><a href="#/fights">← ко всем боям</a></p>
        <section class="card">
            <div class="fight-hero">
                <div>
                    <div class="fighter-name">${esc(nameOf(fight.boxerAId))}</div>
                    <div class="score">${fight.totalScoreA}</div>
                </div>
                <div>
                    <div class="vs">VS</div>
                    <div class="badge ${esc(fight.status)}">${esc(statusLabel[fight.status] ?? fight.status)}</div>
                </div>
                <div>
                    <div class="fighter-name">${esc(nameOf(fight.boxerBId))}</div>
                    <div class="score">${fight.totalScoreB}</div>
                </div>
            </div>
            <p class="muted">
                Раунды: ${fight.actualRounds}/${fight.plannedRounds}
                · Дата: ${esc(formatDate(fight.fightDate))}
                ${fight.endType ? `· Итог: ${esc(fight.endType)} · ${esc(winner)}` : ""}
            </p>
            <div class="actions">
                ${canRun ? `<button class="btn gold" data-action="execute-fight" data-id="${fight.id}">Симулировать бой</button>` : ""}
                ${canCancel ? `<button class="btn" data-action="cancel-fight" data-id="${fight.id}">Отменить</button>` : ""}
                ${canDelete ? `<button class="btn danger" data-action="delete-fight" data-id="${fight.id}">Удалить</button>` : ""}
            </div>
        </section>
        <section class="card" style="margin-top:20px">
            <h2>Раунды</h2>
            ${rounds.length === 0
        ? `<div class="empty">Раундов ещё нет.</div>`
        : `<table>
                    <thead><tr><th>Раунд</th><th>A</th><th>B</th></tr></thead>
                    <tbody>${roundRows}</tbody>
                </table>`}
        </section>`;
}

async function onLogin() {
    const body = {
        email: document.getElementById("email").value,
        password: document.getElementById("password").value
    };
    const auth = await api("/api/auth/login", { method: "POST", body: JSON.stringify(body) });
    setAuth(auth);
    go("/fights");
}

async function onRegister() {
    const body = {
        userName: document.getElementById("userName").value,
        email: document.getElementById("email").value,
        password: document.getElementById("password").value
    };
    const auth = await api("/api/auth/register", { method: "POST", body: JSON.stringify(body) });
    setAuth(auth);
    go("/fights");
}

async function onLogout() {
    const auth = getAuth();
    try {
        if (auth?.refreshToken) {
            await api("/api/auth/logout", {
                method: "POST",
                body: JSON.stringify({ refreshToken: auth.refreshToken })
            });
        }
    } finally {
        setAuth(null);
        go("/login");
    }
}

root.addEventListener("click", async (event) => {
    const target = event.target.closest("[data-action]");
    if (!target) {
        return;
    }

    const action = target.dataset.action;
    const showError = (error) => {
        const box = document.getElementById("auth-error");
        const html = `<div class="error">${esc(error.message)}</div>`;
        if (box) {
            box.innerHTML = html;
        } else {
            target.insertAdjacentHTML("beforebegin", html);
        }
    };

    try {
        target.disabled = true;
        if (action === "login") await onLogin();
        if (action === "register") await onRegister();
        if (action === "logout") await onLogout();
        if (action === "create-boxer") {
            const trainerId = document.getElementById("trainerId").value;
            await api("/api/boxers", {
                method: "POST",
                body: JSON.stringify({
                    firstName: document.getElementById("firstName").value,
                    lastName: document.getElementById("lastName").value,
                    birthDate: new Date(document.getElementById("birthDate").value).toISOString(),
                    weight: Number(document.getElementById("weight").value),
                    trainerId: trainerId || null
                })
            });
            await render();
        }
        if (action === "delete-boxer") {
            await api(`/api/boxers/${target.dataset.id}`, { method: "DELETE" });
            await render();
        }
        if (action === "create-trainer") {
            await api("/api/trainers", {
                method: "POST",
                body: JSON.stringify({
                    firstName: document.getElementById("firstName").value,
                    lastName: document.getElementById("lastName").value,
                    birthDate: new Date(document.getElementById("birthDate").value).toISOString()
                })
            });
            await render();
        }
        if (action === "delete-trainer") {
            await api(`/api/trainers/${target.dataset.id}`, { method: "DELETE" });
            await render();
        }
        if (action === "create-fight") {
            await api("/api/fights", {
                method: "POST",
                body: JSON.stringify({
                    boxerAId: document.getElementById("boxerAId").value,
                    boxerBId: document.getElementById("boxerBId").value,
                    rounds: Number(document.getElementById("rounds").value),
                    fightDate: new Date(document.getElementById("fightDate").value).toISOString()
                })
            });
            await render();
        }
        if (action === "open-fight") {
            go(`/fights/${target.dataset.id}`);
        }
        if (action === "execute-fight") {
            await api(`/api/fights/${target.dataset.id}/execute`, { method: "POST" });
            await render();
        }
        if (action === "cancel-fight") {
            await api(`/api/fights/${target.dataset.id}/cancel`, { method: "POST" });
            await render();
        }
        if (action === "delete-fight") {
            await api(`/api/fights/${target.dataset.id}`, { method: "DELETE" });
            go("/fights");
        }
    } catch (error) {
        showError(error);
    } finally {
        target.disabled = false;
    }
});

window.addEventListener("hashchange", render);
render();
