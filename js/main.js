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

        this.showEcliptic = true;
        this.showEquator = true;
        this.showGalactic = false;
        this.showConstellationLines = true;
        this.showMansionLabels = true;
        this.showStars = true;

        this.currentInstrument = 'armillary';
        this.autoRotate = false;
        this.autoRotateSpeed = 0.002;

        this.labelElements = [];
        this.hoverTooltip = null;
        this.starPopup = null;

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
    }

    _setupInteractionCallbacks() {
        this.interaction.onStarClick = (star, x, y) => {
            if (star) {
                this._showStarPopup(star, x, y);
            } else {
                this._hideStarPopup();
            }
        };

        this.interaction.onHover = (star, x, y) => {
            if (star) {
                this._showTooltip(star, x, y);
            } else {
                this._hideTooltip();
            }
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
            label.style.color = `rgb(${mansion.color[0] * 255}, ${mansion.color[1] * 255}, ${mansion.color[2] * 255})`;
            label.addEventListener('click', () => {
                this._showAsterismPopup(mansion);
            });
            this.labelContainer.appendChild(label);
            this.labelElements.push({ element: label, data: mansion, type: 'mansion' });
        }

        for (const enclosure of this.asterismData.enclosureLabelData) {
            const label = document.createElement('div');
            label.className = 'star-label enclosure-label';
            label.textContent = enclosure.name;
            label.dataset.id = enclosure.id;
            label.style.color = `rgb(${enclosure.color[0] * 255}, ${enclosure.color[1] * 255}, ${enclosure.color[2] * 255})`;
            label.addEventListener('click', () => {
                this._showAsterismPopup(enclosure);
            });
            this.labelContainer.appendChild(label);
            this.labelElements.push({ element: label, data: enclosure, type: 'enclosure' });
        }
    }

    _updateLabelVisibility() {
        const container = this.labelContainer;
        if (container) {
            container.style.display = this.showMansionLabels ? 'block' : 'none';
        }
    }

    _updateLabelPositions() {
        if (!this.showMansionLabels) return;

        for (const item of this.labelElements) {
            const pos = this.interaction.worldToScreen(item.data.x, item.data.y, item.data.z);
            if (pos && pos.visible) {
                item.element.style.left = pos.x + 'px';
                item.element.style.top = pos.y + 'px';
                item.element.style.display = 'block';
            } else {
                item.element.style.display = 'none';
            }
        }
    }

    _showTooltip(star, x, y) {
        if (!this.hoverTooltip) return;

        this.hoverTooltip.textContent = star.name;
        this.hoverTooltip.style.left = (x + 10) + 'px';
        this.hoverTooltip.style.top = (y + 10) + 'px';
        this.hoverTooltip.classList.remove('hidden');
    }

    _hideTooltip() {
        if (this.hoverTooltip) {
            this.hoverTooltip.classList.add('hidden');
        }
    }

    _showStarPopup(star, x, y) {
        if (!this.starPopup) return;

        document.getElementById('popupStarName').textContent = star.name;
        document.getElementById('popupAsterism').textContent = star.constellation || '未知';
        document.getElementById('popupRA').textContent = formatRA(star.raRad);
        document.getElementById('popupDec').textContent = formatDec(star.decRad);
        document.getElementById('popupMag').textContent = star.mag.toFixed(2);
        document.getElementById('popupSpectral').textContent = star.spectral || '-';
        document.getElementById('popupDistance').textContent = star.distance ? star.distance + ' 光年' : '-';
        document.getElementById('popupDescription').textContent = '';

        let popupX = x + 20;
        let popupY = y + 20;

        const popupWidth = 280;
        const popupHeight = 200;
        if (popupX + popupWidth > window.innerWidth) {
            popupX = x - popupWidth - 20;
        }
        if (popupY + popupHeight > window.innerHeight) {
            popupY = y - popupHeight - 20;
        }

        this.starPopup.style.left = popupX + 'px';
        this.starPopup.style.top = popupY + 'px';
        this.starPopup.classList.remove('hidden');
    }

    _showAsterismPopup(asterism) {
        if (!this.starPopup) return;

        document.getElementById('popupStarName').textContent = asterism.name;
        document.getElementById('popupAsterism').textContent = asterism.mansion || asterism.latinName || '三垣';
        document.getElementById('popupRA').textContent = asterism.position ? asterism.position.ra.toFixed(2) + 'h' : '-';
        document.getElementById('popupDec').textContent = asterism.position ? asterism.position.dec.toFixed(2) + '°' : '-';
        document.getElementById('popupMag').textContent = '-';
        document.getElementById('popupSpectral').textContent = '-';
        document.getElementById('popupDistance').textContent = '-';
        document.getElementById('popupDescription').textContent = asterism.description || '';

        const pos = this.interaction.worldToScreen(asterism.x, asterism.y, asterism.z);
        if (pos) {
            let popupX = pos.x + 20;
            let popupY = pos.y + 20;

            const popupWidth = 280;
            const popupHeight = 220;
            if (popupX + popupWidth > window.innerWidth) {
                popupX = pos.x - popupWidth - 20;
            }
            if (popupY + popupHeight > window.innerHeight) {
                popupY = pos.y - popupHeight - 20;
            }

            this.starPopup.style.left = popupX + 'px';
            this.starPopup.style.top = popupY + 'px';
            this.starPopup.classList.remove('hidden');
        }
    }

    _hideStarPopup() {
        if (this.starPopup) {
            this.starPopup.classList.add('hidden');
        }
    }

    _showError(message) {
        const app = document.getElementById('app');
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:white;background:rgba(255,0,0,0.3);padding:20px;border-radius:8px;font-size:16px;z-index:100;';
        errorDiv.textContent = message;
        app.appendChild(errorDiv);
    }

    switchInstrument(type) {
        this.currentInstrument = type;
    }

    animate() {
        if (this.autoRotate) {
            const rot = this.interaction.getRotation();
            this.interaction.setRotation(rot.yaw + this.autoRotateSpeed, rot.pitch);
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

        if (this.showEcliptic && this.eclipticBuffer) {
            this.renderer.addLineRenderable(this.eclipticBuffer, { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, 2.0);
        }

        if (this.showGalactic && this.galacticBuffer) {
            this.renderer.addLineRenderable(this.galacticBuffer, { rotationX: 0, rotationY: 0, scale: [1, 1, 1] }, 1.5);
        }

        const transform = this.interaction.getRotation();
        const zoom = this.interaction.getZoom();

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

        this.renderer.render();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new AncientAstronomyApp();
});

export default AncientAstronomyApp;
