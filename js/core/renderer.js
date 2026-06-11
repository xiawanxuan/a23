const vertexShaderSource = `#version 300 es
    in vec3 aPosition;
    in vec3 aColor;
    in float aPointSize;

    uniform mat4 uProjectionMatrix;
    uniform mat4 uViewMatrix;
    uniform mat4 uModelMatrix;
    uniform float uPointScale;

    out vec3 vColor;

    void main() {
        vec4 worldPos = uModelMatrix * vec4(aPosition, 1.0);
        gl_Position = uProjectionMatrix * uViewMatrix * worldPos;
        gl_PointSize = aPointSize * uPointScale;
        vColor = aColor;
    }
`;

const fragmentShaderSource = `#version 300 es
    precision mediump float;

    in vec3 vColor;
    out vec4 fragColor;

    uniform int uRenderMode;
    uniform float uAlpha;
    uniform float uPointSize;

    void main() {
        if (uRenderMode == 1) {
            vec2 coord = gl_PointCoord - vec2(0.5);
            float dist = length(coord);
            
            if (dist > 0.5) discard;
            
            float core = smoothstep(0.5, 0.15, dist);
            float glow = smoothstep(0.5, 0.0, dist) * 0.6;
            float totalAlpha = (core + glow) * uAlpha;
            
            vec3 finalColor = vColor * (1.0 + glow * 0.5);
            
            fragColor = vec4(finalColor, totalAlpha);
        } else {
            fragColor = vec4(vColor, uAlpha);
        }
    }
`;

const lineVertexShaderSource = `#version 300 es
    in vec3 aPosition;
    in vec3 aColor;

    uniform mat4 uProjectionMatrix;
    uniform mat4 uViewMatrix;
    uniform mat4 uModelMatrix;

    out vec3 vColor;

    void main() {
        vec4 worldPos = uModelMatrix * vec4(aPosition, 1.0);
        gl_Position = uProjectionMatrix * uViewMatrix * worldPos;
        vColor = aColor;
    }
`;

const lineFragmentShaderSource = `#version 300 es
    precision mediump float;

    in vec3 vColor;
    out vec4 fragColor;

    uniform float uAlpha;

    void main() {
        fragColor = vec4(vColor, uAlpha);
    }
`;

function createShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

function createProgram(gl, vertexShader, fragmentShader) {
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program link error:', gl.getProgramInfoLog(program));
        return null;
    }
    return program;
}

function mat4Create() {
    return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
    ]);
}

function mat4Perspective(out, fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    out[0] = f / aspect;
    out[1] = 0;
    out[2] = 0;
    out[3] = 0;
    out[4] = 0;
    out[5] = f;
    out[6] = 0;
    out[7] = 0;
    out[8] = 0;
    out[9] = 0;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[12] = 0;
    out[13] = 0;
    out[14] = (2 * far * near) * nf;
    out[15] = 0;
    return out;
}

function mat4LookAt(out, eye, center, up) {
    let x0, x1, x2, y0, y1, y2, z0, z1, z2, len;
    const eyex = eye[0], eyey = eye[1], eyez = eye[2];
    const upx = up[0], upy = up[1], upz = up[2];
    const centerx = center[0], centery = center[1], centerz = center[2];

    z0 = eyex - centerx;
    z1 = eyey - centery;
    z2 = eyez - centerz;

    len = 1 / Math.sqrt(z0 * z0 + z1 * z1 + z2 * z2);
    z0 *= len; z1 *= len; z2 *= len;

    x0 = upy * z2 - upz * z1;
    x1 = upz * z0 - upx * z2;
    x2 = upx * z1 - upy * z0;

    len = Math.sqrt(x0 * x0 + x1 * x1 + x2 * x2);
    if (len) {
        len = 1 / len;
        x0 *= len; x1 *= len; x2 *= len;
    }

    y0 = z1 * x2 - z2 * x1;
    y1 = z2 * x0 - z0 * x2;
    y2 = z0 * x1 - z1 * x0;

    len = Math.sqrt(y0 * y0 + y1 * y1 + y2 * y2);
    if (len) {
        len = 1 / len;
        y0 *= len; y1 *= len; y2 *= len;
    }

    out[0] = x0; out[1] = y0; out[2] = z0; out[3] = 0;
    out[4] = x1; out[5] = y1; out[6] = z1; out[7] = 0;
    out[8] = x2; out[9] = y2; out[10] = z2; out[11] = 0;
    out[12] = -(x0 * eyex + x1 * eyey + x2 * eyez);
    out[13] = -(y0 * eyex + y1 * eyey + y2 * eyez);
    out[14] = -(z0 * eyex + z1 * eyey + z2 * eyez);
    out[15] = 1;
    return out;
}

function mat4Identity(out) {
    out[0] = 1; out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = 1; out[6] = 0; out[7] = 0;
    out[8] = 0; out[9] = 0; out[10] = 1; out[11] = 0;
    out[12] = 0; out[13] = 0; out[14] = 0; out[15] = 1;
    return out;
}

function mat4Multiply(out, a, b) {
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

function mat4RotateY(out, a, rad) {
    const s = Math.sin(rad);
    const c = Math.cos(rad);
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];

    out[0] = a00 * c + a20 * (-s);
    out[1] = a01 * c + a21 * (-s);
    out[2] = a02 * c + a22 * (-s);
    out[3] = a03 * c + a23 * (-s);
    out[4] = a[4]; out[5] = a[5]; out[6] = a[6]; out[7] = a[7];
    out[8] = a00 * s + a20 * c;
    out[9] = a01 * s + a21 * c;
    out[10] = a02 * s + a22 * c;
    out[11] = a03 * s + a23 * c;
    out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
    return out;
}

function mat4RotateX(out, a, rad) {
    const s = Math.sin(rad);
    const c = Math.cos(rad);
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];

    out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; out[3] = a[3];
    out[4] = a10 * c + a20 * s;
    out[5] = a11 * c + a21 * s;
    out[6] = a12 * c + a22 * s;
    out[7] = a13 * c + a23 * s;
    out[8] = a10 * (-s) + a20 * c;
    out[9] = a11 * (-s) + a21 * c;
    out[10] = a12 * (-s) + a22 * c;
    out[11] = a13 * (-s) + a23 * c;
    out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
    return out;
}

function mat4Scale(out, a, v) {
    const x = v[0], y = v[1], z = v[2];
    out[0] = a[0] * x; out[1] = a[1] * x; out[2] = a[2] * x; out[3] = a[3] * x;
    out[4] = a[4] * y; out[5] = a[5] * y; out[6] = a[6] * y; out[7] = a[7] * y;
    out[8] = a[8] * z; out[9] = a[9] * z; out[10] = a[10] * z; out[11] = a[11] * z;
    out[12] = a[12]; out[13] = a[13]; out[14] = a[14]; out[15] = a[15];
    return out;
}

class Renderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
        if (!this.gl) {
            throw new Error('WebGL 2.0 not supported');
        }

        this.pointProgram = null;
        this.lineProgram = null;

        this.projectionMatrix = mat4Create();
        this.viewMatrix = mat4Create();
        this.modelMatrix = mat4Create();
        this.tempMatrix = mat4Create();

        this.cameraDistance = 5;
        this.cameraYaw = 0;
        this.cameraPitch = 0.1;
        this.fov = Math.PI / 3;

        this.renderables = [];
        this.lineRenderables = [];

        this.backgroundColor = [0.0, 0.0, 0.02, 1.0];

        this._init();
    }

    _init() {
        const gl = this.gl;

        const vsPoint = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
        const fsPoint = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
        this.pointProgram = createProgram(gl, vsPoint, fsPoint);

        const vsLine = createShader(gl, gl.VERTEX_SHADER, lineVertexShaderSource);
        const fsLine = createShader(gl, gl.FRAGMENT_SHADER, lineFragmentShaderSource);
        this.lineProgram = createProgram(gl, vsLine, fsLine);

        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        this.resize();
    }

    resize() {
        const gl = this.gl;
        const dpr = window.devicePixelRatio || 1;
        const width = this.canvas.clientWidth * dpr;
        const height = this.canvas.clientHeight * dpr;

        if (this.canvas.width !== width || this.canvas.height !== height) {
            this.canvas.width = width;
            this.canvas.height = height;
        }

        gl.viewport(0, 0, this.canvas.width, this.canvas.height);

        const aspect = this.canvas.width / this.canvas.height;
        mat4Perspective(this.projectionMatrix, this.fov, aspect, 0.1, 1000);
    }

    updateCamera() {
        const cosPitch = Math.cos(this.cameraPitch);
        const sinPitch = Math.sin(this.cameraPitch);
        const cosYaw = Math.cos(this.cameraYaw);
        const sinYaw = Math.sin(this.cameraYaw);

        const eye = [
            this.cameraDistance * cosPitch * sinYaw,
            this.cameraDistance * sinPitch,
            this.cameraDistance * cosPitch * cosYaw
        ];

        const center = [0, 0, 0];
        const up = [0, 1, 0];

        mat4LookAt(this.viewMatrix, eye, center, up);
    }

    createPointBuffer(positions, colors, pointSizes) {
        const gl = this.gl;

        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);

        const positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

        const positionLoc = gl.getAttribLocation(this.pointProgram, 'aPosition');
        if (positionLoc >= 0) {
            gl.enableVertexAttribArray(positionLoc);
            gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
        }

        const colorBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);

        const colorLoc = gl.getAttribLocation(this.pointProgram, 'aColor');
        if (colorLoc >= 0) {
            gl.enableVertexAttribArray(colorLoc);
            gl.vertexAttribPointer(colorLoc, 3, gl.FLOAT, false, 0, 0);
        }

        const pointSizeBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, pointSizeBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pointSizes), gl.STATIC_DRAW);

        const pointSizeLoc = gl.getAttribLocation(this.pointProgram, 'aPointSize');
        if (pointSizeLoc >= 0) {
            gl.enableVertexAttribArray(pointSizeLoc);
            gl.vertexAttribPointer(pointSizeLoc, 1, gl.FLOAT, false, 0, 0);
        }

        gl.bindVertexArray(null);

        return {
            vao,
            vertexCount: positions.length / 3,
            type: 'points'
        };
    }

    createLineBuffer(positions, colors) {
        const gl = this.gl;

        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);

        const positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

        const positionLoc = gl.getAttribLocation(this.lineProgram, 'aPosition');
        if (positionLoc >= 0) {
            gl.enableVertexAttribArray(positionLoc);
            gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
        }

        const colorBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);

        const colorLoc = gl.getAttribLocation(this.lineProgram, 'aColor');
        if (colorLoc >= 0) {
            gl.enableVertexAttribArray(colorLoc);
            gl.vertexAttribPointer(colorLoc, 3, gl.FLOAT, false, 0, 0);
        }

        gl.bindVertexArray(null);

        return {
            vao,
            vertexCount: positions.length / 3,
            type: 'lines'
        };
    }

    addRenderable(renderable, transform = null) {
        this.renderables.push({
            buffer: renderable,
            transform: transform || { rotationX: 0, rotationY: 0, scale: [1, 1, 1] },
            alpha: 1.0
        });
    }

    addLineRenderable(renderable, transform = null, lineWidth = 1.0) {
        this.lineRenderables.push({
            buffer: renderable,
            transform: transform || { rotationX: 0, rotationY: 0, scale: [1, 1, 1] },
            alpha: 1.0,
            lineWidth
        });
    }

    clearRenderables() {
        this.renderables = [];
        this.lineRenderables = [];
    }

    render() {
        const gl = this.gl;

        this.resize();
        this.updateCamera();

        gl.clearColor(...this.backgroundColor);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        for (const lineItem of this.lineRenderables) {
            this._renderLine(lineItem);
        }

        for (const pointItem of this.renderables) {
            this._renderPoints(pointItem);
        }
    }

    _renderPoints(item) {
        const gl = this.gl;
        const { buffer, transform, alpha } = item;

        mat4Identity(this.modelMatrix);
        if (transform.rotationX) mat4RotateX(this.modelMatrix, this.modelMatrix, transform.rotationX);
        if (transform.rotationY) mat4RotateY(this.modelMatrix, this.modelMatrix, transform.rotationY);
        if (transform.scale) mat4Scale(this.modelMatrix, this.modelMatrix, transform.scale);

        gl.useProgram(this.pointProgram);
        gl.bindVertexArray(buffer.vao);

        const dpr = window.devicePixelRatio || 1;
        gl.uniformMatrix4fv(gl.getUniformLocation(this.pointProgram, 'uProjectionMatrix'), false, this.projectionMatrix);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.pointProgram, 'uViewMatrix'), false, this.viewMatrix);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.pointProgram, 'uModelMatrix'), false, this.modelMatrix);
        gl.uniform1i(gl.getUniformLocation(this.pointProgram, 'uRenderMode'), 1);
        gl.uniform1f(gl.getUniformLocation(this.pointProgram, 'uAlpha'), alpha);
        gl.uniform1f(gl.getUniformLocation(this.pointProgram, 'uPointScale'), dpr);

        gl.drawArrays(gl.POINTS, 0, buffer.vertexCount);

        gl.bindVertexArray(null);
    }

    _renderLine(item) {
        const gl = this.gl;
        const { buffer, transform, alpha, lineWidth } = item;

        mat4Identity(this.modelMatrix);
        if (transform.rotationX) mat4RotateX(this.modelMatrix, this.modelMatrix, transform.rotationX);
        if (transform.rotationY) mat4RotateY(this.modelMatrix, this.modelMatrix, transform.rotationY);
        if (transform.scale) mat4Scale(this.modelMatrix, this.modelMatrix, transform.scale);

        gl.useProgram(this.lineProgram);
        gl.bindVertexArray(buffer.vao);

        gl.lineWidth(lineWidth || 1.0);

        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProgram, 'uProjectionMatrix'), false, this.projectionMatrix);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProgram, 'uViewMatrix'), false, this.viewMatrix);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProgram, 'uModelMatrix'), false, this.modelMatrix);
        gl.uniform1f(gl.getUniformLocation(this.lineProgram, 'uAlpha'), alpha);

        if (buffer.type === 'lineLoop') {
            gl.drawArrays(gl.LINE_LOOP, 0, buffer.vertexCount);
        } else {
            gl.drawArrays(gl.LINES, 0, buffer.vertexCount);
        }

        gl.bindVertexArray(null);
    }

    setFov(fovRad) {
        this.fov = fovRad;
        const aspect = this.canvas.width / this.canvas.height;
        mat4Perspective(this.projectionMatrix, this.fov, aspect, 0.1, 1000);
    }

    getFov() {
        return this.fov;
    }

    screenToWorld(screenX, screenY, sphereRadius = 3.0) {
        const gl = this.gl;
        const x = (screenX / this.canvas.width) * 2 - 1;
        const y = -(screenY / this.canvas.height) * 2 + 1;

        const rayNdc = [x, y, -1, 1];
        const invProj = this._invertMatrix(this.projectionMatrix);
        const rayEye = this._multiplyMatrixVec4(invProj, rayNdc);
        rayEye[2] = -1;
        rayEye[3] = 0;

        const invView = this._invertMatrix(this.viewMatrix);
        const rayWorld = this._multiplyMatrixVec4(invView, rayEye);

        const direction = [rayWorld[0], rayWorld[1], rayWorld[2]];
        const len = Math.sqrt(direction[0] ** 2 + direction[1] ** 2 + direction[2] ** 2);
        direction[0] /= len;
        direction[1] /= len;
        direction[2] /= len;

        const cameraPos = [
            this.cameraDistance * Math.cos(this.cameraPitch) * Math.sin(this.cameraYaw),
            this.cameraDistance * Math.sin(this.cameraPitch),
            this.cameraDistance * Math.cos(this.cameraPitch) * Math.cos(this.cameraYaw)
        ];

        const a = direction[0] ** 2 + direction[1] ** 2 + direction[2] ** 2;
        const b = 2 * (cameraPos[0] * direction[0] + cameraPos[1] * direction[1] + cameraPos[2] * direction[2]);
        const c = cameraPos[0] ** 2 + cameraPos[1] ** 2 + cameraPos[2] ** 2 - sphereRadius ** 2;

        const discriminant = b * b - 4 * a * c;
        if (discriminant < 0) return null;

        const t = (-b - Math.sqrt(discriminant)) / (2 * a);
        if (t < 0) return null;

        return {
            x: cameraPos[0] + direction[0] * t,
            y: cameraPos[1] + direction[1] * t,
            z: cameraPos[2] + direction[2] * t
        };
    }

    _invertMatrix(m) {
        const out = new Float32Array(16);
        const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
        const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
        const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
        const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

        const b00 = a00 * a11 - a01 * a10;
        const b01 = a00 * a12 - a02 * a10;
        const b02 = a00 * a13 - a03 * a10;
        const b03 = a01 * a12 - a02 * a11;
        const b04 = a01 * a13 - a03 * a11;
        const b05 = a02 * a13 - a03 * a12;
        const b06 = a20 * a31 - a21 * a30;
        const b07 = a20 * a32 - a22 * a30;
        const b08 = a20 * a33 - a23 * a30;
        const b09 = a21 * a32 - a22 * a31;
        const b10 = a21 * a33 - a23 * a31;
        const b11 = a22 * a33 - a23 * a32;

        let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
        if (!det) return null;
        det = 1.0 / det;

        out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
        out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
        out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
        out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
        out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
        out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
        out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
        out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
        out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
        out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
        out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
        out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
        out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
        out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
        out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
        out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;

        return out;
    }

    _multiplyMatrixVec4(m, v) {
        const out = new Float32Array(4);
        out[0] = m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12] * v[3];
        out[1] = m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13] * v[3];
        out[2] = m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14] * v[3];
        out[3] = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15] * v[3];
        return out;
    }
}

export default Renderer;
