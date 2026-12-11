// Public Apps Script endpoint. Its response contains only the interest-form total.
const interestCountEndpoint = 'https://script.google.com/macros/s/AKfycbzQfleAPEYq4zFsHmac6LIU6fSdXEVw8UDQbbqZcCSg1vOMUj8B-CCBD0EkSQ6fpzff0A/exec';

const refreshButton = document.querySelector('[data-interest-refresh]');

async function refreshInterestCount() {
  if (refreshButton.disabled) return;
  refreshButton.disabled = true;
  refreshButton.textContent = 'Refreshing…';
  const labels = document.querySelectorAll('[data-interest-label]');
  const dates = document.querySelectorAll('[data-interest-as-of]');
  const meter = document.querySelector('[data-interest-meter]');
  try {
    const url = new URL(interestCountEndpoint);
    url.searchParams.set('refresh', Date.now());
    const response = await fetch(url, {
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('The response count is unavailable.');

    const { count } = await response.json();
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid response count.');

    for (const element of document.querySelectorAll('[data-interest-count]')) {
      element.textContent = count;
    }
    for (const label of labels) label.textContent = 'interest forms · Google Sheets';
    for (const date of dates) date.textContent = '';

    if (meter) {
      meter.setAttribute('aria-label', count + ' sign-ups. Last year: 40. Target: 50 to 60 by late January.');
      meter.querySelector('.fill').style.width = Math.min(count / 60 * 100, 100) + '%';
      meter.querySelector('[data-interest-meter-label]').textContent = count + ' sign-ups';
    }
  } catch {
    for (const label of labels) label.textContent = 'interest forms · last available count';
    for (const date of dates) date.textContent = '(last available count)';
    if (meter) meter.querySelector('[data-interest-meter-label]').textContent =
      document.querySelector('[data-interest-count]').textContent + ' last available';
  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = 'Refresh';
  }
}

if (interestCountEndpoint && refreshButton) {
  refreshButton.hidden = false;
  refreshButton.addEventListener('click', refreshInterestCount);
  async function pollInterestCount() {
    await refreshInterestCount();
    setTimeout(pollInterestCount, 60000);
  }

  pollInterestCount();
}
