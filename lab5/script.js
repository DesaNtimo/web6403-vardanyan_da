const API_URL = 'http://127.0.0.1:8000';
const REFRESH_INTERVAL_MS = 15_000;
const REQUEST_TIMEOUT_MS = 5_000;

class AuthFormData {
    constructor(login, password, isAgreed) {
        this.login = login;
        this.password = password;
        this.isAgreed = isAgreed;
    }
}

function showStatus(element, message, state = '') {
    element.textContent = message;
    element.dataset.state = state;
}

function initAuthForm() {
    const form = document.getElementById('authForm');
    if (!form) {
        return;
    }

    const { login, password, agreement } = form.elements;
    const fields = [login, password, agreement];
    const button = form.querySelector('button[type="submit"]');
    const status = document.getElementById('formStatus');

    function validateField(field) {
        let message = '';

        if (field === login && login.value.trim().length < 3) {
            message = 'В логине должно быть минимум 3 символа.';
        } else if (field === password && password.value.trim().length < 6) {
            message = 'В пароле должно быть минимум 6 символов без учёта пробелов по краям.';
        } else if (field === agreement && !agreement.checked) {
            message = 'Поставь галочку, чтобы отправить форму.';
        }

        document.getElementById(field.id + '-error').textContent = message;
        field.setAttribute('aria-invalid', String(Boolean(message)));
        return message === '';
    }

    for (const field of [login, password]) {
        field.addEventListener('input', () => validateField(field));
    }

    agreement.addEventListener('change', () => validateField(agreement));

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (button.disabled) {
            return;
        }

        showStatus(status, '');
        const invalidFields = fields.filter((field) => !validateField(field));
        if (invalidFields.length > 0) {
            invalidFields[0].focus();
            return;
        }

        const formData = new AuthFormData(login.value.trim(), password.value, agreement.checked);
        button.disabled = true;
        showStatus(status, 'Отправка данных…');

        try {
            const response = await fetch(API_URL + '/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });

            if (!response.ok) {
                showStatus(status, 'Сервер вернул ошибку HTTP ' + response.status + '.', 'error');
                return;
            }

            showStatus(status, 'Сервер принял данные формы.', 'success');
        } catch {
            showStatus(status, 'Не удалось отправить форму. Проверь, запущен ли сервер.', 'error');
        } finally {
            button.disabled = false;
        }
    });
}

function initGamesTable() {
    const tableBody = document.getElementById('gamesBody');
    if (!tableBody) {
        return;
    }

    const status = document.getElementById('gamesStatus');
    const template = document.getElementById('gameRowTemplate');

    function createGameRow(game) {
        const row = template.content.firstElementChild.cloneNode(true);

        row.querySelector('[data-title]').textContent = game.title;
        row.querySelector('[data-releases]').textContent = game.releases.join('\n');
        row.querySelector('[data-developer]').textContent = game.developer;
        row.querySelector('[data-summary]').textContent = game.summary;
        row.querySelector('[data-reason]').textContent = game.reason;

        return row;
    }

    async function loadGames() {
        try {
            const response = await fetch(API_URL + '/games', {
                cache: 'no-store',
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });

            if (!response.ok) {
                throw new Error('HTTP ' + response.status);
            }

            const { data: games } = await response.json();
            if (!Array.isArray(games)) {
                throw new Error('В ответе сервера отсутствует массив data.');
            }

            tableBody.replaceChildren(...games.map(createGameRow));
            showStatus(
                status,
                'Обновлено в ' + new Date().toLocaleTimeString('ru-RU') + '. Игр: ' + games.length + '.',
                'success',
            );
        } catch (error) {
            console.error('Ошибка загрузки игр:', error);
            showStatus(status, 'Не удалось загрузить игры. Повторим запрос через 15 секунд.', 'error');
        } finally {
            window.setTimeout(loadGames, REFRESH_INTERVAL_MS);
        }
    }

    loadGames();
}

initAuthForm();
initGamesTable();