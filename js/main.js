import Renderer from './core/renderer.js';
import ModelManager from './core/modelManager.js';
import AsterismData from './core/asterismData.js';
import InteractionController from './core/interaction.js';
import config from './config/config.js';
import { formatRA, formatDec } from './core/coordinates.js';

class AncientAstronomyApp {
    constructor() {
        this.canvas = null;
        this.renderer = null;
        this.modelManager = null;
        this.asterismData = null;
        this.interaction = null;

        this.starBuffer = null;
        this.lineBuffers = [];
        this.eclipticBuffer = null;
        this.equatorBuffer = null;
        this.galacticBuffer = null;
        this.equatorDegreeMarksBuffer = null;
        this.eclipticMarkerLabels = [];
        this.poleLabels = [];

        this.showEcliptic = true;
        this.showEquator = true;
        this.showGalactic = false;
        this.showDegreeMarks = true;
        this.showConstellationLines = true;
        this.showMansionLabels = true;
        this.showStars = true;
        this.showInstrument = true;

        this.currentInstrument = 'armillary';
        this.autoRotate = false;
        this.autoRotateSpeed = 0.002;

        this.labelElements = [];
        this.hoverTooltip = null;
        this.starPopup = null;

        this.animationTime = 0;
        this.lastTime = 0;

        this.init();
    }

    async init() {
        this.canvas = document.getElementById('starMapCanvas');
        if (!this.canvas) {
            console.error('Canvas element not found');
            return;
        }

        try {
            this.renderer = new Renderer(this.canvas);
        } catch (e) {
            console.error('Failed to initialize WebGL:', e);
            this._showError('WebGL 2.0 不受支持，请使用现代浏览器。');
            return;
        }

        this.modelManager = new ModelManager(this.renderer);
        this.interaction = new InteractionController(this.canvas, this.renderer);

        this._createUIElements();
        this._bindUIEvents();

        try {
            this.asterismData = new AsterismData();
            await this.asterismData.loadData(
                'data/stars.json',
                'data/chinese-asterisms.json'
            );
            this.interaction.setAsterismData(this.asterismData);
            this._buildStarBuffers();
            this._buildReferenceLineBuffers();
            this._buildConstellationLineBuffers();
            this._createLabelElements();
        } catch (e) {
            console.error('Failed to load data:', e);
            this._showError('数据加载失败，请检查网络连接。');
            return;
        }

        this._buildInstrumentModel();

        this._setupInteractionCallbacks();

        this._updateStatusBar();
        setInterval(() => this._updateStatusBar(), 1000);

        this.animate();
    }

    _createUIElements() {
        const app = document.getElementById('app');

        this.hoverTooltip = document.createElement('div');
        this.hoverTooltip.id = 'hoverTooltip';
        this.hoverTooltip.className = 'tooltip hidden';
        app.appendChild(this.hoverTooltip);

        this.starPopup = document.createElement('div');
        this.starPopup.id = 'starPopup';
        this.starPopup.className = 'star-popup hidden';
        this.starPopup.innerHTML = `
            <div class="popup-header">
                <h3 id="popupStarName">星宿名称</h3>
                <button class="popup-close">&times;</button>
            </div>
            <div class="popup-content">
                <div class="popup-row">
                    <span class="popup-label">星官:</span>
                    <span id="popupAsterism">-</span>
                </div>
                <div class="popup-row">
                    <span class="popup-label">角色:</span>
                    <span id="popupRole">-</span>
                </div>
                <div class="popup-row">
                    <span class="popup-label">赤经:</span>
                    <span id="popupRA">-</span>
                </div>
                <div class="popup-row">
                    <span class="popup-label">赤纬:</span>
                    <span id="popupDec">-</span>
                </div>
                <div class="popup-row">
                    <span class="popup-label">视星等:</span>
                    <span id="popupMag">-</span>
                </div>
                <div class="popup-row">
                    <span class="popup-label">光谱型:</span>
                    <span id="popupSpectral">-</span>
                </div>
                <div class="popup-row">
                    <span class="popup-label">距离:</span>
                    <span id="popupDistance">-</span>
                </div>
                <div class="popup-row">
                    <span class="popup-label">拜耳命名:</span>
                    <span id="popupBayer">-</span>
                </div>
                <div class="popup-description" id="popupDescription"></div>
            </div>
        `;
        app.appendChild(this.starPopup);

        const labelContainer = document.createElement('div');
        labelContainer.id = 'labelContainer';
        labelContainer.className = 'label-container';
        app.appendChild(labelContainer);
        this.labelContainer = labelContainer;
    }

    _bindUIEvents() {
        const resetBtn = document.getElementById('resetView');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                this.interaction.resetView();
            });
        }

        const autoRotateBtn = document.getElementById('autoRotate');
        if (autoRotateBtn) {
            autoRotateBtn.addEventListener('click', () => {
                this.autoRotate = !this.autoRotate;
                autoRotateBtn.classList.toggle('active', this.autoRotate);
            });
        }

        const btnArmillary = document.getElementById('btnArmillary');
        const btnSimplified = document.getElementById('btnSimplified');
        if (btnArmillary && btnSimplified) {
            btnArmillary.addEventListener('click', () => {
                this.currentInstrument = 'armillary';
                btnArmillary.classList.add('active');
                btnSimplified.classList.remove('active');
            });
            btnSimplified.addEventListener('click', () => {
                this.currentInstrument = 'simplified';
                btnSimplified.classList.add('active');
                btnArmillary.classList.remove('active');
            });
        }

        const toggleStarsBtn = document.getElementById('toggleStars');
        if (toggleStarsBtn) {
            toggleStarsBtn.addEventListener('click', () => {
                this.showStars = !this.showStars;
                toggleStarsBtn.classList.toggle('active', this.showStars);
            });
        }

        const toggleLinesBtn = document.getElementById('toggleConstellationLines');
        if (toggleLinesBtn) {
            toggleLinesBtn.addEventListener('click', () => {
                this.showConstellationLines = !this.showConstellationLines;
                toggleLinesBtn.classList.toggle('active', this.showConstellationLines);
            });
        }

        const toggleEquatorBtn = document.getElementById('toggleEquator');
        if (toggleEquatorBtn) {
            toggleEquatorBtn.addEventListener('click', () => {
                this.showEquator = !this.showEquator;
                toggleEquatorBtn.classList.toggle('active', this.showEquator);
            });
        }

        const toggleEclipticBtn = document.getElementById('toggleEcliptic');
        if (toggleEclipticBtn) {
            toggleEclipticBtn.addEventListener('click', () => {
                this.showEcliptic = !this.showEcliptic;
                toggleEclipticBtn.classList.toggle('active', this.showEcliptic);
            });
        }

        const toggleGalacticBtn = document.getElementById('toggleGalactic');
        if (toggleGalacticBtn) {
            toggleGalacticBtn.addEventListener('click', () => {
                this.showGalactic = !this.showGalactic;
                toggleGalacticBtn.classList.toggle('active', this.showGalactic);
            });
        }

        const toggleDegreeMarksBtn = document.getElementById('toggleDegreeMarks');
        if (toggleDegreeMarksBtn) {
            toggleDegreeMarksBtn.addEventListener('click', () => {
                this.showDegreeMarks = !this.showDegreeMarks;
                toggleDegreeMarksBtn.classList.toggle('active', this.showDegreeMarks);
            });
        }

        const toggleLabelsBtn = document.getElementById('toggleLabels');
        if (toggleLabelsBtn) {
            toggleLabelsBtn.addEventListener('click', () => {
                this.showMansionLabels = !this.showMansionLabels;
                toggleLabelsBtn.classList.toggle('active', this.showMansionLabels);
                this._updateLabelVisibility();
            });
        }

        const fovSlider = document.getElementById('fovSlider');
        const fovValue = document.getElementById('fovValue');
        if (fovSlider && fovValue) {
            fovSlider.addEventListener('input', (e) => {
                const fov = parseFloat(e.target.value);
                fovValue.textContent = fov;
                this.renderer.setFov(fov * Math.PI / 180);
            });
        }

        const closeBtn = this.starPopup.querySelector('.popup-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this._hideStarPopup();
            });
        }

        window.addEventListener('resize', () => {
            if (this.renderer) {
                this.renderer.resize();
            }
        });
    }

    _setupInteractionCallbacks() {
        this.interaction.onStarClick = (star, x, y) => {
            if (star) {
                this._showStarPopup(star, x, y);
            }
        };

        this.interaction.onAsterismClick = (asterism, x, y) => {
            if (asterism) {
                this._showAsterismPopup(asterism, x, y);
            }
        };

        this.interaction.onHover = (star, x, y) => {
            if (star) {
                this._showTooltip(star, x, y);
            } else {
                this._hideTooltip();
            }
        };

        this.interaction.onViewChange = () => {
            this._updateStatusBar();
        };
    }

    _buildStarBuffers() {
        if (!this.asterismData || !this.asterismData.starRenderData) return;

        const data = this.asterismData.starRenderData;
        this.starBuffer = this.renderer.createPointBuffer(
            data.positions,
            data.colors,
            data.sizes
        );
    }

    _buildReferenceLineBuffers() {
        if (!this.asterismData) return;

        if (this.asterismData.eclipticLine) {
            this.eclipticBuffer = this.renderer.createLineBuffer(
                this.asterismData.eclipticLine.positions,
                this.asterismData.eclipticLine.colors
            );
            this.eclipticBuffer.type = 'lineLoop';
        }

        if (this.asterismData.equatorLine) {
            this.equatorBuffer = this.renderer.createLineBuffer(
                this.asterismData.equatorLine.positions,
                this.asterismData.equatorLine.colors
            );
            this.equatorBuffer.type = 'lineLoop';
        }

        if (this.asterismData.galacticLine) {
            this.galacticBuffer = this.renderer.createLineBuffer(
                this.asterismData.galacticLine.positions,
                this.asterismData.galacticLine.colors
            );
            this.galacticBuffer.type = 'lineLoop';
        }

        if (this.asterismData.equatorDegreeMarks) {
            this.equatorDegreeMarksBuffer = this.renderer.createLineBuffer(
                this.asterismData.equatorDegreeMarks.positions,
                this.asterismData.equatorDegreeMarks.colors
            );
        }

        if (this.asterismData.eclipticMarkers) {
            this.eclipticMarkerLabels = this.asterismData.eclipticMarkers;
        }

        if (this.asterismData.celestialPoles) {
            this.poleLabels = [
                this.asterismData.celestialPoles.north,
                this.asterismData.celestialPoles.south
            ];
        }
    }

    _buildConstellationLineBuffers() {
        if (!this.asterismData) return;

        this.lineBuffers = [];

        for (const lineData of this.asterismData.lineRenderData) {
            const buffer = this.renderer.createLineBuffer(
                lineData.positions,
                lineData.colors
            );
            this.lineBuffers.push({
                buffer,
                name: lineData.name,
                asterism: lineData.asterism
            });
        }
    }

    _buildInstrumentModel() {
        this.modelManager.createArmillarySphere();
        this.modelManager.createSimplifiedInstrument();
    }

    _createLabelElements() {
        if (!this.asterismData) return;

        this.labelContainer.innerHTML = '';
        this.labelElements = [];

        for (const mansion of this.asterismData.mansionLabelData) {
            const label = document.createElement('div');
            label.className = 'star-label mansion-label';
            label.textContent = mansion.name;
            label.dataset.id = mansion.id;
            label.dataset.type = 'mansion';
            label.style.color = `rgb(${mansion.color[0] * 255}, ${mansion.color[1] * 255}, ${mansion.color[2] * 255})`;
            label.addEventListener('click', (e) => {
                e.stopPropagation();
                this._showAsterismPopup(mansion, e.clientX, e.clientY);
            });
            label.addEventListener('mouseenter', (e) => {
                this._showTooltip({ name: mansion.name, description: mansion.description }, e.clientX, e.clientY);
            });
            label.addEventListener('mouseleave', () => {
                this._hideTooltip();
            });
            this.labelContainer.appendChild(label);
            this.labelElements.push({ element: label, data: mansion, type: 'mansion' });
        }

        for (const enclosure of this.asterismData.enclosureLabelData) {
            const label = document.createElement('div');
            label.className = 'star-label enclosure-label';
            label.textContent = enclosure.name;
            label.dataset.id = enclosure.id;
            label.dataset.type = 'enclosure';
            label.style.color = `rgb(${enclosure.color[0] * 255}, ${enclosure.color[1] * 255}, ${enclosure.color[2] * 255})`;
            label.addEventListener('click', (e) => {
                e.stopPropagation();
                this._showAsterismPopup(enclosure, e.clientX, e.clientY);
            });
            label.addEventListener('mouseenter', (e) => {
                this._showTooltip({ name: enclosure.name, description: enclosure.description }, e.clientX, e.clientY);
            });
            label.addEventListener('mouseleave', () => {
                this._hideTooltip();
            });
            this.labelContainer.appendChild(label);
            this.labelElements.push({ element: label, data: enclosure, type: 'enclosure' });
        }

        for (const marker of this.eclipticMarkerLabels) {
            const label = document.createElement('div');
            label.className = 'star-label marker-label';
            label.textContent = marker.name;
            label.dataset.type = 'ecliptic-marker';
            label.style.color = `rgb(${marker.color[0] * 255}, ${marker.color[1] * 255}, ${marker.color[2] * 255})`;
            label.style.fontSize = '10px';
            label.style.fontWeight = 'bold';
            this.labelContainer.appendChild(label);
            this.labelElements.push({ element: label, data: marker, type: 'ecliptic-marker' });
        }

        for (const pole of this.poleLabels) {
            const label = document.createElement('div');
            label.className = 'star-label pole-label';
            label.textContent = pole.name;
            label.dataset.type = 'pole';
            label.style.color = `rgb(${pole.color[0] * 255}, ${pole.color[1] * 255}, ${pole.color[2] * 255})`;
            label.style.fontSize = '12px';
            label.style.fontWeight = 'bold';
            this.labelContainer.appendChild(label);
            this.labelElements.push({ element: label, data: pole, type: 'pole' });
        }
    }

    _updateLabelVisibility() {
        const container = this.labelContainer;
        if (container) {
            container.style.display = this.showMansionLabels ? 'block' : 'none';
        }
    }

    _updateLabelPositions() {
        for (const item of this.labelElements) {
            if (!this.showMansionLabels && (item.type === 'mansion' || item.type === 'enclosure')) {
                item.element.style.display = 'none';
                continue;
            }

            if (!this.showEcliptic && item.type === 'ecliptic-marker') {
                item.element.style.display = 'none';
                continue;
            }

            if (!this.showEquator && item.type === 'pole') {
                item.element.style.display = 'none';
                continue;
            }

            const pos = this.interaction.worldToScreen(item.data.x, item.data.y, item.data.z);
            if (pos && pos.visible) {
                item.element.style.left = pos.x + 'px';
                item.element.style.top = pos.y + 'px';
                item.element.style.display = 'block';
                const scale = this._getLabelScale(pos.z || 0);

                let baseSize = 11;
                if (item.type === 'enclosure') baseSize = 13;
                else if (item.type === 'mansion') baseSize = 11;
                else if (item.type === 'ecliptic-marker') baseSize = 10;
                else if (item.type === 'pole') baseSize = 12;

                item.element.style.fontSize = baseSize * scale + 'px';
                item.element.style.opacity = Math.min(1, 0.5 + scale * 0.5);
            } else {
                item.element.style.display = 'none';
            }
        }
    }

    _getLabelScale(depth) {
        const baseDistance = 5;
        const scale = baseDistance / (baseDistance + Math.abs(depth) * 0.5);
        return Math.max(0.6, Math.min(1.5, scale));
    }

    _showTooltip(star, x, y) {
        if (!this.hoverTooltip) return;

        this.hoverTooltip.textContent = star.name;
        this.hoverTooltip.style.left = (x + 12) + 'px';
        this.hoverTooltip.style.top = (y + 12) + 'px';
        this.hoverTooltip.classList.remove('hidden');
    }

    _hideTooltip() {
        if (this.hoverTooltip) {
            this.hoverTooltip.classList.add('hidden');
        }
    }

    _showStarPopup(star, x, y) {
        if (!this.starPopup) return;

        const role = this._getStarRole(star);

        document.getElementById('popupStarName').textContent = star.name;
        document.getElementById('popupAsterism').textContent = star.constellation || '未知';
        document.getElementById('popupRole').textContent = role || '-';
        document.getElementById('popupRA').textContent = formatRA(star.raRad);
        document.getElementById('popupDec').textContent = formatDec(star.decRad);
        document.getElementById('popupMag').textContent = star.mag.toFixed(2);
        document.getElementById('popupSpectral').textContent = star.spectral || '-';
        document.getElementById('popupDistance').textContent = star.distance ? star.distance + ' 光年' : '-';
        document.getElementById('popupBayer').textContent = star.bayer || '-';
        document.getElementById('popupDescription').textContent = this._getStarDescription(star);

        const canvasRect = this.canvas.getBoundingClientRect();
        const popupWidth = 280;
        const popupHeight = 300;

        let popupX = x + 20;
        let popupY = y + 20;

        if (popupX + popupWidth > window.innerWidth) {
            popupX = x - popupWidth - 20;
        }
        if (popupY + popupHeight > window.innerHeight) {
            popupY = y - popupHeight - 20;
        }

        popupX = Math.max(10, popupX);
        popupY = Math.max(10, popupY);

        this.starPopup.style.left = popupX + 'px';
        this.starPopup.style.top = popupY + 'px';
        this.starPopup.classList.remove('hidden');

        this.starPopup.style.animation = 'none';
        this.starPopup.offsetHeight;
        this.starPopup.style.animation = 'popupIn 0.2s ease-out';
    }

    _showAsterismPopup(asterism, x, y) {
        if (!this.starPopup) return;

        document.getElementById('popupStarName').textContent = asterism.name;
        document.getElementById('popupAsterism').textContent = asterism.mansion || asterism.latinName || '三垣';
        document.getElementById('popupRole').textContent = asterism.latinName || '-';
        document.getElementById('popupRA').textContent = asterism.position ? (asterism.position.ra.toFixed(2) + 'h') : '-';
        document.getElementById('popupDec').textContent = asterism.position ? (asterism.position.dec.toFixed(2) + '°') : '-';
        document.getElementById('popupMag').textContent = '-';
        document.getElementById('popupSpectral').textContent = '-';
        document.getElementById('popupDistance').textContent = '-';
        document.getElementById('popupBayer').textContent = '-';
        document.getElementById('popupDescription').textContent = asterism.description || '';

        let popupX = x + 20;
        let popupY = y + 20;
        const popupWidth = 280;
        const popupHeight = 280;

        if (popupX + popupWidth > window.innerWidth) {
            popupX = x - popupWidth - 20;
        }
        if (popupY + popupHeight > window.innerHeight) {
            popupY = y - popupHeight - 20;
        }

        popupX = Math.max(10, popupX);
        popupY = Math.max(10, popupY);

        this.starPopup.style.left = popupX + 'px';
        this.starPopup.style.top = popupY + 'px';
        this.starPopup.classList.remove('hidden');
    }

    _hideStarPopup() {
        if (this.starPopup) {
            this.starPopup.classList.add('hidden');
        }
    }

    _getStarRole(star) {
        if (!this.asterismData) return null;

        for (const asterism of this.asterismData.allAsterisms) {
            if (asterism.stars) {
                const starInfo = asterism.stars.find(s => s.starId === star.id);
                if (starInfo) {
                    return starInfo.role || asterism.name;
                }
            }
        }
        return null;
    }

    _getStarDescription(star) {
        const descriptions = {
            '天狼星': '天狼星是夜空中最亮的恒星，位于大犬座，距离地球约8.6光年。在中国古代星官体系中属于井宿，是弧矢星官的主星。',
            '老人星': '老人星即船底座α，是全天第二亮星，象征长寿。古代认为老人星出现则天下太平。',
            '织女星': '织女星即天琴座α，是夏季大三角之一。在中国神话中是天帝之女，与牛郎星隔银河相望。',
            '河鼓二': '河鼓二即天鹰座α，又称牛郎星，是夏季大三角之一。传说中牛郎与织女被银河相隔，每年七夕相会。',
            '北极星': '勾陈一即小熊座α，是当前的北极星，位于北天极附近，古代视为帝王象征。',
            '参宿四': '参宿四即猎户座α，是一颗红超巨星，是冬季星空最显著的恒星之一。',
            '参宿七': '参宿七即猎户座β，是一颗蓝超巨星，是猎户座最亮的恒星。',
            '心宿二': '心宿二即天蝎座α，又称大火星，是一颗红超巨星。古代用于确定季节，"七月流火"即指此星。',
            '毕宿五': '毕宿五即金牛座α，是一颗红巨星，位于牛眼位置，是冬季星空的重要恒星。',
            '角宿一': '角宿一即室女座α，是春季大三角之一，代表东方青龙的角。',
            '轩辕十四': '轩辕十四即狮子座α，是春季大三角之一，相传为黄帝轩辕氏之象。'
        };

        return descriptions[star.name] || `这是一颗位于${star.constellation || '未知星座'}的恒星。`;
    }

    _showError(message) {
        const app = document.getElementById('app');
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:white;background:rgba(255,0,0,0.3);padding:20px;border-radius:8px;font-size:16px;z-index:100;';
        errorDiv.textContent = message;
        app.appendChild(errorDiv);
    }

    _updateStatusBar() {
        const rot = this.interaction.getRotation();
        const zoom = this.interaction.getZoom();

        const raEl = document.getElementById('statusRA');
        const decEl = document.getElementById('statusDec');
        const timeEl = document.getElementById('statusTime');

        if (raEl) {
            const raHours = ((rot.yaw + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 24;
            raEl.textContent = `赤经: ${raHours.toFixed(1)}h`;
        }

        if (decEl) {
            const decDeg = rot.pitch * 180 / Math.PI;
            decEl.textContent = `赤纬: ${decDeg.toFixed(1)}°`;
        }

        if (timeEl) {
            const now = new Date();
            timeEl.textContent = `时间: ${now.toLocaleTimeString('zh-CN')}`;
        }
    }

    switchInstrument(type) {
        this.currentInstrument = type;
    }

    animate(currentTime = 0) {
        const deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;
        this.animationTime += deltaTime;

        if (this.autoRotate) {
            const rot = this.interaction.getRotation();
            this.interaction.setRotation(rot.yaw + this.autoRotateSpeed * deltaTime * 0.06, rot.pitch);
        }

        this._render();
        this._updateLabelPositions();

        requestAnimationFrame(this.animate.bind(this));
    }

    _render() {
        this.renderer.clearRenderables();

        if (this.showStars && this.starBuffer) {
            this.renderer.addRenderable(this.starBuffer, { rotationX: 0, rotationY: 0, scale: [1, 1, 1] });
        }

        if (this.showConstellationLines) {
            for (const lineItem of this.lineBuffers) {
                this.renderer.addLineRenderable(lineItem.buffer, { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, 1.5);
            }
        }

        if (this.showEquator && this.equatorBuffer) {
            this.renderer.addLineRenderable(this.equatorBuffer, { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, 2.0);
        }

        if (this.showEquator && this.showDegreeMarks && this.equatorDegreeMarksBuffer) {
            this.renderer.addLineRenderable(this.equatorDegreeMarksBuffer, { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, 1.0);
        }

        if (this.showEcliptic && this.eclipticBuffer) {
            this.renderer.addLineRenderable(this.eclipticBuffer, { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, 2.0);
        }

        if (this.showGalactic && this.galacticBuffer) {
            this.renderer.addLineRenderable(this.galacticBuffer, { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, 1.5);
        }

        const transform = this.interaction.getRotation();

        if (this.showInstrument) {
            if (this.currentInstrument === 'armillary') {
                this.modelManager.addModelToScene('armillary', {
                    rotationX: transform.pitch,
                    rotationY: transform.yaw,
                    scale: [1, 1, 1]
                });
            } else if (this.currentInstrument === 'simplified') {
                this.modelManager.addModelToScene('simplified', {
                    rotationX: transform.pitch,
                    rotationY: transform.yaw,
                    scale: [1, 1, 1]
                });
            }
        }

        this.renderer.render();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new AncientAstronomyApp();
});

export default AncientAstronomyApp;
