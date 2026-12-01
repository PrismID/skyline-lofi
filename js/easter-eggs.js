(() => {
    'use strict';

    // The messenger is intentionally rare: at most one visit per browser session.
    const SESSION_KEY = 'skyline_bird_messenger_seen';
    const MESSAGES = [
        'A little bird told me Skyline has reached 100 commits. Keep building.',
        'The best discoveries are the ones you stumble across.',
        'Take a breath. The music can wait. The moment cannot.',
        'Psst... there are more secrets hiding around Skyline.',
        'You found me. That makes today a little less ordinary.',
        'Every great retreat starts with one small idea.'
    ];

    function showBirdMessenger() {
        if (sessionStorage.getItem(SESSION_KEY)) return;
        if (Math.random() >= 0.05) return;

        sessionStorage.setItem(SESSION_KEY, 'true');

        const bird = document.createElement('button');
        bird.type = 'button';
        bird.className = 'skyline-bird-messenger';
        bird.setAttribute('aria-label', 'Open a message from the Skyline bird');
        bird.title = 'A visitor has arrived';
        bird.textContent = '🐦';

        const dialog = document.createElement('dialog');
        dialog.className = 'skyline-bird-dialog';
        dialog.setAttribute('aria-labelledby', 'skylineBirdTitle');

        const card = document.createElement('div');
        card.className = 'skyline-bird-card';

        const title = document.createElement('h2');
        title.id = 'skylineBirdTitle';
        title.textContent = 'A message from a visitor';

        const message = document.createElement('p');
        message.textContent = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'skyline-bird-close';
        close.textContent = 'Back to the retreat';
        close.addEventListener('click', () => dialog.close());

        card.append(title, message, close);
        dialog.appendChild(card);
        document.body.append(bird, dialog);

        bird.addEventListener('click', () => {
            bird.remove();
            if (typeof dialog.showModal === 'function') dialog.showModal();
            else dialog.setAttribute('open', '');
        });

        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) dialog.close();
        });
        dialog.addEventListener('close', () => dialog.remove());

        window.setTimeout(() => {
            if (bird.isConnected) bird.classList.add('is-visible');
        }, 9000);
    }

    window.addEventListener('DOMContentLoaded', showBirdMessenger, { once: true });
})();
