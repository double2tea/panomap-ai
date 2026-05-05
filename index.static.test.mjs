import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const readme = readFileSync(new URL('./README.md', import.meta.url), 'utf8');

test('readme uses organized current panorama assets only', () => {
  const rootImages = readdirSync(new URL('./', import.meta.url)).filter((name) => /\.(png|jpe?g|webp)$/i.test(name));
  assert.deepEqual(rootImages, []);
  assert.match(readme, /docs\/assets\/sample-equirectangular-panorama\.png/);
  assert.match(readme, /2:1 等矩形投影全景示例/);
  assert.match(readme, /2:1 equirectangular panorama sample/);
  assert.doesNotMatch(readme, /panoviewer-.*\.png/);
  assert.doesNotMatch(readme, /gpt-image-1\.5|gpt-image-1-mini|gpt-image-1/);
  assert.doesNotMatch(readme, /sk-[A-Za-z0-9_-]+/);
});

test('ai entrypoint is present in the compact toolbar', () => {
  assert.match(html, /id="aiButton"/);
  assert.match(html, /id="aiPanel"/);
  assert.match(html, /AI SETUP/);
  assert.match(html, /aiReady: 'AI READY'/);
});

test('language switcher provides Chinese and English interface copy', () => {
  assert.match(html, /<title>PanoMap AI<\/title>/);
  assert.match(html, /aria-label="PanoMap AI"/);
  assert.doesNotMatch(html, /PanoViewer/);
  assert.match(html, /id="langZhButton"/);
  assert.match(html, /id="langEnButton"/);
  assert.match(html, /const LANGUAGE_STORAGE = 'panomap-ai\.language'/);
  assert.match(html, /const PROJECT_DB_NAME = 'panomap-ai-tour'/);
  assert.doesNotMatch(html, /panoviewer\.language/);
  assert.doesNotMatch(html, /panoviewer-tour/);
  assert.match(html, /const I18N = \{/);
  assert.match(html, /拖入全景图片/);
  assert.match(html, /Drop panorama image/);
  assert.match(html, /校正视图/);
  assert.match(html, /Corrected View/);
  assert.match(html, /创建入口/);
  assert.match(html, /Create Portal/);
  assert.match(html, /function applyLanguage/);
  assert.match(html, /function setRadioLabel\(input, value\)/);
  assert.match(html, /label\.replaceChildren\(input, document\.createTextNode/);
  assert.match(html, /localStorage\.setItem\(LANGUAGE_STORAGE, currentLanguage\)/);
});

test('brand mark uses a custom monochrome PanoMap AI map-viewpoint logo', () => {
  assert.match(html, /class="brand-mark"/);
  assert.match(html, /rel="icon" href="data:image\/svg\+xml/);
  assert.match(html, /viewBox="0 0 32 32"/);
  assert.match(html, /color: #242d38/);
  assert.match(html, /M6\.2 20\.8 16 15\.4l9\.8 5\.4L16 26\.1/);
  assert.match(html, /M10\.4 18\.5 16 11\.2l5\.6 7\.3/);
  assert.match(html, /circle cx="16" cy="15\.5" r="4\.1"/);
  assert.match(html, /circle cx="16" cy="15\.5" r="1\.35" fill="currentColor"/);
  assert.doesNotMatch(html, /circle cx="16" cy="16\.3" r="4\.1" fill="#10a867"/);
});

test('author contact is visible in app metadata and about panel only', () => {
  assert.match(html, /<meta name="author" content="Double">/);
  assert.match(html, /<meta name="contact" content="mailto:double_tea@foxmail\.com">/);
  assert.match(html, /<meta property="og:title" content="PanoMap AI">/);
  assert.match(html, /<meta property="og:url" content="https:\/\/panomap-ai\.pages\.dev\/">/);
  assert.match(html, /id="aboutButton"/);
  assert.match(html, /id="aboutPanel"/);
  assert.match(html, /\.about-button \{\s+position: absolute;\s+right: clamp\(18px, 3vw, 42px\);\s+bottom: 44px;/);
  assert.match(html, /\.about-panel \{\s+position: absolute;\s+right: clamp\(18px, 3vw, 42px\);\s+bottom: 92px;/);
  assert.match(html, /mailto:double_tea@foxmail\.com/);
  assert.match(html, /aboutTitle: '关于 PanoMap AI'/);
  assert.match(html, /aboutTitle: 'About PanoMap AI'/);
  assert.match(html, /function toggleAboutPanel/);
  assert.match(html, /aboutButton\.addEventListener\('click', toggleAboutPanel\)/);
  assert.match(html, /credit: '由 PanoMap AI 创建'/);
  assert.match(html, /credit: 'Created with PanoMap AI'/);
  assert.doesNotMatch(html, /id="brandButton"/);
  const exportTemplate = html.slice(html.indexOf('function tourHtmlDocument'), html.indexOf('function openTourExportPreview'));
  assert.match(exportTemplate, /class="credit">\$\{exportCopy\.credit\}/);
  assert.doesNotMatch(exportTemplate, /double_tea@foxmail\.com|Double/);
});

test('ai panel is anchored by button position instead of fixed right alignment', () => {
  assert.match(html, /--ai-panel-left/);
  assert.match(html, /--ai-panel-bottom/);
  assert.match(html, /function positionAiPanel\(anchor = aiButton\)/);
  assert.match(html, /if \(window\.innerWidth <= 760\) \{/);
  assert.match(html, /aiPanel\.style\.setProperty\('--ai-panel-bottom', '126px'\)/);
  assert.match(html, /aiPanelAnchor = quickAiButton/);
  assert.match(html, /positionAiPanel\(aiPanelAnchor\)/);
  assert.doesNotMatch(html, /\.ai-panel\s*\{[^}]*right:/);
});

test('mobile layout wraps toolbar and keeps floating panels above it', () => {
  const mobileCss = html.slice(html.indexOf('@media (max-width: 760px)'), html.indexOf('</style>'));
  assert.match(mobileCss, /\.viewer,[\s\S]*?inset: 70px 0 126px;/);
  assert.match(mobileCss, /\.view-status \{\s+display: none;/);
  assert.match(mobileCss, /\.toolbar \{[\s\S]*?flex-wrap: wrap;[\s\S]*?min-height: 86px;/);
  assert.match(mobileCss, /\.toolbar\.is-hidden \{\s+transform: translateY\(calc\(100% \+ 22px\)\);/);
  assert.match(mobileCss, /\.tool-button \{\s+width: 31px;\s+height: 32px;/);
  assert.match(mobileCss, /\.tool-button::after \{\s+display: none;/);
  assert.match(mobileCss, /\.ai-panel \{[\s\S]*?bottom: var\(--ai-panel-bottom, 126px\);[\s\S]*?max-height: calc\(100dvh - 166px\);/);
  assert.match(mobileCss, /\.explore-panel \{[\s\S]*?bottom: 126px;[\s\S]*?overflow: auto;/);
  assert.match(mobileCss, /\.tour-map-panel,[\s\S]*?\.portal-preview \{[\s\S]*?bottom: 126px;[\s\S]*?overflow: auto;/);
});

test('ai uses user configured worker endpoint without exposing provider keys', () => {
  assert.match(html, /const AI_WORKER_URL_STORAGE = 'panomap-ai\.ai-worker-url'/);
  assert.match(html, /id="aiWorkerUrlInput"/);
  assert.match(html, /id="aiSaveWorkerUrlButton"/);
  assert.match(html, /function requireAiWorkerUrl\(\)/);
  assert.doesNotMatch(html, /function aiServiceBaseUrl\(\)/);
  assert.match(html, /fetch\(`\$\{requireAiWorkerUrl\(\)\}\$\{path\}`/);
  assert.match(html, /async function callBuiltInImageGeneration/);
  assert.match(html, /async function callBuiltInImageEdit/);
  assert.match(html, /\/v1\/pano\/generate/);
  assert.match(html, /\/v1\/view\/edit/);
  assert.doesNotMatch(html, /WORKER_AI_SERVICE_BASE_URL/);
  assert.doesNotMatch(html, /panoviewer-ai-worker\.double-teatu\.workers\.dev/);
  assert.doesNotMatch(html, /AI_WORKER_BASE_URL/);
  assert.doesNotMatch(html, /IMAGE_API_KEY/);
  assert.doesNotMatch(html, /TWELVE_API_KEY_STORAGE/);
  assert.doesNotMatch(html, /id="aiApiKey"/);
  assert.doesNotMatch(html, /12API Key/);
  assert.doesNotMatch(html, /authorization: `Bearer/);
  assert.doesNotMatch(html, /\/v1\/explore\/jobs/);
});

test('ai worker integration functions support immersive generation flow', () => {
  assert.match(html, /async function optimizeAiIntent/);
  assert.match(html, /async function generateAiPanorama/);
  assert.match(html, /async function editCurrentView/);
  assert.match(html, /async function patchPanoramaWithViewEdit/);
  assert.match(html, /async function generateExploreNarrative/);
  assert.match(html, /function renderExploreSuggestions/);
});

test('ai edit modes are disabled until an image is loaded', () => {
  assert.match(html, /function syncAiAvailability/);
  assert.match(html, /const needsSource = \['redraw', 'clarify', 'patch', 'explore'\]\.includes\(mode\)/);
  assert.match(html, /button\.disabled = needsSource && !sourceFile/);
  assert.match(html, /button\.title = button\.disabled \? \(currentLanguage === 'en' \? 'Upload or generate a panorama first' : '请先上传或生成全景'\) : ''/);
});

test('screenshot blob generation is reusable outside direct download', () => {
  assert.match(html, /async function currentViewPngBlob/);
  assert.match(html, /async function currentRawPngBlob/);
});

test('explore mode provides async nodes with local persistence and export', () => {
  assert.match(html, /id="exploreButton"/);
  assert.match(html, /id="explorePanel"/);
  assert.match(html, /id="explorePrompt"/);
  assert.match(html, /id="exploreAnalyzeButton"/);
  assert.match(html, /id="exploreRunButton"/);
  assert.match(html, /id="exploreStatus"/);
  assert.match(html, /function enterExploreMode/);
  assert.match(html, /function exitExploreMode/);
  assert.match(html, /id="portalLayer"/);
  assert.match(html, /id="tourMapPanel"/);
  assert.match(html, /function openProjectDb/);
  assert.match(html, /async function saveNode/);
  assert.match(html, /async function createExploreNode/);
  assert.match(html, /function exportTourHtml/);
});

test('empty state exposes direct upload and ai generation choices', () => {
  assert.match(html, /上传全景/);
  assert.match(html, /id="quickAiButton"/);
  assert.match(html, /AI 生成全景/);
  assert.match(html, /quick-ai-button/);
});

test('empty state exposes recent root panoramas to restore previous tour maps', () => {
  assert.match(html, /id="projectLibrary"/);
  assert.match(html, /继续导览项目/);
  assert.match(html, /function renderProjectLibrary/);
  assert.match(html, /function projectRootNodes/);
  assert.match(html, /function loadProjectTour/);
  assert.match(html, /parentNodeId === ''/);
  assert.match(html, /await loadDataUrlAsPanorama\(root\.imageDataUrl, root\.camera, \{ skipRootCache: true \}\)/);
});

test('ai modes have contextual prompts and exploration framing', () => {
  assert.match(html, /aiModeCopy/);
  assert.match(html, /描述你想生成的 360° 场景/);
  assert.match(html, /视角成片/);
  assert.match(html, /视角增强/);
  assert.match(html, /区域回写/);
  assert.match(html, /id="exploreFrame"/);
  assert.match(html, /id="guideCard"/);
  assert.match(html, /is-exploring/);
});

test('clarify mode treats prompt as optional mode guidance', () => {
  assert.match(html, /function aiPromptText\(options = \{\}\)/);
  assert.match(html, /if \(!text && options\.required !== false\) throw new Error\(text\('toasts\.promptRequired'\)\)/);
  assert.match(html, /const userPrompt = aiPromptText\(\{ required: mode !== 'clarify' \}\)/);
  assert.match(html, /mode === 'clarify'\s*\?\s*clarifyPrompt\(userPrompt\)/);
});

test('patch mode edits the current region before writing it back to the panorama', () => {
  assert.match(html, /区域回写/);
  assert.match(html, /const editedDataUrl = await editCurrentView\('redraw'/);
  assert.doesNotMatch(html, /const editedDataUrl = await editCurrentView\('clarify'\)/);
});

test('prompt preset chips are hidden for modes where presets would imply extra prompt work', () => {
  assert.match(html, /id="aiPresets"/);
  assert.match(html, /function syncAiPresetVisibility\(\)/);
  assert.match(html, /aiPresets\.hidden = \['clarify', 'patch'\]\.includes\(aiMode\)/);
});

test('ai mode changes do not reuse stale prompt text from another task', () => {
  assert.match(html, /if \(aiMode !== mode\) aiPrompt\.value = ''/);
  assert.match(html, /syncPresetButtons\(\)/);
});

test('ai visual prompts preserve Chinese language and suppress English text artifacts', () => {
  assert.match(html, /LANGUAGE_PROMPT_GUARD/);
  assert.match(html, /避免英文招牌/);
  assert.match(html, /如必须出现文字，使用中文或模糊不可读文字/);
  assert.match(html, /保留用户原始语言/);
  assert.match(html, /如果用户使用中文，请输出中文提示词/);
  assert.match(html, /title、story、landmark、nextSuggestions 必须使用中文/);
  assert.match(html, /不要生成英文标识、英文海报或英文路牌/);
  assert.match(html, /保持构图不变/);
  assert.doesNotMatch(html, /photorealistic, natural light, high detail/);
  assert.doesNotMatch(html, /You optimize concise visual prompts/);
  assert.doesNotMatch(html, /enter the selected building or area from the current view/);
});

test('explore uses portals and a separate tour map instead of the old spatial trail', () => {
  assert.match(html, /id="portalLayer"/);
  assert.match(html, /id="portalToggleButton"/);
  assert.match(html, /id="tourMapButton"/);
  assert.match(html, /id="tourMapPanel"/);
  assert.match(html, /id="tourExportPreview"/);
  assert.match(html, /function openTourExportPreview/);
  assert.match(html, /function confirmTourExport/);
  assert.match(html, /function renderPortals/);
  assert.match(html, /function positionPortal/);
  assert.match(html, /const prompt = explorePromptText\(\)/);
  assert.doesNotMatch(html, /空间足迹/);
});

test('ai panel configures worker endpoint only and still keeps immersive node metadata', () => {
  assert.match(html, /id="aiSettingsToggle"/);
  assert.match(html, /id="aiWorkerUrlInput"/);
  assert.doesNotMatch(html, /id="aiApiKey"/);
  assert.doesNotMatch(html, /id="aiImageModel"/);
  assert.doesNotMatch(html, /id="aiLlmModel"/);
  assert.match(html, /id="aiSuggestions"/);
  assert.match(html, /title/);
  assert.match(html, /story/);
  assert.match(html, /landmark/);
  assert.match(html, /nextSuggestions/);
  assert.match(html, /optimizedPrompt/);
  assert.match(html, /sourcePrompt/);
  assert.match(html, /delete copy\.apiKey/);
  assert.match(html, /delete copy\.key/);
});

test('llm powers a dedicated exploration guide flow', () => {
  assert.match(html, /async function analyzeExploreView/);
  assert.match(html, /function setGuideCard/);
  assert.match(html, /function showGuideForNode/);
  assert.match(html, /function syncExploreAvailability/);
  assert.match(html, /styleProfile/);
  assert.match(html, /保持原图摄影风格/);
  assert.match(html, /创建空间入口/);
  assert.match(html, /创建入口/);
  assert.match(html, /智能建议/);
  assert.match(html, /360 子场景/);
  assert.match(html, /区域图像/);
  assert.match(html, /创作工具/);
  assert.match(html, /做图、修图和生成素材/);
  assert.match(html, /360 子场景会生成可进入的新全景；区域图像只生成当前区域图片/);
  assert.doesNotMatch(html, /AI 工具/);
  assert.doesNotMatch(html, /探索模式/);
  assert.doesNotMatch(html, /开始探索/);
  assert.doesNotMatch(html, /生成全景图/);
  assert.doesNotMatch(html, /生成视角图/);
});

test('pending portals show elapsed progress and fresh completions are highlighted', () => {
  assert.match(html, /function formatElapsed/);
  assert.match(html, /\$\{text\('nodePending'\)\} \$\{formatElapsed\(node\.createdAt\)\}/);
  assert.match(html, /completedAt: new Date\(\)\.toISOString\(\)/);
  assert.match(html, /button\.classList\.toggle\('is-fresh'/);
  assert.match(html, /\.portal-card\.is-fresh/);
});

test('explore nodes are project-scoped and can be panorama or still image portals', () => {
  assert.match(html, /async function projectIdForFile/);
  assert.match(html, /let currentProjectId = ''/);
  assert.match(html, /projectId: currentProjectId/);
  assert.match(html, /kind: exploreKind/);
  assert.match(html, /function currentProjectNodes/);
  assert.match(html, /id="exploreKindPanorama"/);
  assert.match(html, /id="exploreKindImage"/);
  assert.match(html, /id="exploreAspect16x9"/);
  assert.match(html, /id="exploreAspect4x3"/);
  assert.match(html, /id="exploreAspect3x2"/);
  assert.match(html, /function selectedExploreImageSize/);
  assert.match(html, /imageSize: selectedExploreImageSize\(\)/);
  assert.match(html, /callBuiltInImageEdit\(sourceBlob, pendingNode\.optimizedPrompt, pendingNode\.imageSize\)/);
  assert.match(html, /function openPortalImagePreview/);
  assert.match(html, /function retryPortalNode/);
  assert.match(html, /function cancelPortalNode/);
});

test('prompt preset chips insert text without becoming persistent selected state', () => {
  assert.match(html, /function insertPromptPreset/);
  assert.match(html, /function syncPresetButtons/);
  assert.doesNotMatch(html, /\.ai-preset\.is-active/);
  assert.doesNotMatch(html, /classList\.toggle\('is-active', promptTextHasPreset/);
  assert.doesNotMatch(html, /removePromptPreset\(text\)/);
});

test('tour navigation supports portals, direct map jumps, and returning to previous scenes', () => {
  assert.match(html, /let navigationStack = \[\]/);
  assert.match(html, /id="backSceneButton"/);
  assert.match(html, /function enterPortalNode/);
  assert.match(html, /event\.stopPropagation\(\)/);
  assert.match(html, /showToast\(text\('toasts\.enteringScene'\)\)/);
  assert.match(html, /function loadTourNode/);
  assert.match(html, /function returnToPreviousScene/);
  assert.match(html, /function renderTourMap/);
  assert.match(html, /function clearLocalTourData/);
});

test('explore status pill and tour map do not overlap the active explore panel', () => {
  assert.match(html, /function syncExplorePill/);
  assert.match(html, /tourMapPanel\.classList\.contains\('is-visible'\)/);
  assert.match(html, /explorePanel\.classList\.contains\('is-collapsed'\)/);
  assert.match(html, /collapseExplorePanel\(\)/);
  assert.doesNotMatch(html, /当前视角中心/);
});

test('start explore gives immediate feedback before async work', () => {
  const createStart = html.indexOf('async function createExploreNode()');
  const cacheStart = html.indexOf('if (!currentProjectId) await cacheRootNode(sourceFile)', createStart);
  const feedbackStart = html.indexOf("setExploreStatus(text('createPortal') + '...')", createStart);
  const firstPortalStart = html.indexOf('await upsertTourNode(pendingNode)', createStart);
  const restoreButtonStart = html.indexOf("exploreRunButton.textContent = text('createPortal')", firstPortalStart);
  const screenshotStart = html.indexOf('await blobToDataUrl(await currentViewPngBlob())', createStart);
  const narrativeStart = html.indexOf('await generateExploreNarrative', createStart);
  assert.ok(createStart > 0);
  assert.ok(feedbackStart > createStart);
  assert.ok(feedbackStart < cacheStart);
  assert.ok(firstPortalStart > createStart);
  assert.ok(firstPortalStart < screenshotStart);
  assert.ok(firstPortalStart < narrativeStart);
  assert.ok(restoreButtonStart > firstPortalStart);
  assert.ok(restoreButtonStart < screenshotStart);
  assert.match(html, /exploreRunButton\.textContent = text\('creating'\)/);
  assert.match(html, /showToast\(text\('toasts\.creatingPortal'\)\)/);
});

test('explore creation allows parallel tasks except duplicate current view', () => {
  assert.match(html, /function pendingExploreNodeForCamera/);
  assert.match(html, /isSamePortalCamera/);
  assert.doesNotMatch(html, /exploreRunButton\.disabled = !enabled \|\| Boolean\(activeExploreNodeId\)/);
  assert.doesNotMatch(html, /if \(activeExploreNodeId\) \{\s*setExploreStatus\(text\('sameViewPending'\)\)/);
  assert.match(html, /exploreRunButton\.disabled = false;\s+exploreRunButton\.textContent = text\('createPortal'\);\s+syncExploreAvailability\(\);\s+void runExploreGeneration\(enrichedNode\);/);
});

test('closing explore clears floating hints and async completion does not reopen guide card', () => {
  const exitStart = html.indexOf('function exitExploreMode()');
  const exitEnd = html.indexOf('function toggleExploreMode()', exitStart);
  const exitBody = html.slice(exitStart, exitEnd);
  assert.match(exitBody, /hideGuideCard\(\)/);
  assert.match(exitBody, /setExploreStatus\(text\('statusReady'\)\)/);
  assert.match(html, /if \(exploreMode\) setGuideCard\(latestExploreNarrative\.title, latestExploreNarrative\.story\)/);
  assert.match(html, /if \(exploreMode\) showToast\(text\('toasts\.suggestionReady'\)\)/);
  assert.match(html, /if \(exploreMode\) setGuideCard\(narrative\.title, narrative\.story\)/);
  assert.match(html, /if \(exploreMode\) showGuideForNode\(\{ \.\.\.pendingNode, status: 'ready', imageDataUrl \}\)/);
});

test('reopening explore during active generation preserves running status', () => {
  const enterStart = html.indexOf('function enterExploreMode()');
  const enterEnd = html.indexOf('function exitExploreMode()', enterStart);
  const enterBody = html.slice(enterStart, enterEnd);
  assert.match(enterBody, /setExploreStatus\(hasPendingExploreNodes\(\) \? text\('generating'\) : text\('statusReady'\)\)/);
  assert.match(enterBody, /syncExploreAvailability\(\)/);
});

test('sound experiment is fully removed from the single page app', () => {
  assert.doesNotMatch(html, /id="audioButton"/);
  assert.doesNotMatch(html, /id="audioPanel"/);
  assert.doesNotMatch(html, /speechSynthesis/);
  assert.doesNotMatch(html, /SpeechSynthesisUtterance/);
  assert.doesNotMatch(html, /AudioContext|webkitAudioContext/);
  assert.doesNotMatch(html, /createAmbientSound/);
  assert.doesNotMatch(html, /本机旁白|氛围声|播放旁白|开启氛围/);
});
