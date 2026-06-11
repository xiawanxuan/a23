class InteractionController {
    constructor(canvas, renderer, options = {}) {
        this.canvas = canvas;
        this.renderer = renderer;

        this.isDragging = false;
        this.isPinching = false;
        this.lastX = 0;
        this.lastY = 0;

        this.rotationY = renderer.cameraYaw;
        this.rotationX = renderer.cameraPitch;
        this.targetRotationY = renderer.cameraYaw;
        this.targetRotationX = renderer.cameraPitch;

        this.zoom = renderer.cameraDistance;
        this.targetZoom = renderer.cameraDistance;
        this.minZoom = 2;
        this.maxZoom = 15;

        this.rotateSensitivity = 0.005;
        this.zoomSensitivity = 0.001;
        this.smoothness = 0.1;

        this.onStarClick = null;
        this.onAsterismClick = null;
        this.onHover = null;

        this.hoveredStar = null;
        this.selectedStar = null;

        this.asterismData = null;
        this.pickRadius = 0.5;

        this._bindEvents();
        this._animate();
    }

    setAsterismData(data) {
        this.asterismData = data;
    }

    _bindEvents() {
        this.canvas.addEventListener('mousedown', this._onMouseDown.bind(this));
        this.canvas.addEventListener('mousemove', this._onMouseMove.bind(this));
        this.canvas.addEventListener('mouseup', this._onMouseUp.bind(this));
        this.canvas.addEventListener('mouseleave', this._onMouseUp.bind(this));
        this.canvas.addEventListener('wheel', this._onWheel.bind(this), { passive: false });
        this.canvas.addEventListener('click', this._onClick.bind(this));

        this.canvas.addEventListener('touchstart', this._onTouchStart.bind(this), { passive: false });
        this.canvas.addEventListener('touchmove', this._onTouchMove.bind(this), { passive: false });
        this.canvas.addEventListener('touchend', this._onTouchEnd.bind(this), { passive: false });
    }

    _onMouseDown(e) {
        this.isDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.canvas.style.cursor = 'grabbing';
    }

    _onMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (this.isDragging) {
            const dx = e.clientX - this.lastX;
            const dy = e.clientY - this.lastY;

            this.targetRotationY += dx * this.rotateSensitivity;
            this.targetRotationX += dy * this.rotateSensitivity;

            this.targetRotationX = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, this.targetRotationX));

            this.lastX = e.clientX;
            this.lastY = e.clientY;
        }

        this._updateHover(x, y);
    }

    _onMouseUp(e) {
        if (this.isDragging) {
            this.isDragging = false;
            this.canvas.style.cursor = 'grab';
        }
    }

    _onClick(e) {
        const dx = Math.abs(e.clientX - this.dragStartX);
        const dy = Math.abs(e.clientY - this.dragStartY);
        if (dx > 5 || dy > 5) return;

        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const worldPos = this._screenToWorld(x, y);
        if (worldPos && this.asterismData) {
            const star = this.asterismData.findNearestStar(worldPos.x, worldPos.y, worldPos.z, this.pickRadius);
            if (star) {
                this.selectedStar = star;
                if (this.onStarClick) {
                    this.onStarClick(star, x, y);
                }
            } else {
                this.selectedStar = null;
                if (this.onStarClick) {
                    this.onStarClick(null, x, y);
                }
            }
        }
    }

    _onWheel(e) {
        e.preventDefault();
        const delta = e.deltaY * this.zoomSensitivity;
        this.targetZoom += delta;
        this.targetZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.targetZoom));
    }

    _onTouchStart(e) {
        e.preventDefault();

        if (e.touches.length === 1) {
            this.isDragging = true;
            this.isPinching = false;
            this.lastX = e.touches[0].clientX;
            this.lastY = e.touches[0].clientY;
            this.dragStartX = e.touches[0].clientX;
            this.dragStartY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
            this.isDragging = false;
            this.isPinching = true;
            this._pinchStartDist = this._getPinchDistance(e.touches);
            this._pinchStartZoom = this.targetZoom;
        }
    }

    _onTouchMove(e) {
        e.preventDefault();

        if (this.isDragging && e.touches.length === 1) {
            const touch = e.touches[0];
            const dx = touch.clientX - this.lastX;
            const dy = touch.clientY - this.lastY;

            this.targetRotationY += dx * this.rotateSensitivity;
            this.targetRotationX += dy * this.rotateSensitivity;

            this.targetRotationX = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, this.targetRotationX));

            this.lastX = touch.clientX;
            this.lastY = touch.clientY;

            const rect = this.canvas.getBoundingClientRect();
            this._updateHover(touch.clientX - rect.left, touch.clientY - rect.top);
        } else if (this.isPinching && e.touches.length === 2) {
            const dist = this._getPinchDistance(e.touches);
            const scale = dist / this._pinchStartDist;
            this.targetZoom = this._pinchStartZoom / scale;
            this.targetZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.targetZoom));
        }
    }

    _onTouchEnd(e) {
        e.preventDefault();

        if (e.touches.length === 0) {
            if (this.isDragging) {
                const dx = Math.abs(this.lastX - this.dragStartX);
                const dy = Math.abs(this.lastY - this.dragStartY);
                if (dx < 10 && dy < 10) {
                    const rect = this.canvas.getBoundingClientRect();
                    const x = this.lastX - rect.left;
                    const y = this.lastY - rect.top;
                    const worldPos = this._screenToWorld(x, y);
                    if (worldPos && this.asterismData) {
                        const star = this.asterismData.findNearestStar(worldPos.x, worldPos.y, worldPos.z, this.pickRadius * 1.5);
                        if (star) {
                            this.selectedStar = star;
                            if (this.onStarClick) {
                                this.onStarClick(star, x, y);
                            }
                        }
                    }
                }
            }
            this.isDragging = false;
            this.isPinching = false;
        } else if (e.touches.length === 1) {
            this.isPinching = false;
            this.isDragging = true;
            this.lastX = e.touches[0].clientX;
            this.lastY = e.touches[0].clientY;
        }
    }

    _getPinchDistance(touches) {
        const dx = touches[0].clientX - touches[1].clientX;
        const dy = touches[0].clientY - touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    _screenToWorld(screenX, screenY) {
        const dpr = window.devicePixelRatio || 1;
        const x = screenX * dpr;
        const y = screenY * dpr;

        return this.renderer.screenToWorld(x, y);
    }

    _updateHover(x, y) {
        if (!this.asterismData) return;

        const worldPos = this._screenToWorld(x, y);
        if (worldPos) {
            const star = this.asterismData.findNearestStar(worldPos.x, worldPos.y, worldPos.z, this.pickRadius);
            if (star !== this.hoveredStar) {
                this.hoveredStar = star;
                this.canvas.style.cursor = star ? 'pointer' : (this.isDragging ? 'grabbing' : 'grab');
                if (this.onHover) {
                    this.onHover(star, x, y);
                }
            }
        }
    }

    _animate() {
        const lerp = (a, b, t) => a + (b - a) * t;

        this.rotationY = lerp(this.rotationY, this.targetRotationY, this.smoothness);
        this.rotationX = lerp(this.rotationX, this.targetRotationX, this.smoothness);
        this.zoom = lerp(this.zoom, this.targetZoom, this.smoothness);

        this.renderer.cameraYaw = this.rotationY;
        this.renderer.cameraPitch = this.rotationX;
        this.renderer.cameraDistance = this.zoom;

        requestAnimationFrame(this._animate.bind(this));
    }

    resetView() {
        this.targetRotationY = 0;
        this.targetRotationX = 0.1;
        this.targetZoom = 5;
    }

    setRotation(yaw, pitch) {
        this.targetRotationY = yaw;
        this.targetRotationX = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, pitch));
    }

    setZoom(zoom) {
        this.targetZoom = Math.max(this.minZoom, Math.min(this.maxZoom, zoom));
    }

    getRotation() {
        return { yaw: this.rotationY, pitch: this.rotationX };
    }

    getZoom() {
        return this.zoom;
    }

    worldToScreen(x, y, z) {
        const renderer = this.renderer;

        const pos = this._transformPoint(renderer.viewMatrix, [x, y, z]);
        const clip = this._transformPoint(renderer.projectionMatrix, pos);

        if (clip[3] <= 0) return null;

        const ndcX = clip[0] / clip[3];
        const ndcY = clip[1] / clip[3];
        const ndcZ = clip[2] / clip[3];

        const visible = ndcX >= -1 && ndcX <= 1 && ndcY >= -1 && ndcY <= 1 && ndcZ >= -1 && ndcZ <= 1;

        const dpr = window.devicePixelRatio || 1;
        const screenX = (ndcX * 0.5 + 0.5) * renderer.canvas.width / dpr;
        const screenY = (-ndcY * 0.5 + 0.5) * renderer.canvas.height / dpr;

        return { x: screenX, y: screenY, visible, z: pos[2] };
    }

    _transformPoint(matrix, point) {
        const x = point[0], y = point[1], z = point[2];
        const w = point[3] !== undefined ? point[3] : 1;

        return [
            matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12] * w,
            matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13] * w,
            matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14] * w,
            matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15] * w
        ];
    }

    _mat4Multiply(out, a, b) {
        const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
        const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
        const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
        const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

        let b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
        out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

        b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
        out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

        b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
        out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

        b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
        out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
        return out;
    }
}

export default InteractionController;
