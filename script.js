// FakeNewsFinder main script

// Translation dictionary for UI text in English and Hindi
const TEXTS = {
  en: {
    title: 'FakeNewsFinder',
    tagline: 'Check if a news claim is real or fake',
    placeholder: 'Paste news headline or article snippet here...',
    apiKeyPlaceholder: 'Enter Google FactCheck API key (optional)',
    apiKeyInfo: 'API key helps retrieve more accurate results',
    checkButton: 'Check Validity',
    verdictReal: 'REAL',
    verdictFake: 'FAKE',
    verdictUncertain: 'UNCERTAIN',
    verdictLabel: 'Verdict',
    summaryLabel: 'Summary',
    sourcesLabel: 'Sources',
    noResults: 'No fact checks found for the provided news.',
    footer: 'Powered by Google Fact Check Tools API'
  },
  hi: {
    title: 'फेक न्यूज़ फ़ाइंडर',
    tagline: 'समाचार के दावे की सत्यता जांचें',
    placeholder: 'यहाँ समाचार शीर्षक या लेख अंश चिपकाएँ...',
    apiKeyPlaceholder: 'Google FactCheck API कुंजी दर्ज करें (वैकल्पिक)',
    apiKeyInfo: 'API कुंजी अधिक सटीक परिणाम लाने में मदद करती है',
    checkButton: 'वैधता जाँचें',
    verdictReal: 'सत्य',
    verdictFake: 'असत्य',
    verdictUncertain: 'अनिश्चित',
    verdictLabel: 'निष्कर्ष',
    summaryLabel: 'सारांश',
    sourcesLabel: 'स्रोत',
    noResults: 'दिए गए समाचार के लिए कोई तथ्य-जाँच नहीं मिली।',
    footer: 'Google Fact Check Tools API द्वारा संचालित'
  }
};

let currentLang = 'en';

// Initialize service worker for PWA support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  });
}

// Set UI language and update visible text elements
function setLanguage(lang) {
  currentLang = lang;
  const texts = TEXTS[lang];
  document.getElementById('app-title').innerText = texts.title;
  document.getElementById('tagline').innerText = texts.tagline;
  document.getElementById('news-input').placeholder = texts.placeholder;
  document.getElementById('api-key').placeholder = texts.apiKeyPlaceholder;
  document.getElementById('apikey-info').innerText = texts.apiKeyInfo;
  document.getElementById('check-btn-label').innerText = texts.checkButton;
  document.getElementById('footer-note').innerText = texts.footer;
  // Update verdict and summary labels if result is visible
  const resultEl = document.getElementById('result');
  if (!resultEl.classList.contains('hidden')) {
    // We'll regenerate result text when verifying
  }
  // Toggle active classes on language buttons
  document.getElementById('lang-en').classList.toggle('active', lang === 'en');
  document.getElementById('lang-hi').classList.toggle('active', lang === 'hi');
}

// Attach language toggle listeners
document.getElementById('lang-en').addEventListener('click', () => setLanguage('en'));
document.getElementById('lang-hi').addEventListener('click', () => setLanguage('hi'));

// Utility: Determine verdict classification from textual rating string
function deriveVerdict(textualRating) {
  if (!textualRating) return 'uncertain';
  const rating = textualRating.toLowerCase();
  const fakeKeywords = ['false', 'pants on fire', 'misleading', 'fake', 'incorrect'];
  const realKeywords = ['true', 'correct', 'accurate', 'verified'];
  for (const kw of fakeKeywords) {
    if (rating.includes(kw)) return 'fake';
  }
  for (const kw of realKeywords) {
    if (rating.includes(kw)) return 'real';
  }
  return 'uncertain';
}

// Populate result section with the claim data
function displayResult(claim) {
  const texts = TEXTS[currentLang];
  const verdictEl = document.getElementById('verdict');
  const summaryEl = document.getElementById('summary');
  const sourcesEl = document.getElementById('sources');
  // Reset classes and contents
  verdictEl.className = 'verdict';
  summaryEl.innerHTML = '';
  sourcesEl.innerHTML = '';
  if (!claim) {
    verdictEl.innerText = texts.noResults;
    verdictEl.classList.add('uncertain');
    document.getElementById('result').classList.remove('hidden');
    return;
  }
  // Determine verdict from claimReview textualRating
  const review = claim.claimReview && claim.claimReview[0];
  let textualRating = review && review.textualRating;
  let verdict = deriveVerdict(textualRating);
  // Set verdict text and class
  let verdictLabel;
  if (verdict === 'real') verdictLabel = texts.verdictReal;
  else if (verdict === 'fake') verdictLabel = texts.verdictFake;
  else verdictLabel = texts.verdictUncertain;
  verdictEl.innerText = `${texts.verdictLabel}: ${verdictLabel}`;
  verdictEl.classList.add(verdict);
  // Prepare summary
  const claimText = claim.text || '';
  const claimant = claim.claimant || '';
  const claimDate = claim.claimDate || '';
  const publisherName = review && review.publisher && review.publisher.name;
  const ratingLabel = textualRating || '';
  // Build summary lines
  let summaryLines = [];
  if (claimText) summaryLines.push(`<strong>${texts.summaryLabel}:</strong> ${claimText}`);
  if (claimant) summaryLines.push(`<strong>Claimant:</strong> ${claimant} ${claimDate ? '(' + claimDate + ')' : ''}`);
  if (ratingLabel) summaryLines.push(`<strong>Rating:</strong> ${ratingLabel}${publisherName ? ' – ' + publisherName : ''}`);
  summaryEl.innerHTML = summaryLines.join('<br>');
  // Populate sources
  if (review && review.url) {
    const url = review.url;
    sourcesEl.innerHTML = `<strong>${texts.sourcesLabel}:</strong><br><a href="${url}" target="_blank">${url}</a>`;
  }
  document.getElementById('result').classList.remove('hidden');
}

// Function to fetch fact check data for a given news claim
async function checkNews() {
  const query = document.getElementById('news-input').value.trim();
  if (!query) {
    alert('Please enter some text.');
    return;
  }
  const apiKey = document.getElementById('api-key').value.trim();
  const encodedQuery = encodeURIComponent(query);
  let url = `https://factchecktools.googleapis.com/v1alpha1/claims:search?query=${encodedQuery}&languageCode=en-US&pageSize=1`;
  if (apiKey) {
    url += `&key=${apiKey}`;
  }
  // Use CORS proxy to bypass same-origin restrictions when served locally
  const requestUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
  try {
    const res = await fetch(requestUrl);
    if (!res.ok) throw new Error('Network response was not ok');
    const data = await res.json();
    // data.claims is an array of claim objects
    if (data && data.claims && data.claims.length > 0) {
      displayResult(data.claims[0]);
    } else {
      displayResult(null);
    }
  } catch (err) {
    console.error(err);
    alert('Error fetching results. Please check your API key and network connection.');
  }
}

// Attach click listener to check button
document.getElementById('check-btn').addEventListener('click', checkNews);

// Initialize default language
setLanguage(currentLang);