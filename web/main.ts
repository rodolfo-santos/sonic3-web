const status = document.querySelector<HTMLElement>('[data-testid="platform-status"]');
if (status !== null) status.textContent = 'Local platform ready.';
